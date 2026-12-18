import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Clock, CreditCard, Lock } from 'lucide-react';
import { api } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { Modal } from './ui.jsx';

// Subscription state for the shell: fetched once per session, refreshed after billing actions ('cw:billing-changed')
let cache = null;
export function useSaasState() {
  const [state, setState] = useState(cache);
  useEffect(() => {
    let alive = true;
    const load = () => api.get('/admin/billing/state').then((r) => { cache = r.data; if (alive) setState(r.data); }).catch(() => {});
    if (!cache) load();
    window.addEventListener('cw:billing-changed', load);
    return () => { alive = false; window.removeEventListener('cw:billing-changed', load); };
  }, []);
  return state;
}

const RESOURCE = { compounds: 'compounds', vehicles: 'vehicles', admins: 'users', staff: 'staff' };

/** Thin bar under the header: trial countdown, past-due warning, or read-only notice. Nothing for self-hosted installs. */
export function SubscriptionBanner() {
  const { t, lang } = useI18n(); const s = useSaasState();
  if (!s?.saas) return null;
  const plan = (lang === 'ar' && s.plan?.nameAr) || s.plan?.name || '';
  let tone = null, text = null, Icon = Clock;
  if (s.status === 'trial') { tone = s.daysLeft <= 3 ? 'bg-orange-50 text-orange-800 border-orange-200' : 'bg-brand-50 text-brand-800 border-brand-100'; text = t('saas.trialBanner', { days: Math.max(0, s.daysLeft ?? 0), plan }); }
  else if (s.status === 'trial_expired') { tone = 'bg-red-50 text-red-800 border-red-200'; text = t('saas.trialEnded'); Icon = Lock; }
  else if (s.status === 'past_due') { tone = 'bg-orange-50 text-orange-800 border-orange-200'; text = t('saas.pastDue'); Icon = AlertTriangle; }
  else if (s.status === 'suspended' || s.status === 'cancelled') { tone = 'bg-red-50 text-red-800 border-red-200'; text = t('saas.suspended'); Icon = Lock; }
  else if (s.sms && s.sms.total <= 10) { tone = 'bg-orange-50 text-orange-800 border-orange-200'; text = t('saas.smsLow', { n: s.sms.total }); Icon = AlertTriangle; }
  if (!text) return null;
  return (
    <div className={`flex flex-wrap items-center gap-2 border-b px-4 sm:px-6 py-1.5 text-sm ${tone}`}>
      <Icon size={15} className="shrink-0" /><span className="flex-1 min-w-0">{text}</span>
      <Link to="/billing" className="inline-flex items-center gap-1 rounded-md bg-white/70 px-2.5 py-1 text-xs font-semibold hover:bg-white"><CreditCard size={13} />{t('saas.goBilling')}</Link>
    </div>
  );
}

/** Dialog shown whenever the API answers 402 (plan limit reached / subscription inactive). */
export function BillingBlockModal() {
  const { t, lang } = useI18n(); const navigate = useNavigate();
  const [block, setBlock] = useState(null);
  useEffect(() => { const h = (e) => setBlock(e.detail); window.addEventListener('cw:billing-block', h); return () => window.removeEventListener('cw:billing-block', h); }, []);
  if (!block) return null;
  const limit = block.code === 'LIMIT_REACHED';
  const d = block.details || {};
  const resName = t(`nav.${RESOURCE[d.resource] || d.resource}`);
  return (
    <Modal open onClose={() => setBlock(null)} title={limit ? t('saas.limitTitle') : t('saas.inactiveTitle')} size="sm"
      footer={<><button className="btn-secondary" onClick={() => setBlock(null)}>{t('common.close')}</button><button className="btn-primary" onClick={() => { setBlock(null); navigate('/billing'); }}><CreditCard size={14} />{t('saas.goBilling')}</button></>}>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-orange-100 text-orange-600">{limit ? <AlertTriangle size={20} /> : <Lock size={20} />}</span>
        <div className="text-sm text-slate-700 space-y-1">
          {limit ? <p>{t('saas.limitBody', { resource: resName, limit: d.limit, plan: d.plan || '' })}</p> : <p>{d.status === 'trial_expired' ? t('saas.trialEnded') : t('saas.suspended')}</p>}
          <p className="text-slate-500">{t('saas.upgradeHint')}</p>
        </div>
      </div>
    </Modal>
  );
}
