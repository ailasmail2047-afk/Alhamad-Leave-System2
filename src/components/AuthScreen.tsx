import React, { useState } from 'react';
import { ShieldCheck, Lock, User as UserIcon, FolderArchive } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { checkPw, pbkDummy, setPw } from '../lib/security';
import { ld, recordAudit, sv } from '../lib/storage';
import type { LockRecord } from '../lib/types';
import { PWAInstallButton } from './PWAInstallButton';

const LOCK_AFTER = 5;

export const AuthScreen: React.FC = () => {
  const { users, setUsers, setMe, authNotice, setAuthNotice } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthNotice('');
    const u = username.trim();
    const p = password;
    if (!u || !p) {
      setErr('أدخل اسم المستخدم وكلمة المرور');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const key = u.toLowerCase();
      const lockMap = ld<Record<string, LockRecord>>('ins_lock', {});
      const lock = lockMap[key] || { n: 0, c: 0, until: 0 };
      if (lock.until > Date.now()) {
        setErr(
          `تم قفل الدخول مؤقتًا بسبب محاولات خاطئة كثيرة. حاول بعد ${Math.ceil(
            (lock.until - Date.now()) / 60000,
          )} دقيقة`,
        );
        return;
      }

      const found = users.find((x) => x.u === u);
      let ok = false;
      if (found) {
        ok = await checkPw(found, p);
      } else {
        await pbkDummy();
      }

      if (!ok) {
        lock.n++;
        if (lock.n >= LOCK_AFTER) {
          lock.c++;
          lock.n = 0;
          lock.until = Date.now() + Math.min(60, 5 * lock.c) * 60000;
          recordAudit(u, 'login-locked', u);
        } else {
          recordAudit(u, 'login-fail', u);
        }
        lockMap[key] = lock;
        sv('ins_lock', lockMap);
        await new Promise((r) => setTimeout(r, 400));
        setErr('اسم المستخدم أو كلمة المرور غير صحيحة');
        return;
      }

      delete lockMap[key];
      sv('ins_lock', lockMap);

      let activeUser = found!;
      if (activeUser.v !== 2) {
        const upgraded = { ...activeUser };
        await setPw(upgraded, p);
        setUsers((prev) => prev.map((x) => (x.u === upgraded.u ? upgraded : x)));
        activeUser = upgraded;
      }

      recordAudit(activeUser.u, 'login', activeUser.u);
      setPassword('');
      setMe(activeUser);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-[#0f4c81] text-white flex items-center justify-center mb-4">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#0f4c81] dark:text-sky-400">
            الحمد للتأمين العام
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            منظومة إصدار وإدارة وثائق التأمين
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="login-u" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              اسم المستخدم
            </label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-u"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pr-10 pl-3 py-2.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0f4c81]"
                placeholder="أدخل اسم المستخدم"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-p" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              كلمة المرور
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-p"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pr-10 pl-3 py-2.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0f4c81]"
                placeholder="••••••••"
              />
            </div>
          </div>

          {(err || authNotice) && (
            <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
              {err || authNotice}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 bg-[#0f4c81] hover:bg-[#0c3c66] disabled:opacity-60 text-white font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {busy ? 'جارٍ التحقق...' : 'دخول إلى المنظومة'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1 text-center">
          <p>نسيت كلمة المرور؟ تواصل مع مدير النظام لإعادة تعيينها.</p>
          <div className="pt-2 space-y-2">
            <PWAInstallButton variant="auth" />
            {window.location.protocol !== 'file:' && (
              <a
                href="/downloads/alhamad-insurance-app.zip"
                download="alhamad-insurance-app.zip"
                className="w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                <FolderArchive className="w-3.5 h-3.5 text-[#0f4c81] dark:text-sky-400" />
                <span>تنزيل ملف البرنامج بالكامل (ZIP)</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
