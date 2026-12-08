import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEFP, PERMS, RPRESET } from '../lib/constants';
import { pwErr, setPw } from '../lib/security';
import type { User } from '../lib/types';

const ROLES = [
  'مدير',
  'موظف',
  'موظفة',
  'موظف إصدار سيارات',
  'موظف إصدار تأمينات عامة',
  'موظف تكويد',
];

export const UsersPage: React.FC = () => {
  const { users, setUsers, me, setMe, isAdmin, audit } = useApp();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('مدير');
  const [selectedPerms, setSelectedPerms] = useState<string[]>(PERMS.map((p) => p[0]));
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  const [resetPasswords, setResetPasswords] = useState<Record<string, string>>({});
  const [rowStatus, setRowStatus] = useState<Record<string, { type: 'err' | 'ok'; msg: string }>>(
    {},
  );
  const [confirmDelUser, setConfirmDelUser] = useState<string | null>(null);

  const handleRoleChange = (nextRole: string) => {
    setRole(nextRole);
    setSelectedPerms(nextRole === 'مدير' ? PERMS.map((p) => p[0]) : RPRESET[nextRole] || DEFP);
  };

  const toggleAddPerm = (key: string) => {
    setSelectedPerms((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key],
    );
  };

  const handleAddUser = async () => {
    setErr('');
    setOk('');
    if (!isAdmin) return;

    const n = fullName.trim();
    const u = username.trim();
    if (!n || !u) {
      setErr('أكمل الاسم واسم المستخدم وكلمة المرور');
      return;
    }
    const pe = pwErr(password, u);
    if (pe) {
      setErr(pe);
      return;
    }
    if (users.some((x) => x.u === u)) {
      setErr('اسم المستخدم موجود بالفعل');
      return;
    }

    const effectiveRole = u === 'admin' ? 'مدير' : role;
    const nu: User = {
      n,
      u,
      role: effectiveRole,
      perm: [...selectedPerms],
    };
    await setPw(nu, password);
    setUsers((prev) => [...prev, nu]);
    audit('user-add', u);
    setFullName('');
    setUsername('');
    setPassword('');
    setOk('تمت إضافة المستخدم');
  };

  const handleInlinePermToggle = (targetUsername: string, permKey: string) => {
    if (!isAdmin) return;
    setUsers((prev) =>
      prev.map((u) => {
        if (u.u !== targetUsername) return u;
        const curr = u.perm || DEFP;
        const next = curr.includes(permKey)
          ? curr.filter((x) => x !== permKey)
          : [...curr, permKey];
        const updated = { ...u, perm: next };
        if (me?.u === targetUsername) setMe(updated);
        return updated;
      }),
    );
  };

  const handleResetPassword = async (targetUser: User) => {
    if (!isAdmin) return;
    const newPw = resetPasswords[targetUser.u] || '';
    const pe = pwErr(newPw, targetUser.u);
    if (pe) {
      setRowStatus((prev) => ({
        ...prev,
        [targetUser.u]: { type: 'err', msg: pe },
      }));
      return;
    }

    const updatedUser: User = { ...targetUser };
    await setPw(updatedUser, newPw);
    delete updatedUser.def;

    setUsers((prev) => prev.map((u) => (u.u === targetUser.u ? updatedUser : u)));
    if (me?.u === targetUser.u) {
      setMe(updatedUser);
    }
    audit('user-reset', targetUser.u);
    setResetPasswords((prev) => ({ ...prev, [targetUser.u]: '' }));
    setRowStatus((prev) => ({
      ...prev,
      [targetUser.u]: { type: 'ok', msg: 'تم التغيير' },
    }));
  };

  const handleDeleteUser = (targetUser: User) => {
    if (!isAdmin || targetUser.u === me?.u || targetUser.u === 'admin') return;
    if (confirmDelUser !== targetUser.u) {
      setConfirmDelUser(targetUser.u);
      return;
    }
    audit('user-delete', targetUser.u);
    setUsers((prev) => prev.filter((u) => u.u !== targetUser.u));
    setConfirmDelUser(null);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400 mb-4">
          إضافة مستخدم جديد
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              الاسم الكامل
            </label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              اسم المستخدم
            </label>
            <input
              autoComplete="off"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              كلمة المرور
            </label>
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              الصفة / الصلاحية
            </label>
            <select
              value={role}
              onChange={(e) => handleRoleChange(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
            الأنواع والصلاحيات المسموح للموظف بها
          </label>
          <div className="flex flex-wrap gap-3">
            {PERMS.map(([k, label]) => (
              <label
                key={k}
                className="inline-flex items-center gap-1.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selectedPerms.includes(k)}
                  onChange={() => toggleAddPerm(k)}
                  className="w-4 h-4 cursor-pointer"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>

        {err && <div className="mt-3 text-sm text-red-600 dark:text-red-400">{err}</div>}
        {ok && <div className="mt-3 text-sm text-emerald-700 dark:text-emerald-400 font-medium">{ok}</div>}

        <div className="mt-4">
          <button
            type="button"
            onClick={handleAddUser}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>إضافة</span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400 mb-4">
          المستخدمون (إعادة تعيين كلمة المرور للمدير فقط)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2.5 text-right font-semibold">الاسم</th>
                <th className="px-3 py-2.5 text-right font-semibold">المستخدم</th>
                <th className="px-3 py-2.5 text-right font-semibold">الصفة</th>
                <th className="px-3 py-2.5 text-right font-semibold">الأنواع المسموحة</th>
                <th className="px-3 py-2.5 text-right font-semibold">كلمة مرور جديدة</th>
                <th className="px-3 py-2.5 text-right font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {users.map((u) => {
                const status = rowStatus[u.u];
                const isProtected = u.u === me?.u || u.u === 'admin';
                return (
                  <tr key={u.u} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 align-top">
                    <td className="px-3 py-2.5 font-medium whitespace-nowrap">{u.n}</td>
                    <td className="px-3 py-2.5 font-mono whitespace-nowrap">{u.u}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{u.role}</td>
                    <td className="px-3 py-2.5">
                      {u.role === 'مدير' ? (
                        <span className="font-medium text-[#0f4c81] dark:text-sky-400">الكل</span>
                      ) : (
                        <div className="flex flex-wrap gap-x-3 gap-y-1 max-w-md">
                          {PERMS.map(([k, label]) => (
                            <label
                              key={k}
                              className="inline-flex items-center gap-1 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={(u.perm || DEFP).includes(k)}
                                onChange={() => handleInlinePermToggle(u.u, k)}
                                className="w-3.5 h-3.5 cursor-pointer"
                              />
                              <span>{label}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="password"
                        autoComplete="new-password"
                        placeholder="كلمة مرور جديدة"
                        value={resetPasswords[u.u] || ''}
                        onChange={(e) =>
                          setResetPasswords((prev) => ({ ...prev, [u.u]: e.target.value }))
                        }
                        className="w-40 px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-800"
                      />
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleResetPassword(u)}
                          className="px-2.5 py-1 text-xs font-medium bg-[#0f4c81] text-white rounded hover:bg-[#0c3c66] cursor-pointer"
                        >
                          إعادة تعيين
                        </button>
                        {!isProtected && (
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u)}
                            className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                          >
                            {confirmDelUser === u.u ? 'تأكيد الحذف؟' : 'حذف'}
                          </button>
                        )}
                      </div>
                      {status && (
                        <div
                          className={`mt-1 text-xs ${
                            status.type === 'ok'
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {status.msg}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
