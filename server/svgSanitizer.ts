const BLOCKED_TAGS = [
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'applet',
  'link',
  'meta',
  'base',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'audio',
  'video',
  'animate',
  'animatemotion',
  'animatetransform',
  'set',
  'feimage',
  'handler',
  'listener',
];

const MAX_SVG_BYTES = 2 * 1024 * 1024; // 2 MB

export interface SanitizedSvgResult {
  sanitized: string;
  removedCount: number;
  byteLength: number;
}

/**
 * Multi-pass server-side SVG sanitizer blocking XXE/DTD entities, active scripts,
 * event handlers, foreignObject HTML payloads, animation event triggers,
 * javascript:/vbscript:/data: HTML schemes, and external http(s) references
 * inside href/xlink:href/src/url(...) including <use> and <image> elements.
 */
export function sanitizeSvgPayload(rawSvg: string): SanitizedSvgResult {
  if (typeof rawSvg !== 'string' || rawSvg.trim().length === 0) {
    throw new Error('SVG payload is empty.');
  }
  const initialBytes = Buffer.byteLength(rawSvg, 'utf8');
  if (initialBytes > MAX_SVG_BYTES) {
    throw new Error('SVG exceeds the 2 MB security limit.');
  }

  let removedCount = 0;
  let out = rawSvg.replace(/\0/g, '');

  // Run up to 3 normalization passes to neutralize nested/reassembled tags like <scr<script>ipt>
  for (let pass = 0; pass < 3; pass++) {
    const before = out;

    // 1. Strip XML processing instructions, DOCTYPE, CDATA wrappers containing markup, and ENTITY declarations (XXE)
    for (const rx of [/<!DOCTYPE[\s\S]*?>/gi, /<!ENTITY[\s\S]*?>/gi, /<\?xml-stylesheet[\s\S]*?\?>/gi]) {
      out = out.replace(rx, () => {
        removedCount += 1;
        return '';
      });
    }

    // 2. Remove dangerous tags (paired, self-closing/unclosed, and orphan closing tags)
    for (const tag of BLOCKED_TAGS) {
      const paired = new RegExp(`<\\s*${tag}\\b[^>]*>[\\s\\S]*?<\\s*\\/\\s*${tag}\\s*>`, 'gi');
      const selfClose = new RegExp(`<\\s*${tag}\\b[^>]*\\/?>`, 'gi');
      const orphanClose = new RegExp(`<\\s*\\/\\s*${tag}\\s*>`, 'gi');
      out = out.replace(paired, () => {
        removedCount += 1;
        return '';
      });
      out = out.replace(selfClose, () => {
        removedCount += 1;
        return '';
      });
      out = out.replace(orphanClose, () => {
        removedCount += 1;
        return '';
      });
    }

    // 3. Remove inline event handler attributes (on*=...)
    out = out.replace(/\s+on[a-zA-Z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, () => {
      removedCount += 1;
      return '';
    });

    // 4. Remove dangerous schemes & external references in href / xlink:href / src
    out = out.replace(
      /\s+(?:xlink:)?(?:href|src)\s*=\s*(?:"\s*(?:javascript:|vbscript:|file:|ftp:|data:(?!image\/png;base64,|image\/jpeg;base64,|image\/webp;base64,)|https?:\/\/|\/\/)[^"]*"|'\s*(?:javascript:|vbscript:|file:|ftp:|data:(?!image\/png;base64,|image\/jpeg;base64,|image\/webp;base64,)|https?:\/\/|\/\/)[^']*'|[^\s>]*(?:javascript:|vbscript:|https?:\/\/|\/\/)[^\s>]*)/gi,
      () => {
        removedCount += 1;
        return '';
      },
    );

    // 5. Neutralize external url(...) inside style attributes or <style> blocks
    out = out.replace(/url\(\s*['"]?\s*(?:https?:\/\/|\/\/|javascript:|vbscript:|file:|data:)[^)]*\)/gi, () => {
      removedCount += 1;
      return 'none';
    });

    // 6. Block CSS expression(), behavior:, @import
    out = out.replace(/@import\b[^;]*;?/gi, () => {
      removedCount += 1;
      return '';
    });
    out = out.replace(/expression\s*\([^)]*\)/gi, () => {
      removedCount += 1;
      return 'none';
    });
    out = out.replace(/behavior\s*:\s*[^;"]*/gi, () => {
      removedCount += 1;
      return '';
    });

    if (out === before) break;
  }

  const trimmed = out.trim();
  if (!/<svg\b/i.test(trimmed) || !/<\/svg\s*>/i.test(trimmed)) {
    throw new Error('Payload must contain a valid <svg>...</svg> root element.');
  }

  return {
    sanitized: trimmed,
    removedCount,
    byteLength: Buffer.byteLength(trimmed, 'utf8'),
  };
}
