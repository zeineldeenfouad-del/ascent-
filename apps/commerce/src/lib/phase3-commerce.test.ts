import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { calculateCustomizedOrderMinor } from '@ascent/pricing';
import {
  ASCENT_CATEGORIES,
  ASCENT_COLLECTIONS,
  ASCENT_REGIONS,
  CANONICAL_PRODUCTS,
  findCanonicalVariant,
  priceProductForRegion,
} from './catalog-definition.ts';
import {
  IRAQ_GOVERNORATES,
  findIraqGovernorate,
  validateCustomerAddress,
} from './iraq-address.ts';
import {
  canAccessOwnedRecord,
  isValidUuid,
  safeTokenEquals,
  sanitizeGuestToken,
} from './auth-context.ts';
import {
  buildImmutableOrderDesignSnapshot,
  evaluateInventoryAvailability,
  generateOrderNumber,
  sanitizeAssetKey,
  toPricedLayers,
  validateDesignLayers,
  type DesignLayerRecord,
} from './commerce-domain.ts';

test('P3-03/04/10/11: canonical catalog covers all 9 garments, unique SKUs, 4 categories, 3 collections, and USD/IQD regions', () => {
  assert.equal(CANONICAL_PRODUCTS.length, 9);
  assert.equal(ASCENT_CATEGORIES.length, 4);
  assert.equal(ASCENT_COLLECTIONS.length, 3);
  assert.deepEqual(
    ASCENT_REGIONS.map((r) => `${r.code}:${r.currencyCode}`),
    ['IQ:IQD', 'INTL:USD'],
  );

  const seenSkus = new Set<string>();
  const seenVariantIds = new Set<string>();

  for (const product of CANONICAL_PRODUCTS) {
    assert.ok(product.title.en && product.title.ar && product.title.ckb);
    assert.ok(product.variants.length >= 2);
    for (const v of product.variants) {
      assert.ok(!seenSkus.has(v.sku), `Duplicate SKU: ${v.sku}`);
      assert.ok(!seenVariantIds.has(v.variantId), `Duplicate variantId: ${v.variantId}`);
      seenSkus.add(v.sku);
      seenVariantIds.add(v.variantId);
    }
  }

  // 6 apparel products * 2 colors * 6 sizes = 72; 3 accessory/headwear * 2 colors * 1 size = 6 => 78 variants total
  assert.equal(seenSkus.size, 78);

  const teeVariant = findCanonicalVariant({ garmentType: 'tshirt', color: 'black', size: 'L' });
  assert.ok(teeVariant);
  assert.equal(teeVariant.variant.sku, 'ASC-TSHIRT-BLK-L');

  const rate = { iqdPerUsd: 1310, iqdRoundingStep: 250 };
  const pricedIqd = priceProductForRegion(teeVariant.product, 'IQD', rate);
  const pricedUsd = priceProductForRegion(teeVariant.product, 'USD', rate);
  assert.equal(pricedUsd.basePriceMinor, 1000);
  assert.equal(pricedIqd.basePriceMinor, 13000); // $10 * 1310 = 13100 -> rounded to 250 step = 13000
});

test('P3-06: Iraq governorates cover all 18 provinces in EN/AR/CKB and validate Iraqi phone numbers', () => {
  assert.equal(IRAQ_GOVERNORATES.length, 18);

  assert.equal(findIraqGovernorate('Baghdad')?.code, 'BGW');
  assert.equal(findIraqGovernorate('بغداد')?.code, 'BGW');
  assert.equal(findIraqGovernorate('هەولێر')?.code, 'EBL');
  assert.equal(findIraqGovernorate('السليمانية')?.code, 'ISU');

  const validIq = validateCustomerAddress({
    recipientName: 'Zaid Al-Mansoor',
    phone: '0770 123 4567',
    countryCode: 'IQ',
    governorate: 'أربيل',
    city: 'Erbil',
    district: 'Empire World',
    streetAddress: 'Tower B, Floor 4',
    isDefault: true,
  });
  assert.equal(validIq.ok, true);
  if (validIq.ok) {
    assert.equal(validIq.address.phoneE164, '+9647701234567');
    assert.equal(validIq.address.governorateCode, 'EBL');
    assert.equal(validIq.address.deliveryUsdCents, 400);
  }

  const invalidGov = validateCustomerAddress({
    recipientName: 'Test User',
    phone: '+9647701234567',
    countryCode: 'IQ',
    governorate: 'NotARealProvince',
    city: 'Nowhere',
    streetAddress: '123 Main St',
  });
  assert.equal(invalidGov.ok, false);

  const invalidPhone = validateCustomerAddress({
    recipientName: 'Test User',
    phone: '12345',
    countryCode: 'IQ',
    governorate: 'Baghdad',
    city: 'Baghdad',
    streetAddress: 'Al-Mansour St 14',
  });
  assert.equal(invalidPhone.ok, false);
});

