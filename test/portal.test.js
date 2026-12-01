import test from 'node:test';
import assert from 'node:assert/strict';
import { educationLauncher, products, services } from '../ecosystem/registry.mjs';
test('education launcher requires an approved origin distinct from the portal', () => {
  assert.equal(educationLauncher('http://localhost:8080', 'https://www.sheethole.net'), 'https://www.sheethole.net/');
  assert.throws(() => educationLauncher('https://www.sheethole.net/path', 'https://www.sheethole.net'));
  assert.throws(() => educationLauncher('https://www.sheethole.net', 'https://unknown.example'));
});
test('registry has four distinct products and six service descriptions', () => {
  assert.equal(new Set(products.map(product => product.id)).size, 4);
  assert.equal(services.filter(([, text]) => text.length > 0).length, 6);
});
