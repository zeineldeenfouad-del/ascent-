import type { GarmentColor } from '../types/studio';

export interface JerseyClubCountryPreset {
  id: string;
  label: string;
  code: string;
  sport: 'football' | 'basketball' | 'both';
  accentHex: string;
}

export const JERSEY_CLUB_COUNTRY_PRESETS: JerseyClubCountryPreset[] = [
  { id: 'real_madrid', label: 'Real Madrid', code: 'RMA', sport: 'football', accentHex: '#FBBF24' },
  { id: 'fc_barcelona', label: 'FC Barcelona', code: 'FCB', sport: 'football', accentHex: '#A855F7' },
  { id: 'arsenal', label: 'Arsenal', code: 'ARS', sport: 'football', accentHex: '#EF4444' },
  { id: 'man_city', label: 'Man City', code: 'MCI', sport: 'football', accentHex: '#38BDF8' },
  { id: 'psg', label: 'Paris SG', code: 'PSG', sport: 'football', accentHex: '#60A5FA' },
  { id: 'los_angeles', label: 'Los Angeles', code: 'LAL', sport: 'basketball', accentHex: '#FACC15' },
  { id: 'chicago', label: 'Chicago', code: 'CHI', sport: 'basketball', accentHex: '#EF4444' },
  { id: 'boston', label: 'Boston', code: 'BOS', sport: 'basketball', accentHex: '#22C55E' },
  { id: 'golden_state', label: 'Golden State', code: 'GSW', sport: 'basketball', accentHex: '#3B82F6' },
  { id: 'brazil', label: 'Brazil', code: 'BRA', sport: 'both', accentHex: '#FACC15' },
  { id: 'argentina', label: 'Argentina', code: 'ARG', sport: 'both', accentHex: '#38BDF8' },
  { id: 'france', label: 'France', code: 'FRA', sport: 'both', accentHex: '#3B82F6' },
  { id: 'usa', label: 'USA', code: 'USA', sport: 'both', accentHex: '#EF4444' },
  { id: 'iraq', label: 'Iraq', code: 'IRQ', sport: 'both', accentHex: '#22C55E' },
  { id: 'spain', label: 'Spain', code: 'ESP', sport: 'both', accentHex: '#EF4444' },
  { id: 'japan', label: 'Japan', code: 'JPN', sport: 'both', accentHex: '#60A5FA' },
];

export function normalizeJerseyPlayerName(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9\s\-'.]/g, '')
    .trim()
    .slice(0, 16)
    .toUpperCase();
}

export function normalizeJerseyNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 2);
  if (!digits) return '';
  return String(Number(digits));
}

export function normalizeClubOrCountry(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9\s\-'.&]/g, '')
    .trim()
    .slice(0, 22)
    .toUpperCase();
}

/**
 * Renders an authentic pro matchday arched/condensed player nameplate PNG on transparent canvas.
 */
export function renderJerseyNameDataUrl(
  playerName: string,
  clothColor: GarmentColor,
): string {
  const label = normalizeJerseyPlayerName(playerName) || 'PLAYER';
  const size = 640;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, size, size);

  const ink = clothColor === 'black' ? '#F8FAFC' : '#0B1130';
  const outline = clothColor === 'black' ? '#1E1B4B' : '#C084FC';
  const accent = '#A855F7';

  const fontSize = label.length <= 6 ? 124 : label.length <= 10 ? 96 : 74;
  ctx.font = `900 ${fontSize}px Impact, "Oswald", "Arial Narrow", Outfit, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Subtle athletic nameplate outline + crisp fill
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = outline;
  ctx.strokeText(label, size * 0.5, size * 0.5, size * 0.88);

  ctx.fillStyle = ink;
  ctx.fillText(label, size * 0.5, size * 0.5, size * 0.88);

  // Micro team-kit rule below nameplate
  ctx.fillStyle = accent;
  ctx.fillRect(size * 0.34, size * 0.62, size * 0.32, 6);

  return canvas.toDataURL('image/png');
}

/**
 * Renders large athletic varsity/matchday block jersey number (0–99) PNG on transparent canvas.
 */
export function renderJerseyNumberDataUrl(
  jerseyNumber: string,
  clothColor: GarmentColor,
): string {
  const num = normalizeJerseyNumber(jerseyNumber) || '10';
  const size = 640;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, size, size);

  const fill = clothColor === 'black' ? '#F8FAFC' : '#0B1130';
  const outerStroke = clothColor === 'black' ? '#9333EA' : '#9333EA';
  const innerStroke = clothColor === 'black' ? '#060A1F' : '#F3F1FF';

  const fontSize = num.length === 1 ? 370 : 320;
  ctx.font = `900 ${fontSize}px Impact, "Arial Black", Outfit, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'miter';

  // Outer athletic neon-trim keyline
  ctx.lineWidth = 22;
  ctx.strokeStyle = outerStroke;
  ctx.strokeText(num, size * 0.5, size * 0.52, size * 0.86);

  // Crisp inner gap separator
  ctx.lineWidth = 11;
  ctx.strokeStyle = innerStroke;
  ctx.strokeText(num, size * 0.5, size * 0.52, size * 0.86);

  // Solid heat-press vinyl numeral fill
  ctx.fillStyle = fill;
  ctx.fillText(num, size * 0.5, size * 0.52, size * 0.86);

  // Authentic athletic jersey micro-perforation vents along digits
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  for (let y = size * 0.2; y < size * 0.84; y += 22) {
    for (let x = size * 0.16; x < size * 0.84; x += 22) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  return canvas.toDataURL('image/png');
}

