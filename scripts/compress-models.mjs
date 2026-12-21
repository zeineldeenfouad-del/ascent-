/**
 * Shrinks the studio models in public/models with EXT_meshopt_compression.
 * Run after rebuilding any of them in Blender:  node scripts/compress-models.mjs [folder]
 * Files already compressed are left alone.
 *
 * Positions stay floating point (no node transform), because the studio takes the
 * geometry out of the file and places it itself. Normals become bytes and print
 * UVs 16-bit, both of which three.js reads directly (KHR_mesh_quantization).
 */
import fs from 'node:fs';
import path from 'node:path';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const dir = path.resolve(process.argv[2] ?? 'public/models');
const POSITION_BITS = 15; // about 0.0001 units of error on a garment 3 units tall
const FLOAT = 5126;
const USHORT = 5123;
const UINT = 5125;
const BYTE = 5120;
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3 };

const pad = (n) => (n + 3) & ~3;
const bytesOf = (array) => new Uint8Array(array.buffer, array.byteOffset, array.byteLength);

function read(glb) {
  const jsonLength = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8'));
  return { json, bin: glb.subarray(28 + jsonLength) };
}

/** An accessor's values as a tightly packed typed array. */
function values({ json, bin }, index) {
  const accessor = json.accessors[index];
  const view = json.bufferViews[accessor.bufferView];
  const Type = { [FLOAT]: Float32Array, [USHORT]: Uint16Array, [UINT]: Uint32Array }[accessor.componentType];
  if (!Type) throw new Error(`unexpected component type ${accessor.componentType}`);
  const width = WIDTH[accessor.type];
  const size = width * Type.BYTES_PER_ELEMENT;
  const stride = view.byteStride ?? size;
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const out = new Uint8Array(accessor.count * size);
  for (let i = 0; i < accessor.count; i++) out.set(bin.subarray(start + i * stride, start + i * stride + size), i * size);
  return new Type(out.buffer);
}

