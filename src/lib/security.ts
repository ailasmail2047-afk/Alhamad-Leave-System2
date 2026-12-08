import type { User } from './types';

const subtle = typeof window !== 'undefined' && window.crypto && window.crypto.subtle;

const hx = (b: ArrayBuffer | Uint8Array): string =>
  [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

const unhx = (h: string): Uint8Array =>
  Uint8Array.from((h.match(/../g) || []).map((x) => parseInt(x, 16)));

const SK: number[] = [];
const SH0: number[] = [];
(() => {
  let c = 0;
  for (let n = 2; c < 64; n++) {
    let p = true;
    for (let i = 2; i * i <= n; i++) {
      if (n % i === 0) {
        p = false;
        break;
      }
    }
    if (p) {
      if (c < 8) SH0[c] = (Math.pow(n, 1 / 2) % 1) * 4294967296 | 0;
      SK[c] = (Math.pow(n, 1 / 3) % 1) * 4294967296 | 0;
      c++;
    }
  }
})();

function sha256js(m: Uint8Array): Uint8Array {
  const l = m.length;
  const nb = ((l + 9 + 63) >> 6) << 6;
  const b = new Uint8Array(nb);
  b.set(m);
  b[l] = 128;
  const dv = new DataView(b.buffer);
  dv.setUint32(nb - 4, (l * 8) >>> 0);
  dv.setUint32(nb - 8, Math.floor((l * 8) / 4294967296));
  const h = SH0.slice();
  const w = new Array<number>(64);
  for (let o = 0; o < nb; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15];
      const c = w[i - 2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((c >>> 17) | (c << 15)) ^ ((c >>> 19) | (c << 13)) ^ (c >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b2, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + SK[i] + w[i]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const mj = (a & b2) ^ (a & c) ^ (b2 & c);
      const t2 = (S0 + mj) | 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = b2;
      b2 = a;
      a = (t1 + t2) | 0;
    }
    h[0] = (h[0] + a) | 0;
    h[1] = (h[1] + b2) | 0;
    h[2] = (h[2] + c) | 0;
    h[3] = (h[3] + d) | 0;
    h[4] = (h[4] + e) | 0;
    h[5] = (h[5] + f) | 0;
    h[6] = (h[6] + g) | 0;
    h[7] = (h[7] + hh) | 0;
  }
  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  h.forEach((x, i) => ov.setUint32(i * 4, x));
  return out;
}

const cat = (a: Uint8Array, b: Uint8Array): Uint8Array => {
  const r = new Uint8Array(a.length + b.length);
  r.set(a);
  r.set(b, a.length);
  return r;
};

function hmacjs(key: Uint8Array, msg: Uint8Array): Uint8Array {
  let k0 = key;
  if (k0.length > 64) k0 = sha256js(k0);
  const k = new Uint8Array(64);
  k.set(k0);
  return sha256js(cat(k.map((x) => x ^ 92), sha256js(cat(k.map((x) => x ^ 54), msg))));
}

function pbkjs(pw: string, salt: Uint8Array, it: number): Uint8Array {
  const key = new TextEncoder().encode(pw);
  let u = hmacjs(key, cat(salt, Uint8Array.of(0, 0, 0, 1)));
  const t = u.slice();
  for (let i = 1; i < it; i++) {
    u = hmacjs(key, u);
    for (let j = 0; j < 32; j++) t[j] ^= u[j];
  }
  return t;
}

async function pbk(pw: string, saltHex: string, it: number): Promise<string> {
  const salt = unhx(saltHex);
  if (subtle) {
    try {
      const k = await subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
      return hx(await subtle.deriveBits({ name: 'PBKDF2', salt: salt as BufferSource, iterations: it, hash: 'SHA-256' }, k, 256));
    } catch {
      // fallback to pure JS
    }
  }
  await new Promise((r) => setTimeout(r, 0));
  return hx(pbkjs(pw, salt, it));
}

const eqs = (a: string | undefined, b: string | undefined): boolean => {
  const sa = String(a || '');
  const sb = String(b || '');
  if (sa.length !== sb.length) return false;
  let d = 0;
  for (let i = 0; i < sa.length; i++) d |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  return d === 0;
};

export async function hashPw(pw: string): Promise<{ h: string; s: string; it: number; v: number }> {
  const s = hx(crypto.getRandomValues(new Uint8Array(16)));
  const it = subtle ? 150000 : 20000;
  return { h: await pbk(pw, s, it), s, it, v: 2 };
}

const weakHash = (pw: string): string => {
  let h = 0;
  for (const c of 'ins:' + pw) h = (h * 31 + c.charCodeAt(0)) | 0;
  return 'f' + h;
};

export async function checkPw(u: User, pw: string): Promise<boolean> {
  if (u.v === 2 && u.s) return eqs(await pbk(pw, u.s, u.it || 150000), u.h);
  if (u.h && /^f-?\d+$/.test(u.h)) return eqs(weakHash(pw), u.h);
  return eqs(hx(sha256js(new TextEncoder().encode('ins:' + pw))), u.h);
}

export async function setPw(u: User, pw: string): Promise<void> {
  const r = await hashPw(pw);
  delete u.s;
  delete u.it;
  delete u.v;
  Object.assign(u, r);
}

export const pbkDummy = (): Promise<string> =>
  pbk('x', '00112233445566778899aabbccddeeff', subtle ? 150000 : 20000);

export function pwErr(p: string, u?: string): string {
  if (p.length < 8) return 'كلمة المرور 8 أحرف على الأقل';
  if (!/[A-Za-z\u0600-\u06FF]/.test(p) || !/\d/.test(p)) {
    return 'كلمة المرور يجب أن تحتوي على حروف وأرقام';
  }
  const weakList = [
    'admin123',
    'password1',
    '12345678',
    '123456789',
    'qwerty123',
    'admin1234',
    'password123',
    'abc12345',
  ];
  if (weakList.includes(p.toLowerCase()) || (u && p.toLowerCase() === String(u).toLowerCase())) {
    return 'كلمة المرور ضعيفة أو شائعة، اختر غيرها';
  }
  return '';
}
