import assert from 'node:assert/strict';
import test from 'node:test';
import { handle } from '../handler.mjs';

const emptyBucket = { list: async () => ({ objects: [] }) };
const asset = path => new Response(path);
const visit = path => handle(new Request('https://store.example' + path), emptyBucket, asset);

test('a fresh store exposes its starter catalog', async () => {
  const response = await visit('/api/catalog');
  assert.equal(response.status, 200);
  const catalog = await response.json();
  assert.ok(catalog.products.length > 0);
  for (const product of catalog.products) {
    assert.ok(catalog.categories.includes(product.category));
    assert.ok(product.images.length > 0);
  }
});

test('both admin entry points show the login page to a guest', async () => {
  for (const path of ['/admin', '/manage']) {
    const response = await visit(path);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), '/login.html');
  }
});

test('quote requests and edit history are private', async () => {
  for (const path of ['/api/requests', '/api/history']) {
    assert.equal((await visit(path)).status, 401);
  }
});
