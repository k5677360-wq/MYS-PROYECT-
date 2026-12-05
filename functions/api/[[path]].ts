import { importLimit } from '../../src/types/inventory';
import { BusinessProfile, businessTextLimits, DEFAULT_BUSINESS, MAX_BUSINESS_LOGO_LENGTH, normalizeWhatsApp } from '../../src/types/business';
import { MAX_PRODUCT_PHOTOS, MAX_PRODUCT_PHOTO_DATA, productPhotos } from '../../src/types/productPhotos';

interface D1Result<T = unknown> {
  results?: T[];
  meta?: { changes?: number };
}

interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

interface D1Database {
  prepare(query: string): D1Statement;
  batch(statements: D1Statement[]): Promise<D1Result[]>;
}

interface Env {
  DB: D1Database;
  SESSION_SECRET: string;
  INITIAL_SETUP_TOKEN: string;
  INITIAL_SETUP_TOKEN_HASH?: string;
}

interface SessionUser {
  id: string;
  username: string;
  name: string;
  role: 'admin' | 'cajero';
  active: number;
  password_salt?: string;
  password_hash: string;
}

interface AuthorizedSession {
  user: SessionUser;
  expiresAt: number;
  idleUntil: number;
}

interface Product {
  id: string;
  code: string;
  name: string;
  category: string;
  tags: string[];
  costPrice: number;
  sellingPrice: number;
  stock: number;
  minStock: number;
  unit: string;
  image?: string;
  additionalImages?: string[];
  location?: string;
  showInCatalog?: boolean;
  updatedAt: string;
}

const SESSION_COOKIE = 'mys_session';
const SESSION_LIMIT_MS = 8 * 60 * 60 * 1000;
const SESSION_IDLE_MS = 5 * 60 * 1000;
const PASSWORD_ITERATIONS = 100_000;
const LEGACY_PASSWORD_ITERATIONS = 310_000;
const PASSWORD_HASH_PREFIX = 'pbkdf2-sha256$100000$';
const MAX_BODY_LENGTH = 750_000;

function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  const responseHeaders = new Headers(headers);
  responseHeaders.set('Content-Type', 'application/json; charset=utf-8');
  responseHeaders.set('Cache-Control', 'no-store, max-age=0');
  responseHeaders.set('Pragma', 'no-cache');
  responseHeaders.set('X-Content-Type-Options', 'nosniff');
  responseHeaders.set('X-Frame-Options', 'DENY');
  responseHeaders.set('Referrer-Policy', 'no-referrer');
  responseHeaders.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  responseHeaders.set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=()');
  responseHeaders.set('Strict-Transport-Security', 'max-age=31536000');
  return Response.json(data, { status, headers: responseHeaders });
}

function error(message: string, status: number, code?: string): Response {
  return json({ error: message, ...(code ? { code } : {}) }, status);
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  return fromBase64(base64 + '='.repeat((4 - base64.length % 4) % 4));
}

function constantTimeEqual(left: string, right: string): boolean {
  const maxLength = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < maxLength; index++) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

function cookieValue(request: Request, name: string): string | null {
  const cookies = request.headers.get('Cookie') || '';
  for (const item of cookies.split(';')) {
    const separator = item.indexOf('=');
    if (separator < 0) continue;
    if (item.slice(0, separator).trim() === name) {
      return item.slice(separator + 1).trim();
    }
  }
  return null;
}

function sessionCookie(request: Request, value: string, maxAge: number): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

function hasDatabase(env: Env): boolean {
  return Boolean(env?.DB?.prepare);
}

function hasSessionSecret(env: Env): boolean {
  return typeof env?.SESSION_SECRET === 'string' && env.SESSION_SECRET.length >= 32;
}

async function storedSessionSecret(db: D1Database): Promise<string | undefined> {
  const table = await db.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'runtime_secrets'").first();
  if (!table) return undefined;
  const row = await db.prepare("SELECT value FROM runtime_secrets WHERE name = 'session'").first<{ value: string }>();
  return row?.value;
}

async function initializeSessionSecret(env: Env): Promise<string> {
  if (hasSessionSecret(env)) return env.SESSION_SECRET;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS runtime_secrets (name TEXT PRIMARY KEY, value TEXT NOT NULL)'),
    env.DB.prepare("INSERT OR IGNORE INTO runtime_secrets (name, value) VALUES ('session', ?)")
      .bind(toBase64Url(crypto.getRandomValues(new Uint8Array(32)))),
  ]);
  const secret = await storedSessionSecret(env.DB);
  if (!secret || secret.length < 32) throw new Error('No se pudo inicializar la clave de sesión.');
  return secret;
}

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const contentLength = request.headers.get('Content-Length');
  if (contentLength !== null) {
    const declaredLength = Number(contentLength);
    if (!Number.isSafeInteger(declaredLength) || declaredLength < 0 || declaredLength > MAX_BODY_LENGTH) return null;
  }
  if (!request.body) return null;

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalLength = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalLength += value.byteLength;
      if (totalLength > MAX_BODY_LENGTH) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function hmac(value: string, secret: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value)));
}

async function sessionCredential(hash: string, secret: string): Promise<string> {
  return toBase64Url(await hmac(`session-password:${hash}`, secret));
}

