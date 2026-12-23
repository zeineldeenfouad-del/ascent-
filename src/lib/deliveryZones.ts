import type { CountryCode, IraqDeliveryZoneConfig, LocaleCode } from '../types/marketplace.ts';

export interface IraqGovernorateMeta {
  id: string;
  nameEn: string;
  nameAr: string;
  nameCkb: string;
  aliases: string[];
}

/**
 * Canonical 18 Iraqi governorates.
 * Intentionally contains NO invented shipping fees or delivery times;
 * the store's single global shipping fee remains the default until the owner
 * explicitly configures a governorate in Admin Store Settings.
 */
export const IRAQ_GOVERNORATES: readonly IraqGovernorateMeta[] = [
  { id: 'baghdad', nameEn: 'Baghdad', nameAr: 'بغداد', nameCkb: 'بەغدا', aliases: ['baghdad', 'بغداد', 'بەغدا'] },
  { id: 'erbil', nameEn: 'Erbil', nameAr: 'أربيل', nameCkb: 'هەولێر', aliases: ['erbil', 'arbil', 'hawler', 'أربيل', 'اربيل', 'هەولێر'] },
  { id: 'sulaymaniyah', nameEn: 'Sulaymaniyah', nameAr: 'السليمانية', nameCkb: 'سلێمانی', aliases: ['sulaymaniyah', 'sulaimaniyah', 'suleimaniyah', 'sulaymaniah', 'slemani', 'السليمانية', 'سليمانية', 'سلێمانی'] },
  { id: 'duhok', nameEn: 'Duhok', nameAr: 'دهوك', nameCkb: 'دهۆک', aliases: ['duhok', 'dohuk', 'دهوك', 'دهۆک'] },
  { id: 'basra', nameEn: 'Basra', nameAr: 'البصرة', nameCkb: 'بەسرە', aliases: ['basra', 'basrah', 'البصرة', 'بصرة', 'بەسرە'] },
  { id: 'ninawa', nameEn: 'Nineveh (Mosul)', nameAr: 'نينوى (الموصل)', nameCkb: 'نەینەوا (مووسڵ)', aliases: ['ninawa', 'nineveh', 'mosul', 'نينوى', 'الموصل', 'موصل', 'نەینەوا', 'مووسڵ'] },
  { id: 'kirkuk', nameEn: 'Kirkuk', nameAr: 'كركوك', nameCkb: 'کەرکووک', aliases: ['kirkuk', 'كركوك', 'کەرکووک'] },
  { id: 'anbar', nameEn: 'Al-Anbar', nameAr: 'الأنبار', nameCkb: 'ئەنبار', aliases: ['anbar', 'al-anbar', 'ramadi', 'fallujah', 'الأنبار', 'الانبار', 'ئەنبار'] },
  { id: 'babil', nameEn: 'Babylon (Babil)', nameAr: 'بابل', nameCkb: 'بابل', aliases: ['babil', 'babylon', 'hilla', 'hillah', 'بابل', 'الحلة'] },
  { id: 'diyala', nameEn: 'Diyala', nameAr: 'ديالى', nameCkb: 'دیالە', aliases: ['diyala', 'baqubah', 'ديالى', 'دیالە'] },
  { id: 'karbala', nameEn: 'Karbala', nameAr: 'كربلاء', nameCkb: 'کەربەلا', aliases: ['karbala', 'kerbala', 'كربلاء', 'کەربەلا'] },
  { id: 'maysan', nameEn: 'Maysan', nameAr: 'ميسان', nameCkb: 'مەیسان', aliases: ['maysan', 'amarah', 'ميسان', 'العمارة', 'مەیسان'] },
  { id: 'muthanna', nameEn: 'Al-Muthanna', nameAr: 'المثنى', nameCkb: 'موسەننا', aliases: ['muthanna', 'al-muthanna', 'samawah', 'المثنى', 'السماوة', 'موسەننا'] },
  { id: 'najaf', nameEn: 'Najaf', nameAr: 'النجف', nameCkb: 'نەجەف', aliases: ['najaf', 'al-najaf', 'النجف', 'نجف', 'نەجەف'] },
  { id: 'qadisiyyah', nameEn: 'Al-Qadisiyyah', nameAr: 'القادسية', nameCkb: 'قادسیە', aliases: ['qadisiyyah', 'qadisiyah', 'diwaniyah', 'القادسية', 'الديوانية', 'قادسیە'] },
  { id: 'salah_al_din', nameEn: 'Salah al-Din', nameAr: 'صلاح الدين', nameCkb: 'سەڵاحەدین', aliases: ['salah_al_din', 'salah al-din', 'salahuddin', 'tikrit', 'صلاح الدين', 'تكريت', 'سەڵاحەدین'] },
  { id: 'dhi_qar', nameEn: 'Dhi Qar', nameAr: 'ذي قار', nameCkb: 'زیقار', aliases: ['dhi_qar', 'dhi qar', 'nasiriyah', 'ذي قار', 'الناصرية', 'زیقار'] },
  { id: 'wasit', nameEn: 'Wasit', nameAr: 'واسط', nameCkb: 'واست', aliases: ['wasit', 'kut', 'واسط', 'الكوت', 'واست'] },
] as const;

