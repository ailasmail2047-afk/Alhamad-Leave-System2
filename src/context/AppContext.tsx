import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFP, PERMS } from '../lib/constants';
import { setPw } from '../lib/security';
import { ld, recordAudit, sv, today } from '../lib/storage';
import type {
  AssetRecord,
  ClaimRecord,
  ConditionItem,
  Customer,
  EndorsementRecord,
  PolicyCategory,
  PolicyRecord,
  Producer,
  ReinsuranceTreaty,
  RouteKey,
  User,
} from '../lib/types';

export interface EditContext {
  no: string;
  orig: PolicyRecord;
}

export interface RenewContext {
  no: string;
  mode: 'same' | 'new';
  fee: number;
  notes: string;
  start: string;
  end: string;
}

export interface WizardPrefill {
  name: string;
  start: string;
  months: number;
  product: string;
  ptype: string;
  prod: string;
  insured?: string;
  addr?: string;
}

interface AppContextValue {
  users: User[];
  setUsers: React.Dispatch<React.SetStateAction<User[]>>;
  me: User | null;
  setMe: React.Dispatch<React.SetStateAction<User | null>>;
  isAdmin: boolean;
  can: (perm: string) => boolean;
  canPII: boolean;
  logout: (msg?: string) => void;
  authNotice: string;
  setAuthNotice: React.Dispatch<React.SetStateAction<string>>;

  route: RouteKey;
  navigate: (r: RouteKey, opts?: { preserveDraft?: boolean }) => void;
  curCategory: PolicyCategory;
  setCurCategory: React.Dispatch<React.SetStateAction<PolicyCategory>>;

  docs: PolicyRecord[];
  saveDocs: (next: PolicyRecord[]) => void;
  claims: ClaimRecord[];
  saveClaims: (next: ClaimRecord[]) => void;
  ends: EndorsementRecord[];
  saveEnds: (next: EndorsementRecord[]) => void;
  custs: Customer[];
  saveCusts: (next: Customer[]) => void;
  custAuto: (f: Record<string, string>) => void;
  prods: Producer[];
  saveProds: (next: Producer[]) => void;
  assets: AssetRecord[];
  saveAssets: (next: AssetRecord[]) => void;
  ris: ReinsuranceTreaty[];
  saveRis: (next: ReinsuranceTreaty[]) => void;
  sysConds: ConditionItem[];
  saveSysConds: (next: ConditionItem[]) => void;
  delBuiltInConds: string[];
  saveDelBuiltInConds: (next: string[]) => void;

  visDoc: (d: PolicyRecord) => boolean;
  myDocs: () => PolicyRecord[];
  nextPolicyNo: (c: PolicyCategory) => string;

  editState: EditContext | null;
  setEditState: React.Dispatch<React.SetStateAction<EditContext | null>>;
  renewState: RenewContext | null;
  setRenewState: React.Dispatch<React.SetStateAction<RenewContext | null>>;
  viewDocNo: string | null;
  setViewDocNo: React.Dispatch<React.SetStateAction<string | null>>;
  copyDraft: PolicyRecord | null;
  setCopyDraft: React.Dispatch<React.SetStateAction<PolicyRecord | null>>;
  wizardPrefill: WizardPrefill | null;
  setWizardPrefill: React.Dispatch<React.SetStateAction<WizardPrefill | null>>;

  // Cross-page deep-links
  preselectedEndPolicy: string;
  setPreselectedEndPolicy: React.Dispatch<React.SetStateAction<string>>;
  preselectedUploadPolicy: string;
  setPreselectedUploadPolicy: React.Dispatch<React.SetStateAction<string>>;
  preselectedRaPolicy: string;
  setPreselectedRaPolicy: React.Dispatch<React.SetStateAction<string>>;
  preselectedClaimPolicy: string;
  setPreselectedClaimPolicy: React.Dispatch<React.SetStateAction<string>>;

  // Modals
  wizOpen: boolean;
  setWizOpen: React.Dispatch<React.SetStateAction<boolean>>;
  renOpen: boolean;
  openRenModal: (pno?: string) => void;
  closeRenModal: () => void;
  renDefaultPolicy: string;
  prodModalOpen: boolean;
  setProdModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  pwModalOpen: boolean;
  pwForced: boolean;
  openPwModal: (forced?: boolean) => void;
  closePwModal: () => void;