async function issueSessionCookie(request: Request, session: AuthorizedSession, secret: string): Promise<{ 'Set-Cookie': string }> {
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify({
    sub: session.user.id,
    credential: await sessionCredential(session.user.password_hash, secret),
    exp: session.expiresAt,
    idle: session.idleUntil,
  })));
  const signature = toBase64Url(await hmac(payload, secret));
  const maxAge = Math.max(0, Math.ceil((session.idleUntil - Date.now()) / 1000));
  return { 'Set-Cookie': sessionCookie(request, `${payload}.${signature}`, maxAge) };
}

function startSession(user: SessionUser): AuthorizedSession {
  const now = Date.now();
  return { user, expiresAt: now + SESSION_LIMIT_MS, idleUntil: now + SESSION_IDLE_MS };
}

function sessionDetails(session: AuthorizedSession) {
  return { ...cleanUser(session.user), idleRemainingMs: Math.max(0, session.idleUntil - Date.now()) };
}

async function getSession(request: Request, env: Env): Promise<AuthorizedSession | null> {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token || !hasSessionSecret(env)) return null;
  const separator = token.lastIndexOf('.');
  if (separator < 1) return null;
  const payload = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  const expected = toBase64Url(await hmac(payload, env.SESSION_SECRET));
  if (!constantTimeEqual(signature, expected)) return null;
  try {
    const session = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    if (typeof session.sub !== 'string' || typeof session.credential !== 'string' ||
      !Number.isSafeInteger(session.exp) || !Number.isSafeInteger(session.idle) ||
      session.idle > session.exp || session.idle <= Date.now()) return null;
    const user = await env.DB.prepare(
      'SELECT id, username, name, role, active, password_hash FROM users WHERE id = ? LIMIT 1',
    ).bind(session.sub).first<SessionUser>();
    if (!user || user.active !== 1 || (user.role !== 'admin' && user.role !== 'cajero')) return null;
    if (!constantTimeEqual(session.credential, await sessionCredential(user.password_hash, env.SESSION_SECRET))) return null;
    if (session.idle <= Date.now()) return null;
    return { user, expiresAt: session.exp, idleUntil: session.idle };
  } catch {
    return null;
  }
}

async function recordSessionActivity(request: Request, env: Env, session: AuthorizedSession): Promise<Response> {
  const body = await readBody(request);
  const idleMs = body?.idleMs;
  if (typeof idleMs !== 'number' || !Number.isSafeInteger(idleMs) || idleMs < 0 || idleMs >= SESSION_IDLE_MS) {
    return error('No se pudo registrar la actividad de la sesión.', 400);
  }
  const now = Date.now();
  if (session.idleUntil <= now) return error('Inicia sesión para continuar.', 401, 'unauthorized');
  const idleUntil = Math.max(session.idleUntil, Math.min(session.expiresAt, now + SESSION_IDLE_MS - idleMs));
  const updated = { ...session, idleUntil };
  const headers = idleUntil === session.idleUntil ? {} : await issueSessionCookie(request, updated, env.SESSION_SECRET);
  return json({ idleRemainingMs: sessionDetails(updated).idleRemainingMs }, 200, headers);
}

function requireRole(user: SessionUser, role: 'admin'): Response | null {
  return user.role === role ? null : error('No tienes permiso para esta operación.', 403, 'forbidden');
}

function cleanUser(user: SessionUser) {
  return { username: user.username, name: user.name, role: user.role };
}

async function passwordHash(password: string, salt: string, iterations = PASSWORD_ITERATIONS): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: fromBase64(salt), iterations, hash: 'SHA-256' },
    key, 256,
  );
  return toBase64(new Uint8Array(derived));
}

function validPassword(password: unknown): password is string {
  return typeof password === 'string' && password.length >= 12 && password.length <= 128;
}

async function newPasswordCredentials(password: string) {
  const salt = toBase64(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: PASSWORD_HASH_PREFIX + await passwordHash(password, salt) };
}

async function createUser(
  db: D1Database,
  input: Record<string, unknown>,
  roleOverride?: 'admin' | 'cajero',
  onlyWhenEmpty = false,
): Promise<SessionUser> {
  const username = typeof input.username === 'string' ? input.username.trim().toLowerCase() : '';
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const password = input.password;
  const role = roleOverride || input.role;
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) throw new Error('El usuario debe tener 3 a 32 caracteres: letras, números, punto, guion o guion bajo.');
  if (name.length < 2 || name.length > 80) throw new Error('El nombre debe tener entre 2 y 80 caracteres.');
  if (!validPassword(password)) throw new Error('La contraseña debe tener entre 12 y 128 caracteres.');
  if (role !== 'admin' && role !== 'cajero') throw new Error('Rol no válido.');
  const id = crypto.randomUUID();
  const { salt, hash } = await newPasswordCredentials(password);
  const statement = onlyWhenEmpty
    ? `INSERT INTO users (id, username, name, role, password_salt, password_hash, active, created_at)
       SELECT ?, ?, ?, ?, ?, ?, 1, ? WHERE NOT EXISTS (SELECT 1 FROM users)`
    : 'INSERT INTO users (id, username, name, role, password_salt, password_hash, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)';
  const result = await db.prepare(statement).bind(id, username, name, role, salt, hash, new Date().toISOString()).run();
  if (onlyWhenEmpty && result.meta?.changes !== 1) throw new Error('La configuración inicial ya se completó.');
  return { id, username, name, role, active: 1, password_hash: hash };
}