/**
 * Renders Club or Country woven crest + bold athletic wordmark PNG on transparent canvas.
 */
export function renderJerseyClubCountryDataUrl(
  clubOrCountry: string,
  clothColor: GarmentColor,
  sport: 'football' | 'basketball',
): string {
  const cleanName = normalizeClubOrCountry(clubOrCountry) || 'ASCENT FC';
  const preset = JERSEY_CLUB_COUNTRY_PRESETS.find(
    (p) => p.label.toUpperCase() === cleanName || p.code === cleanName,
  );
  const badgeAccent = preset?.accentHex ?? '#C084FC';
  const code =
    preset?.code ??
    cleanName
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0])
      .join('')
      .slice(0, 3)
      .padEnd(2, cleanName[1] || 'X');

  const size = 640;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, size, size);

  const primaryInk = clothColor === 'black' ? '#F8FAFC' : '#0B1130';
  const crestFill = clothColor === 'black' ? '#0B1130' : '#FFFFFF';

  if (sport === 'football') {
    // Shield crest centered upper + bold team/country banner below
    const cx = size * 0.5;
    const cy = size * 0.36;

    // Twin championship stars above shield
    ctx.fillStyle = badgeAccent;
    [-36, 0, 36].forEach((dx) => {
      ctx.beginPath();
      ctx.arc(cx + dx, cy - 115, 7, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 88, cy - 82);
    ctx.lineTo(cx + 88, cy - 82);
    ctx.lineTo(cx + 84, cy + 16);
    ctx.quadraticCurveTo(cx + 62, cy + 78, cx, cy + 104);
    ctx.quadraticCurveTo(cx - 62, cy + 78, cx - 84, cy + 16);
    ctx.closePath();

    ctx.fillStyle = crestFill;
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = badgeAccent;
    ctx.stroke();

    // Inner diagonal sash inside crest
    ctx.clip();
    ctx.strokeStyle = badgeAccent;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(cx - 110, cy + 90);
    ctx.lineTo(cx + 110, cy - 90);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = primaryInk;
    ctx.font = '800 54px Outfit, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(code, cx, cy + 6);
    ctx.restore();

    // Bold club/country banner text below crest
    const wordFont = cleanName.length <= 9 ? 62 : cleanName.length <= 15 ? 46 : 36;
    ctx.fillStyle = primaryInk;
    ctx.font = `900 ${wordFont}px Impact, Outfit, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanName, size * 0.5, size * 0.69, size * 0.88);

    ctx.fillStyle = badgeAccent;
    ctx.fillRect(size * 0.24, size * 0.77, size * 0.52, 6);
  } else {
    // Basketball bold arched chest wordmark + court diamond crest
    const wordFont = cleanName.length <= 8 ? 104 : cleanName.length <= 14 ? 76 : 56;
    ctx.lineJoin = 'round';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${wordFont}px Impact, "Arial Black", sans-serif`;

    ctx.lineWidth = 12;
    ctx.strokeStyle = badgeAccent;
    ctx.strokeText(cleanName, size * 0.5, size * 0.45, size * 0.90);

    ctx.fillStyle = primaryInk;
    ctx.fillText(cleanName, size * 0.5, size * 0.45, size * 0.90);

    // Court divider bar + club code pill under chest text
    ctx.fillStyle = badgeAccent;
    ctx.fillRect(size * 0.28, size * 0.61, size * 0.44, 7);

    ctx.fillStyle = primaryInk;
    ctx.font = '700 32px "JetBrains Mono", monospace';
    ctx.fillText(`${code} · EST. ATELIER`, size * 0.5, size * 0.71);
  }

  return canvas.toDataURL('image/png');
}