test('P3-05/07/12: ownership checks isolate customer and guest records safely', () => {
  const validGuest = sanitizeGuestToken('guest_session_token_0123456789');
  assert.equal(validGuest, 'guest_session_token_0123456789');
  assert.equal(sanitizeGuestToken('short'), null);
  assert.equal(sanitizeGuestToken('../bad token!'), null);

  assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isValidUuid('not-a-uuid'), false);
  assert.equal(safeTokenEquals('abc1234567890123', 'abc1234567890123'), true);
  assert.equal(safeTokenEquals('abc1234567890123', 'xyz1234567890123'), false);

  // Customer can access own record
  assert.equal(
    canAccessOwnedRecord(
      { customerId: 'cus_1', guestToken: null },
      { customer_id: 'cus_1', guest_token: null },
    ),
    true,
  );
  // Different customer cannot access another customer's record
  assert.equal(
    canAccessOwnedRecord(
      { customerId: 'cus_2', guestToken: null },
      { customer_id: 'cus_1', guest_token: null },
    ),
    false,
  );
  // Guest token cannot access a record already claimed by a customer
  assert.equal(
    canAccessOwnedRecord(
      { customerId: null, guestToken: validGuest },
      { customer_id: 'cus_1', guest_token: validGuest },
    ),
    false,
  );
  // Guest token can access own unclaimed record
  assert.equal(
    canAccessOwnedRecord(
      { customerId: null, guestToken: validGuest },
      { customer_id: null, guest_token: validGuest },
    ),
    true,
  );
});

test('P3-12: design layer validation enforces garment print zones, bounds, and safe asset keys', () => {
  const validHoodieLayers = validateDesignLayers('hoodie', [
    {
      id: 'layer_front_1',
      kind: 'design',
      side: 'front',
      sizeTier: 'large',
      label: 'Ascent Crest',
      assetKey: 'designs/crest_001.png',
      x: 0.05,
      y: -0.1,
      scale: 1.1,
      rotationDeg: 0,
    },
    {
      id: 'layer_sleeve_1',
      kind: 'custom_name',
      side: 'left_sleeve',
      sizeTier: 'small',
      customText: 'BAGHDAD',
      x: 0,
      y: 0,
      scale: 0.8,
      rotationDeg: 90,
    },
  ]);
  assert.equal(validHoodieLayers.ok, true);

  // Cap does not support sleeve prints
  const invalidCapSleeve = validateDesignLayers('cap', [
    {
      id: 'layer_1',
      kind: 'design',
      side: 'left_sleeve',
      sizeTier: 'small',
      assetKey: 'designs/crest_001.png',
      x: 0,
      y: 0,
      scale: 1,
      rotationDeg: 0,
    },
  ]);
  assert.equal(invalidCapSleeve.ok, false);

  // Path traversal and javascript: URI must be rejected
  assert.equal(sanitizeAssetKey('../../etc/passwd'), null);
  assert.equal(sanitizeAssetKey('javascript:alert(1)'), null);
  const unsafeLayer = validateDesignLayers('tshirt', [
    {
      id: 'layer_bad',
      kind: 'design',
      side: 'front',
      sizeTier: 'medium',
      assetKey: '../secrets.env',
      x: 0,
      y: 0,
      scale: 1,
      rotationDeg: 0,
    },
  ]);
  assert.equal(unsafeLayer.ok, false);
});

