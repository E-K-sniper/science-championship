import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, setToken } from '../lib/api';
import { useAuth } from '../lib/auth';

export default function Register() {
  const { refresh } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ display_name: '', email: '', password: '', class_name: '' });
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<{ email: string; password: string } | null>(null);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setLoading(true);
    try {
      const res = await api<{ token: string; login: { email: string; password: string } }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          display_name: form.display_name,
          email: form.email || undefined,
          password: form.password || undefined,
          class_name: form.class_name || undefined,
        }),
      });
      setToken(res.token);
      await refresh();
      setDone(res.login);
    } catch (e: any) {
      setErr(e.message || 'تعذر إنشاء الحساب');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-navy to-[#14395a] flex items-center justify-center p-4">
        <div className="card w-full max-w-md text-center">
          <div className="text-6xl mb-3">🎉</div>
          <h1 className="text-2xl font-extrabold text-navy mb-2">أهلًا بكِ في المنصة!</h1>
          <p className="text-slate-600 mb-4">تم إنشاء حسابكِ بنجاح. احفظي بيانات دخولكِ للمرات القادمة:</p>
          <div className="bg-slate-50 rounded-xl p-4 text-right space-y-2 mb-4">
            <div className="text-sm"><b>اسم المستخدم:</b> <code className="bg-white px-2 rounded border">{done.email}</code></div>
            <div className="text-sm"><b>كلمة المرور:</b> <code className="bg-white px-2 rounded border">{done.password}</code></div>
          </div>
          <button className="btn-primary w-full" onClick={() => nav('/dashboard')}>ابدئي رحلتكِ الآن ←</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-navy to-[#14395a] flex items-center justify-center p-4">
      <div className="card w-full max-w-md">
        <div className="text-center mb-6">
          <div className="text-5xl mb-2">🔬</div>
          <h1 className="text-2xl font-extrabold text-navy">إنشاء حساب طالبة</h1>
          <p className="text-turquoise font-bold">الاسم فقط مطلوب — الباقي اختياري</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold mb-1">الاسم الكامل *</label>
            <input className="input" required value={form.display_name} onChange={set('display_name')} placeholder="مثال: سارة أحمد" />
          </div>
          <div>
            <label className="block text-sm font-bold mb-1">البريد الإلكتروني <span className="text-slate-400 font-normal">(اختياري)</span></label>
            <input className="input" type="email" value={form.email} onChange={set('email')} placeholder="name@school.edu" />
          </div>
          <div>
            <label className="block text-sm font-bold mb-1">كلمة المرور <span className="text-slate-400 font-normal">(اختياري — الافتراضي 123456)</span></label>
            <input className="input" type="password" value={form.password} onChange={set('password')} placeholder="6 أحرف على الأقل" />
          </div>
          <div>
            <label className="block text-sm font-bold mb-1">الصف <span className="text-slate-400 font-normal">(اختياري)</span></label>
            <input className="input" value={form.class_name} onChange={set('class_name')} placeholder="مثال: الصف السادس - أ" />
          </div>
          {err && <div className="bg-red-50 text-red-700 rounded-xl p-3 text-sm font-bold">{err}</div>}
          <button className="btn-primary w-full text-lg" disabled={loading}>{loading ? 'جاري الإنشاء...' : 'إنشاء الحساب'}</button>
        </form>
        <div className="mt-4 text-center text-sm text-slate-500">
          لديكِ حساب؟ <Link to="/login" className="text-turquoise font-bold hover:underline">دخول</Link>
        </div>
        <div className="mt-3 text-center"><Link to="/" className="text-turquoise font-bold text-sm hover:underline">← العودة للرئيسية</Link></div>
      </div>
    </div>
  );
}
