export type PolicyCategory = 'gen' | 'car';

export interface User {
  n: string; // full name
  u: string; // username
  role: string;
  perm?: string[];
  h?: string;
  s?: string;
  it?: number;
  v?: number;
  def?: boolean;
  tmp?: boolean;
}

export interface AuditEntry {
  t: number;
  u: string;
  ev: string;
  d: string;
}

export interface LockRecord {
  n: number;
  c: number;
  until: number;
}

export interface PremiumRow {
  n: string;
  on: boolean;
  sum: number;
  rate: number;
  man: boolean;
  ann: number;
  d: number;
  l: number;
  t: number;
  cp: number;
  cman?: boolean;
  cm?: number;
  basic: boolean;
  annual?: number;
  net?: number;
  tax?: number;
  comm?: number;
  due?: number;
}

export interface PolicyTerms {
  list: string[];
  ded: string;
  sp: string;
  ex: string;
}

export interface PolicyPremiumMeta {
  rows: PremiumRow[];
  mc: boolean;
  mv: number;
  due: number;
  fees: [string, number][];
  admin: number;
  renFee?: number;
  total: number;
}

export interface ReinsuranceRow {
  ag: string;
  k: 'QS' | 'SP' | 'XL' | 'FA';
  prem: number;
  man: boolean;
  pct?: number;
  custom?: boolean;
  desc?: string;
  limit?: number;
  commPct?: number;
}

export interface ReinsuranceGroup {
  id: string;
  desc: string;
  items: 'ALL' | string[];
  basis: '' | 'SI' | 'PML';
  type: '' | 'P' | 'N' | 'F';
  si: number;
  pml: number;
  np: number;
  risks: number;
  man: boolean;
  rows: ReinsuranceRow[];
  fixed: boolean;
  posted: {
    date: string;
    by: string;
    prem: number;
    comm: number;
    net: number;
  } | null;
}

export interface PolicyRecord {
  no: string;
  cur: PolicyCategory;
  f: Record<string, string>;
  c: {
    tot: number;
    prem: number;
    stamp: number;
    sup: number;
    fee: number;
  };
  pm?: PolicyPremiumMeta | null;
  tm?: PolicyTerms | null;
  imgs?: string[];
  end: string;
  date: string;
  by: string;
  byU: string;
  edited?: string;
  editedBy?: string;
  printed?: number;
  lastPrint?: string;
  copyRemoved?: string;
  copyRemovedBy?: string;
  closed?: {
    date: string;
    reason: string;
    refund: number;
    end: string;
    type: string;
  };
  cs?: string;
  renewals?: number;
  renewedOn?: string;
  renewedBy?: string;
  renewedFrom?: string;
  renewedTo?: string;
  icess?: number;
  ra?: {
    groups: ReinsuranceGroup[];
    upd: string;
    by: string;
  } | null;
}

export type EndorsementType = 'chg' | 'add' | 'ext' | 'red' | 'ren' | 'int' | 'cls' | 'clsf';

export interface EndorsementRecord {
  no: string;
  type: EndorsementType;
  pno: string;
  cur: PolicyCategory;
  client: string;
  eff: string;
  notes: string;
  by: string;
  byU: string;
  date: string;
  amt: number;
  fees: number;
  data: Record<string, any>;
}

export interface ClaimRecord {
  no: string;
  pno: string;
  cur: PolicyCategory;
  client: string;
  type: string;
  ad: string;
  rd: string;
  ds: string;
  am: number;
  ap: number;
  st: string;
  imgs: string[];
  by: string;
  byU: string;
}

export interface ReinsuranceTreaty {
  no: string;
  n: string;
  t: string;
  r: string;
  d: string;
  s: string;
  e: string;
  c: number;
  k: number;
  l: number;
  m: number;
  o: string;
  by: string;
  date: string;
}

export interface Producer {
  code: string;
  name: string;
  type: string;
  phone: string;
  comm: number;
  date?: string;
  by?: string;
}

export interface Customer {
  code: string;
  name: string;
  type: string;
  nid?: string;
  phone?: string;
  addr?: string;
  date?: string;
  by?: string;
}

export interface AssetRecord {
  bc: string;
  name: string;
  cat: string;
  loc: string;
  hd: string;
  dt: string;
  vl: number;
  st: string;
  nt: string;
  date?: string;
  by?: string;
}

export interface ConditionItem {
  id: string | number;
  custom?: boolean;
  type: 'general' | 'exception' | 'special';
  cat: string;
  title: string;
  text: string;
  by?: string;
  date?: string;
}

export interface StoredFile {
  id: string;
  pno: string;
  key: string;
  name: string;
  type: string;
  size: number;
  at: number;
  by: string;
  data: ArrayBuffer;
}

export type RouteKey =
  | 'home'
  | 'apps'
  | 'sgen'
  | 'scar'
  | 'gen'
  | 'car'
  | 'rep'
  | 'usr'
  | 'clm'
  | 'crep'
  | 'ri'
  | 'ra'
  | 'end_chg'
  | 'end_add'
  | 'end_ext'
  | 'end_red'
  | 'end_ren'
  | 'end_int'
  | 'end_cls'
  | 'end_clsf'
  | 'end_list'
  | 'prt'
  | 'upl'
  | 'cust'
  | 'sec'
  | 'ast'
  | 'conds';
