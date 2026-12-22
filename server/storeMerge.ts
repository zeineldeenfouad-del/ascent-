/**
 * Three-way merge for the store: combines two sets of changes made to the same starting data.
 * Lists of records are matched by `id`. If both sides changed the same value, `mine` wins.
 */

type Json = unknown;
type Obj = Record<string, Json>;

const isObj = (v: Json): v is Obj => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const same = (a: Json, b: Json) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** The list keyed by record id, or null when it isn't a list of uniquely identified records. */
function byId(list: Json): Map<string, Json> | null {
  if (!Array.isArray(list)) return null;
  const map = new Map<string, Json>();
  for (const item of list) {
    const id = isObj(item) ? item.id : undefined;
    if (typeof id !== 'string' || map.has(id)) return null;
    map.set(id, item);
  }
  return map;
}

export function mergeChanges<T>(base: T, mine: T, theirs: T): T {
  return merge(base, mine, theirs) as T;
}

function merge(base: Json, mine: Json, theirs: Json): Json {
  if (same(mine, theirs) || same(base, theirs)) return mine;
  if (same(base, mine)) return theirs;

  if (isObj(mine) && isObj(theirs)) {
    const from = isObj(base) ? base : {};
    const out: Obj = {};
    for (const key of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const merged = mergeEntry(from[key], mine[key], theirs[key]);
      if (merged !== undefined) out[key] = merged;
    }
    return out;
  }

  const mineById = byId(mine);
  const theirsById = byId(theirs);
  if (mineById && theirsById) {
    const baseById = byId(base) ?? new Map<string, Json>();
    const out: Json[] = [];
    // Records only the other side has go first, as new records do everywhere in the store.
    for (const [id, item] of theirsById) {
      if (mineById.has(id)) continue;
      const merged = mergeEntry(baseById.get(id), undefined, item);
      if (merged !== undefined) out.push(merged);
    }
    for (const [id, item] of mineById) {
      const merged = mergeEntry(baseById.get(id), item, theirsById.get(id));
      if (merged !== undefined) out.push(merged);
    }
    return out;
  }
  return mine;
}

/** `undefined` means the entry doesn't exist. A change on one side beats a removal on the other. */
function mergeEntry(base: Json, mine: Json, theirs: Json): Json {
  if (mine === undefined) return base !== undefined && same(base, theirs) ? undefined : theirs;
  if (theirs === undefined) return base !== undefined && same(base, mine) ? undefined : mine;
  return merge(base, mine, theirs);
}