const GOVERNORATE_BY_ID = new Map<string, IraqGovernorateMeta>(
  IRAQ_GOVERNORATES.map((g) => [g.id, g]),
);

export function getIraqGovernorateLabel(
  gov: IraqGovernorateMeta,
  locale: LocaleCode = 'en',
): string {
  if (locale === 'ar') return gov.nameAr;
  if (locale === 'ckb') return gov.nameCkb;
  return gov.nameEn;
}

export function matchIraqGovernorate(input?: string | null): IraqGovernorateMeta | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;

  const direct = GOVERNORATE_BY_ID.get(trimmed);
  if (direct) return direct;

  for (const gov of IRAQ_GOVERNORATES) {
    if (
      gov.nameEn.toLowerCase() === trimmed ||
      gov.nameAr.toLowerCase() === trimmed ||
      gov.nameCkb.toLowerCase() === trimmed ||
      gov.aliases.some((alias) => alias.toLowerCase() === trimmed)
    ) {
      return gov;
    }
  }
  // Substring match when customer types "Erbil, Empire World" or "Baghdad - Mansour"
  for (const gov of IRAQ_GOVERNORATES) {
    if (gov.aliases.some((alias) => alias.length >= 3 && trimmed.includes(alias.toLowerCase()))) {
      return gov;
    }
  }
  return null;
}

export function sanitizeIraqDeliveryZones(raw: unknown): IraqDeliveryZoneConfig[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, IraqDeliveryZoneConfig>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const gov = matchIraqGovernorate(typeof rec.id === 'string' ? rec.id : '');
    if (!gov) continue;

    let feeUsd: number | null = null;
    if (rec.feeUsd !== null && rec.feeUsd !== undefined && rec.feeUsd !== '') {
      const n = Number(rec.feeUsd);
      if (Number.isFinite(n) && n >= 0) {
        feeUsd = Math.round(Math.min(500, n) * 100) / 100;
      }
    }
    const estimatedDelivery =
      typeof rec.estimatedDelivery === 'string'
        ? rec.estimatedDelivery.trim().slice(0, 64)
        : '';

    // Only keep zones where the owner actually configured a fee or a delivery time
    if (feeUsd === null && !estimatedDelivery) continue;
    byId.set(gov.id, {
      id: gov.id,
      feeUsd,
      estimatedDelivery,
    });
  }
  return IRAQ_GOVERNORATES
    .map((g) => byId.get(g.id))
    .filter((z): z is IraqDeliveryZoneConfig => Boolean(z));
}

export interface ResolvedDeliveryZone {
  governorate: IraqGovernorateMeta | null;
  feeOverrideUsd: number | null;
  estimatedDelivery: string | null;
}

export function resolveIraqDeliveryZone(
  country: CountryCode,
  governorateOrCity?: string | null,
  zones?: IraqDeliveryZoneConfig[],
): ResolvedDeliveryZone {
  if (country !== 'IQ' || !governorateOrCity) {
    return { governorate: null, feeOverrideUsd: null, estimatedDelivery: null };
  }
  const governorate = matchIraqGovernorate(governorateOrCity);
  if (!governorate || !Array.isArray(zones) || zones.length === 0) {
    return { governorate, feeOverrideUsd: null, estimatedDelivery: null };
  }
  const configured = zones.find((z) => z.id === governorate.id);
  if (!configured) {
    return { governorate, feeOverrideUsd: null, estimatedDelivery: null };
  }
  const feeOverrideUsd =
    typeof configured.feeUsd === 'number' &&
    Number.isFinite(configured.feeUsd) &&
    configured.feeUsd >= 0
      ? Math.round(configured.feeUsd * 100) / 100
      : null;
  const estimatedDelivery = configured.estimatedDelivery?.trim() || null;
  return {
    governorate,
    feeOverrideUsd,
    estimatedDelivery,
  };
}