test('P3-08 & P3-13: immutable order design snapshot freezes layers and pricing independently of future edits', () => {
  const sourceLayers: DesignLayerRecord[] = [
    {
      id: 'l_front',
      kind: 'design',
      side: 'front',
      sizeTier: 'large',
      label: 'Minimal Crest',
      assetKey: 'designs/minimal_crest.png',
      x: 0,
      y: 0.1,
      scale: 1.0,
      rotationDeg: 0,
    },
  ];

  const priced = calculateCustomizedOrderMinor({
    currency: 'IQD',
    exchangeRate: { iqdPerUsd: 1310, iqdRoundingStep: 250 },
    deliveryFeeMinor: 4000,
    lines: [
      {
        lineId: 'ci_1',
        productId: 'prod_ascent_hoodie',
        variantId: 'var_hoodie_black_m',
        basePriceUsdCents: 2500,
        quantity: 2,
        layers: toPricedLayers(sourceLayers),
      },
    ],
  });

  const snapshot = buildImmutableOrderDesignSnapshot({
    garmentTemplateId: 'tpl_hoodie_v1',
    templateVersion: 1,
    productId: 'prod_ascent_hoodie',
    variantId: 'var_hoodie_black_m',
    sku: 'ASC-HOODIE-BLK-M',
    garmentType: 'hoodie',
    color: 'black',
    size: 'M',
    layers: sourceLayers,
    pricedLine: priced.items[0]!,
    exchangeRateId: 1,
    exchangeRateIqdPerUsd: 1310,
    previewImageKey: 'previews/hoodie_custom_01.png',
  });

  // Mutate original draft layers after checkout — snapshot must remain untouched
  sourceLayers[0]!.label = 'EDITED LATER';
  sourceLayers.push({
    id: 'l_back',
    kind: 'text',
    side: 'back',
    sizeTier: 'small',
    label: 'Added later',
    customText: 'NEW',
    x: 0,
    y: 0,
    scale: 1,
    rotationDeg: 0,
  });

  assert.equal(snapshot.layersSnapshot.length, 1);
  assert.equal(snapshot.layersSnapshot[0]!.label, 'Minimal Crest');
  assert.equal(snapshot.pricingSnapshot.baseUnitUsdCents, 2500);
  assert.equal(snapshot.pricingSnapshot.customizationUnitUsdCents, 600);
  assert.equal(snapshot.currencyCode, 'IQD');
  assert.match(generateOrderNumber(), /^ASC-\d{8}-[A-F0-9]{6}$/);
});

test('P3-09: inventory availability enforces stocked - reserved and honors backorder flag', () => {
  const normalStock = {
    sku: 'ASC-TSHIRT-BLK-M',
    stocked_quantity: 10,
    reserved_quantity: 3,
    low_stock_threshold: 5,
    allow_backorder: false,
  };
  assert.equal(evaluateInventoryAvailability(normalStock, 7).ok, true);
  assert.equal(evaluateInventoryAvailability(normalStock, 8).ok, false);

  const backorderStock = { ...normalStock, allow_backorder: true };
  assert.equal(evaluateInventoryAvailability(backorderStock, 25).ok, true);
  assert.equal(evaluateInventoryAvailability(normalStock, 0).ok, false);
});

test('P3-02/14/15: SQL migrations enforce RLS on all tables, immutable snapshot trigger, and guarded restore script', () => {
  const dbDir = path.resolve(import.meta.dirname, '../../../../infrastructure/database');
  const sql001 = fs.readFileSync(path.join(dbDir, '001_ascent_phase1_schema.sql'), 'utf8');
  const sql002 = fs.readFileSync(path.join(dbDir, '002_ascent_phase3_commerce_schema.sql'), 'utf8');
  const combinedSql = `${sql001}\n${sql002}`;

  const createdTables = [...combinedSql.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-z0-9_]+)/gi)].map(
    (m) => m[1]!,
  );
  assert.ok(createdTables.length >= 12, `Expected >= 12 Ascent tables, got ${createdTables.length}`);

  for (const table of createdTables) {
    const rlsPattern = new RegExp(`ALTER TABLE\\s+${table}\\s+ENABLE ROW LEVEL SECURITY`, 'i');
    assert.match(combinedSql, rlsPattern, `Missing RLS statement for table ${table}`);
  }

  assert.match(sql002, /trg_ascent_snapshot_immutable/i);
  assert.match(sql002, /uq_ascent_carts_one_active_customer/i);
  assert.match(sql002, /uq_ascent_customer_default_address/i);

  const backupSh = fs.readFileSync(path.join(dbDir, 'backup-db.sh'), 'utf8');
  const restoreSh = fs.readFileSync(path.join(dbDir, 'restore-db.sh'), 'utf8');
  assert.match(backupSh, /pg_dump/);
  assert.match(restoreSh, /--confirm-restore/);
  assert.match(restoreSh, /pg_restore/);
});