function compress(glb) {
  const source = read(glb);
  const { json } = source;
  if (json.extensionsUsed?.includes('EXT_meshopt_compression')) return null;
  if (json.images?.length) throw new Error('models with textures are not handled');

  const accessors = [];
  const bufferViews = [];
  const chunks = [];
  let packed = 0; // bytes written to the file
  let unpacked = 0; // bytes the decoder will produce

  /** Encodes one stream, checks it decodes, and returns its accessor. */
  function store(data, count, stride, mode, filter, accessor, target) {
    const encoded = MeshoptEncoder.encodeGltfBuffer(data, count, stride, mode, 0);
    const decoded = new Uint8Array(count * stride);
    MeshoptDecoder.decodeGltfBuffer(decoded, count, stride, encoded, mode, filter);
    bufferViews.push({
      buffer: 1,
      byteOffset: unpacked,
      byteLength: count * stride,
      ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}),
      target,
      extensions: {
        EXT_meshopt_compression: {
          buffer: 0,
          byteOffset: packed,
          byteLength: encoded.byteLength,
          byteStride: stride,
          count,
          mode,
          ...(filter === 'NONE' ? {} : { filter }),
        },
      },
    });
    accessors.push({ bufferView: bufferViews.length - 1, count, ...accessor });
    chunks.push(encoded, new Uint8Array(pad(encoded.byteLength) - encoded.byteLength));
    packed += pad(encoded.byteLength);
    unpacked += pad(count * stride);
    return { index: accessors.length - 1, decoded };
  }

  for (const mesh of json.meshes) {
    for (const primitive of mesh.primitives) {
      const unknown = Object.keys(primitive.attributes).filter((n) => !['POSITION', 'NORMAL', 'TEXCOORD_0'].includes(n));
      if (unknown.length) throw new Error(`unexpected attributes ${unknown}`);

      const indices = Uint32Array.from(values(source, primitive.indices));
      const [remap, count] = MeshoptEncoder.reorderMesh(indices, true, true);
      const attributes = {};
      const reordered = (name, width) => {
        const from = values(source, primitive.attributes[name]);
        const to = new Float32Array(count * width);
        remap.forEach((target, i) => {
          if (target !== 0xffffffff) to.set(from.subarray(i * width, i * width + width), target * width);
        });
        return to;
      };

      {
        const position = reordered('POSITION', 3);
        const filtered = MeshoptEncoder.encodeFilterExp(position, count, 12, POSITION_BITS, 'Separate');
        const min = [Infinity, Infinity, Infinity];
        const max = [-Infinity, -Infinity, -Infinity];
        const { index, decoded } = store(filtered, count, 12, 'ATTRIBUTES', 'EXPONENTIAL', { componentType: FLOAT, type: 'VEC3' }, 34962);
        new Float32Array(decoded.buffer).forEach((v, i) => {
          if (Math.abs(v - position[i]) > 5e-4) throw new Error('position error too large');
          min[i % 3] = Math.min(min[i % 3], v);
          max[i % 3] = Math.max(max[i % 3], v);
        });
        Object.assign(accessors[index], { min, max });
        attributes.POSITION = index;
      }

      if ('NORMAL' in primitive.attributes) {
        const normal = reordered('NORMAL', 3);
        const four = new Float32Array(count * 4);
        for (let i = 0; i < count; i++) four.set(normal.subarray(i * 3, i * 3 + 3), i * 4);
        const filtered = MeshoptEncoder.encodeFilterOct(four, count, 4, 8);
        attributes.NORMAL = store(filtered, count, 4, 'ATTRIBUTES', 'OCTAHEDRAL', { componentType: BYTE, normalized: true, type: 'VEC3' }, 34962).index;
      }

      if ('TEXCOORD_0' in primitive.attributes) {
        const uv = reordered('TEXCOORD_0', 2);
        if (uv.every((v) => v >= 0 && v <= 1)) {
          const short = Uint16Array.from(uv, (v) => Math.round(v * 65535));
          attributes.TEXCOORD_0 = store(bytesOf(short), count, 4, 'ATTRIBUTES', 'NONE', { componentType: USHORT, normalized: true, type: 'VEC2' }, 34962).index;
        } else {
          const filtered = MeshoptEncoder.encodeFilterExp(uv, count, 8, 16, 'Separate');
          attributes.TEXCOORD_0 = store(filtered, count, 8, 'ATTRIBUTES', 'EXPONENTIAL', { componentType: FLOAT, type: 'VEC2' }, 34962).index;
        }
      }

      const small = count <= 65535;
      const list = small ? Uint16Array.from(indices) : indices;
      primitive.indices = store(bytesOf(list), list.length, small ? 2 : 4, 'TRIANGLES', 'NONE', { componentType: small ? USHORT : UINT, type: 'SCALAR' }, 34963).index;
      primitive.attributes = attributes;
    }
  }

  const extensions = ['EXT_meshopt_compression', 'KHR_mesh_quantization'];
  Object.assign(json, {
    accessors,
    bufferViews,
    buffers: [{ byteLength: packed }, { byteLength: unpacked, extensions: { EXT_meshopt_compression: { fallback: true } } }],
    extensionsUsed: [...new Set([...(json.extensionsUsed ?? []), ...extensions])],
    extensionsRequired: [...new Set([...(json.extensionsRequired ?? []), ...extensions])],
  });

  const text = Buffer.from(JSON.stringify(json));
  const jsonChunk = Buffer.concat([text, Buffer.alloc(pad(text.length) - text.length, ' ')]);
  const header = Buffer.alloc(12);
  header.write('glTF');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + jsonChunk.length + packed, 8);
  const chunkHeader = (length, type) => {
    const b = Buffer.alloc(8);
    b.writeUInt32LE(length, 0);
    b.writeUInt32LE(type, 4);
    return b;
  };
  return Buffer.concat([header, chunkHeader(jsonChunk.length, 0x4e4f534a), jsonChunk, chunkHeader(packed, 0x004e4942), ...chunks]);
}

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
let before = 0;
let after = 0;
for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.glb'))) {
  const file = path.join(dir, name);
  const glb = fs.readFileSync(file);
  const smaller = compress(glb);
  before += glb.length;
  after += (smaller ?? glb).length;
  if (smaller) fs.writeFileSync(file, smaller);
}
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
console.log(`${dir}: ${mb(before)} -> ${mb(after)}`);
