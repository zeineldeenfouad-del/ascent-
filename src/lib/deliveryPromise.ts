import type {
  CountryCode,
  LocaleCode,
  PlatformSettings,
  UserAddress,
} from '../types/marketplace.ts';
import {
  COD_COUNTRIES,
  getCountryConfig,
  localizeCountryName,
  localizeShippingDays,
  orderableCountry,
} from './i18n.ts';
import {
  getIraqGovernorateLabel,
  resolveIraqDeliveryZone,
} from './deliveryZones.ts';

export interface DeliverableCountriesInfo {
  count: number;
  codes: CountryCode[];
  names: string[];
  formattedList: string;
}

export interface DeliveryPromise {
  effectiveCountry: CountryCode;
  countryName: string;
  governorateLabel: string | null;
  destinationLabel: string;
  rawEstimate: string;
  estimate: string;
  estimateWithDestination: string;
  isZoneSpecific: boolean;
  codCountries: DeliverableCountriesInfo;
}

function formatLocalizedList(items: string[], locale: LocaleCode): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (locale === 'ar') {
    if (items.length === 2) return `${items[0]} و${items[1]}`;
    return `${items.slice(0, -1).join('، ')} و${items[items.length - 1]}`;
  }
  if (locale === 'ckb') {
    if (items.length === 2) return `${items[0]} و ${items[1]}`;
    return `${items.slice(0, -1).join('، ')} و ${items[items.length - 1]}`;
  }
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function getDeliverableCountries(locale: LocaleCode = 'en'): DeliverableCountriesInfo {
  const codes = COD_COUNTRIES.map((c) => c.code);
  const names = codes.map((code) => localizeCountryName(code, locale));
  return {
    count: codes.length,
    codes,
    names,
    formattedList: formatLocalizedList(names, locale),
  };
}

export function getDefaultCustomerGovernorate(
  addresses: UserAddress[] | undefined,
  country: CountryCode,
): string | undefined {
  if (!Array.isArray(addresses) || addresses.length === 0) return undefined;
  const effective = orderableCountry(country);
  const matching = addresses.filter((a) => orderableCountry(a.country) === effective && a.city.trim().length > 0);
  if (matching.length === 0) return undefined;
  const preferred = matching.find((a) => a.isDefault) ?? matching[0];
  return preferred.city.trim() || undefined;
}

export function resolveDeliveryPromise(params: {
  country: CountryCode;
  governorateOrCity?: string;
  settings?: Pick<PlatformSettings, 'iraqDeliveryZones'> | null;
  locale?: LocaleCode;
}): DeliveryPromise {
  const locale: LocaleCode = params.locale ?? 'en';
  const effectiveCountry = orderableCountry(params.country);
  const countryCfg = getCountryConfig(effectiveCountry);
  const countryName = localizeCountryName(effectiveCountry, locale);
  const zone = resolveIraqDeliveryZone(
    effectiveCountry,
    params.governorateOrCity,
    params.settings?.iraqDeliveryZones,
  );
  const governorateLabel =
    effectiveCountry === 'IQ' && zone.governorate
      ? getIraqGovernorateLabel(zone.governorate, locale)
      : null;
  const trimmedCity = params.governorateOrCity?.trim() || '';
  const destinationLabel = governorateLabel
    ? `${governorateLabel}, ${countryName}`
    : effectiveCountry !== 'IQ' && trimmedCity
      ? `${trimmedCity}, ${countryName}`
      : countryName;

  const rawEstimate = zone.estimatedDelivery ?? countryCfg.shippingDays;
  const estimate = localizeShippingDays(rawEstimate, locale);

  return {
    effectiveCountry,
    countryName,
    governorateLabel,
    destinationLabel,
    rawEstimate,
    estimate,
    estimateWithDestination: `${estimate} · ${destinationLabel}`,
    isZoneSpecific: Boolean(zone.estimatedDelivery),
    codCountries: getDeliverableCountries(locale),
  };
}
