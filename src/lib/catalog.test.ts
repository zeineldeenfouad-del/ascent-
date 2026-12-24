import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPAREL_SIZES,
  GARMENT_CATALOG,
  VALID_GARMENT_TYPES,
  formatSideLabel,
  getGarmentMeta,
  getPrintableSidesForGarment,
  getValidSizeForGarment,
  isJerseyOnlyGarment,
  isWearableGarment,
  sanitizeLayersForGarment,
  GARMENT_COLOR_PRESETS,
  SIZE_MEASUREMENTS,
  getToneLabel,
  resolveEditionForToneHex,
} from '../types/studio.ts';
import {
  PROMO_CODES,
  applyPromoDiscount,
  calculateGarmentCustomizationPrice,
  getGarmentBasePrice,
  validateAndRecomputeCartOrder,
} from './pricing.ts';

const BANNED_NON_CLOTH_IDS = [
  'lighter',
  'phone',
  'mug',
  'coffee_cup',
  'glass_tumbler',
  'iced_glass',
  'thermo_cup',
  'wine_glass',
  'purse',
  'tote',
];

test('clothes-only catalog exposes strictly 45 garments across 5 apparel categories', () => {
  assert.equal(GARMENT_CATALOG.length, 45);
  assert.equal(VALID_GARMENT_TYPES.length, 45);

  const catalogIds = GARMENT_CATALOG.map((item) => item.id);
  assert.deepEqual(new Set(catalogIds), new Set(VALID_GARMENT_TYPES));
  for (const required of [
    'tank_top',
    'football_jersey',
    'basketball_jersey',
    'denim_jacket',
    'leather_jacket',
    'bomber_jacket',
    'backpack',
    'gym_bag',
    'sports_tracksuit',
  ]) {
    assert.equal(catalogIds.includes(required as never), true, `Missing ${required}`);
  }

  for (const removed of [
    'pajama_set',
    'sleep_shirt',
    'bathrobe',
    'underwear',
    'boxers',
    'overcoat',
    'raincoat',
    'dress',
    'cardigan',
    'sweater',
    'scarf',
    'gloves',
    'socks',
    'leggings',
    'sports_leggings',
    'baseball_cap',
    'bucket_hat',
    'beanie',
    'soccer_jersey',
    'sports_shorts',
  ]) {
    assert.equal(
      catalogIds.includes(removed as never),
      false,
      `Expected discontinued item "${removed}" to be removed`,
    );
  }

  for (const banned of BANNED_NON_CLOTH_IDS) {
    assert.equal(
      catalogIds.includes(banned as never),
      false,
      `Expected banned non-cloth item "${banned}" to be removed`,
    );
  }

  const categoryCounts = GARMENT_CATALOG.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] = (acc[item.category] ?? 0) + 1;
    return acc;
  }, {});

  assert.deepEqual(categoryCounts, {
    tops: 14,
    outerwear: 9,
    bottoms: 13,
    sportswear: 7,
    accessories: 2,
  });
});

test('every cloth item has rich description, fit guide, fabric spec, and wearable sizing', () => {
  for (const item of GARMENT_CATALOG) {
    assert.ok(item.description.trim().length >= 40, `${item.id} needs a rich description`);
    assert.ok(item.fitGuide.trim().length >= 15, `${item.id} needs a fit guide`);
    assert.ok(item.fabricSpec.trim().length >= 10, `${item.id} needs a fabric spec`);
    assert.equal(isWearableGarment(item.id), true);
    assert.deepEqual(item.availableSizes, APPAREL_SIZES);
    assert.ok(getGarmentMeta(item.id).id === item.id);
    assert.equal(getValidSizeForGarment(item.id, 'L'), 'L');
    assert.equal(getGarmentBasePrice(item.id), item.price);
  }
});

