import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as shim from '../src/demo/cryptoShim.ts';
import * as real from 'node:crypto';

test('browser crypto stand-in matches node:crypto (SHA-256 and HMAC)', () => {
  for (const input of ['', 'abc', 'ተር ተር', 'x'.repeat(55), 'y'.repeat(64), 'z'.repeat(1000)]) {
    assert.equal(shim.createHash('sha256').update(input).digest('hex'), real.createHash('sha256').update(input).digest('hex'));
    for (const key of ['k', 'long-key-'.repeat(20)]) {
      assert.equal(shim.createHmac('sha256', key).update(input).digest('hex'), real.createHmac('sha256', key).update(input).digest('hex'));
    }
  }
});
