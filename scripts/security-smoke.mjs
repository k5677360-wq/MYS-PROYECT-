import assert from 'node:assert/strict';

const baseUrl = process.env.MYS_TEST_BASE_URL || 'http://127.0.0.1:4173';
const setupToken = process.env.MYS_TEST_SETUP_TOKEN || 'local-only-setup-token';
const hostname = new URL(baseUrl).hostname;
assert(['127.0.0.1', 'localhost', '::1'].includes(hostname), 'Refusing to run against a non-local host.');

async function request(path, { method = 'GET', body, cookie } = {}) {
  const headers = new Headers();
  if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
    headers.set('Origin', baseUrl);
  }
  if (cookie) headers.set('Cookie', cookie);
  const response = await fetch(`${baseUrl}/api/${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => ({}));
  const setCookie = response.headers.get('set-cookie');
  return {
    status: response.status,
    data,
    cookie: setCookie ? setCookie.split(';', 1)[0] : cookie,
    headers: response.headers,
  };
}

function status(result, expected, label) {
  assert.equal(result.status, expected, `${label}: expected HTTP ${expected}, received ${result.status}; ${JSON.stringify(result.data)}`);
}

const health = await request('health');
status(health, 200, 'health');
const setupStatus = await request('setup/status');
status(setupStatus, 200, 'setup status');
assert.equal(setupStatus.data.needsSetup, true, 'Use a fresh local D1 database for this smoke test.');

const unauthenticatedProducts = await request('products');
status(unauthenticatedProducts, 401, 'unauthenticated inventory');
const originBypass = await fetch(`${baseUrl}/api/products`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
status({ status: originBypass.status }, 403, 'mutation without same-origin header');
const oversizedBody = JSON.stringify({ setupToken: 'wrong', username: 'x'.repeat(750_000), name: 'Attacker', password: 'another-password-123' });
const oversizedRequest = await fetch(`${baseUrl}/api/setup`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: baseUrl },
  body: oversizedBody,
});
status({ status: oversizedRequest.status }, 400, 'oversized request body');

const publicCatalog = await request('catalog');
status(publicCatalog, 200, 'public catalog');
assert.deepEqual(publicCatalog.data.products, [], 'new D1 database should not contain demo inventory');

status(await request('setup', { method: 'POST', body: { setupToken: 'wrong', username: 'owner', name: 'MYS Admin', password: 'a-long-password-1234' } }), 403, 'invalid setup token');
const setup = await request('setup', {
  method: 'POST',
  body: { setupToken, username: 'owner', name: 'MYS Admin', password: 'admin-password-1234' },
});
status(setup, 201, 'create first administrator');
assert.equal(setup.data.user.role, 'admin');
assert.match(setup.cookie, /^mys_session=/, 'session is set in an HttpOnly cookie');
assert.match(setup.headers.get('set-cookie'), /HttpOnly/);
assert.match(setup.headers.get('set-cookie'), /SameSite=Strict/);
status(await request('setup', { method: 'POST', body: { setupToken, username: 'attacker', name: 'Attacker', password: 'another-password-123' } }), 409, 'one-time setup lock');

const adminProducts = await request('products', { cookie: setup.cookie });
status(adminProducts, 200, 'admin inventory');
assert.deepEqual(adminProducts.data.products, []);
const initialAdmin = (await request('users', { cookie: setup.cookie })).data.users.find(user => user.username === 'owner');
status(await request(`users/${initialAdmin.id}`, { method: 'PATCH', cookie: setup.cookie, body: { active: false } }), 400, 'administrator cannot disable own account');

const createProduct = await request('products', {
  method: 'POST', cookie: setup.cookie,
  body: {
    code: 'TEST-001', name: 'Simulated product', category: 'Accesorios', tags: ['Prueba'],
    costPrice: 12, sellingPrice: 25, stock: 7, minStock: 2, unit: 'Unidad',
    location: 'Estante privado',
  },
});
status(createProduct, 201, 'administrator creates product');
const productId = createProduct.data.product.id;
const adminProduct = await request('products', { cookie: setup.cookie });
assert.equal(adminProduct.data.products[0].costPrice, 12);
assert.equal(adminProduct.data.products[0].location, 'Estante privado');

const publicProducts = await request('catalog');
const publicProduct = publicProducts.data.products.find(product => product.id === productId);
assert(publicProduct, 'public product is listed');
for (const privateField of ['costPrice', 'minStock', 'location', 'updatedAt', 'movements']) {
  assert.equal(Object.hasOwn(publicProduct, privateField), false, `public catalog must not return ${privateField}`);
}
assert.equal(publicProduct.stock, 1, 'public catalog reveals availability, not the exact quantity');

status(await request('users', {
  method: 'POST', cookie: setup.cookie,
  body: { username: 'cashier', name: 'Caja MYS', password: 'cashier-password-123', role: 'cajero' },
}), 201, 'admin creates cashier account');

const cashierLogin = await request('auth/login', {
  method: 'POST', body: { username: 'cashier', password: 'cashier-password-123' },
});
status(cashierLogin, 200, 'cashier login');
const cashierProducts = await request('products', { cookie: cashierLogin.cookie });
status(cashierProducts, 200, 'cashier inventory');
assert.equal(Object.hasOwn(cashierProducts.data.products[0], 'costPrice'), false);
assert.equal(Object.hasOwn(cashierProducts.data.products[0], 'minStock'), false);

status(await request('movements', { cookie: cashierLogin.cookie }), 403, 'cashier cannot read kardex');
status(await request('products', {
  method: 'POST', cookie: cashierLogin.cookie,
  body: { code: 'TEST-002', name: 'Unauthorized', category: 'Accesorios', tags: [], costPrice: 1, sellingPrice: 2, stock: 2, minStock: 0, unit: 'Unidad' },
}), 403, 'cashier cannot create products');
status(await request('movements', {
  method: 'POST', cookie: cashierLogin.cookie,
  body: { productId, type: 'ENTRADA', quantity: 1, reason: 'forbidden' },
}), 403, 'cashier cannot increase stock');
status(await request('movements', {
  method: 'POST', cookie: cashierLogin.cookie,
  body: { productId, type: 'AJUSTE', quantity: 99, reason: 'forbidden' },
}), 403, 'cashier cannot adjust stock');

const sale = await request('movements', {
  method: 'POST', cookie: cashierLogin.cookie,
  body: { productId, type: 'SALIDA', quantity: 1, reason: 'simulated sale' },
});
status(sale, 201, 'cashier records a sale');
assert.equal(sale.data.product.stock, 6);
assert.equal(Object.hasOwn(sale.data, 'movement'), false, 'cashier does not receive the full audit record');

const adminMovements = await request('movements', { cookie: setup.cookie });
status(adminMovements, 200, 'admin reads kardex');
assert(adminMovements.data.movements.some(movement => movement.productId === productId && movement.user === 'cashier'));

const adminUser = (await request('users', { cookie: setup.cookie })).data.users.find(user => user.username === 'cashier');
status(await request(`users/${adminUser.id}`, { method: 'PATCH', cookie: setup.cookie, body: { active: false } }), 200, 'admin disables cashier');
status(await request('products', { cookie: cashierLogin.cookie }), 401, 'disabled user session is revoked');

for (let index = 0; index < 9; index++) {
  const failed = await request('auth/login', { method: 'POST', body: { username: 'owner', password: 'incorrect-password' } });
  if (index < 8) status(failed, 401, `failed login ${index + 1}`);
  else status(failed, 429, 'login rate limit');
}

console.log('Security smoke passed: anonymous access, one-time setup, role boundaries, private-field filtering, movement audit, revocation, and login throttling.');