  theme: 'light' | 'dark';
  toggleTheme: () => void;
  audit: (ev: string, d?: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const IDLE_MS = 15 * 60 * 1000;

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [users, setUsersState] = useState<User[]>(() => {
    const loaded = ld<User[]>('ins_users', []);
    return loaded.map((u) => (u.u === 'admin' ? { ...u, role: 'مدير' } : u));
  });
  const [me, setMe] = useState<User | null>(null);
  const [authNotice, setAuthNotice] = useState('');
  const [route, setRoute] = useState<RouteKey>('home');
  const [curCategory, setCurCategory] = useState<PolicyCategory>('gen');

  const [docs, setDocs] = useState<PolicyRecord[]>(() => {
    const loaded = ld<PolicyRecord[]>('ins_docs', []);
    let migrated = false;
    const fixed = loaded.map((d) => {
      if (d.f && d.f.kind === 'مسؤولية مدنية') {
        migrated = true;
        return { ...d, f: { ...d.f, kind: 'تأمين المسئولية المدنية' } };
      }
      return d;
    });
    if (migrated) sv('ins_docs', fixed);
    return fixed;
  });

  const [claims, setClaims] = useState<ClaimRecord[]>(() => ld<ClaimRecord[]>('ins_claims', []));
  const [ends, setEnds] = useState<EndorsementRecord[]>(() => ld<EndorsementRecord[]>('ins_end', []));
  const [custs, setCusts] = useState<Customer[]>(() => {
    const loaded = ld<Customer[]>('ins_cust', []);
    if (!loaded.length) {
      const initialDocs = ld<PolicyRecord[]>('ins_docs', []);
      if (initialDocs.length) {
        const auto: Customer[] = [];
        [...initialDocs].reverse().forEach((d) => {
          if (d.f?.name && !auto.some((c) => c.name === d.f.name)) {
            auto.push({
              code: String(10001 + auto.length),
              name: d.f.name,
              type: d.f.ptype || 'فردي',
              nid: d.f.nid || '',
              phone: d.f.phone || '',
              addr: d.f.addr || '',
              date: d.date || today(),
              by: d.by || '',
            });
          }
        });
        sv('ins_cust', auto);
        return auto;
      }
    }
    return loaded;
  });
  const [prods, setProds] = useState<Producer[]>(() => ld<Producer[]>('ins_prod', []));
  const [assets, setAssets] = useState<AssetRecord[]>(() => ld<AssetRecord[]>('ins_ast', []));
  const [ris, setRis] = useState<ReinsuranceTreaty[]>(() => ld<ReinsuranceTreaty[]>('ins_ri', []));
  const [sysConds, setSysConds] = useState<ConditionItem[]>(() => ld<ConditionItem[]>('ins_conds_v2', []));
  const [delBuiltInConds, setDelBuiltInConds] = useState<string[]>(() =>
    ld<string[]>('ins_conds_del_v2', []),
  );

  const [editState, setEditState] = useState<EditContext | null>(null);
  const [renewState, setRenewState] = useState<RenewContext | null>(null);
  const [viewDocNo, setViewDocNo] = useState<string | null>(null);
  const [copyDraft, setCopyDraft] = useState<PolicyRecord | null>(null);
  const [wizardPrefill, setWizardPrefill] = useState<WizardPrefill | null>(null);

  const [preselectedEndPolicy, setPreselectedEndPolicy] = useState('');
  const [preselectedUploadPolicy, setPreselectedUploadPolicy] = useState('');
  const [preselectedRaPolicy, setPreselectedRaPolicy] = useState('');
  const [preselectedClaimPolicy, setPreselectedClaimPolicy] = useState('');

  const [wizOpen, setWizOpen] = useState(false);
  const [renOpen, setRenOpen] = useState(false);
  const [renDefaultPolicy, setRenDefaultPolicy] = useState('');
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [pwForced, setPwForced] = useState(false);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('ins_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('ins_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  // Bootstrap default admin user if empty
  useEffect(() => {
    if (users.length === 0) {
      (async () => {
        const a0: User = { n: 'مدير النظام', u: 'admin', role: 'مدير', def: true };
        await setPw(a0, 'admin123');
        const next = [a0];
        sv('ins_users', next);
        setUsersState(next);
      })();
    }
  }, [users.length]);

  const setUsers: React.Dispatch<React.SetStateAction<User[]>> = useCallback((action) => {
    setUsersState((prev) => {
      const next = typeof action === 'function' ? action(prev) : action;
      sv('ins_users', next);
      return next;
    });
  }, []);

  const isAdmin = Boolean(me && (me.role === 'مدير' || me.u === 'admin'));
  const canPII = Boolean(isAdmin || (me && me.role === 'موظف تكويد'));
  const can = useCallback(
    (k: string) => {
      if (!me) return false;
      if (me.role === 'مدير' || me.u === 'admin') return true;
      return (me.perm || DEFP).includes(k);
    },
    [me],
  );

  const audit = useCallback(
    (ev: string, d = '') => {
      recordAudit(me?.u, ev, d);
    },
    [me],
  );

  const logout = useCallback(
    (msg?: string) => {
      if (me) recordAudit(me.u, msg ? 'logout-idle' : 'logout', me.u);
      setMe(null);
      setEditState(null);
      setRenewState(null);
      setViewDocNo(null);
      setCopyDraft(null);
      setWizardPrefill(null);
      setWizOpen(false);
      setRenOpen(false);
      setProdModalOpen(false);
      setPwModalOpen(false);
      setRoute('home');
      if (msg) setAuthNotice(msg);
    },
    [me],
  );

  // 15-minute idle auto-logout
  useEffect(() => {
    if (!me) return;
    let lastAct = Date.now();
    const bump = () => {
      lastAct = Date.now();
    };
    const events = ['click', 'keydown', 'touchstart', 'mousemove'];
    events.forEach((ev) => document.addEventListener(ev, bump, true));
    const timer = setInterval(() => {
      if (Date.now() - lastAct > IDLE_MS) {
        logout('انتهت الجلسة بسبب عدم النشاط (15 دقيقة)');
      }
    }, 20000);
    return () => {
      events.forEach((ev) => document.removeEventListener(ev, bump, true));
      clearInterval(timer);
    };
  }, [me, logout]);

  const saveDocs = useCallback((next: PolicyRecord[]) => {
    setDocs(next);
    if (!sv('ins_docs', next.slice(0, 60))) {
      sv(
        'ins_docs',
        next.map((d) => ({ ...d, imgs: [] })).slice(0, 60),
      );
    }
  }, []);

  const saveClaims = useCallback((next: ClaimRecord[]) => {
    setClaims(next);
    if (!sv('ins_claims', next)) {
      sv(
        'ins_claims',
        next.map((x) => ({ ...x, imgs: [] })),
      );
    }
  }, []);

  const saveEnds = useCallback((next: EndorsementRecord[]) => {
    setEnds(next);
    sv('ins_end', next);
  }, []);

  const saveCusts = useCallback((next: Customer[]) => {
    setCusts(next);
    sv('ins_cust', next);
  }, []);

  const custAuto = useCallback(
    (f: Record<string, string>) => {
      if (!f || !f.name) return;
      setCusts((prev) => {
        if (prev.some((c) => c.name === f.name)) return prev;
        const nextCode = String(Math.max(10000, ...prev.map((c) => +c.code || 0)) + 1);
        const next = [
          ...prev,
          {
            code: nextCode,
            name: f.name,
            type: f.ptype || 'فردي',
            nid: f.nid || '',
            phone: f.phone || '',
            addr: f.addr || '',
            date: today(),
            by: me?.n || '',
          },
        ];
        sv('ins_cust', next);
        return next;
      });
    },
    [me],
  );

  const saveProds = useCallback((next: Producer[]) => {
    setProds(next);
    sv('ins_prod', next);
  }, []);

  const saveAssets = useCallback((next: AssetRecord[]) => {
    setAssets(next);
    sv('ins_ast', next);
  }, []);

  const saveRis = useCallback((next: ReinsuranceTreaty[]) => {
    setRis(next);
    sv('ins_ri', next);
  }, []);

  const saveSysConds = useCallback((next: ConditionItem[]) => {
    setSysConds(next);
    sv('ins_conds_v2', next);
  }, []);

  const saveDelBuiltInConds = useCallback((next: string[]) => {
    setDelBuiltInConds(next);
    sv('ins_conds_del_v2', next);
  }, []);

  const isMgrDoc = useCallback(
    (d: PolicyRecord) => {
      const u = users.find((x) => x.u === d.byU);
      return u ? u.role === 'مدير' || u.u === 'admin' : d.byU === 'admin';
    },
    [users],
  );

  const visDoc = useCallback(
    (d: PolicyRecord) => isAdmin || d.byU === me?.u || isMgrDoc(d),
    [isAdmin, me, isMgrDoc],
  );

  const myDocs = useCallback(() => docs.filter(visDoc), [docs, visDoc]);

  const nextPolicyNo = useCallback(
    (c: PolicyCategory) => {
      const pre = c === 'car' ? 'MOT-' : 'GEN-';
      const y = new Date().getFullYear();
      const mx = Math.max(
        0,
        ...docs.filter((d) => d.no.startsWith(pre + y)).map((d) => +d.no.split('-')[2] || 0),
      );
      return pre + y + '-' + String(mx + 1).padStart(5, '0');
    },
    [docs],
  );

  const navigate = useCallback(
    (k: RouteKey, opts?: { preserveDraft?: boolean }) => {
      if (k === 'cust' && !can('cust')) return;
      if (k === 'ast' && !can('ast')) return;
      if ((k === 'rep' || k === 'crep') && !can('rep')) return;
      if ((k === 'usr' || k === 'sec' || k === 'ri' || k === 'ra') && !isAdmin) return;
      if (k === 'clm' && !can('clm')) return;

      if (!opts?.preserveDraft) {
        setEditState(null);
        setRenewState(null);
        setViewDocNo(null);
        setCopyDraft(null);
        setWizardPrefill(null);
      }

      if (k === 'sgen' || k === 'gen') setCurCategory('gen');
      if (k === 'scar' || k === 'car') setCurCategory('car');
      setRoute(k);
      window.scrollTo(0, 0);
    },
    [can, isAdmin],
  );

  const openRenModal = useCallback((pno = '') => {
    setRenDefaultPolicy(pno);
    setRenOpen(true);
  }, []);

  const closeRenModal = useCallback(() => {
    setRenOpen(false);
    setRenDefaultPolicy('');
  }, []);

  const openPwModal = useCallback((forced = false) => {
    setPwForced(forced);
    setPwModalOpen(true);
  }, []);

  const closePwModal = useCallback(() => {
    if (!pwForced) setPwModalOpen(false);
  }, [pwForced]);

  // Check if user has any issuance permissions
  useEffect(() => {
    if (me?.def) {
      setPwForced(true);
      setPwModalOpen(true);
    }
  }, [me]);

  return (
    <AppContext.Provider
      value={{
        users,
        setUsers,
        me,
        setMe,
        isAdmin,
        can,
        canPII,
        logout,
        authNotice,
        setAuthNotice,
        route,
        navigate,
        curCategory,
        setCurCategory,
        docs,
        saveDocs,
        claims,
        saveClaims,
        ends,
        saveEnds,
        custs,
        saveCusts,
        custAuto,
        prods,
        saveProds,
        assets,
        saveAssets,
        ris,
        saveRis,
        sysConds,
        saveSysConds,
        delBuiltInConds,
        saveDelBuiltInConds,
        visDoc,
        myDocs,
        nextPolicyNo,
        editState,
        setEditState,
        renewState,
        setRenewState,
        viewDocNo,
        setViewDocNo,
        copyDraft,
        setCopyDraft,
        wizardPrefill,
        setWizardPrefill,
        preselectedEndPolicy,
        setPreselectedEndPolicy,
        preselectedUploadPolicy,
        setPreselectedUploadPolicy,
        preselectedRaPolicy,
        setPreselectedRaPolicy,
        preselectedClaimPolicy,
        setPreselectedClaimPolicy,
        wizOpen,
        setWizOpen,
        renOpen,
        openRenModal,
        closeRenModal,
        renDefaultPolicy,
        prodModalOpen,
        setProdModalOpen,
        pwModalOpen,
        pwForced,
        openPwModal,
        closePwModal,
        theme,
        toggleTheme,
        audit,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

export { PERMS };