test('printable zones and pricing calculations work accurately for tops and bottoms', () => {
  assert.deepEqual(getPrintableSidesForGarment('tshirt'), [
    'front',
    'back',
    'left_sleeve',
    'right_sleeve',
  ]);
  assert.deepEqual(getPrintableSidesForGarment('tank_top'), ['front', 'back']);
  assert.deepEqual(getPrintableSidesForGarment('hoodie'), [
    'front',
    'back',
    'left_sleeve',
    'right_sleeve',
  ]);
  assert.deepEqual(getPrintableSidesForGarment('jeans'), ['front', 'back']);
  assert.equal(formatSideLabel('front'), 'Front');
  assert.equal(formatSideLabel('left_sleeve'), 'Left Sleeve');

  const pricing = calculateGarmentCustomizationPrice({
    garment: 'hoodie',
    color: 'black',
    size: 'L',
    layers: [
      {
        id: 'l1',
        designId: '001',
        side: 'front',
        kind: 'design',
        sizeTier: 'medium',
        x: 0,
        y: 0,
        scale: 0.85,
        rotation: 0,
      },
      {
        id: 'l2',
        designId: 'custom_name_1',
        side: 'back',
        kind: 'custom_name',
        sizeTier: 'large',
        customText: 'ASCENT',
        x: 0,
        y: 0,
        scale: 1.24,
        rotation: 0,
      },
    ],
  });

  assert.equal(pricing.basePrice, 25);
  assert.equal(pricing.designsTotal, 4);
  assert.equal(pricing.namesTotal, 8);
  assert.equal(pricing.unitPrice, 37);

  const checkout = validateAndRecomputeCartOrder([
    {
      id: 'item_1',
      quantity: 2,
      garment: 'hoodie',
      color: 'black',
      size: 'L',
      layers: [
        {
          id: 'l1',
          designId: '001',
          side: 'front',
          kind: 'design',
          sizeTier: 'medium',
          x: 0,
          y: 0,
          scale: 0.85,
          rotation: 0,
        },
      ],
    },
  ]);

  assert.equal(checkout.itemsCount, 2);
  assert.equal(checkout.basePriceTotal, 50);
  assert.equal(checkout.designsTotal, 8);
  assert.equal(checkout.totalAmount, 58);
});

test('football and basketball jerseys allow only name, number, and club/country kit layers', () => {
  assert.equal(isJerseyOnlyGarment('football_jersey'), true);
  assert.equal(isJerseyOnlyGarment('basketball_jersey'), true);
  assert.equal(isJerseyOnlyGarment('tshirt'), false);

  assert.deepEqual(getPrintableSidesForGarment('football_jersey'), ['front', 'back']);
  assert.deepEqual(getPrintableSidesForGarment('basketball_jersey'), ['front', 'back']);

  const mixedLayers = [
    {
      id: 'bad_print',
      designId: 'ascent-001-black',
      side: 'front' as const,
      kind: 'design' as const,
      sizeTier: 'medium' as const,
      x: 0,
      y: 0.1,
      scale: 0.85,
      rotation: 0,
    },
    {
      id: 'kit_club',
      designId: 'jersey_club_1',
      side: 'front' as const,
      kind: 'jersey_club_country' as const,
      sizeTier: 'medium' as const,
      customText: 'BRAZIL',
      x: 0,
      y: 0.2,
      scale: 0.9,
      rotation: 0,
    },
    {
      id: 'kit_front_num',
      designId: 'jersey_num_front',
      side: 'front' as const,
      kind: 'jersey_number' as const,
      sizeTier: 'small' as const,
      customText: '10',
      x: 0,
      y: 0.04,
      scale: 0.85,
      rotation: 0,
    },
    {
      id: 'kit_name',
      designId: 'jersey_name_back',
      side: 'back' as const,
      kind: 'custom_name' as const,
      sizeTier: 'medium' as const,
      customText: 'ASCENT',
      x: 0,
      y: 0.26,
      scale: 1,
      rotation: 0,
    },
    {
      id: 'kit_back_num',
      designId: 'jersey_num_back',
      side: 'back' as const,
      kind: 'jersey_number' as const,
      sizeTier: 'large' as const,
      customText: '10',
      x: 0,
      y: 0.03,
      scale: 1.25,
      rotation: 0,
    },
  ];

  const sanitized = sanitizeLayersForGarment('football_jersey', mixedLayers);
  assert.equal(sanitized.length, 4);
  assert.equal(sanitized.some((l) => l.kind === 'design'), false);

  const pricing = calculateGarmentCustomizationPrice({
    garment: 'basketball_jersey',
    color: 'black',
    size: 'L',
    layers: mixedLayers,
  });

  assert.equal(pricing.basePrice, 30);
  assert.equal(pricing.designsTotal, 0);
  assert.equal(pricing.namesTotal, 4 + 2 + 4 + 8);
  assert.equal(pricing.unitPrice, 48);
});

