// Cloudflare Workers compatible security + Supabase REST helpers.
// No Node.js-only crypto APIs are used here.

const enc = new TextEncoder();

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
function base64UrlToBytes(value) {
  const s = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = s + '='.repeat((4 - (s.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
function bytesToHex(bytes) {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}
async function sha256Hex(value) {
  return bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(value)))));
}
function constantTimeEqual(a, b) {
  const aa = a instanceof Uint8Array ? a : enc.encode(String(a));
  const bb = b instanceof Uint8Array ? b : enc.encode(String(b));
  if (aa.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < aa.length; i++) diff |= aa[i] ^ bb[i];
  return diff === 0;
}
function randomBytes(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}

export function createLib(env) {
  const SUPABASE_URL = String(env.SUPABASE_URL || '').replace(/\/$/, '');
  const SUPABASE_KEY = String(env.SUPABASE_SERVICE_ROLE_KEY || '');
  const SUPABASE_ANON_KEY = String(env.SUPABASE_ANON_KEY || '');

  function json(data, status = 200, extraHeaders = {}) {
    return new Response(JSON.stringify(data), {
      status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
        ...extraHeaders
      }
    });
  }

  function text(body, status = 200, extraHeaders = {}) {
    return new Response(body, {
      status,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
        ...extraHeaders
      }
    });
  }

  function ensureConfigured() {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      const err = new Error('Supabase environment variables are missing.');
      err.status = 503;
      throw err;
    }
  }

  async function db(table, { method = 'GET', query = {}, body, prefer } = {}) {
    ensureConfigured();
    if (!/^[a-z_]+$/.test(table)) throw new Error('Invalid database table.');
    const url = new URL(`${SUPABASE_URL}/rest/v1/${table}`);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
    const headers = {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      Accept: 'application/json'
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (prefer) headers.Prefer = prefer;
    const response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const raw = await response.text();
    let parsed = null;
    if (raw) {
      try { parsed = JSON.parse(raw); } catch { parsed = raw; }
    }
    if (!response.ok) {
      const err = new Error(parsed?.message || `Database request failed (${response.status})`);
      err.status = response.status >= 500 ? 503 : 400;
      err.database = parsed;
      throw err;
    }
    return parsed;
  }

  async function selectRows(table, query = {}) { return await db(table, { query }); }
  async function insertRow(table, body, select = '*') {
    const rows = await db(table, { method: 'POST', query: { select }, body, prefer: 'return=representation' });
    return Array.isArray(rows) ? rows[0] : rows;
  }
  async function patchRows(table, filters, body, select = '*') {
    const rows = await db(table, { method: 'PATCH', query: { ...filters, select }, body, prefer: 'return=representation' });
    return Array.isArray(rows) ? rows : [];
  }

  function normalizePhone(value) {
    let digits = String(value || '').replace(/\D/g, '');
    if (digits.startsWith('00880')) digits = digits.slice(2);
    if (digits.startsWith('0') && digits.length === 11) digits = `88${digits}`;
    if (digits.startsWith('880') && digits.length === 13) return `+${digits}`;
    if (digits.length === 11 && digits.startsWith('1')) return `+880${digits}`;
    return digits ? `+${digits}` : '';
  }
  function normaliseUsername(value) {
    return String(value || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40);
  }
  function cleanText(value, max = 500) {
    return String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
  }
  async function getClientIp(request) {
    const forwarded = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    return (await sha256Hex(forwarded)).slice(0, 32);
  }

  function secretCookie(request) {
    const raw = request.headers.get('cookie') || '';
    const found = raw.split(';').map(x => x.trim()).find(x => x.startsWith('milon_session='));
    if (!found) return '';
    try { return decodeURIComponent(found.slice('milon_session='.length)); } catch { return ''; }
  }
  function sessionCookie(token, maxAgeSeconds = 43200) {
    const maxAge = Math.max(0, Math.floor(maxAgeSeconds));
    return `milon_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
  }
  async function createSession(role, memberId = null) {
    const token = bytesToBase64Url(randomBytes(32));
    const tokenHash = await sha256Hex(token);
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
    await insertRow('sessions', { token_hash: tokenHash, role, member_id: memberId, expires_at: expiresAt });
    return { token, expiresAt };
  }
  async function getAuth(request) {
    const token = secretCookie(request);
    if (!token) return null;
    const tokenHash = await sha256Hex(token);
    const rows = await selectRows('sessions', {
      select: 'token_hash,role,member_id,expires_at', token_hash: `eq.${tokenHash}`,
      expires_at: `gt.${new Date().toISOString()}`, limit: '1'
    });
    if (!rows?.length) return null;
    const session = rows[0];
    if (session.role === 'member') {
      const members = await selectRows('members', {
        select: 'id,full_name,contact_number,telegram_username,username,plan_type,status,starts_at,expires_at,created_at',
        id: `eq.${session.member_id}`, limit: '1'
      });
      if (!members?.length) return null;
      return { ...session, member: members[0] };
    }
    return session;
  }
  async function revokeSession(request) {
    const token = secretCookie(request);
    if (!token) return;
    const tokenHash = await sha256Hex(token);
    await db('sessions', { method: 'DELETE', query: { token_hash: `eq.${tokenHash}` } });
  }
  async function requireRole(request, role) {
    const auth = await getAuth(request);
    if (!auth || auth.role !== role) {
      const err = new Error('এই অংশটি ব্যবহারের অনুমতি নেই। আবার লগইন করুন।');
      err.status = 401;
      throw err;
    }
    if (role === 'member' && auth.member.status !== 'active') {
      const err = new Error('আপনার অ্যাকাউন্ট Admin সাময়িকভাবে বন্ধ রেখেছেন।');
      err.status = 403;
      throw err;
    }
    return auth;
  }

  function decodeBase32(secret) {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const value = String(secret || '').replace(/\s+/g, '').toUpperCase().replace(/=+$/, '');
    if (!/^[A-Z2-7]+$/.test(value)) return null;
    let bits = '';
    for (const char of value) bits += alphabet.indexOf(char).toString(2).padStart(5, '0');
    const bytes = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
    return new Uint8Array(bytes);
  }
  async function verifyTotp(base32Secret, inputCode, now = Date.now()) {
    const keyBytes = decodeBase32(base32Secret);
    const code = String(inputCode || '').replace(/\D/g, '');
    if (!keyBytes || keyBytes.length < 10 || !/^\d{6}$/.test(code)) return false;
    const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const step = Math.floor(now / 60000);
    for (const offset of [-1, 0, 1]) {
      const counter = BigInt(step + offset);
      const msg = new Uint8Array(8);
      let n = counter;
      for (let i = 7; i >= 0; i--) { msg[i] = Number(n & 255n); n >>= 8n; }
      const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg));
      const index = digest[digest.length - 1] & 0x0f;
      const binary = ((digest[index] & 0x7f) << 24) | ((digest[index + 1] & 0xff) << 16) |
        ((digest[index + 2] & 0xff) << 8) | (digest[index + 3] & 0xff);
      const expected = String(binary % 1000000).padStart(6, '0');
      if (constantTimeEqual(enc.encode(expected), enc.encode(code))) return true;
    }
    return false;
  }

  function authEmailForUsername(username) {
    // Synthetic, non-deliverable address: Supabase Auth validates email/password,
    // while members continue to sign in with their username in this portal.
    return `${normaliseUsername(username)}@members.tradermilon.invalid`;
  }
  async function createOrUpdateAuthUser(username, password, existingUserId = null) {
    ensureConfigured();
    if (!password || String(password).length < 10) {
      const err = new Error('Password কমপক্ষে ১০ অক্ষর হতে হবে।');
      err.status = 400;
      throw err;
    }
    const isUpdate = !!existingUserId;
    const endpoint = isUpdate
      ? `${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(existingUserId)}`
      : `${SUPABASE_URL}/auth/v1/admin/users`;
    const response = await fetch(endpoint, {
      method: isUpdate ? 'PUT' : 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ...(isUpdate ? {} : { email: authEmailForUsername(username), email_confirm: true }),
        password: String(password),
        user_metadata: { portal_username: normaliseUsername(username) }
      })
    });
    const raw = await response.text();
    let parsed = {};
    try { parsed = raw ? JSON.parse(raw) : {}; } catch { parsed = { message: raw }; }
    if (!response.ok || !parsed.id) {
      const err = new Error(parsed.msg || parsed.message || parsed.error_description || 'Supabase Auth user create/update failed.');
      err.status = response.status >= 500 ? 503 : 400;
      err.auth = parsed;
      throw err;
    }
    return { id: parsed.id };
  }
  async function verifyMemberPassword(username, password) {
    ensureConfigured();
    if (!SUPABASE_ANON_KEY) {
      const err = new Error('SUPABASE_ANON_KEY is missing.');
      err.status = 503;
      throw err;
    }
    const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email: authEmailForUsername(username), password: String(password || '') })
    });
    const raw = await response.text();
    let parsed = {};
    try { parsed = raw ? JSON.parse(raw) : {}; } catch { parsed = {}; }
    if (!response.ok || !parsed.user?.id) return null;
    return { id: parsed.user.id };
  }

  async function audit(actor, action, detail = '') {
    try { await insertRow('audit_logs', { actor, action, detail: cleanText(detail, 2000) }); }
    catch (err) { console.error('Audit write failed:', err.message); }
  }
  async function countRecentFailures(attemptKey) {
    const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const rows = await selectRows('auth_attempts', {
      select: 'id', attempt_key: `eq.${attemptKey}`,
      succeeded: 'eq.false', created_at: `gt.${since}`, limit: '100'
    });
    return rows.length;
  }
  async function recordAttempt(attemptKey, succeeded) {
    await insertRow('auth_attempts', { attempt_key: attemptKey, succeeded });
  }
  function getSettingMap(rows) {
    return Object.fromEntries((rows || []).map(row => [row.setting_key, row.setting_value]));
  }
  function safeMember(member) {
    if (!member) return null;
    const { password_hash, ...safe } = member;
    return safe;
  }
  function validMmState(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
    const currency = ['$', '€', '£', '৳'].includes(input.currency) ? input.currency : '$';
    const capital = Number(input.capital);
    const totalEvents = Math.trunc(Number(input.totalEvents));
    const expectedWins = Math.trunc(Number(input.expectedWins));
    const quota = Number(input.quota);
    if (!Number.isFinite(capital) || capital <= 0 || capital > 100000000) return null;
    if (!Number.isInteger(totalEvents) || totalEvents < 2 || totalEvents > 50) return null;
    if (!Number.isInteger(expectedWins) || expectedWins < 1 || expectedWins > totalEvents) return null;
    if (!Number.isFinite(quota) || quota <= 1.01 || quota > 25) return null;
    const events = Array.isArray(input.events) ? input.events.slice(0, totalEvents).map(ev => ({
      name: cleanText(ev?.name, 120), outcome: ['W', 'L'].includes(ev?.outcome) ? ev.outcome : ''
    })) : [];
    while (events.length < totalEvents) events.push({ name: '', outcome: '' });
    return { currency, capital, totalEvents, expectedWins, quota, events };
  }

  return {
    audit, cleanText, countRecentFailures, createSession, db, getAuth, getClientIp,
    createOrUpdateAuthUser, getSettingMap, insertRow, json, normalizePhone, normaliseUsername,
    patchRows, recordAttempt, requireRole, safeMember, selectRows, sessionCookie,
    text, verifyMemberPassword, verifyTotp, validMmState, revokeSession
  };
}