async function changeUserPassword(request: Request, env: Env, user: SessionUser, targetId: string): Promise<Response> {
  const body = await readBody(request);
  if (!validPassword(body?.password)) return error('La contraseña debe tener entre 12 y 128 caracteres.', 400);
  const target = await env.DB.prepare('SELECT password_hash FROM users WHERE id = ?').bind(targetId)
    .first<{ password_hash: string }>();
  if (!target) return error('Usuario no encontrado.', 404);
  const { salt, hash } = await newPasswordCredentials(body.password);
  const update = await env.DB.prepare('UPDATE users SET password_salt = ?, password_hash = ? WHERE id = ? AND password_hash = ?')
    .bind(salt, hash, targetId, target.password_hash).run();
  if (!update.meta?.changes) return error('La contraseña ya cambió en otra sesión. Vuelve a intentarlo.', 409);
  if (user.id === targetId) {
    const session = startSession({ ...user, password_hash: hash });
    return json({ ok: true }, 200, await issueSessionCookie(request, session, env.SESSION_SECRET));
  }
  return json({ ok: true });
}

async function productBody(input: Record<string, unknown>, existing?: Product): Promise<Product> {
  const text = (key: string, fallback = '') => typeof input[key] === 'string' ? (input[key] as string).trim() : fallback;
  const number = (key: string, fallback = 0) => input[key] === undefined ? fallback : Number(input[key]);
  const name = text('name', existing?.name);
  const code = text('code', existing?.code);
  const category = text('category', existing?.category);
  const unit = text('unit', existing?.unit || 'Unidad');
  const tags = Array.isArray(input.tags) ? input.tags : (existing?.tags || []);
  const image = input.image === undefined ? existing?.image : input.image;
  const additionalImages = input.additionalImages === undefined ? (existing?.additionalImages ?? []) : input.additionalImages;
  const location = input.location === undefined ? (existing?.location || '') : text('location');
  const costPrice = number('costPrice', existing?.costPrice ?? 0);
  const sellingPrice = number('sellingPrice', existing?.sellingPrice ?? 0);
  const stock = number('stock', existing?.stock ?? 0);
  const minStock = number('minStock', existing?.minStock ?? 0);
  const showInCatalog = input.showInCatalog === undefined
    ? Boolean(existing && existing.showInCatalog !== false) : input.showInCatalog;

  if (name.length < 2 || name.length > 160) throw new Error('El nombre debe tener entre 2 y 160 caracteres.');
  if (!/^[a-zA-Z0-9._-]{1,64}$/.test(code)) throw new Error('El código solo puede contener letras, números, punto, guion y guion bajo.');
  if (category.length < 1 || category.length > 80 || unit.length < 1 || unit.length > 40) throw new Error('Categoría o unidad no válida.');
  if (!Array.isArray(tags) || tags.length > 20 || tags.some(tag => typeof tag !== 'string' || tag.length > 40)) throw new Error('Etiquetas no válidas.');
  if (![costPrice, sellingPrice, stock, minStock].every(Number.isFinite) || costPrice < 0 || sellingPrice < 0 || stock < 0 || minStock < 0 || !Number.isInteger(stock) || !Number.isInteger(minStock)) {
    throw new Error('Precios o cantidades no válidos.');
  }
  if (sellingPrice < costPrice) throw new Error('El precio de venta no puede ser menor al costo.');
  if (!Array.isArray(additionalImages)) throw new Error('La galería de fotos no es válida.');
  const photos = [...(image === undefined || image === null ? [] : [image]), ...additionalImages];
  if (photos.length > MAX_PRODUCT_PHOTOS || photos.some(photo => typeof photo !== 'string' || photo.length > 600_000 ||
    !(/^(https:\/\/|data:image\/(jpeg|png|webp);base64,)/i.test(photo) || /^\/demo\/\d{13}\.jpg$/.test(photo)))) {
    throw new Error(`Elige hasta ${MAX_PRODUCT_PHOTOS} fotos válidas por producto.`);
  }
  const gallery = photos as string[];
  if (gallery.reduce((total, photo) => total + photo.length, 0) > MAX_PRODUCT_PHOTO_DATA) throw new Error('Las fotos son demasiado grandes. Prueba con imágenes más ligeras.');
  if (typeof location !== 'string' || location.length > 120) throw new Error('La ubicación es demasiado larga.');
  if (typeof showInCatalog !== 'boolean') throw new Error('La visibilidad del producto no es válida.');
  return {
    id: existing?.id || crypto.randomUUID(), code, name, category, tags: tags as string[],
    costPrice, sellingPrice, stock, minStock, unit, showInCatalog,
    ...(gallery.length ? { image: gallery[0] } : {}),
    ...(gallery.length > 1 ? { additionalImages: gallery.slice(1) } : {}),
    ...(location ? { location } : {}),
    updatedAt: new Date().toISOString(),
  };
}

function parseProduct(row: { data: string }): Product {
  return JSON.parse(row.data) as Product;
}

function productForRole(product: Product, role: 'admin' | 'cajero'): Product {
  if (role === 'admin') return product;
  const { costPrice: _cost, minStock: _min, showInCatalog: _visibility, ...allowed } = product;
  return allowed as Product;
}

function publicProduct(product: Product) {
  return {
    id: product.id,
    code: product.code,
    name: product.name,
    category: product.category,
    tags: [],
    sellingPrice: product.sellingPrice,
    stock: product.stock > 0 ? 1 : 0,
    unit: product.unit,
    ...(product.image ? { image: product.image } : {}),
    photoCount: productPhotos(product).length,
  };
}

