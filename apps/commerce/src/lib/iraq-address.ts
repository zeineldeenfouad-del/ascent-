import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

export type IraqDeliveryZone = 'baghdad_metro' | 'kurdistan_region' | 'central_south';

export interface IraqGovernorate {
  code: string;
  en: string;
  ar: string;
  ckb: string;
  zone: IraqDeliveryZone;
  deliveryUsdCents: number;
}

export const IRAQ_GOVERNORATES: IraqGovernorate[] = [
  { code: 'BGW', en: 'Baghdad', ar: 'بغداد', ckb: 'بەغداد', zone: 'baghdad_metro', deliveryUsdCents: 300 },
  { code: 'EBL', en: 'Erbil', ar: 'أربيل', ckb: 'هەولێر', zone: 'kurdistan_region', deliveryUsdCents: 400 },
  { code: 'ISU', en: 'Sulaymaniyah', ar: 'السليمانية', ckb: 'سلێمانی', zone: 'kurdistan_region', deliveryUsdCents: 400 },
  { code: 'DHK', en: 'Duhok', ar: 'دهوك', ckb: 'دهۆک', zone: 'kurdistan_region', deliveryUsdCents: 450 },
  { code: 'BSR', en: 'Basra', ar: 'البصرة', ckb: 'بەسرە', zone: 'central_south', deliveryUsdCents: 450 },
  { code: 'NIN', en: 'Nineveh', ar: 'نينوى', ckb: 'نەینەوا', zone: 'central_south', deliveryUsdCents: 450 },
  { code: 'KRK', en: 'Kirkuk', ar: 'كركوك', ckb: 'کەرکووک', zone: 'central_south', deliveryUsdCents: 400 },
  { code: 'ANB', en: 'Al-Anbar', ar: 'الأنبار', ckb: 'ئەنبار', zone: 'central_south', deliveryUsdCents: 450 },
  { code: 'BBL', en: 'Babylon', ar: 'بابل', ckb: 'بابل', zone: 'central_south', deliveryUsdCents: 400 },
  { code: 'KBL', en: 'Karbala', ar: 'كربلاء', ckb: 'کەربەلا', zone: 'central_south', deliveryUsdCents: 400 },
  { code: 'NJF', en: 'Najaf', ar: 'النجف', ckb: 'نەجەف', zone: 'central_south', deliveryUsdCents: 400 },
  { code: 'DIY', en: 'Diyala', ar: 'ديالى', ckb: 'دیالە', zone: 'central_south', deliveryUsdCents: 400 },
  { code: 'SLD', en: 'Saladin', ar: 'صلاح الدين', ckb: 'سەڵاحەدین', zone: 'central_south', deliveryUsdCents: 450 },
  { code: 'WST', en: 'Wasit', ar: 'واسط', ckb: 'واست', zone: 'central_south', deliveryUsdCents: 450 },
  { code: 'QDS', en: 'Al-Qadisiyyah', ar: 'القادسية', ckb: 'قادسیە', zone: 'central_south', deliveryUsdCents: 450 },
  { code: 'DQR', en: 'Dhi Qar', ar: 'ذي قار', ckb: 'زیقار', zone: 'central_south', deliveryUsdCents: 450 },
  { code: 'MSN', en: 'Maysan', ar: 'ميسان', ckb: 'میسان', zone: 'central_south', deliveryUsdCents: 450 },
  { code: 'MTH', en: 'Al-Muthanna', ar: 'المثنى', ckb: 'موسەننا', zone: 'central_south', deliveryUsdCents: 450 },
];

export interface CustomerAddressInput {
  label?: string;
  recipientName?: string;
  phone?: string;
  countryCode?: string;
  governorate?: string;
  city?: string;
  district?: string;
  streetAddress?: string;
  landmark?: string;
  postalCode?: string;
  isDefault?: boolean;
}

export interface ValidatedCustomerAddress {
  label: string;
  recipientName: string;
  phoneE164: string;
  countryCode: string;
  governorateCode: string;
  governorateNameEn: string;
  city: string;
  district: string | null;
  streetAddress: string;
  landmark: string | null;
  postalCode: string | null;
  isDefault: boolean;
  deliveryUsdCents: number;
}

export function findIraqGovernorate(input: string): IraqGovernorate | null {
  const normalized = input.trim().toLowerCase();
  if (!normalized) return null;
  return (
    IRAQ_GOVERNORATES.find(
      (g) =>
        g.code.toLowerCase() === normalized ||
        g.en.toLowerCase() === normalized ||
        g.ar === input.trim() ||
        g.ckb === input.trim(),
    ) ?? null
  );
}

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function validateCustomerAddress(
  input: CustomerAddressInput,
): { ok: true; address: ValidatedCustomerAddress } | { ok: false; error: string } {
  const label = cleanText(input.label || 'Home', 40) || 'Home';
  const recipientName = cleanText(input.recipientName, 80);
  const countryCode = cleanText(input.countryCode || 'IQ', 2).toUpperCase() || 'IQ';
  const rawGov = cleanText(input.governorate, 60);
  const city = cleanText(input.city, 80);
  const district = cleanText(input.district, 80) || null;
  const streetAddress = cleanText(input.streetAddress, 240);
  const landmark = cleanText(input.landmark, 160) || null;
  const postalCode = cleanText(input.postalCode, 20) || null;

  if (recipientName.length < 2) {
    return { ok: false, error: 'Recipient name must be at least 2 characters.' };
  }
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    return { ok: false, error: 'Country code must be a valid 2-letter ISO code.' };
  }
  if (city.length < 2) {
    return { ok: false, error: 'City is required.' };
  }
  if (streetAddress.length < 4) {
    return { ok: false, error: 'Street address must be at least 4 characters.' };
  }

  const parsedPhone = parsePhoneNumberFromString(
    cleanText(input.phone, 32),
    countryCode === 'IQ' ? 'IQ' : undefined,
  );
  if (!parsedPhone || !parsedPhone.isValid()) {
    return { ok: false, error: 'Enter a valid Iraqi or international phone number.' };
  }

  let governorateCode = rawGov.toUpperCase();
  let governorateNameEn = rawGov;
  let deliveryUsdCents = 1500;

  if (countryCode === 'IQ') {
    const matched = findIraqGovernorate(rawGov);
    if (!matched) {
      return {
        ok: false,
        error: 'Select a valid Iraqi governorate (e.g., Baghdad, Erbil, Sulaymaniyah, Basra).',
      };
    }
    governorateCode = matched.code;
    governorateNameEn = matched.en;
    deliveryUsdCents = matched.deliveryUsdCents;
  } else if (!rawGov) {
    return { ok: false, error: 'State, province, or governorate is required.' };
  }

  return {
    ok: true,
    address: {
      label,
      recipientName,
      phoneE164: parsedPhone.number,
      countryCode,
      governorateCode,
      governorateNameEn,
      city,
      district,
      streetAddress,
      landmark,
      postalCode,
      isDefault: Boolean(input.isDefault),
      deliveryUsdCents,
    },
  };
}
