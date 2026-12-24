import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFullMarketplaceCatalog } from './marketplace.ts';
import {
  SAMPLE_PRODUCT_IMPORT_CSV,
  applyProductImport,
  parseCsvMatrix,
  parseProductImportContent,
} from './productImport.ts';

test('parseCsvMatrix handles quoted commas, escaped quotes, and BOM', () => {
  const csv = '\uFEFFSKU,Title,Subtitle\r\n"ASC-1","Heavy, ""Boxy"" Tee","Soft, brushed cotton"\r\n';
  const rows = parseCsvMatrix(csv);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], ['SKU', 'Title', 'Subtitle']);
  assert.deepEqual(rows[1], ['ASC-1', 'Heavy, "Boxy" Tee', 'Soft, brushed cotton']);
});

test('CSV import creates new products and updates existing products by SKU or ID without losing stats', () => {
  const catalog = buildFullMarketplaceCatalog();
  const target = catalog[0];
  target.stats.purchases = 42;
  target.stats.views = 999;

  const csv = [
    'ID,SKU,Title,Category,Current Price USD,Regular Price USD,Stock,Deal Label,Colors,Sizes,Image URL',
    `${target.id},${target.sku},"Updated ${target.title}",mens-clothing,24.50,34.00,150,Weekend Sale,"Black|White","S|M|L",`,
    ',ASC-NEW-900,"Baghdad Cotton Polo",mens-clothing,32.00,40.00,60,Launch,"Navy|White","M|L|XL",https://example.com/polo.jpg',
  ].join('\n');

  const rows = parseProductImportContent(csv, 'csv');
  const result = applyProductImport(catalog, rows, 1_700_000_000_000);

  assert.equal(result.errors.length, 0);
  assert.equal(result.updatedCount, 1);
  assert.equal(result.createdCount, 1);
  assert.equal(result.products.length, catalog.length + 1);

  const updated = result.products.find((p) => p.id === target.id)!;
  assert.equal(updated.title, `Updated ${target.title}`);
  assert.equal(updated.price, 24.5);
  assert.equal(updated.previousPrice, 34);
  assert.equal(updated.isDeal, true);
  assert.equal(updated.stockQty, 150);
  assert.equal(updated.stats.purchases, 42);
  assert.equal(updated.stats.views, 999);

  const created = result.products.find((p) => p.sku === 'ASC-NEW-900')!;
  assert.equal(created.title, 'Baghdad Cotton Polo');
  assert.equal(created.price, 32);
  assert.equal(created.previousPrice, 40);
  assert.equal(created.stockQty, 60);
  assert.equal(created.images[0], 'https://example.com/polo.jpg');
});

test('JSON import supports wrapped products array and rejects invalid prices and unsafe URLs per row', () => {
  const catalog = buildFullMarketplaceCatalog();
  const sampleSku = catalog[1].sku;

  const json = JSON.stringify({
    products: [
      { sku: sampleSku, price: 19.99, stockQty: 0 },
      { sku: 'BAD-PRICE', title: 'Invalid Price Item', price: -10 },
      { sku: 'BAD-URL', title: 'XSS Image Item', price: 25, imageUrl: 'javascript:alert(1)' },
      { sku: 'OK-JSON-1', title: 'Valid JSON Hoodie', price: 49, stockQty: 12, category: 'kids' },
    ],
  });

  const rows = parseProductImportContent(json, 'json');
  const result = applyProductImport(catalog, rows);

  assert.equal(result.updatedCount, 1);
  assert.equal(result.createdCount, 1);
  assert.equal(result.skippedCount, 2);
  assert.equal(result.errors.length, 2);
  assert.match(result.errors[0].message, /Price must be between/i);
  assert.match(result.errors[1].message, /Image URL must start with/i);

  const updated = result.products.find((p) => p.sku === sampleSku)!;
  assert.equal(updated.price, 19.99);
  assert.equal(updated.stockQty, 0);
  assert.equal(updated.availability, 'out_of_stock');

  const created = result.products.find((p) => p.sku === 'OK-JSON-1')!;
  assert.equal(created.primaryCategory, 'kids-clothing');
  assert.equal(created.availability, 'in_stock');
});

test('SAMPLE_PRODUCT_IMPORT_CSV parses cleanly with zero errors', () => {
  const rows = parseProductImportContent(SAMPLE_PRODUCT_IMPORT_CSV, 'csv');
  const result = applyProductImport([], rows);
  assert.equal(result.errors.length, 0);
  assert.equal(result.createdCount, 2);
});

test('products imported without a code never share one, even across separate files', () => {
  const first = applyProductImport([], parseProductImportContent('title,price\nA,10\n', 'csv'));
  const second = applyProductImport(
    first.products,
    parseProductImportContent('title,price,sku\nB,12,\nC,13,ASC-IMP-0002\n', 'csv'),
  );
  assert.equal(second.createdCount, 2);
  assert.equal(new Set(second.products.map((p) => p.sku)).size, 3);
});

test('an unknown category is reported on its row instead of landing in men\'s clothing', () => {
  const catalog = buildFullMarketplaceCatalog();
  const csv = [
    'ID,SKU,Title,Category,Current Price USD',
    ',ASC-NEW-1,"Garden Gnome",Garden Stuff,12',
    `${catalog[0].id},,,Garden Stuff,15`,
    ',ASC-NEW-2,"Plain Tee",Tops,12',
  ].join('\n');
  const result = applyProductImport(catalog, parseProductImportContent(csv, 'csv'));

  assert.deepEqual(result.errors.map((e) => e.row), [2, 3]);
  assert.match(result.errors[0].message, /Garden Stuff.*not recognised.*mens-clothing/);
  assert.equal(result.createdCount, 1);
  assert.equal(result.products.find((p) => p.id === catalog[0].id)!.price, catalog[0].price);
});

test('importing an export back unchanged keeps every category, in the old and new format', () => {
  const catalog = buildFullMarketplaceCatalog();
  for (const column of ['garmentCategory', 'primaryCategory'] as const) {
    const csv = ['ID,Category', ...catalog.map((p) => `${p.id},${p[column] ?? p.primaryCategory}`)].join('\n');
    const result = applyProductImport(catalog, parseProductImportContent(csv, 'csv'));
    assert.equal(result.errors.length, 0);
    assert.deepEqual(
      result.products.map((p) => [p.id, p.primaryCategory, p.categories]),
      catalog.map((p) => [p.id, p.primaryCategory, p.categories]),
    );
  }
});
