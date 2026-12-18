// Create a company + first admin, start the free trial, land in the dashboard.
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Check, X, ArrowRight } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useI18n } from '../lib/i18n.jsx';
import { Field, Input, Select, Spinner } from '../components/ui.jsx';
import { PublicHeader, useLanding } from './Landing.jsx';

const slug = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);

export default function Signup() {
  const { user, adopt } = useAuth(); const { t, lang } = useI18n(); const navigate = useNavigate();
  const data = useLanding();
  const [f, setF] = useState({ companyName: '', companyNameAr: '', code: '', adminName: '', email: '', mobile: '', password: '', confirm: '', language: lang, acceptTerms: false });
  const [codeTouched, setCodeTouched] = useState(false); const [avail, setAvail] = useState(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null); const [fieldErr, setFieldErr] = useState({});
  useEffect(() => { if (!codeTouched) setF((x) => ({ ...x, code: slug(x.companyName) })); }, [f.companyName, codeTouched]);
  useEffect(() => { if (!f.code || f.code.length < 3) { setAvail(null); return; } const id = setTimeout(() => api.get(`/signup/code-available?code=${f.code}`).then((r) => setAvail(r.data.available)).catch(() => setAvail(null)), 300); return () => clearTimeout(id); }, [f.code]);
  if (user) return <Navigate to="/dashboard" replace />;
  const p = data?.platform || {};
  const valid = f.companyName.trim().length >= 2 && f.code.length >= 3 && avail !== false && f.adminName.trim().length >= 2 && /\S+@\S+\.\S+/.test(f.email) && f.password.length >= 8 && f.password === f.confirm && f.acceptTerms;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError(null); setFieldErr({});
    try {
      const { data: d } = await api.post('/signup', { companyName: f.companyName.trim(), companyNameAr: f.companyNameAr.trim() || null, code: f.code, adminName: f.adminName.trim(), email: f.email.trim(), mobile: f.mobile.trim() || null, password: f.password, language: f.language, acceptTerms: true });
      adopt(d, true); navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err.details?.field) setFieldErr({ [err.details.field]: err.message }); else if (Array.isArray(err.details)) setFieldErr(Object.fromEntries(err.details.map((x) => [x.path, x.message]))); else setError(err.message);
    } finally { setBusy(false); }
  };
  if (data && p.signupEnabled === false) return <div className="min-h-full bg-white"><PublicHeader data={data} /><div className="mx-auto max-w-md p-10 text-center text-slate-600">{t('signup.closed')}</div></div>;
  return (
    <div className="min-h-full bg-slate-50">
      <PublicHeader data={data} />
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 grid lg:grid-cols-5 gap-8">
        <div className="lg:col-span-2">
          <h1 className="text-3xl font-bold text-navy-900">{t('signup.title')}</h1>
          <p className="mt-3 text-slate-600">{t('signup.text', { days: p.trialDays ?? 14 })}</p>
          <ul className="mt-6 space-y-2 text-sm text-slate-700">{[t('signup.b1'), t('signup.b2'), t('signup.b3'), t('signup.b4')].map((x, i) => <li key={i} className="flex items-start gap-2"><Check size={16} className="mt-0.5 text-emerald-600 shrink-0" />{x}</li>)}</ul>
          <p className="mt-6 text-sm text-slate-500">{t('signup.haveAccount')} <Link to="/login" className="text-brand-600 font-medium hover:underline">{t('auth.signIn')}</Link></p>
        </div>
        <form onSubmit={submit} className="lg:col-span-3 card p-6 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-3">{t('signup.companySection')}</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label={t('signup.companyName')} required error={fieldErr.companyName}><Input required value={f.companyName} onChange={(e) => setF({ ...f, companyName: e.target.value })} /></Field>
              <Field label={t('signup.companyNameAr')}><Input dir="rtl" value={f.companyNameAr} onChange={(e) => setF({ ...f, companyNameAr: e.target.value })} /></Field>
              <Field label={t('signup.code')} hint={t('signup.codeHint')} error={fieldErr.code} className="sm:col-span-2">
                <div className="relative"><Input dir="ltr" required className="font-mono uppercase pe-10" minLength={3} value={f.code} onChange={(e) => { setCodeTouched(true); setF({ ...f, code: slug(e.target.value) }); }} />
                  {avail === true && <Check size={16} className="absolute top-1/2 -translate-y-1/2 end-3 text-emerald-600" />}{avail === false && <X size={16} className="absolute top-1/2 -translate-y-1/2 end-3 text-red-600" />}</div>
                {avail === false && <p className="text-xs text-red-600 mt-1">{t('signup.codeTaken')}</p>}
              </Field>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-3">{t('signup.adminSection')}</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label={t('signup.adminName')} required error={fieldErr.adminName}><Input required value={f.adminName} onChange={(e) => setF({ ...f, adminName: e.target.value })} /></Field>
              <Field label={t('signup.mobile')}><Input dir="ltr" inputMode="tel" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} placeholder="01xxxxxxxxx" /></Field>
              <Field label={t('auth.email')} required error={fieldErr.email} className="sm:col-span-2"><Input dir="ltr" type="email" required autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
              <Field label={t('signup.password')} required><Input type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
              <Field label={t('auth.confirmPassword')} required error={f.confirm && f.confirm !== f.password ? t('auth.mismatch') : undefined}><Input type="password" required minLength={8} autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></Field>
              <Field label={t('signup.language')}><Select value={f.language} onChange={(e) => setF({ ...f, language: e.target.value })}><option value="ar">العربية</option><option value="en">English</option></Select></Field>
            </div>
          </div>
          <label className="flex items-start gap-2 text-sm text-slate-600 cursor-pointer"><input type="checkbox" className="mt-1 h-4 w-4" checked={f.acceptTerms} onChange={(e) => setF({ ...f, acceptTerms: e.target.checked })} /><span>{t('signup.accept')} <Link to="/terms" target="_blank" className="text-brand-600 hover:underline">{t('landing.terms')}</Link></span></label>
          {error && <p className="text-sm text-red-600 rounded-lg bg-red-50 px-3 py-2">{error}</p>}
          <button className="btn-primary w-full py-3 text-base" disabled={!valid || busy}>{busy ? <Spinner /> : <ArrowRight size={18} className="rtl:rotate-180" />}{t('signup.submit', { days: p.trialDays ?? 14 })}</button>
          <p className="text-xs text-center text-slate-400">{t('landing.noCard')}</p>
        </form>
      </div>
    </div>
  );
}
