import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultStore, type AscentStoreData } from '../../server/marketplaceStore.ts';
import { enqueueOrderProductionJobs, runProductionJob } from '../../server/productionQueue.ts';
import type { OrderRecord } from '../types/studio.ts';
import { buildCartDesignSignature, priceStudioPiece, validateAndRecomputeCartOrder } from './pricing.ts';
import { PRINT_TECHNIQUES } from './printTechniques.ts';
import { isSafeModelFilename, validate3dModelBuffer } from './productAssets.ts';

test('USDZ filename allowlist and ZIP header validation protect manifest uploads', () => {
  assert.equal(isSafeModelFilename('hoodie_v2.glb'), true);
  assert.equal(isSafeModelFilename('hoodie_v2.usdz'), true);
  assert.equal(isSafeModelFilename('../escape.usdz'), false);
  assert.equal(isSafeModelFilename('shell.exe'), false);

  const validUsdz = new Uint8Array(40);
  validUsdz[0] = 0x50; // P
  validUsdz[1] = 0x4b; // K
  validUsdz[2] = 0x03;
  validUsdz[3] = 0x04;
  assert.equal(validate3dModelBuffer(validUsdz, 'usdz').ok, true);

  const badUsdz = new Uint8Array(40);
  badUsdz[0] = 0x00;
  const res = validate3dModelBuffer(badUsdz, 'usdz');
  assert.equal(res.ok, false);
});

test('buildCartDesignSignature keeps distinct designs, print techniques, and opacities separate', () => {
  const baseLayer = {
    id: 'l1',
    designId: 'd1',
    side: 'front' as const,
    x: 0,
    y: 0.1,
    scale: 0.85,
    rotation: 0,
  };
  const sigDtg = buildCartDesignSignature({
    garment: 'hoodie',
    color: 'black',
    size: 'L',
    printTechnique: 'dtg',
    layers: [{ ...baseLayer, opacity: 1 }],
  });
  const sigEmbroidery = buildCartDesignSignature({
    garment: 'hoodie',
    color: 'black',
    size: 'L',
    printTechnique: 'embroidery',
    layers: [{ ...baseLayer, opacity: 1 }],
  });
  const sigOpacity = buildCartDesignSignature({
    garment: 'hoodie',
    color: 'black',
    size: 'L',
    printTechnique: 'dtg',
    layers: [{ ...baseLayer, opacity: 0.5 }],
  });
  assert.notEqual(sigDtg, sigEmbroidery);
  assert.notEqual(sigDtg, sigOpacity);
});

test('validateAndRecomputeCartOrder enforces server-side print technique surcharge and coupon stacking', () => {
  const sampleLayer = {
    id: 'lay_1',
    designId: 'ascent_01',
    side: 'front' as const,
    kind: 'design' as const,
    sizeTier: 'medium' as const,
    x: 0,
    y: 0.1,
    scale: 0.85,
    rotation: 0,
  };

  const dtgOrder = validateAndRecomputeCartOrder([
    {
      id: 'item_dtg',
      quantity: 1,
      config: { garment: 'tshirt', color: 'black', size: 'M', printTechnique: 'dtg', layers: [sampleLayer] },
    },
  ]);

  const embOrder = validateAndRecomputeCartOrder([
    {
      id: 'item_emb',
      quantity: 1,
      config: {
        garment: 'tshirt',
        color: 'black',
        size: 'M',
        printTechnique: 'embroidery',
        layers: [sampleLayer],
      },
    },
  ]);

  assert.equal(dtgOrder.items[0].printTechnique, 'dtg');
  assert.equal(embOrder.items[0].printTechnique, 'embroidery');
  assert.ok((embOrder.items[0].printSurchargeUsd ?? 0) > 0);
  assert.ok(embOrder.totalAmount > dtgOrder.totalAmount);

  const discounted = validateAndRecomputeCartOrder(
    [
      {
        id: 'item_puff',
        quantity: 2,
        config: {
          garment: 'hoodie',
          color: 'black',
          size: 'L',
          printTechnique: 'puff',
          layers: [sampleLayer],
        },
      },
    ],
    'ASCENT10',
  );
  assert.equal(discounted.promoCode, 'ASCENT10');
  assert.ok(discounted.discountAmount > 0);
  assert.ok(discounted.pricingBreakdownText.includes('Print Technique Puff'));
});

