// Minimal sign-up: name, mobile, email, password ×2 (company name optional). The company code is generated server-side.
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Check, ArrowRight } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useI18n } from '../lib/i18n.jsx';
import { Field, Input, Spinner } from '../components/ui.jsx';
import { PublicHeader, useLanding } from './Landing.jsx';
import { pixelTrack } from '../lib/pixel.js';
import { getAttribution, browserTz, captureAttribution } from '../lib/attribution.js';

export default function Signup() {
  const { user, adopt } = useAuth(); const { t, lang } = useI18n(); const navigate = useNavigate();
  const data = useLanding();
  const [f, setF] = useState({ adminName: '', mobile: '', email: '', password: '', confirm: '', companyName: '' });
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null); const [fieldErr, setFieldErr] = useState({});
  useEffect(() => { captureAttribution(); }, []);
  const startedAt = useRef(Date.now()); const [hp, setHp] = useState(''); const [tsToken, setTsToken] = useState(''); const tsRef = useRef(null);
  const siteKey = data?.platform?.turnstileSiteKey;
  // Cloudflare Turnstile (only when the platform configured a site key)
  useEffect(() => {
    if (!siteKey || !tsRef.current) return;
    const render = () => { try { window.turnstile?.render(tsRef.current, { sitekey: siteKey, callback: setTsToken, 'expired-callback': () => setTsToken(''), language: lang }); } catch { /* ignore */ } };
    if (window.turnstile) render(); else { const sc = document.createElement('script'); sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; sc.async = true; sc.onload = render; document.head.appendChild(sc); }
  }, [siteKey, lang]);
  if (user) return <Navigate to="/dashboard" replace />;
  const p = data?.platform || {}; const days = p.trialDays ?? 14;
  const valid = f.adminName.trim().length >= 2 && /\S+@\S+\.\S+/.test(f.email) && f.password.length >= 8 && f.password === f.confirm && (!siteKey || !!tsToken);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError(null); setFieldErr({});
    try {
      const { data: d } = await api.post('/signup', { adminName: f.adminName.trim(), email: f.email.trim(), mobile: f.mobile.trim() || null, password: f.password, companyName: f.companyName.trim() || null, language: lang, acceptTerms: true, website: hp, startedAt: startedAt.current, turnstileToken: tsToken || undefined, tz: browserTz(), attribution: getAttribution() });
      pixelTrack('CompleteRegistration', { content_name: 'trial' }); adopt(d, true); navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err.details?.field) setFieldErr({ [err.details.field]: err.message }); else if (Array.isArray(err.details)) setFieldErr(Object.fromEntries(err.details.map((x) => [x.path, x.message]))); else setError(err.message);
    } finally { setBusy(false); }
  };
  if (data && p.signupEnabled === false) return <div className="min-h-full bg-white"><PublicHeader data={data} /><div className="mx-auto max-w-md p-10 text-center text-slate-600">{t('signup.closed')}</div></div>;
  return (
    <div className="min-h-full bg-slate-50">
      <PublicHeader data={data} />
      <div className="mx-auto max-w-md px-4 sm:px-6 py-10">
        <h1 className="text-2xl sm:text-3xl font-bold text-navy-900 text-center">{t('signup.title')}</h1>
        <p className="mt-2 text-center text-slate-600">{t('signup.text', { days })}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-slate-500">{[t('landing.badgeNoCard'), t('landing.badgeAll', { days }), t('landing.badgeMinutes')].map((x, i) => <span key={i} className="inline-flex items-center gap-1"><Check size={13} className="text-emerald-600" />{x}</span>)}</div>
        <form onSubmit={submit} className="card p-6 mt-6 space-y-4 relative overflow-hidden">
          <Field label={t('signup.adminName')} required error={fieldErr.adminName}><Input required autoFocus autoComplete="name" value={f.adminName} onChange={(e) => setF({ ...f, adminName: e.target.value })} /></Field>
          <Field label={t('signup.mobile')} error={fieldErr.mobile}><Input dir="ltr" inputMode="tel" autoComplete="tel" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} placeholder="01xxxxxxxxx" /></Field>
          <Field label={t('auth.email')} required error={fieldErr.email}><Input dir="ltr" type="email" required autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('signup.password')} required><Input type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
            <Field label={t('auth.confirmPassword')} required error={f.confirm && f.confirm !== f.password ? t('auth.mismatch') : undefined}><Input type="password" required minLength={8} autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></Field>
          </div>
          <Field label={t('signup.companyNameOpt')} hint={t('signup.companyNameHint')}><Input value={f.companyName} onChange={(e) => setF({ ...f, companyName: e.target.value })} /></Field>
          {/* honeypot: hidden from people, filled by bots */}
          <div className="absolute -left-[9999px] top-0" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} /></label></div>
          {siteKey && <div ref={tsRef} className="flex justify-center" />}
          {error && <p className="text-sm text-red-600 rounded-lg bg-red-50 px-3 py-2">{error}</p>}
          <button className="btn-primary w-full py-3 text-base" disabled={!valid || busy}>{busy ? <Spinner /> : <ArrowRight size={18} className="rtl:rotate-180" />}{t('signup.submit', { days })}</button>
          <p className="text-xs text-center text-slate-400">{t('signup.agree')} <Link to="/terms" target="_blank" className="underline">{t('landing.terms')}</Link></p>
        </form>
        <p className="mt-5 text-sm text-center text-slate-500">{t('signup.haveAccount')} <Link to="/login" className="text-brand-600 font-medium hover:underline">{t('auth.signIn')}</Link></p>
      </div>
    </div>
  );
}
