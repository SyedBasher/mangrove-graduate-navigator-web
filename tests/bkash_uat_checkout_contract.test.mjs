import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const read = (p) => readFileSync(p, 'utf8');
const config = read('web/config.js');
const checkout = read('web/bkash-checkout.js');
const back = read('web/bkash-return.js');
const backHtml = read('web/bkash-return.html');
const client = read('web/api-client.js');
const app = read('web/app.js');

function fakeBrowser(href) {
  const store = new Map();
  const replaced = [];
  globalThis.window = {
    location: { href },
    history: { state: null, replaceState: (_s, _t, url) => { replaced.push(url); } },
  };
  globalThis.sessionStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  return { store, replaced };
}

const { uatCode, PAYMENTS_ENABLED, LAUNCH_PRICE_BDT } = await import('../web/config.js');

test('payments stay closed to the public; price is 118', () => {
  assert.equal(PAYMENTS_ENABLED, false);
  assert.equal(LAUNCH_PRICE_BDT, 118);
});

test('a valid ?uat= code is kept for this tab and removed from the address bar', () => {
  const code = 'UAT_abcdefghijklmnop123';
  const { store, replaced } = fakeBrowser(`https://graduate.mangroveintel.com/?uat=${code}&lang=bn#top`);
  assert.equal(uatCode(), code);
  assert.equal(store.get('gcn_uat_code'), code);
  assert.deepEqual(replaced, ['/?lang=bn#top']);
  window.location.href = 'https://graduate.mangroveintel.com/?lang=bn';
  assert.equal(uatCode(), code, 'still available after the address is cleaned');
});

test('short or malformed codes are ignored but still removed from the address', () => {
  for (const bad of ['short', 'has space in it 1234567', '<script>alert(1)</script>xxxxxxxx']) {
    const { store, replaced } = fakeBrowser('https://graduate.mangroveintel.com/?uat=' + encodeURIComponent(bad));
    assert.equal(uatCode(), '');
    assert.equal(store.has('gcn_uat_code'), false);
    assert.equal(replaced.length, 1);
  }
  fakeBrowser('https://graduate.mangroveintel.com/');
  assert.equal(uatCode(), '');
});

test('the bKash button appears only when payments are public or the tab has a UAT code', () => {
  assert.match(checkout, /if \(!PAYMENTS_ENABLED && !uatCode\(\)\) return;/);
  assert.match(app, /import '\.\/bkash-checkout\.js';/);
});

test('checkout goes through the Mangrove gateway, sends the UAT code and trusts only bkash.com redirects', () => {
  assert.match(checkout, /createBkashPayment\(state\.sessionId, uatCode\(\)\)/);
  assert.doesNotMatch(checkout, /functions\.invoke/);
  assert.match(checkout, /url\.hostname === 'bkash\.com' \|\| url\.hostname\.endsWith\('\.bkash\.com'\)/);
  assert.match(checkout, /sessionStorage\.setItem\(BKASH_PENDING_KEY/);
  assert.match(checkout, /REPORT_ALREADY_UNLOCKED/);
  assert.match(client, /'\/payments\/bkash\/create'/);
  assert.match(client, /'\/payments\/bkash\/execute'/);
  assert.match(client, /'\/payments\/bkash\/query'/);
  assert.match(client, /'\/report\/generate'/);
});

test('return page: no bKash API call for cancel or failure; Execute only for a signed success', () => {
  const cancelAt = back.indexOf("if (status === 'cancel' || status === 'cancelled') {");
  const failAt = back.indexOf("} else if (status === 'failure' || status === 'failed') {");
  const verifyAt = back.indexOf('verify().catch');
  assert.ok(cancelAt > 0 && failAt > cancelAt && verifyAt > failAt, 'cancel/failure handled before any verification');
  const cancelBranch = back.slice(cancelAt, failAt);
  const failBranch = back.slice(failAt, back.indexOf('} else if', failAt + 10));
  for (const branch of [cancelBranch, failBranch]) {
    assert.doesNotMatch(branch, /verify|Bkash|fetch/);
  }
  assert.match(back, /queryOnly \|\| status !== 'success'\s*\? await queryBkashPayment\(ref\)\s*: await executeBkashPayment/);
  assert.match(back, /'Payment Cancelled'/);
  assert.match(back, /'Payment Failed'/);
  assert.doesNotMatch(back, /functions\.invoke/);
});

test('return page shows no "simulated payment" notice on the live domain', () => {
  assert.match(backHtml, /id="bkash-return-sandbox-banner"[^>]*hidden/);
  assert.match(back, /if \(location\.hostname === 'graduate\.mangroveintel\.com'\) sandboxBanner\.remove\(\);/);
});

test('no UAT access code is committed to this public repository', () => {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', 'vendor'].includes(entry.name)) continue;
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(path); else files.push(path);
    }
  };
  walk('.');
  for (const path of files) {
    if (!/\.(js|mjs|html|md|json|toml|txt)$/.test(path) || path.endsWith('bkash_uat_checkout_contract.test.mjs')) continue;
    assert.doesNotMatch(read(path), /[?&]uat=[A-Za-z0-9_-]{16,}/, path);
  }
});
