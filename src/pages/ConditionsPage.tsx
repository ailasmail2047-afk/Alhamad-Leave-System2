import React, { useMemo, useState } from 'react';
import { Save, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getAllConds } from '../lib/calculations';
import { today } from '../lib/storage';
import type { ConditionItem } from '../lib/types';

export const ConditionsPage: React.FC = () => {
  const {
    sysConds,
    saveSysConds,
    delBuiltInConds,
    saveDelBuiltInConds,
    me,
    isAdmin,
  } = useApp();

  const [title, setTitle] = useState('');
  const [type, setType] = useState<'general' | 'exception' | 'special'>('general');
  const [cat, setCat] = useState('الكل');
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  const [fcat, setFcat] = useState('');
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBulkDel, setConfirmBulkDel] = useState(false);
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null);

  const allConds = useMemo(
    () => getAllConds(sysConds, delBuiltInConds),
    [sysConds, delBuiltInConds],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allConds.filter(
      (x) =>
        (!fcat || x.cat === fcat) &&
        (!q ||
          [x.title, x.text, x.cat, x.by].some((v) =>
            String(v || '').toLowerCase().includes(q),
          )),
    );
  }, [allConds, fcat, query]);

  const clearForm = () => {
    setTitle('');
    setType('general');
    setCat('الكل');
    setText('');
    setErr('');
  };

  const handleSave = () => {
    setOk('');
    if (!isAdmin) {
      setErr('عذراً، صلاحية إضافة الشروط متاحة للمدير فقط.');
      return;
    }
    const t = title.trim();
    const body = text.trim();
    if (!t || !body) {
      setErr('أدخل عنوان الشرط ونص الشرط بالكامل');
      return;
    }
    const item: ConditionItem = {
      id: Date.now(),
      cat,
      type,
      title: t,
      text: body,
      by: me?.n || '',
      date: today(),
    };
    saveSysConds([item, ...sysConds]);
    clearForm();
    setOk(
      type === 'special'
        ? 'تمت إضافة الشرط الخاص — يظهر غير محدد في شروط الوثيقة ويختاره المستخدم عند الحاجة'
        : 'تمت إضافة الشرط وحفظه في قائمة الشروط وسيُدرج تلقائياً في الوثائق',
    );
  };

  const deleteByIds = (ids: string[]) => {
    const idSet = new Set(ids.map(String));
    saveSysConds(sysConds.filter((x) => !idSet.has(String(x.id))));
    const nextBuiltIn = [...delBuiltInConds];
    ids.forEach((id) => {
      const sid = String(id);
      if (sid.startsWith('b_') && !nextBuiltIn.includes(sid)) {
        nextBuiltIn.push(sid);
      }
    });
    saveDelBuiltInConds(nextBuiltIn);
    setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
  };

  const handleBulkDelete = () => {
    if (!isAdmin || !selectedIds.length) return;
    if (!confirmBulkDel) {
      setConfirmBulkDel(true);
      return;
    }
    deleteByIds(selectedIds);
    setConfirmBulkDel(false);
  };

  const handleRowDelete = (id: string) => {
    if (!isAdmin) return;
    if (confirmDelId !== id) {
      setConfirmDelId(id);
      return;
    }
    deleteByIds([id]);
    setConfirmDelId(null);
  };

  const allFilteredIds = filtered.map((x) => String(x.id));
  const allChecked =
    allFilteredIds.length > 0 && allFilteredIds.every((id) => selectedIds.includes(id));

  const toggleAll = () => {
    setConfirmBulkDel(false);
    if (allChecked) {
      setSelectedIds([]);
    } else {
      setSelectedIds(allFilteredIds);
    }
  };

  const toggleOne = (id: string) => {
    setConfirmBulkDel(false);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <div className="space-y-4">
      {isAdmin && (
        <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-5">
          <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400 mb-4">
            ＋ إضافة شرط جديد إلى قائمة الشروط لإدخاله للوثيقة (للمدير فقط)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                عنوان الشرط
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: شرط الاستهلاكات / شرط الاستثناءات"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                تصنيف الشرط
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'general' | 'exception' | 'special')}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
              >
                <option value="general">شروط عامة / تغطية (تُدرج في شروط الوثيقة)</option>
                <option value="exception">شروط الاستثناءات (تُدرج في خانة الاستثناءات)</option>
                <option value="special">
                  شروط خاصة (اختيارية — تظهر غير محددة ويختارها المستخدم للوثيقة)
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                نطاق التطبيق (القسم)
              </label>
              <select
                value={cat}
                onChange={(e) => setCat(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
              >
                <option value="الكل">الكل</option>
                <option value="تأمين السيارات">تأمين السيارات</option>
                <option value="سيارات - خاص">سيارات - خاص</option>
                <option value="سيارات - تجاري">سيارات - تجاري</option>
                <option value="سيارات - إجباري">سيارات - إجباري</option>
                <option value="التأمينات العامة">التأمينات العامة</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                نص الشرط وتفاصيله
              </label>
              <textarea
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="اكتب نص الشرط بالتفصيل ليظهر في تبويب الشروط للمدير والموظف ويُدرج تلقائياً في الوثائق..."
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          {err && <div className="mt-3 text-sm text-red-600 dark:text-red-400">{err}</div>}
          {ok && <div className="mt-3 text-sm text-emerald-700 dark:text-emerald-400 font-medium">{ok}</div>}

          <div className="flex flex-wrap gap-2 mt-4">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>حفظ الشرط</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearForm();
                setOk('');
              }}
              className="px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              مسح البيانات
            </button>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400">
            ⚖ كافة الشروط المعتمدة في المنظومة (شروط الوثائق والاستثناءات)
          </h2>
          <div className="flex flex-wrap gap-2">
            <select
              value={fcat}
              onChange={(e) => setFcat(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            >
              <option value="">كل الأقسام</option>
              <option value="الكل">الكل</option>
              <option value="تأمين السيارات">تأمين السيارات</option>
              <option value="سيارات - خاص">سيارات - خاص</option>
              <option value="سيارات - تجاري">سيارات - تجاري</option>
              <option value="التأمينات العامة">التأمينات العامة</option>
            </select>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث في كافة الشروط..."
              className="w-full sm:w-60 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                {isAdmin && (
                  <th className="w-10 px-2 py-2.5 text-center">
                    <input
                      type="checkbox"
                      checked={allChecked}
                      onChange={toggleAll}
                      title="تحديد الكل"
                      className="w-4 h-4 cursor-pointer"
                    />
                  </th>
                )}
                <th className="w-10 px-2 py-2.5 text-right font-semibold">#</th>
                <th className="px-3 py-2.5 text-right font-semibold">عنوان الشرط</th>
                <th className="px-3 py-2.5 text-right font-semibold">النوع</th>
                <th className="px-3 py-2.5 text-right font-semibold">القسم</th>
                <th className="px-3 py-2.5 text-right font-semibold">نص الشرط</th>
                <th className="px-3 py-2.5 text-right font-semibold">المصدر</th>
                {isAdmin && (
                  <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    <span>إدارة</span>
                    {selectedIds.length > 0 && (
                      <button
                        type="button"
                        onClick={handleBulkDelete}
                        className="mr-2 px-2 py-0.5 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                      >
                        {confirmBulkDel
                          ? `تأكيد حذف (${selectedIds.length})؟`
                          : `حذف المحدد (${selectedIds.length})`}
                      </button>
                    )}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 6} className="px-4 py-8 text-center text-slate-500">
                    لا توجد شروط مطابقة
                  </td>
                </tr>
              ) : (
                filtered.map((x, i) => {
                  const sid = String(x.id);
                  return (
                    <tr key={sid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      {isAdmin && (
                        <td className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(sid)}
                            onChange={() => toggleOne(sid)}
                            className="w-4 h-4 cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="px-2 py-2 tabular-nums text-slate-500">{i + 1}</td>
                      <td className="px-3 py-2 font-bold">{x.title}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {x.type === 'exception' ? (
                          <span className="text-red-600 dark:text-red-400 font-semibold">
                            استثناءات
                          </span>
                        ) : x.type === 'special' ? (
                          <span className="text-amber-700 dark:text-amber-400 font-semibold">
                            شروط خاصة
                          </span>
                        ) : (
                          'شروط عامة'
                        )}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">{x.cat}</td>
                      <td className="px-3 py-2 whitespace-pre-line">{x.text}</td>
                      <td className="px-3 py-2 text-xs text-slate-500">
                        {x.by || '—'}
                        {x.date ? ` (${x.date})` : ''}
                      </td>
                      {isAdmin && (
                        <td className="px-3 py-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleRowDelete(sid)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{confirmDelId === sid ? 'تأكيد الحذف؟' : 'حذف'}</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="text-xs text-slate-500">
          إجمالي الشروط المعروضة: {filtered.length} من {allConds.length}
          {!isAdmin ? ' (للعرض فقط — صلاحية الإضافة والحذف للمدير فقط)' : ''}
        </div>
      </div>
    </div>
  );
};