test('promo codes apply server-accurate percentage discounts and reject invalid codes', () => {
  assert.equal(Object.keys(PROMO_CODES).length, 3);

  const p10 = applyPromoDiscount(100, 'ascent10');
  assert.equal(p10.valid, true);
  assert.equal(p10.code, 'ASCENT10');
  assert.equal(p10.discountAmount, 10);

  const p15 = applyPromoDiscount(80, ' NEON15 ');
  assert.equal(p15.valid, true);
  assert.equal(p15.code, 'NEON15');
  assert.equal(p15.discountAmount, 12);

  const p20 = applyPromoDiscount(50, 'ATELIER20');
  assert.equal(p20.valid, true);
  assert.equal(p20.discountAmount, 10);

  const invalid = applyPromoDiscount(100, 'FAKE99');
  assert.equal(invalid.valid, false);
  assert.equal(invalid.discountAmount, 0);

  const discountedCart = validateAndRecomputeCartOrder(
    [
      {
        id: 'item_promo',
        quantity: 2,
        garment: 'puffer_jacket',
        color: 'black',
        size: 'L',
        layers: [],
      },
    ],
    'NEON15',
  );

  // 2 * $62 = $124 subtotal; 15% of $124 = $18.60 discount; $105.40 final
  assert.equal(discountedCart.subtotalAmount, 124);
  assert.equal(discountedCart.promoCode, 'NEON15');
  assert.equal(discountedCart.discountAmount, 18.6);
  assert.equal(discountedCart.totalAmount, 105.4);
});

test('size measurements cover XS–XXL in both inches and centimeters', () => {
  assert.equal(SIZE_MEASUREMENTS.length, 6);
  assert.deepEqual(
    SIZE_MEASUREMENTS.map((row) => row.size),
    APPAREL_SIZES,
  );
  for (const row of SIZE_MEASUREMENTS) {
    assert.ok(row.chestIn.includes('"'));
    assert.ok(row.shoulderIn.includes('"'));
    assert.ok(row.lengthIn.includes('"'));
    assert.ok(row.waistIn.includes('"'));
    assert.ok(row.chestCm.includes('cm'));
    assert.ok(row.shoulderCm.includes('cm'));
    assert.ok(row.lengthCm.includes('cm'));
    assert.ok(row.waistCm.includes('cm'));
  }
});

test('unified fabric color presets map luminance to automatic contrast ink edition and labels', () => {
  assert.equal(GARMENT_COLOR_PRESETS.length, 11);
  assert.equal(resolveEditionForToneHex('#15161A'), 'black');
  assert.equal(resolveEditionForToneHex('#141D3D'), 'black');
  assert.equal(resolveEditionForToneHex('#F3F2EC'), 'white');
  assert.equal(resolveEditionForToneHex('#C9BCA6'), 'white');

  assert.equal(getToneLabel('#141D3D', 'black'), 'Navy');
  assert.equal(getToneLabel('#F3F2EC', 'white'), 'White');
  assert.equal(getToneLabel('#223344', 'black'), 'Custom Dye');
});

