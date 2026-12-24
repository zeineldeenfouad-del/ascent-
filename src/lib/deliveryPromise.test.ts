import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getDefaultCustomerGovernorate,
  getDeliverableCountries,
  resolveDeliveryPromise,
} from './deliveryPromise.ts';
import { COD_COUNTRIES, formatI18nTemplate, getTranslations } from './i18n.ts';
import type { PlatformSettings, UserAddress } from '../types/marketplace.ts';

describe('unified delivery promise (UX 1.10)', () => {
  it('builds deliverable country list and count strictly from COD_COUNTRIES in EN, AR, and CKB', () => {
    for (const locale of ['en', 'ar', 'ckb'] as const) {
      const info = getDeliverableCountries(locale);
      assert.equal(info.count, COD_COUNTRIES.length);
      assert.deepEqual(
        info.codes,
        COD_COUNTRIES.map((c) => c.code),
      );
      assert.equal(info.names.length, COD_COUNTRIES.length);
      assert.ok(info.formattedList.length > 0);
      assert.ok(!info.formattedList.includes('10+'));
      for (const name of info.names) {
        assert.ok(info.formattedList.includes(name));
      }
    }
  });

  it('produces identical estimates for Iraq default, configured Iraqi governorate, and other COD countries', () => {
    const settings: Pick<PlatformSettings, 'iraqDeliveryZones'> = {
      iraqDeliveryZones: [
        { id: 'erbil', feeUsd: 4, estimatedDelivery: '1–2 business days' },
        { id: 'basra', feeUsd: 6, estimatedDelivery: '' },
      ],
    };

    // Default Iraq destination (no governorate selected yet)
    const iqDefault = resolveDeliveryPromise({ country: 'IQ', settings, locale: 'en' });
    assert.equal(iqDefault.effectiveCountry, 'IQ');
    assert.equal(iqDefault.estimate, '2–4 business days');
    assert.equal(iqDefault.destinationLabel, 'Iraq');
    assert.equal(iqDefault.isZoneSpecific, false);

    // Configured Iraqi governorate with explicit owner ETA overrides country default everywhere
    const erbilEn = resolveDeliveryPromise({
      country: 'IQ',
      governorateOrCity: 'Erbil',
      settings,
      locale: 'en',
    });
    assert.equal(erbilEn.estimate, '1–2 business days');
    assert.equal(erbilEn.destinationLabel, 'Erbil, Iraq');
    assert.equal(erbilEn.isZoneSpecific, true);

    const erbilAr = resolveDeliveryPromise({
      country: 'IQ',
      governorateOrCity: 'Erbil',
      settings,
      locale: 'ar',
    });
    assert.notEqual(erbilAr.estimate, '1–2 business days');
    assert.ok(erbilAr.destinationLabel.includes('أربيل'));
    assert.ok(erbilAr.destinationLabel.includes('العراق'));

    const erbilCkb = resolveDeliveryPromise({
      country: 'IQ',
      governorateOrCity: 'Erbil',
      settings,
      locale: 'ckb',
    });
    assert.notEqual(erbilCkb.estimate, '1–2 business days');
    assert.ok(erbilCkb.destinationLabel.includes('هەولێر'));
    assert.ok(erbilCkb.destinationLabel.includes('عێراق'));

    // Governorate without custom ETA falls back cleanly to Iraq's configured shippingDays (never invented)
    const basra = resolveDeliveryPromise({
      country: 'IQ',
      governorateOrCity: 'Basra',
      settings,
      locale: 'en',
    });
    assert.equal(basra.estimate, '2–4 business days');
    assert.equal(basra.destinationLabel, 'Basra, Iraq');
    assert.equal(basra.isZoneSpecific, false);

    // Other COD countries reflect their own configured estimate
    const sa = resolveDeliveryPromise({ country: 'SA', settings, locale: 'en' });
    assert.equal(sa.effectiveCountry, 'SA');
    assert.equal(sa.estimate, '3–5 business days');

    const tr = resolveDeliveryPromise({ country: 'TR', settings, locale: 'en' });
    assert.equal(tr.effectiveCountry, 'TR');
    assert.equal(tr.estimate, '4–6 business days');

    // Non-COD browsing countries resolve to orderable fallback (Iraq) consistently across every page
    const usFallback = resolveDeliveryPromise({ country: 'US', settings, locale: 'en' });
    assert.equal(usFallback.effectiveCountry, 'IQ');
    assert.equal(usFallback.estimate, iqDefault.estimate);
  });

  it('extracts default saved governorate matching the active country and renders consistent Home and Help copy', () => {
    const addresses: UserAddress[] = [
      {
        id: 'addr_1',
        label: 'Office',
        recipientName: 'Sara',
        phone: '+9647501234567',
        street: '100m St',
        city: 'Baghdad',
        stateOrRegion: 'Baghdad',
        postalCode: '10001',
        country: 'IQ',
        isDefault: false,
      },
      {
        id: 'addr_2',
        label: 'Home',
        recipientName: 'Sara',
        phone: '+9647501234567',
        street: 'Empire World',
        city: 'Erbil',
        stateOrRegion: 'Erbil',
        postalCode: '44001',
        country: 'IQ',
        isDefault: true,
      },
    ];
    assert.equal(getDefaultCustomerGovernorate(addresses, 'IQ'), 'Erbil');
    assert.equal(getDefaultCustomerGovernorate(addresses, 'AE'), undefined);

    const promise = resolveDeliveryPromise({
      country: 'IQ',
      governorateOrCity: getDefaultCustomerGovernorate(addresses, 'IQ'),
      settings: { iraqDeliveryZones: [{ id: 'erbil', feeUsd: null, estimatedDelivery: '1–2 business days' }] },
      locale: 'en',
    });
    const t = getTranslations('en');
    const homeDesc = formatI18nTemplate(t.homeDeliveryPromiseDesc, {
      estimate: promise.estimate,
      destination: promise.destinationLabel,
      countries: promise.codCountries.formattedList,
    });
    const helpDesc = formatI18nTemplate(t.helpDeliveryFaqAnswer, {
      estimate: promise.estimate,
      destination: promise.destinationLabel,
    });
    assert.ok(homeDesc.includes('1–2 business days'));
    assert.ok(homeDesc.includes('Erbil, Iraq'));
    assert.ok(helpDesc.includes('1–2 business days'));
    assert.ok(helpDesc.includes('Erbil, Iraq'));
  });
});
