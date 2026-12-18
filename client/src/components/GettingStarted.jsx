// Setup panel on the dashboard: the stages of the Help guide in order, each with a percentage made of small checks
// (green at 100%), a button to the right page, and the two links to share. Hidden once dismissed or at 100%.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, MessageCircle, X, BookOpen, ArrowRight, Smartphone, Users, Building2, Layers, Car, CreditCard, Droplets, MessageSquare, Settings } from 'lucide-react';
import { api } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { useToast } from './ui.jsx';

export function useOnboarding() {
  const [data, setData] = useState(null);
  const load = () => api.get('/admin/onboarding').then((r) => setData(r.data)).catch(() => {});
  useEffect(() => { load(); }, []);
  return { data, reload: load, dismiss: async (v) => { await api.post('/admin/onboarding/dismiss', { dismissed: v }); load(); } };
}

const ICONS = { company: Settings, compound: Building2, plan: Layers, staff: Users, owners: Car, subscription: CreditCard, operations: Droplets, sms: MessageSquare };

export function ShareLinks({ links, compact = false }) {
  const { t } = useI18n(); const toast = useToast();
  const items = [
    { key: 'staff', icon: Smartphone, url: links.staff, title: t('onboarding.staffLink'), text: t('onboarding.staffLinkText'), wa: t('onboarding.staffWa', { url: links.staff }) },
    { key: 'join', icon: Users, url: links.join, title: t('onboarding.joinLink'), text: t('onboarding.joinLinkText'), wa: t('onboarding.joinWa', { url: links.join }) },
  ];
  return (
    <div className={`grid gap-3 ${compact ? '' : 'md:grid-cols-2'}`}>
      {items.map(({ key, icon: Icon, url, title, text, wa }) => (
        <div key={key} className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 font-semibold text-navy-900"><Icon size={16} className="text-brand-600" />{title}</div>
          <p className="text-xs text-slate-500 mt-1">{text}</p>
          <code dir="ltr" className="mt-2 block truncate rounded-md bg-slate-50 border border-slate-200 px-2 py-1.5 text-xs select-all">{url}</code>
          <div className="mt-2 flex gap-2">
            <button className="btn-secondary text-xs" onClick={() => { navigator.clipboard?.writeText(url); toast.success(t('common.copied')); }}><Copy size={13} />{t('common.copy')}</button>
            <a className="btn-secondary text-xs text-emerald-700" href={`https://wa.me/?text=${encodeURIComponent(wa)}`} target="_blank" rel="noreferrer"><MessageCircle size={13} />{t('onboarding.shareWa')}</a>
          </div>
        </div>
      ))}
    </div>
  );
}

function Ring({ pct, size = 44 }) {
  const r = (size - 6) / 2, c = 2 * Math.PI * r; const color = pct === 100 ? '#059669' : pct > 0 ? '#2563eb' : '#cbd5e1';
  return (
    <svg width={size} height={size} className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e2e8f0" strokeWidth="5" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * pct) / 100} className="transition-all duration-700" />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="rotate-90 origin-center" style={{ fontSize: 11, fontWeight: 700, fill: pct === 100 ? '#059669' : '#0f172a' }}>{pct === 100 ? '✓' : `${pct}%`}</text>
    </svg>
  );
}

export default function GettingStarted() {
  const { t } = useI18n(); const { data, dismiss } = useOnboarding();
  const [open, setOpen] = useState(() => { try { return localStorage.getItem('cw_gs_collapsed') !== '1'; } catch { return true; } });
  if (!data || data.dismissed || data.overall === 100) return null;
  const toggle = () => { setOpen(!open); try { localStorage.setItem('cw_gs_collapsed', open ? '1' : '0'); } catch { /* ignore */ } };
  const next = data.stages.find((s) => s.pct < 100);
  return (
    <div className="card mb-6 overflow-hidden border-brand-200">
      <div className="flex flex-wrap items-center gap-4 px-5 py-4 bg-gradient-to-r from-brand-50 to-white">
        <Ring pct={data.overall} size={56} />
        <div className="flex-1 min-w-[200px]">
          <h2 className="font-semibold text-navy-900">{t('onboarding.title')}</h2>
          <p className="text-sm text-slate-600 mt-0.5">{t('onboarding.overall', { pct: data.overall })}{next && <> · <b>{t('onboarding.next')}:</b> {t(`onboarding.stages.${next.key}.title`)}</>}</p>
        </div>
        <div className="flex items-center gap-2">
          {next && <Link to={next.to} className="btn-primary text-xs">{t(`onboarding.stages.${next.key}.cta`)}<ArrowRight size={13} className="rtl:rotate-180" /></Link>}
          <Link to="/help" className="btn-secondary text-xs"><BookOpen size={13} />{t('onboarding.guide')}</Link>
          <button className="btn-ghost text-xs" onClick={toggle}>{open ? t('onboarding.collapse') : t('onboarding.expand')}</button>
          <button className="btn-ghost text-xs text-slate-400" title={t('onboarding.hide')} onClick={() => dismiss(true)}><X size={14} /></button>
        </div>
      </div>
      {open && (
        <div className="px-5 py-4 grid lg:grid-cols-5 gap-5">
          <ol className="lg:col-span-3 grid sm:grid-cols-2 gap-2">
            {data.stages.map((s, i) => { const Icon = ICONS[s.key]; const isNext = next?.key === s.key; return (
              <li key={s.key} className={`rounded-xl border p-3 ${s.pct === 100 ? 'border-emerald-200 bg-emerald-50/40' : isNext ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200'}`}>
                <div className="flex items-center gap-3">
                  <Ring pct={s.pct} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800 flex items-center gap-1.5"><Icon size={14} className="text-slate-400" />{i + 1}. {t(`onboarding.stages.${s.key}.title`)}</p>
                    <ul className="mt-1 space-y-0.5">{s.checks.map((c) => <li key={c.key} className={`flex items-center gap-1.5 text-[11px] ${c.ok ? 'text-emerald-700' : 'text-slate-500'}`}><span className={`grid h-3.5 w-3.5 place-items-center rounded-full ${c.ok ? 'bg-emerald-500 text-white' : 'border border-slate-300'}`}>{c.ok && <Check size={9} />}</span>{t(`onboarding.stages.${s.key}.${c.key}`)}</li>)}</ul>
                  </div>
                </div>
                {s.pct < 100 && <Link to={s.to} className={`mt-2 inline-flex items-center gap-1 text-xs font-medium ${isNext ? 'text-brand-700' : 'text-slate-600'} hover:underline`}>{t(`onboarding.stages.${s.key}.cta`)}<ArrowRight size={12} className="rtl:rotate-180" /></Link>}
              </li>); })}
          </ol>
          <div className="lg:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">{t('onboarding.linksTitle')}</p>
            <ShareLinks links={data.links} compact />
          </div>
        </div>
      )}
    </div>
  );
}