const productOrder = "ORDER BY json_extract(data, '$.name') COLLATE NOCASE";
const publicVisibility = "COALESCE(json_type(data, '$.showInCatalog'), 'true') = 'true'";
const movementFields = 'id, product_id AS productId, product_name AS productName, product_code AS productCode, type, quantity, previous_stock AS previousStock, new_stock AS newStock, reason, username AS user, created_at AS date';

async function getBusinessProfile(db: D1Database): Promise<{ business: BusinessProfile | null; version: string | null }> {
  const table = await db.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'business_profile'").first();
  if (!table) return { business: null, version: null };
  const row = await db.prepare('SELECT data, version FROM business_profile WHERE id = 1').first<{ data: string; version: string }>();
  return row ? { business: JSON.parse(row.data) as BusinessProfile, version: row.version } : { business: null, version: null };
}

async function saveBusinessProfile(request: Request, db: D1Database): Promise<Response> {
  const body = await readBody(request);
  const version = body?.version;
  if (!body || (version !== null && (typeof version !== 'string' || version.length !== 36))) {
    return error('No se pudo identificar la versión de los datos del negocio.', 400);
  }
  const business = { ...DEFAULT_BUSINESS };
  for (const field of Object.keys(businessTextLimits) as Array<keyof typeof businessTextLimits>) {
    const value = body[field];
    if (typeof value !== 'string' || value.trim().length > businessTextLimits[field]) {
      return error('Revisa la longitud de los datos del negocio.', 400);
    }
    business[field] = value.trim();
  }
  if (!business.name || !business.catalogTitle) return error('Escribe el nombre del negocio y el título del catálogo.', 400);
  const whatsapp = typeof body.whatsapp === 'string' ? normalizeWhatsApp(body.whatsapp) : null;
  if (whatsapp === null) return error('Ingresa un número de WhatsApp con código de país.', 400);
  business.whatsapp = whatsapp;
  const logo = body.logo;
  if (typeof logo !== 'string' || logo.length > MAX_BUSINESS_LOGO_LENGTH ||
    (logo && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(logo))) {
    return error('El logo debe ser una imagen JPG, PNG o WebP dentro del tamaño permitido.', 400);
  }
  business.logo = logo;

  const nextVersion = crypto.randomUUID();
  const [, update] = await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS business_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL, version TEXT NOT NULL
    )`),
    db.prepare(`INSERT INTO business_profile (id, data, version) VALUES (1, ?, ?)
      ON CONFLICT(id) DO UPDATE SET data = excluded.data, version = excluded.version
      WHERE business_profile.version = ?`).bind(JSON.stringify(business), nextVersion, version),
    db.prepare('UPDATE inventory_revision SET revision = revision + 1 WHERE id = 1 AND EXISTS (SELECT 1 FROM business_profile WHERE version = ?)')
      .bind(nextVersion),
  ]);
  if (!update.meta?.changes) return error('Alguien guardó cambios antes que tú. Abre de nuevo Información del negocio para verlos.', 409);
  return json({ business, version: nextVersion });
}

async function inventorySnapshot(db: D1Database, knownRevision: number, role?: SessionUser['role']) {
  const changed = 'WHERE (SELECT revision FROM inventory_revision WHERE id = 1) <> ?';
  const queries = [
    db.prepare('SELECT revision FROM inventory_revision WHERE id = 1'),
      db.prepare(`SELECT data FROM products ${changed}${role ? '' : ` AND ${publicVisibility}`} ${productOrder}`).bind(knownRevision),
  ];
  if (role === 'admin') {
    queries.push(db.prepare(`SELECT ${movementFields} FROM movements ${changed} ORDER BY created_at DESC LIMIT 2000`).bind(knownRevision));
  }
  const [version, products, movements] = await db.batch(queries);
  const { revision } = version.results?.[0] as { revision: number };
  if (revision === knownRevision) return json({ revision });
  const parsed = (products.results as { data: string }[] || []).map(parseProduct);
  return json({
    revision,
    products: role ? parsed.map(product => productForRole(product, role)) : parsed.map(publicProduct),
    ...(!role ? { business: (await getBusinessProfile(db)).business } : {}),
    ...(movements ? { movements: movements.results || [] } : {}),
  });
}

async function login(request: Request, env: Env): Promise<Response> {
  const body = await readBody(request);
  if (!body || typeof body.username !== 'string' || typeof body.password !== 'string') return error('Datos de acceso no válidos.', 400);
  const username = body.username.trim().toLowerCase();
  if (username.length < 3 || username.length > 32 || body.password.length < 12 || body.password.length > 128) {
    return error('Credenciales no v\u00e1lidas.', 401, 'invalid_credentials');
  }
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const ipDigest = toBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${env.SESSION_SECRET}:${ip}`))));
  const now = Date.now();
  const windowStart = now - 15 * 60 * 1000;
  const rate = await env.DB.prepare(
    `INSERT INTO login_attempts (ip_hash, window_started, attempts) VALUES (?, ?, 1)
     ON CONFLICT(ip_hash) DO UPDATE SET
       attempts = CASE WHEN login_attempts.window_started < ? THEN 1 ELSE login_attempts.attempts + 1 END,
       window_started = CASE WHEN login_attempts.window_started < ? THEN ? ELSE login_attempts.window_started END
     RETURNING attempts`,
  ).bind(ipDigest, now, windowStart, windowStart, now).first<{ attempts: number }>();
  if ((rate?.attempts || 0) > 8) return error('Demasiados intentos. Intenta de nuevo en 15 minutos.', 429, 'rate_limited');

  const user = await env.DB.prepare(
    'SELECT id, username, name, role, active, password_salt, password_hash FROM users WHERE username = ? LIMIT 1',
  ).bind(username).first<SessionUser>();
  const salt = user?.password_salt || 'AAAAAAAAAAAAAAAAAAAAAA==';
  const expected = user?.password_hash || '';
  const versioned = expected.startsWith(PASSWORD_HASH_PREFIX);
  const iterations = expected && !versioned ? LEGACY_PASSWORD_ITERATIONS : PASSWORD_ITERATIONS;
  const hash = await passwordHash(body.password, salt, iterations);
  const valid = Boolean(user && user.active === 1 && constantTimeEqual(versioned ? PASSWORD_HASH_PREFIX + hash : hash, expected));
  if (!valid || !user) return error('Usuario o contraseña incorrectos.', 401, 'invalid_credentials');
  await env.DB.prepare('DELETE FROM login_attempts WHERE ip_hash = ?').bind(ipDigest).run();
  const session = startSession(user);
  const headers = await issueSessionCookie(request, session, env.SESSION_SECRET);
  return json({ user: sessionDetails(session) }, 200, headers);
}

