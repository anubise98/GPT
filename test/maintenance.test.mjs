import assert from 'node:assert/strict';
import test from 'node:test';
import { handle } from '../handler.mjs';

const origin = 'https://store.example';
const owner = { owner: 'owner@example.test', email: 'owner@example.test', userId: 'owner' };
const listEmpty = async () => ({objects: []});

function request(context = {}, headers = {}, list = listEmpty, method = 'POST') {
  const req = new Request(origin + '/api/maintenance', {method, headers});
  return handle(req, {list}, () => new Response(), context);
}

test('anonymous calls and bad service credentials cannot start cleanup', async () => {
  const noStorage = () => assert.fail('anonymous request reached storage');
  for (const context of [{}, {maintenanceToken: crypto.randomUUID()}]) {
    assert.equal((await request(context, {}, noStorage)).status, 401);
    assert.equal((await request(context, {Authorization: 'Bearer wrong'}, noStorage)).status, 401);
  }
  assert.equal((await request({}, {}, noStorage, 'GET')).status, 405);
});

test('only an authorized admin from the same origin can run manual cleanup', async () => {
  const viewer = {...owner, userId: 'viewer', email: 'viewer@example.test'};
  assert.equal((await request(viewer, {Origin: origin})).status, 403);
  assert.equal((await request(owner)).status, 403);
  assert.equal((await request(owner, {Origin: 'https://other.example'})).status, 403);
  const result = await request(owner, {Origin: origin});
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), {purged: 0});
});

test('the scheduler can run cleanup with a configured credential', async () => {
  const token = crypto.randomUUID();
  const result = await request({maintenanceToken: token}, {Authorization: 'Bearer ' + token});
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), {purged: 0});
});