test('enqueueOrderProductionJobs and runProductionJob generate all 4 real formats from order snapshot', async () => {
  let memStore: AscentStoreData = createDefaultStore();
  const readStore = () => memStore;
  const writeStore = (next: AscentStoreData) => {
    memStore = next;
  };

  const order: OrderRecord = {
    id: 'ord_test_lifecycle',
    orderNumber: 'ASC-TEST-99',
    customerName: 'Test Buyer',
    customerEmail: 'buyer@example.com',
    phone: '+9647500000000',
    phoneVerified: true,
    shippingAddress: 'Test Street 1',
    city: 'Erbil',
    paymentMethod: 'cash_whatsapp',
    itemsSummary: '1x Custom Hoodie (Puff)',
    itemsCount: 1,
    totalAmount: 35,
    status: 'confirmed',
    createdAt: Date.now(),
    customizationSnapshot: {
      manifestIds: ['manifest_hoodie_v1'],
      printTechniques: ['puff'],
      itemCountWithCustomPrint: 1,
      capturedAt: Date.now(),
      items: [
        {
          id: 'item_1',
          garment: 'hoodie',
          size: 'L',
          color: 'black',
          fabricToneHex: '#15161A',
          printTechnique: 'puff',
          manifestId: 'manifest_hoodie_v1',
          manifestVersion: '1.0.0',
          quantity: 1,
          layers: [
            {
              id: 'l_front',
              side: 'front',
              label: 'ASCENT',
              kind: 'custom_name',
              x: 0,
              y: 0.1,
              scale: 0.85,
              rotation: 0,
              opacity: 0.9,
            },
          ],
        },
      ],
    },
  };

  const jobIds = enqueueOrderProductionJobs(order, memStore);
  assert.equal(jobIds.length, 1);
  assert.equal(memStore.productionJobs[0].status, 'queued');

  const completed = await runProductionJob(jobIds[0], readStore, writeStore);
  assert.ok(completed);
  assert.equal(completed.status, 'completed');
  assert.equal(completed.orderId, 'ord_test_lifecycle');
  const formats = completed.artifacts.map((a) => a.format).sort();
  assert.deepEqual(formats, ['pdf_sheet', 'png_300dpi', 'svg_sanitized', 'tiff_cmyk_icc']);
  for (const art of completed.artifacts) {
    assert.ok(art.byteLength > 100);
    assert.equal(art.sha256.length, 64);
  }
});

test('the Studio price for one piece is the price checkout charges, for every print technique', () => {
  const layers = [
    { id: 'a', designId: 'ascent_01', side: 'front' as const, kind: 'design' as const, x: 0, y: 0.1, scale: 1.1, rotation: 0 },
    { id: 'b', designId: '', side: 'back' as const, kind: 'custom_name' as const, customText: 'ALI', x: 0, y: 0, scale: 0.7, rotation: 10 },
  ];
  const options = {
    priceOverrides: { hoodie: { price: 33.33 } },
    customizationPricing: {
      designTierPrices: { small: 1, medium: 3, large: 7, xlarge: 11 },
      nameTierPrices: { small: 2, medium: 5, large: 9 },
    },
  };
  for (const printTechnique of [undefined, ...PRINT_TECHNIQUES.map((t) => t.id)]) {
    const config = { garment: 'hoodie' as const, color: 'black' as const, size: 'L' as const, printTechnique, layers };
    const studio = priceStudioPiece(config, options);
    const checkout = validateAndRecomputeCartOrder([{ id: 'x', quantity: 1, config }], undefined, options);
    assert.equal(studio.unitPrice, checkout.totalAmount, String(printTechnique));
    assert.equal(studio.printSurchargeUsd > 0, printTechnique !== undefined && printTechnique !== 'dtg');
  }
});