async function setup(request: Request, env: Env): Promise<Response> {
  const body = await readBody(request);
  if (!body || typeof body.setupToken !== 'string' || body.setupToken.length > 128) return error('No se pudo completar la configuración inicial.', 400);
  if (!env.INITIAL_SETUP_TOKEN && !env.INITIAL_SETUP_TOKEN_HASH) return error('El alta inicial aún no está habilitada.', 503);
  const candidate = env.INITIAL_SETUP_TOKEN
    ? body.setupToken
    : toBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body.setupToken))));
  const expected = env.INITIAL_SETUP_TOKEN || env.INITIAL_SETUP_TOKEN_HASH || '';
  if (!constantTimeEqual(candidate, expected)) return error('Token de configuración incorrecto.', 403);
  const count = await env.DB.prepare('SELECT COUNT(*) AS total FROM users').first<{ total: number }>();
  if ((count?.total || 0) !== 0) return error('La configuración inicial ya se completó.', 409);
  try {
    const secret = await initializeSessionSecret(env);
    const user = await createUser(env.DB, { ...body, role: 'admin' }, 'admin', true);
    const session = startSession(user);
    const headers = await issueSessionCookie(request, session, secret);
    return json({ user: sessionDetails(session) }, 201, headers);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'No se pudo crear el administrador.';
    return error(message, message.startsWith('D1_ERROR') ? 409 : 400);
  }
}

function newProductStatements(db: D1Database, product: Product, user: SessionUser): D1Statement[] {
  const statements = [db.prepare(
    'INSERT INTO products (id, code, stock, data, updated_at) VALUES (?, ?, ?, ?, ?)',
  ).bind(product.id, product.code, product.stock, JSON.stringify(product), product.updatedAt)];
  if (product.stock > 0) {
    statements.push(db.prepare(
      `INSERT INTO movements (id, product_id, product_name, product_code, type, quantity, previous_stock, new_stock, reason, username, created_at)
       SELECT ?, id, ?, ?, 'ENTRADA', ?, 0, ?, 'Inventario inicial', ?, ? FROM products WHERE id = ?`,
    ).bind(crypto.randomUUID(), product.name, product.code, product.stock, product.stock, user.username, product.updatedAt, product.id));
  }
  return statements;
}

async function createProduct(db: D1Database, input: Record<string, unknown>, user: SessionUser): Promise<Response> {
  try {
    const product = await productBody(input);
    await db.batch(newProductStatements(db, product, user));
    return json({ product }, 201);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'No se pudo guardar el producto.';
    return error(message, message.includes('UNIQUE') ? 409 : 400);
  }
}

async function importProducts(db: D1Database, input: Record<string, unknown>, user: SessionUser): Promise<Response> {
  if (!Array.isArray(input.rows) || !input.rows.length || input.rows.length > importLimit) {
    return error(`Selecciona entre 1 y ${importLimit} productos por carga.`, 400);
  }
  const products: { row: number; product: Product }[] = [];
  const issues: { row: number; message: string }[] = [];
  const codes = new Map<string, number>();
  for (const [index, item] of input.rows.entries()) {
    const row = Number.isSafeInteger(item?.row) && item.row >= 2 ? Number(item.row) : index + 2;
    try {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('Fila inválida.');
      const product = await productBody({ ...item, image: null });
      const code = product.code.toLowerCase();
      const firstRow = codes.get(code);
      if (firstRow !== undefined) throw new Error(`Código repetido en la fila ${firstRow}.`);
      codes.set(code, row);
      products.push({ row, product });
    } catch (cause) {
      issues.push({ row, message: cause instanceof Error ? cause.message : 'Datos inválidos.' });
    }
  }
  if (products.length) {
    const placeholders = products.map(() => '?').join(', ');
    const existing = await db.prepare(`SELECT code FROM products WHERE code COLLATE NOCASE IN (${placeholders})`)
      .bind(...products.map(item => item.product.code)).all<{ code: string }>();
    const existingCodes = new Set(existing.results?.map(item => item.code.toLowerCase()));
    for (const item of products) {
      if (existingCodes.has(item.product.code.toLowerCase())) issues.push({ row: item.row, message: 'El código ya existe en el inventario.' });
    }
  }
  if (issues.length || input.preview === true) return json({ imported: 0, issues });
  try {
    await db.batch(products.flatMap(item => newProductStatements(db, item.product, user)));
    return json({ imported: products.length, issues: [] }, 201);
  } catch (cause) {
    if (cause instanceof Error && cause.message.includes('UNIQUE')) {
      return error('Otro usuario registró un código de esta carga. Revisa el archivo de nuevo.', 409);
    }
    throw cause;
  }
}

