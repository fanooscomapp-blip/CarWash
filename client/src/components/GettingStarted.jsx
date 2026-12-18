// "Getting started" checklist on the dashboard: setup steps derived from data, the two links to share
// (staff app, owner self-registration), and a link to the full guide. Hidden once dismissed or complete.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, Copy, MessageCircle, X, BookOpen, ArrowRight, Smartphone, Users } from 'lucide-react';
import { api } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { useToast } from './ui.jsx';

export function useOnboarding() {
  const [data, setData] = useState(null);
  const load = () => api.get('/admin/onboarding').then((r) => setData(r.data)).catch(() => {});
  useEffect(() => { load(); }, []);
  return { data, reload: load, dismiss: async (v) => { await api.post('/admin/onboarding/dismiss', { dismissed: v }); load(); } };
}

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

export default function GettingStarted() {
  const { t } = useI18n(); const { data, dismiss } = useOnboarding();
  const [open, setOpen] = useState(() => { try { return localStorage.getItem('cw_gs_collapsed') !== '1'; } catch { return true; } });
  if (!data || data.dismissed) return null;
  const complete = data.done === data.total;
  if (complete) return null;
  const toggle = () => { setOpen(!open); try { localStorage.setItem('cw_gs_collapsed', open ? '1' : '0'); } catch { /* ignore */ } };
  const pct = Math.round((data.done / data.total) * 100);
  const next = data.steps.find((s) => !s.done);
  return (
    <div className="card mb-6 overflow-hidden border-brand-200">
      <div className="flex flex-wrap items-center gap-3 px-5 py-4 bg-gradient-to-r from-brand-50 to-white">
        <div className="flex-1 min-w-[200px]">
          <h2 className="font-semibold text-navy-900 flex items-center gap-2"><BookOpen size={18} className="text-brand-600" />{t('onboarding.title')}</h2>
          <p className="text-sm text-slate-600 mt-0.5">{t('onboarding.progress', { done: data.done, total: data.total })}{next && <> · <b>{t('onboarding.next')}:</b> {t(`onboarding.steps.${next.key}.title`)}</>}</p>
          <div className="mt-2 h-1.5 w-full max-w-md rounded-full bg-slate-200 overflow-hidden"><div className="h-full bg-brand-600 transition-all" style={{ width: `${pct}%` }} /></div>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/help" className="btn-secondary text-xs"><BookOpen size={13} />{t('onboarding.guide')}</Link>
          <button className="btn-ghost text-xs" onClick={toggle}>{open ? t('onboarding.collapse') : t('onboarding.expand')}</button>
          <button className="btn-ghost text-xs text-slate-400" title={t('onboarding.hide')} onClick={() => dismiss(true)}><X size={14} /></button>
        </div>
      </div>
      {open && (
        <div className="px-5 py-4 grid lg:grid-cols-5 gap-5">
          <ol className="lg:col-span-3 space-y-1">
            {data.steps.map((s, i) => (
              <li key={s.key} className={`flex items-start gap-3 rounded-lg px-3 py-2 ${!s.done && next?.key === s.key ? 'bg-brand-50/60' : ''}`}>
                {s.done ? <CheckCircle2 size={20} className="text-emerald-600 shrink-0 mt-0.5" /> : <Circle size={20} className="text-slate-300 shrink-0 mt-0.5" />}
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${s.done ? 'text-slate-500 line-through' : 'text-slate-800'}`}>{i + 1}. {t(`onboarding.steps.${s.key}.title`)}{s.count != null && s.count > 0 && <span className="ms-2 text-xs font-normal text-slate-400">({s.count})</span>}</p>
                  {!s.done && <p className="text-xs text-slate-500">{t(`onboarding.steps.${s.key}.text`)}</p>}
                </div>
                {!s.done && <Link to={s.to} className="btn-primary text-xs whitespace-nowrap">{t(`onboarding.steps.${s.key}.cta`)}<ArrowRight size={13} className="rtl:rotate-180" /></Link>}
              </li>
            ))}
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
