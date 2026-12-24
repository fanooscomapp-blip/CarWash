// /verify-email/:token — confirms the sign-up email, then sends the user on.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MailCheck, MailWarning, MessageCircle } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useI18n } from '../lib/i18n.jsx';
import { Spinner } from '../components/ui.jsx';
import Logo from '../components/Logo.jsx';
import { useSaasState } from '../components/SaasShell.jsx';
import { supportWaLink } from '../components/SupportFab.jsx';

export default function VerifyEmail() {
  const { token } = useParams(); const { t } = useI18n(); const { user, refresh } = useAuth();
  const [state, setState] = useState({ loading: true, ok: false });
  useEffect(() => { api.get(`/auth/verify-email/${token}`).then(() => { setState({ loading: false, ok: true }); refresh?.(); window.dispatchEvent(new Event('cw:verified')); }).catch(() => setState({ loading: false, ok: false })); }, [token]); // eslint-disable-line
  return (
    <div className="min-h-full flex items-center justify-center p-6 bg-slate-50">
      <div className="w-full max-w-sm card p-6 text-center">
        <div className="flex justify-center mb-5"><Logo size={32} /></div>
        {state.loading ? <Spinner /> : state.ok ? <>
          <MailCheck size={40} className="mx-auto text-emerald-600" /><h1 className="mt-3 text-xl font-semibold text-navy-900">{t('verify.doneTitle')}</h1><p className="mt-1 text-sm text-slate-600">{t('verify.doneText')}</p>
          <Link to={user ? '/dashboard' : '/login'} className="btn-primary mt-5 w-full justify-center">{user ? t('verify.goDashboard') : t('auth.signIn')}</Link>
        </> : <>
          <MailWarning size={40} className="mx-auto text-red-500" /><h1 className="mt-3 text-xl font-semibold text-navy-900">{t('verify.badTitle')}</h1><p className="mt-1 text-sm text-slate-600">{t('verify.badText')}</p>
          <Link to={user ? '/dashboard' : '/login'} className="btn-secondary mt-5 w-full justify-center">{user ? t('verify.goDashboard') : t('auth.signIn')}</Link>
        </>}
      </div>
    </div>
  );
}

/** Full-screen block shown inside the app while the admin's email is not confirmed. */
// "Didn't get it? WhatsApp us" — shows only when the platform has a support number.
function SupportLine() {
  const { t, lang } = useI18n(); const { user, company } = useAuth(); const s = useSaasState();
  const href = supportWaLink(s?.platform?.supportWhatsapp, lang === 'ar' ? `مرحباً، سجّلت للتو (${company?.name || ''} · ${company?.code || ''}) ولم يصلني بريد التفعيل على ${user?.email || ''}` : `Hi, I just signed up (${company?.name || ''} · ${company?.code || ''}) and did not receive the verification e-mail at ${user?.email || ''}`);
  if (!href) return null;
  return <a href={href} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline"><MessageCircle size={15} />{t('verify.needHelp')}</a>;
}

export function VerifyEmailGate({ email }) {
  const { t } = useI18n(); const { logout, refresh } = useAuth();
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(null);
  const resend = async () => { setBusy(true); setMsg(null); try { const { data } = await api.post('/auth/resend-verification'); setMsg(data.ok ? t('verify.sent') : t('verify.sendFailed')); } catch (e) { setMsg(e.code === 'COOLDOWN' ? t('verify.cooldown') : e.message); } finally { setBusy(false); } };
  useEffect(() => { const id = setInterval(() => refresh?.(), 15000); return () => clearInterval(id); }, [refresh]);
  return (
    <div className="min-h-full flex items-center justify-center p-6 bg-slate-50">
      <div className="w-full max-w-md card p-7 text-center">
        <div className="flex justify-center mb-5"><Logo size={32} /></div>
        <MailCheck size={44} className="mx-auto text-brand-600" />
        <h1 className="mt-3 text-xl font-semibold text-navy-900">{t('verify.title')}</h1>
        <p className="mt-2 text-sm text-slate-600">{t('verify.text', { email })}</p>
        <p className="mt-1 text-xs text-slate-400">{t('verify.spam')}</p>
        <SupportLine />
        <div className="mt-5 flex flex-col gap-2">
          <button className="btn-primary w-full justify-center" disabled={busy} onClick={resend}>{busy ? <Spinner /> : null}{t('verify.resend')}</button>
          <button className="btn-secondary w-full justify-center" onClick={() => refresh?.()}>{t('verify.checkAgain')}</button>
          <button className="btn-ghost text-xs" onClick={logout}>{t('auth.logout')}</button>
        </div>
        {msg && <p className="mt-3 text-sm text-slate-600">{msg}</p>}
      </div>
    </div>
  );
}