async function updateProduct(db: D1Database, id: string, input: Record<string, unknown>, user: SessionUser): Promise<Response> {
  const row = await db.prepare('SELECT data, stock FROM products WHERE id = ?').bind(id).first<{ data: string; stock: number }>();
  if (!row) return error('Producto no encontrado.', 404);
  try {
    const oldProduct = parseProduct(row);
    if (typeof input.expectedUpdatedAt === 'string' && input.expectedUpdatedAt !== oldProduct.updatedAt) {
      return error('El producto cambió en otra sesión. Cierra la edición y abre el producto actualizado.', 409);
    }
    const product = await productBody(input, oldProduct);
    const statements: D1Statement[] = [];
    if (product.stock !== row.stock) {
      const type = product.stock >= row.stock ? 'ENTRADA' : 'AJUSTE';
      const quantity = Math.abs(product.stock - row.stock);
      statements.push(db.prepare(
        `INSERT INTO movements (id, product_id, product_name, product_code, type, quantity, previous_stock, new_stock, reason, username, created_at)
         SELECT ?, id, ?, ?, ?, ?, ?, ?, 'Ajuste desde edición de producto', ?, ? FROM products WHERE id = ? AND data = ?`,
      ).bind(crypto.randomUUID(), product.name, product.code, type, quantity, row.stock, product.stock, user.username, product.updatedAt, id, row.data));
    }
    statements.push(db.prepare(
      'UPDATE products SET code = ?, stock = ?, data = ?, updated_at = ? WHERE id = ? AND data = ?',
    ).bind(product.code, product.stock, JSON.stringify(product), product.updatedAt, id, row.data));
    const results = await db.batch(statements);
    if (!results[results.length - 1]?.meta?.changes) return error('El producto cambió en otra sesión. Recarga y vuelve a intentar.', 409);
    if (statements.length > 1 && !results[0]?.meta?.changes) return error('No se pudo registrar el ajuste de stock.', 409);
    return json({ product });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'No se pudo actualizar el producto.';
    return error(message, message.includes('UNIQUE') ? 409 : 400);
  }
}

async function recordMovement(db: D1Database, input: Record<string, unknown>, user: SessionUser): Promise<Response> {
  const productId = typeof input.productId === 'string' ? input.productId : '';
  const type = input.type;
  const quantity = Number(input.quantity);
  const reason = (typeof input.reason === 'string' ? input.reason.trim().slice(0, 500) : '') || 'Movimiento de inventario';
  const requestId = input.requestId ?? crypto.randomUUID();
  if (typeof requestId !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(requestId)) {
    return error('Identificador de movimiento inválido.', 400);
  }
  if (!productId || !['ENTRADA', 'SALIDA', 'AJUSTE', 'MERMA'].includes(String(type)) || !Number.isInteger(quantity) || quantity < 1 || quantity > 100_000) {
    return error('Movimiento o cantidad no válidos.', 400);
  }
  if (user.role === 'cajero' && type !== 'SALIDA') return error('El cajero solo puede registrar salidas. Solicita al administrador las entradas, ajustes o mermas.', 403, 'forbidden');
  const replay = async () => {
    const existing = await db.prepare(`SELECT ${movementFields} FROM movements WHERE id = ?`).bind(requestId).first();
    if (!existing) return null;
    if (existing.user !== user.username || existing.productId !== productId || existing.type !== type ||
        existing.quantity !== quantity || existing.reason !== reason) {
      return error('Ese identificador ya pertenece a otro movimiento.', 409);
    }
    const current = await db.prepare('SELECT data FROM products WHERE id = ?').bind(productId).first<{ data: string }>();
    return json({
      product: current ? productForRole(parseProduct(current), user.role) : undefined,
      movement: user.role === 'admin' ? existing : undefined,
    });
  };
  const previous = await replay();
  if (previous) return previous;
  const row = await db.prepare('SELECT data, stock FROM products WHERE id = ?').bind(productId).first<{ data: string; stock: number }>();
  if (!row) return await replay() ?? error('Producto no encontrado.', 404);
  const product = parseProduct(row);
  const previousStock = Number(row.stock);
  let newStock = previousStock;
  if (type === 'ENTRADA') newStock += quantity;
  if (type === 'SALIDA' || type === 'MERMA') {
    if (quantity > previousStock) return await replay() ?? error('Stock insuficiente para este movimiento.', 409);
    newStock -= quantity;
  }
  if (type === 'AJUSTE') newStock = quantity;
  const date = new Date().toISOString();
  const movement = {
    id: requestId, productId, productName: product.name, productCode: product.code,
    type, quantity, previousStock, newStock, reason, date, user: user.username,
  };
  const updatedProduct = { ...product, stock: newStock, updatedAt: date };
  const insert = db.prepare(
    `INSERT INTO movements (id, product_id, product_name, product_code, type, quantity, previous_stock, new_stock, reason, username, created_at)
     SELECT ?, id, ?, ?, ?, ?, ?, ?, ?, ?, ? FROM products WHERE id = ? AND data = ?`,
  ).bind(movement.id, product.name, product.code, type, quantity, previousStock, newStock, movement.reason, user.username, date, productId, row.data);
  const update = db.prepare(
    'UPDATE products SET stock = ?, data = ?, updated_at = ? WHERE id = ? AND data = ?',
  ).bind(newStock, JSON.stringify(updatedProduct), date, productId, row.data);
  try {
    const results = await db.batch([insert, update]);
    if (!results[0]?.meta?.changes || !results[1]?.meta?.changes) {
      return await replay() ?? error('El stock cambió en otra sesión. Recarga e inténtalo de nuevo.', 409);
    }
  } catch (cause) {
    if (cause instanceof Error && cause.message.includes('UNIQUE')) {
      const previous = await replay();
      if (previous) return previous;
    }
    throw cause;
  }
  return json({ product: productForRole(updatedProduct, user.role), movement: user.role === 'admin' ? movement : undefined }, 201);
}

