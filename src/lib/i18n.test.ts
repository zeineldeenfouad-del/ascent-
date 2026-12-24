import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COUNTRIES,
  DEFAULT_STORE_COUNTRY,
  DEFAULT_STORE_CURRENCY,
  formatI18nTemplate,
  getLocaleDir,
  getTranslations,
  LOCALE_OPTIONS,
  localizeCountryName,
  localizeCountryRegion,
  localizeCurrencyLabel,
  localizeShippingDays,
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
  localizeReturnPolicy,
  localizeSideLabel,
  localizeSpecKey,
  localizeSpecValue,
  localizeSubcategory,
  localizeTicketStatus,
} from './catalogLocalization.ts';
import { localizeProductSpecValue } from './specLocalization.ts';
import {
  DEFAULT_STORE_EVENTS,
  localizeDealLabel,
  localizeEventBadge,
  localizeEventName,
} from './events.ts';
import { getIraqGovernorateLabel, IRAQ_GOVERNORATES } from './deliveryZones.ts';
import {
  buildFullMarketplaceCatalog,
  buildKidsCatalog,
  MARKETPLACE_CATEGORIES,
  ORDER_STATUS_LABELS,
} from './marketplace.ts';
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

  it('localizes every real built-in ascent_* studio garment in Arabic and Kurdish while keeping Admin-edited names (UX 1.8)', () => {
    const catalog = buildFullMarketplaceCatalog();
    const studioItems = catalog.filter((p) => p.id.startsWith('ascent_'));
    assert.equal(studioItems.length, 65);

    for (const item of studioItems) {
      const arTitle = localizeProductTitle(item, 'ar');
      const ckbTitle = localizeProductTitle(item, 'ckb');
      const arSub = localizeProductSubtitle(item, 'ar');
      const ckbSub = localizeProductSubtitle(item, 'ckb');
      assert.notEqual(arTitle, item.title, `Arabic title fell back to English for ${item.id}`);
      assert.notEqual(ckbTitle, item.title, `Kurdish title fell back to English for ${item.id}`);
      assert.notEqual(arSub, item.subtitle, `Arabic subtitle fell back to English for ${item.id}`);
      assert.notEqual(ckbSub, item.subtitle, `Kurdish subtitle fell back to English for ${item.id}`);
    }

    // Owner-edited titles/subtitles saved in Admin must be preserved untouched
    const edited = {
      ...studioItems[0],
      title: 'Erbil Signature Edition Tee',
      subtitle: 'Hand-numbered collector drop',
    };
    assert.equal(localizeProductTitle(edited, 'ar'), 'Erbil Signature Edition Tee');
    assert.equal(localizeProductTitle(edited, 'ckb'), 'Erbil Signature Edition Tee');
    assert.equal(localizeProductSubtitle(edited, 'ar'), 'Hand-numbered collector drop');
    assert.equal(localizeProductSubtitle(edited, 'ckb'), 'Hand-numbered collector drop');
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

  it('localizes seasonal events, deal labels, countries, shipping days, subcategories, specs, and multi-word colors (UX 1.9)', () => {
    assert.ok(DEFAULT_STORE_EVENTS.length >= 20);
    for (const ev of DEFAULT_STORE_EVENTS) {
      for (const locale of ['ar', 'ckb'] as LocaleCode[]) {
        const name = localizeEventName(ev, locale);
        const badge = localizeEventBadge(ev, locale);
        assert.ok(name.trim().length > 0, `Missing ${locale} event name for ${ev.id}`);
        assert.ok(badge.trim().length > 0, `Missing ${locale} event badge for ${ev.id}`);
        assert.ok(!/[A-Za-z]/.test(name), `Event name still contains English for ${ev.id} (${locale}): ${name}`);
        assert.ok(!/[A-Za-z]/.test(badge), `Event badge still contains English for ${ev.id} (${locale}): ${badge}`);
      }
    }

    // Preserve owner-edited custom event names and badges
    const editedEvent = {
      id: 'christmas',
      name: 'Baghdad Winter Special',
      promoBadge: 'BAGHDAD DROP',
    };
    assert.equal(localizeEventName(editedEvent, 'ar'), 'Baghdad Winter Special');
    assert.equal(localizeEventBadge(editedEvent, 'ckb'), 'BAGHDAD DROP');

    // Deal labels (including seasonal discount banners and card badges)
    assert.notEqual(localizeDealLabel('Christmas −25%', 'ar'), 'Christmas −25%');
    assert.notEqual(localizeDealLabel('Christmas −25%', 'ckb'), 'Christmas −25%');
    assert.notEqual(localizeDealLabel('25% OFF · Christmas', 'ar'), '25% OFF · Christmas');
    assert.notEqual(localizeDealLabel('20% OFF', 'ar'), '20% OFF');
    assert.notEqual(localizeDealLabel('20% OFF', 'ckb'), '20% OFF');

    // Countries, regions, currency labels, and shipping day phrases
    assert.equal(COUNTRIES.length, 10);
    for (const c of COUNTRIES) {
      for (const locale of ['ar', 'ckb'] as LocaleCode[]) {
        assert.notEqual(localizeCountryName(c.code, locale), c.name);
        assert.notEqual(localizeCountryRegion(c.code, locale), c.region);
        assert.notEqual(localizeShippingDays(c.shippingDays, locale), c.shippingDays);
      }
    }
    assert.notEqual(localizeCurrencyLabel('IQD', 'ar'), 'IQD (د.ع)');
    assert.notEqual(localizeCurrencyLabel('USD', 'ckb'), 'USD ($)');

    // Multi-word and slash-separated colors
    assert.notEqual(localizeColorName('Obsidian Black', 'ar'), 'Obsidian Black');
    assert.notEqual(localizeColorName('Obsidian Black', 'ckb'), 'Obsidian Black');
    assert.notEqual(
      localizeColorName('Midnight Navy / Electric Blue', 'ar'),
      'Midnight Navy / Electric Blue',
    );
    assert.notEqual(
      localizeColorName('Midnight Navy / Electric Blue', 'ckb'),
      'Midnight Navy / Electric Blue',
    );
    assert.equal(localizeColorName('Emerald', 'ar'), 'Emerald');

    // Subcategories, specs, return policies, ticket statuses, and template formatting
    for (const cat of MARKETPLACE_CATEGORIES) {
      for (const sub of cat.subcategories) {
        assert.notEqual(localizeSubcategory(sub, 'ar'), sub, `Missing AR subcategory: ${sub}`);
        assert.notEqual(localizeSubcategory(sub, 'ckb'), sub, `Missing CKB subcategory: ${sub}`);
      }
    }
    const fullCatalog = buildFullMarketplaceCatalog();
    const specKeys = new Set<string>();
    for (const prod of fullCatalog) {
      for (const k of Object.keys(prod.specs || {})) specKeys.add(k);
    }
    assert.ok(specKeys.size >= 15);
    for (const k of specKeys) {
      assert.notEqual(localizeSpecKey(k, 'ar'), k, `Missing AR spec key: ${k}`);
      assert.notEqual(localizeSpecKey(k, 'ckb'), k, `Missing CKB spec key: ${k}`);
    }
    const returnPolicies = new Set(fullCatalog.map((p) => p.returnPolicy));
    assert.ok(returnPolicies.size >= 2);
    for (const rp of returnPolicies) {
      assert.notEqual(localizeReturnPolicy(rp, 'ar'), rp, `Missing AR returnPolicy: ${rp}`);
      assert.notEqual(localizeReturnPolicy(rp, 'ckb'), rp, `Missing CKB returnPolicy: ${rp}`);
    }
    assert.notEqual(localizeTicketStatus('open', 'ar'), 'open');
    assert.notEqual(localizeTicketStatus('resolved', 'ckb'), 'resolved');
    assert.equal(
      formatI18nTemplate(getTranslations('en').offAllItems, { n: 25 }),
      '25% OFF ALL ITEMS',
    );
  });

  it('localizes every product Materials, Construction, Material, Fit, and spec value in Arabic and Sorani Kurdish (UX 1.9)', () => {
    const fullCatalog = buildFullMarketplaceCatalog();
    assert.equal(fullCatalog.length, 75);

    for (const prod of fullCatalog) {
      for (const locale of ['ar', 'ckb'] as LocaleCode[]) {
        const mat = localizeProductSpecValue(prod.materials, locale);
        assert.notEqual(
          mat,
          prod.materials,
          `Missing ${locale} Materials translation for ${prod.id}: ${prod.materials}`,
        );
        for (const [k, v] of Object.entries(prod.specs || {})) {
          if (k.toLowerCase() === 'sizes') continue;
          const base = localizeSpecValue(k, v, locale);
          const loc = base === v ? localizeProductSpecValue(v, locale) : base;
          assert.notEqual(
            loc,
            v,
            `Missing ${locale} spec translation for ${prod.id} [${k}]: ${v}`,
          );
        }
      }
    }

    // Custom / Admin-edited spec strings safely fall back without breaking
    assert.equal(
      localizeProductSpecValue('Custom Local Cotton Weave', 'ar'),
      'Custom Local Cotton Weave',
    );
    assert.equal(
      localizeProductSpecValue('Limited Bespoke Drape', 'ckb'),
      'Limited Bespoke Drape',
    );
  });
});

