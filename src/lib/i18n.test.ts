import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STORE_COUNTRY,
  DEFAULT_STORE_CURRENCY,
  getLocaleDir,
  getTranslations,
  LOCALE_OPTIONS,
  resolveStoreCountry,
  resolveStoreCurrency,
} from './i18n.ts';
import { DEFAULT_PLATFORM_SETTINGS, hydrateStore } from '../../server/marketplaceStore.ts';
import {
  localizeCategory,
  localizeColorName,
  localizeGarmentCategoryLabel,
  localizeGarmentLabel,
  localizeOrderStatus,
  localizeProductSubtitle,
  localizeProductTitle,
  localizeSideLabel,
} from './catalogLocalization.ts';
import { getIraqGovernorateLabel, IRAQ_GOVERNORATES } from './deliveryZones.ts';
import { buildKidsCatalog, MARKETPLACE_CATEGORIES, ORDER_STATUS_LABELS } from './marketplace.ts';
import { GARMENT_CATALOG, type DesignSide, type GarmentCategory } from '../types/studio.ts';
import type { LocaleCode, MarketplaceOrderStatus } from '../types/marketplace.ts';

describe('Arabic and Sorani Kurdish localization', () => {
  it('supports en (LTR), ar (RTL), and ckb (RTL) locales', () => {
    assert.deepEqual(
      LOCALE_OPTIONS.map((o) => o.code),
      ['en', 'ar', 'ckb'],
    );
    assert.equal(getLocaleDir('en'), 'ltr');
    assert.equal(getLocaleDir('ar'), 'rtl');
    assert.equal(getLocaleDir('ckb'), 'rtl');
  });

  it('has complete non-empty UI translation dictionaries with 100% key parity across en, ar, ckb', () => {
    const en = getTranslations('en');
    const ar = getTranslations('ar');
    const ckb = getTranslations('ckb');

    const enKeys = Object.keys(en).sort();
    assert.deepEqual(Object.keys(ar).sort(), enKeys);
    assert.deepEqual(Object.keys(ckb).sort(), enKeys);

    for (const key of enKeys as Array<keyof typeof en>) {
      assert.ok(en[key].trim().length > 0, `Empty en translation for ${key}`);
      assert.ok(ar[key].trim().length > 0, `Empty ar translation for ${key}`);
      assert.ok(ckb[key].trim().length > 0, `Empty ckb translation for ${key}`);
    }
  });

  it('localizes all 65 studio garments into Arabic and Sorani Kurdish', () => {
    assert.equal(GARMENT_CATALOG.length, 65);
    for (const garment of GARMENT_CATALOG) {
      const arLabel = localizeGarmentLabel(garment.id, 'ar');
      const ckbLabel = localizeGarmentLabel(garment.id, 'ckb');
      assert.ok(arLabel.trim().length > 0, `Missing Arabic label for ${garment.id}`);
      assert.ok(ckbLabel.trim().length > 0, `Missing Sorani Kurdish label for ${garment.id}`);
      assert.notEqual(arLabel, garment.label, `Arabic label fell back to English for ${garment.id}`);
      assert.notEqual(ckbLabel, garment.label, `Kurdish label fell back to English for ${garment.id}`);
    }
  });

  it('localizes all built-in kids products and safely falls back for custom imported products', () => {
    const kids = buildKidsCatalog();
    assert.ok(kids.length >= 10);
    for (const item of kids) {
      const arTitle = localizeProductTitle(item, 'ar');
      const ckbTitle = localizeProductTitle(item, 'ckb');
      const arSub = localizeProductSubtitle(item, 'ar');
      const ckbSub = localizeProductSubtitle(item, 'ckb');
      assert.notEqual(arTitle, item.title, `Missing Arabic title for ${item.id}`);
      assert.notEqual(ckbTitle, item.title, `Missing Kurdish title for ${item.id}`);
      assert.notEqual(arSub, item.subtitle, `Missing Arabic subtitle for ${item.id}`);
      assert.notEqual(ckbSub, item.subtitle, `Missing Kurdish subtitle for ${item.id}`);
    }

    const customProduct = {
      id: 'prod_custom_imported_1',
      title: 'Limited Baghdad Drop Jacket',
      subtitle: 'Custom store listing',
      isCustomizable: false,
    };
    assert.equal(localizeProductTitle(customProduct, 'ar'), customProduct.title);
    assert.equal(localizeProductTitle(customProduct, 'ckb'), customProduct.title);
    assert.equal(localizeProductSubtitle(customProduct, 'ar'), customProduct.subtitle);
  });

  it('localizes all 16 categories, 9 order statuses, studio categories, print sides, colors, and 18 Iraqi governorates', () => {
    for (const cat of MARKETPLACE_CATEGORIES) {
      for (const locale of ['ar', 'ckb'] as LocaleCode[]) {
        const loc = localizeCategory(cat, locale);
        assert.ok(loc.label.trim().length > 0);
        assert.ok(loc.shortLabel.trim().length > 0);
        assert.ok(loc.description.trim().length > 0);
        assert.notEqual(loc.label, cat.label);
      }
    }

    for (const status of Object.keys(ORDER_STATUS_LABELS) as MarketplaceOrderStatus[]) {
      assert.notEqual(localizeOrderStatus(status, 'ar'), ORDER_STATUS_LABELS[status]);
      assert.notEqual(localizeOrderStatus(status, 'ckb'), ORDER_STATUS_LABELS[status]);
    }

    const garmentCats: GarmentCategory[] = [
      'all',
      'tops',
      'outerwear',
      'bottoms',
      'sportswear',
      'accessories',
      'sleepwear',
      'dresses',
    ];
    for (const c of garmentCats) {
      assert.ok(localizeGarmentCategoryLabel(c, 'ar').trim().length > 0);
      assert.ok(localizeGarmentCategoryLabel(c, 'ckb').trim().length > 0);
    }

    const sides: DesignSide[] = ['front', 'back', 'left_sleeve', 'right_sleeve'];
    for (const s of sides) {
      assert.ok(localizeSideLabel(s, 'ar').trim().length > 0);
      assert.ok(localizeSideLabel(s, 'ckb').trim().length > 0);
    }

    assert.equal(localizeColorName('Black', 'ar'), 'أسود');
    assert.equal(localizeColorName('Black', 'ckb'), 'ڕەش');
    assert.equal(localizeColorName('Emerald', 'ar'), 'Emerald');

    assert.equal(IRAQ_GOVERNORATES.length, 18);
    for (const gov of IRAQ_GOVERNORATES) {
      assert.ok(getIraqGovernorateLabel(gov, 'en').trim().length > 0);
      assert.ok(getIraqGovernorateLabel(gov, 'ar').trim().length > 0);
      assert.ok(getIraqGovernorateLabel(gov, 'ckb').trim().length > 0);
    }
  });

  it('defaults store country to IQ and currency to IQD while supporting configurable overrides and legacy stores', () => {
    assert.equal(DEFAULT_STORE_COUNTRY, 'IQ');
    assert.equal(DEFAULT_STORE_CURRENCY, 'IQD');
    assert.equal(DEFAULT_PLATFORM_SETTINGS.defaultCountry, 'IQ');
    assert.equal(DEFAULT_PLATFORM_SETTINGS.defaultCurrency, 'IQD');

    assert.equal(resolveStoreCountry(undefined), 'IQ');
    assert.equal(resolveStoreCountry('invalid'), 'IQ');
    assert.equal(resolveStoreCountry('us'), 'US');
    assert.equal(resolveStoreCountry('AE'), 'AE');

    assert.equal(resolveStoreCurrency(undefined), 'IQD');
    assert.equal(resolveStoreCurrency('EUR'), 'IQD');
    assert.equal(resolveStoreCurrency('usd'), 'USD');
    assert.equal(resolveStoreCurrency('IQD'), 'IQD');

    // Legacy saved settings without defaultCountry/defaultCurrency must hydrate cleanly to IQ / IQD
    const legacyStore = hydrateStore({
      settings: {
        globalShippingUsd: 9,
        freeShippingThresholdUsd: 120,
        codEnabledCountries: ['IQ'],
        onlinePaymentsMode: 'unconfigured_sandbox',
        maintenanceBanner: '',
        taxRatePercent: 0,
      },
    });
    assert.equal(legacyStore.settings.defaultCountry, 'IQ');
    assert.equal(legacyStore.settings.defaultCurrency, 'IQD');

    // Explicitly configured store defaults must be preserved on hydration
    const customStore = hydrateStore({
      settings: {
        ...DEFAULT_PLATFORM_SETTINGS,
        defaultCountry: 'AE',
        defaultCurrency: 'USD',
      },
    });
    assert.equal(customStore.settings.defaultCountry, 'AE');
    assert.equal(customStore.settings.defaultCurrency, 'USD');
  });
});