export async function onRequest(context: { request: Request; env: Env }): Promise<Response> {
  const { request } = context;
  let { env } = context;
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const method = request.method.toUpperCase();

  if (method !== 'GET' && !isSameOrigin(request)) return error('Origen de solicitud no permitido.', 403, 'invalid_origin');
  if (!hasDatabase(env)) return error('El servidor no tiene una base D1 vinculada.', 503, 'backend_not_configured');

  try {
    if (route[0] === 'health' && method === 'GET') {
      await env.DB.prepare('SELECT id FROM users LIMIT 1').first();
      return json({ ok: true });
    }
    if (route[0] === 'setup' && route[1] === 'status' && method === 'GET') {
      const count = await env.DB.prepare('SELECT COUNT(*) AS total FROM users').first<{ total: number }>();
      return json({ needsSetup: (count?.total || 0) === 0, configured: true });
    }
    if (route[0] === 'setup' && route.length === 1 && method === 'POST') return await setup(request, env);
    if (route[0] === 'auth' && route[1] === 'me' && method === 'GET' && !cookieValue(request, SESSION_COOKIE)) {
      return error('Inicia sesión para continuar.', 401, 'unauthorized');
    }
    if (!hasSessionSecret(env)) {
      const secret = await storedSessionSecret(env.DB);
      if (secret) env = { ...env, SESSION_SECRET: secret };
    }
    if (!hasSessionSecret(env) && route[0] === 'auth' && route[1] === 'login') {
      return error('Completa primero el alta del administrador.', 503, 'setup_required');
    }
    if (route[0] === 'auth' && route[1] === 'login' && method === 'POST') return await login(request, env);
    if (route[0] === 'auth' && route[1] === 'logout' && method === 'POST') {
      return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(request, '', 0) });
    }
    const parsedRevision = Number(url.searchParams.get('revision') ?? -1);
    const revision = Number.isSafeInteger(parsedRevision) ? parsedRevision : -1;
    if (route[0] === 'catalog' && method === 'GET') {
      if (route[1] === 'sync') return await inventorySnapshot(env.DB, revision);
      if (route[1] === 'business') return json({ business: (await getBusinessProfile(env.DB)).business });
      if (route[1] === 'photos' && route.length === 3) {
        const row = await env.DB.prepare(`SELECT data FROM products WHERE id = ? AND ${publicVisibility}`)
          .bind(decodeURIComponent(route[2])).first<{ data: string }>();
        return row ? json({ photos: productPhotos(parseProduct(row)) }) : error('Producto no encontrado.', 404);
      }
      const rows = await env.DB.prepare(`SELECT data FROM products WHERE ${publicVisibility} ${productOrder}`).all<{ data: string }>();
      return json({ products: (rows.results || []).map(parseProduct).map(publicProduct), business: (await getBusinessProfile(env.DB)).business });
    }

    const session = await getSession(request, env);
    if (!session) return error('Inicia sesión para continuar.', 401, 'unauthorized');
    const { user } = session;

    if (route[0] === 'auth' && route[1] === 'me' && method === 'GET') {
      return json({ user: sessionDetails(session) });
    }
    if (route[0] === 'auth' && route[1] === 'activity' && route.length === 2 && method === 'POST') {
      return await recordSessionActivity(request, env, session);
    }
    if (route[0] === 'business' && route.length === 1 && (method === 'GET' || method === 'PUT')) {
      const denied = requireRole(user, 'admin');
      if (denied) return denied;
      return method === 'GET' ? json(await getBusinessProfile(env.DB)) : await saveBusinessProfile(request, env.DB);
    }

    if (route[0] === 'inventory' && route[1] === 'sync' && method === 'GET') {
      return await inventorySnapshot(env.DB, revision, user.role);
    }

    if (route[0] === 'inventory' && route[1] === 'backup' && method === 'GET') {
      const denied = requireRole(user, 'admin');
      if (denied) return denied;
      const [products, movements] = await env.DB.batch([
        env.DB.prepare(`SELECT data FROM products ${productOrder}`),
        env.DB.prepare(`SELECT ${movementFields} FROM movements ORDER BY created_at DESC`),
      ]);
      return json({
        version: 1,
        exportedAt: new Date().toISOString(),
        products: (products.results as { data: string }[] || []).map(parseProduct),
        movements: movements.results || [],
        business: (await getBusinessProfile(env.DB)).business,
      });
    }

    if (route[0] === 'products' && route.length === 1 && method === 'GET') {
      const rows = await env.DB.prepare(`SELECT data FROM products ${productOrder}`).all<{ data: string }>();
      return json({ products: (rows.results || []).map(parseProduct).map(product => productForRole(product, user.role)) });
    }
    if (route[0] === 'products' && route.length === 1 && method === 'POST') {
      const denied = requireRole(user, 'admin');
      if (denied) return denied;
      const body = await readBody(request);
      return body ? createProduct(env.DB, body, user) : error('Datos de producto no válidos.', 400);
    }
    if (route[0] === 'products' && route[1] === 'import' && route.length === 2 && method === 'POST') {
      const denied = requireRole(user, 'admin');
      if (denied) return denied;
      const body = await readBody(request);
      return body ? await importProducts(env.DB, body, user) : error('Datos de carga inválidos.', 400);
    }
    if (route[0] === 'products' && route.length === 2 && method === 'PUT') {
      const denied = requireRole(user, 'admin');
      if (denied) return denied;
      const body = await readBody(request);
      return body ? updateProduct(env.DB, decodeURIComponent(route[1]), body, user) : error('Datos de producto no válidos.', 400);
    }
    if (route[0] === 'products' && route.length === 3 && route[2] === 'visibility' && method === 'PATCH') {
      const denied = requireRole(user, 'admin');
      if (denied) return denied;
      const body = await readBody(request);
      if (typeof body?.showInCatalog !== 'boolean') return error('La visibilidad del producto no es válida.', 400);
      const updatedAt = new Date().toISOString();
      const updated = await env.DB.prepare(`UPDATE products
        SET data = json_set(data, '$.showInCatalog', json(?), '$.updatedAt', ?), updated_at = ?
        WHERE id = ?`)
        .bind(JSON.stringify(body.showInCatalog), updatedAt, updatedAt, decodeURIComponent(route[1])).run();
      return updated.meta?.changes ? json({ ok: true }) : error('Producto no encontrado.', 404);
    }
    if (route[0] === 'products' && route.length === 2 && method === 'DELETE') {
      const denied = requireRole(user, 'admin');
      if (denied) return denied;
      const result = await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(decodeURIComponent(route[1])).run();
      return result.meta?.changes ? json({ ok: true }) : error('Producto no encontrado.', 404);
    }
    if (route[0] === 'movements' && route.length === 1 && method === 'GET') {
      const denied = requireRole(user, 'admin');
      if (denied) return denied;
      const rows = await env.DB.prepare(`SELECT ${movementFields} FROM movements ORDER BY created_at DESC LIMIT 2000`).all();
      return json({ movements: rows.results || [] });
    }
    if (route[0] === 'movements' && route.length === 1 && method === 'POST') {
      const body = await readBody(request);
      return body ? await recordMovement(env.DB, body, user) : error('Datos de movimiento no válidos.', 400);
    }
    if (route[0] === 'users' && route.length === 1 && method === 'GET') {
      const denied = requireRole(user, 'admin');
      if (denied) return denied;
      const rows = await env.DB.prepare('SELECT id, username, name, role, active, created_at AS createdAt FROM users ORDER BY name COLLATE NOCASE').all();
      return json({ users: rows.results || [] });
    }
    if (route[0] === 'users' && route.length === 1 && method === 'POST') {
      const denied = requireRole(user, 'admin');
      if (denied) return denied;
      const body = await readBody(request);
      if (!body) return error('Datos de usuario no válidos.', 400);
      try {
        const created = await createUser(env.DB, body);
        return json({ user: { id: created.id, ...cleanUser(created) } }, 201);
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : 'No se pudo crear el usuario.';
        return error(message, message.includes('UNIQUE') ? 409 : 400);
      }
    }
    if (route[0] === 'users' && route.length === 3 && route[2] === 'password' && method === 'PATCH') {
      const denied = requireRole(user, 'admin');
      if (denied) return denied;
      return await changeUserPassword(request, env, user, decodeURIComponent(route[1]));
    }
    if (route[0] === 'users' && route.length === 2 && method === 'PATCH') {
      const denied = requireRole(user, 'admin');
      if (denied) return denied;
      const body = await readBody(request);
      if (!body || typeof body.active !== 'boolean') return error('Estado de usuario no válido.', 400);
      const targetId = decodeURIComponent(route[1]);
      if (targetId === user.id && !body.active) return error('No puedes desactivar tu propia cuenta.', 400);
      const result = await env.DB.prepare(
        `UPDATE users SET active = ? WHERE id = ? AND (
           ? = 1 OR role <> 'admin' OR active = 0 OR
           (SELECT COUNT(*) FROM users WHERE role = 'admin' AND active = 1) > 1
         )`,
      ).bind(body.active ? 1 : 0, targetId, body.active ? 1 : 0).run();
      if (result.meta?.changes) return json({ ok: true });
      const targetExists = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(targetId).first<{ id: string }>();
      return targetExists
        ? error('Debe quedar al menos un administrador activo.', 409)
        : error('Usuario no encontrado.', 404);
    }
    return error('Ruta no encontrada.', 404, 'not_found');
  } catch (cause) {
    console.error('API request failed', cause instanceof Error ? cause.message : 'unknown error');
    return error('No se pudo completar la solicitud.', 500, 'internal_error');
  }
}
