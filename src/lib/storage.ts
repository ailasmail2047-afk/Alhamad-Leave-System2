import type { AuditEntry, StoredFile } from './types';

const mem: Record<string, unknown> = {};

export function ld<T>(k: string, d: T): T {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : d;
  } catch {
    return (mem[k] as T) ?? d;
  }
}

export function sv(k: string, v: unknown): boolean {
  mem[k] = v;
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

export const today = (): string => new Date().toISOString().slice(0, 10);

export const addMonths = (d: string, m: number): string => {
  const x = new Date(d);
  if (isNaN(x.getTime())) return d;
  x.setMonth(x.getMonth() + m);
  return x.toISOString().slice(0, 10);
};

export const monthsBetween = (a: string, b: string): number => {
  const x = new Date(a);
  const y = new Date(b);
  let m = (y.getFullYear() - x.getFullYear()) * 12 + y.getMonth() - x.getMonth();
  if (y.getDate() < x.getDate()) m--;
  return Math.max(1, m);
};

export const fmt = (n: number | string | undefined | null): string =>
  Number(n || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ج.م';

export const n2 = (n: number | string | undefined | null): string =>
  Number(n || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fmtEn2 = (n: number | string | undefined | null): string =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fmtDateSlash = (d: string | undefined | null): string => {
  if (!d) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d.trim());
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return d;
};

const AR_ONES = [
  '',
  'واحد',
  'اثنان',
  'ثلاثة',
  'أربعة',
  'خمسة',
  'ستة',
  'سبعة',
  'ثمانية',
  'تسعة',
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
];
const AR_TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const AR_HUNDREDS = [
  '',
  'مائة',
  'مائتان',
  'ثلاثمائة',
  'أربعمائة',
  'خمسمائة',
  'ستمائة',
  'سبعمائة',
  'ثمانمائة',
  'تسعمائة',
];

function arUnder1000(n: number): string {
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h > 0) parts.push(AR_HUNDREDS[h]);
  if (rem > 0) {
    if (rem < 20) {
      parts.push(AR_ONES[rem]);
    } else {
      const o = rem % 10;
      const t = Math.floor(rem / 10);
      if (o > 0) parts.push(`${AR_ONES[o]} و${AR_TENS[t]}`);
      else parts.push(AR_TENS[t]);
    }
  }
  return parts.join(' و');
}

function arGroup(n: number, singular: string, dual: string, plural: string): string {
  if (n === 0) return '';
  if (n === 1) return singular;
  if (n === 2) return dual;
  if (n >= 3 && n <= 10) return `${arUnder1000(n)} ${plural}`;
  return `${arUnder1000(n)} ${singular}`;
}

export function tafqeetEGP(amount: number | string | undefined | null): string {
  const val = Math.max(0, Number(amount || 0));
  const totalPiasters = Math.round(val * 100);
  const pounds = Math.floor(totalPiasters / 100);
  const piasters = totalPiasters % 100;

  if (pounds === 0 && piasters === 0) return 'صفر جنيه فقط لا غير';

  const parts: string[] = [];
  const millions = Math.floor(pounds / 1_000_000);
  const thousands = Math.floor((pounds % 1_000_000) / 1000);
  const rest = pounds % 1000;

  if (millions > 0) parts.push(arGroup(millions, 'مليون', 'مليونان', 'ملايين'));
  if (thousands > 0) parts.push(arGroup(thousands, 'ألف', 'ألفان', 'آلاف'));
  if (rest > 0) parts.push(arUnder1000(rest));

  const out: string[] = [];
  if (pounds > 0) {
    out.push(`${parts.join(' و')} جنيه`);
  }
  if (piasters > 0) {
    out.push(`${arUnder1000(piasters)} قرش`);
  }
  return `${out.join(' و')} فقط لا غير`;
}

export const uAt = (t: number): string => {
  if (!t) return '01/01/0001 00:00:00';
  const x = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(x.getDate())}/${p(x.getMonth() + 1)}/${x.getFullYear()} ${p(x.getHours())}:${p(x.getMinutes())}:${p(x.getSeconds())}`;
};

export const uSize = (n: number): string =>
  n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

export function recordAudit(user: string | undefined, ev: string, d = ''): void {
  try {
    const a = ld<AuditEntry[]>('ins_audit', []);
    a.unshift({ t: Date.now(), u: user || '-', ev, d });
    sv('ins_audit', a.slice(0, 500));
  } catch {
    // ignore storage quota failures on audit
  }
}

export function packImg(file: File): Promise<string | null> {
  return new Promise((res) => {
    const fr = new FileReader();
    fr.onload = () => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, 700 / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = im.width * k;
        c.height = im.height * k;
        c.getContext('2d')?.drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.6));
      };
      im.onerror = () => res(null);
      im.src = String(fr.result);
    };
    fr.onerror = () => res(null);
    fr.readAsDataURL(file);
  });
}

let fdb: IDBDatabase | null = null;

function fopen(): Promise<IDBDatabase> {
  if (fdb) return Promise.resolve(fdb);
  return new Promise((ok, no) => {
    if (!window.indexedDB) return no(new Error('المتصفح لا يدعم تخزين الملفات'));
    const r = indexedDB.open('ins_files', 1);
    r.onupgradeneeded = () => {
      const st = r.result.createObjectStore('f', { keyPath: 'id' });
      st.createIndex('pno', 'pno');
    };
    r.onsuccess = () => {
      fdb = r.result;
      ok(fdb);
    };
    r.onerror = () => no(r.error || new Error('تعذر فتح مخزن الملفات'));
  });
}

function ftx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return fopen().then(
    (db) =>
      new Promise((ok, no) => {
        const t = db.transaction('f', mode);
        const q = fn(t.objectStore('f'));
        let res: T;
        q.onsuccess = () => {
          res = q.result;
        };
        t.oncomplete = () => ok(res);
        t.onerror = t.onabort = () => no(t.error || new Error('خطأ في التخزين'));
      }),
  );
}

export const fList = (pno: string): Promise<StoredFile[]> =>
  ftx('readonly', (s) => s.index('pno').getAll(pno));

export const fPut = (rec: StoredFile): Promise<IDBValidKey> =>
  ftx('readwrite', (s) => s.put(rec));

export const fDel = (id: string): Promise<undefined> =>
  ftx('readwrite', (s) => s.delete(id));
