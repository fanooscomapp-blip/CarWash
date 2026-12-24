// SaaS operator console: overview, companies (plan / trial / credits / support access), plans, SMS pricing, orders, settings.
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, CreditCard, Layers, MessageSquare, Settings, LayoutDashboard, Plus, Trash2, Check, X, Eye, LogIn, Coins, Clock, Save, Send, Download, MailCheck, MailX, Globe, Activity } from 'lucide-react';
import { api } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { useQuery } from '../lib/hooks.js';
import { fmtDate, fmtDateTime, fmtMoney, fmtNum } from '../lib/format.js';
import { PageHeader, Tabs, DataTable, KpiCard, Modal, Field, Input, Select, Textarea, Toggle, Spinner, useToast, SearchInput, StatusBadge, Loading, ErrorBox } from '../components/ui.jsx';

const TABS = ['overview', 'companies', 'plans', 'sms', 'orders', 'settings'];
const ICONS = { overview: LayoutDashboard, companies: Building2, plans: Layers, sms: MessageSquare, orders: CreditCard, settings: Settings };
const lim = (v, t) => (v == null ? t('platform.unlimited') : fmtNum(v));
const STATUS_TONE = { trial: 'info', trial_expired: 'danger', active: 'success', past_due: 'warning', suspended: 'danger', cancelled: 'danger', unlimited: 'default' };

export default function Platform() {
  const { t } = useI18n();
  const [sp, setSp] = useSearchParams();
  const tab = TABS.includes(sp.get('tab')) ? sp.get('tab') : 'overview';
  const setTab = (v) => { const n = new URLSearchParams(sp); n.set('tab', v); setSp(n, { replace: true }); };
  return (
    <div>
      <PageHeader title={t('platform.title')} subtitle={t('platform.subtitle')} />
      <Tabs value={tab} onChange={setTab} tabs={TABS.map((k) => ({ value: k, label: t(`platform.tabs.${k}`), icon: ICONS[k] }))} />
      <div className="mt-5">
        {tab === 'overview' && <Overview onCompanies={() => setTab('companies')} onOrders={() => setTab('orders')} />}
        {tab === 'companies' && <Companies />}
        {tab === 'plans' && <Plans />}
        {tab === 'sms' && <SmsPricing />}
        {tab === 'orders' && <Orders />}
        {tab === 'settings' && <PlatformSettings />}
      </div>
    </div>
  );
}

// ───────────────────────── Overview ─────────────────────────
function Overview({ onCompanies, onOrders }) {
  const { t, lang } = useI18n(); const { data, loading, error, reload } = useQuery('/platform/overview');
  if (loading) return <Loading />; if (error) return <ErrorBox error={error} onRetry={reload} />;
  const k = data.kpis;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label={t('platform.kpi.companies')} value={fmtNum(k.companies)} onClick={onCompanies} />
        <KpiCard label={t('platform.kpi.active')} value={fmtNum(k.active)} tone="success" />
        <KpiCard label={t('platform.kpi.trials')} value={fmtNum(k.trials)} hint={t('platform.kpi.trialsExpired', { n: k.trials_expired })} tone="info" />
        <KpiCard label={t('platform.kpi.overdue')} value={fmtNum(k.overdue)} tone="warning" />
        <KpiCard label={t('platform.kpi.mrr')} value={fmtMoney(k.mrr, 'EGP', lang)} tone="success" />
        <KpiCard label={t('platform.kpi.revenue30')} value={fmtMoney(k.revenue_30d, 'EGP', lang)} />
        <KpiCard label={t('platform.kpi.sms30')} value={fmtNum(k.sms_30d)} />
        <KpiCard label={t('platform.kpi.pendingOrders')} value={fmtNum(k.pending_orders)} tone={k.pending_orders ? 'warning' : 'default'} onClick={onOrders} />
      </div>
      <div className="card">
        <div className="px-4 py-3 border-b border-slate-100 font-semibold text-navy-900">{t('platform.recentSignups')}</div>
        <ul className="divide-y divide-slate-100">{data.recent.map((c) => <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"><div><p className="font-medium text-slate-800">{c.name} <span className="text-xs text-slate-400 font-mono">{c.code}</span></p><p className="text-xs text-slate-500">{fmtDateTime(c.created_at, lang)}</p></div><StatusBadge status={c.status || 'unlimited'} label={t(`platform.status.${c.status || 'unlimited'}`)} /></li>)}</ul>
      </div>
    </div>
  );
}

// ───────────────────────── Companies ─────────────────────────
function Companies() {
  const { t, lang } = useI18n(); const toast = useToast();
  const [search, setSearch] = useState(''); const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useQuery(`/platform/companies?search=${encodeURIComponent(search)}&status=${status}`);
  const [sp, setSp] = useSearchParams();
  const [open, setOpenState] = useState(sp.get('company') || null);
  const setOpen = (id) => { setOpenState(id); const n = new URLSearchParams(sp); if (id) n.set('company', id); else n.delete('company'); setSp(n, { replace: true }); };
  const exportCsv = async () => { const r = await api.get('/platform/companies.csv', { responseType: 'blob' }); const a = document.createElement('a'); a.href = URL.createObjectURL(r.data); a.download = `companies-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); };
  const columns = [
    { key: 'name', header: t('platform.company'), render: (r) => <div><p className="font-medium text-slate-800">{r.name}</p><p className="text-xs text-slate-500 font-mono" dir="ltr">{r.code} · {r.owner_email}</p>{r.signup_source && <p className="text-[11px] text-slate-400">{t('platform.source')}: {r.signup_source}</p>}</div> },
    { key: 'where', header: t('platform.country'), render: (r) => <span className="whitespace-nowrap text-sm">{flag(r.signup_country)} {r.signup_country || '—'}</span> },
    { key: 'verified', header: t('platform.emailCol'), render: (r) => r.email_verified_at ? <span className="inline-flex items-center gap-1 text-emerald-700 text-xs"><MailCheck size={14} />{fmtDate(r.email_verified_at, lang)}</span> : <span className="inline-flex items-center gap-1 text-amber-600 text-xs"><MailX size={14} />{t('platform.notVerified')}</span> },
    { key: 'status', header: t('common.status'), render: (r) => <StatusBadge status={r.status || 'unlimited'} label={t(`platform.status.${derived(r)}`)} /> },
    { key: 'plan', header: t('platform.plan'), render: (r) => r.plan_name || <span className="text-slate-400">{t('platform.selfHosted')}</span> },
    { key: 'ends', header: t('platform.ends'), render: (r) => r.status === 'trial' ? fmtDate(r.trial_ends_at, lang) : r.current_period_end ? fmtDate(r.current_period_end, lang) : '—' },
    { key: 'usage', header: t('platform.usage'), render: (r) => <span className="text-xs text-slate-600 whitespace-nowrap">{r.compounds} {t('nav.compounds')} · {r.vehicles} {t('nav.vehicles')} · {r.admins} {t('platform.admins')} · {r.staff} {t('nav.staff')}</span> },
    { key: 'sms', header: 'SMS', render: (r) => r.plan_balance == null ? '—' : <span className="whitespace-nowrap">{fmtNum(r.plan_balance + r.purchased_balance)} <span className="text-xs text-slate-400">({r.sms_30d}/30d)</span></span> },
    { key: 'last', header: t('platform.lastSeen'), render: (r) => <div className="text-xs whitespace-nowrap"><p>{r.last_seen_at || r.last_login_at ? fmtDateTime(r.last_seen_at || r.last_login_at, lang) : '—'}</p><p className="text-slate-400">{r.logins} {t('platform.logins')} · {r.milestones}/7 {t('platform.milestones')}</p></div> },
    { key: 'actions', header: '', render: (r) => <button className="btn-secondary text-xs" onClick={() => setOpen(r.id)}><Eye size={13} />{t('platform.manage')}</button> },
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder={t('platform.searchCompany')} className="w-64" />
        <button className="btn-secondary" onClick={exportCsv}><Download size={14} />CSV</button>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-44"><option value="">{t('common.all')}</option>{['trial', 'active', 'past_due', 'suspended', 'cancelled', 'self_hosted'].map((s) => <option key={s} value={s}>{t(`platform.status.${s === 'self_hosted' ? 'unlimited' : s}`)}</option>)}</Select>
      </div>
      <DataTable columns={columns} rows={data || []} loading={loading} error={error} onRetry={reload} emptyTitle={t('common.noResults')} />
      {open && <CompanyModal id={open} onClose={() => { setOpen(null); reload(); }} toast={toast} />}
    </div>
  );
}
const flag = (cc) => cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : '';
const EVENT_ICON = { signup: '🆕', email_verified: '✅', verification_resent: '✉️', login: '🔑', login_failed: '⛔', password_reset_requested: '🔐', password_reset: '🔐', first_compound: '🏢', first_plan: '📦', first_staff: '🧑‍🔧', first_owner: '🚗', first_subscription: '📝', first_wash: '🫧', first_sms: '💬', trial_started: '🎁', trial_extended: '⏳', trial_expired: '⌛', subscription_activated: '💳', subscription_status: '⚙️', subscription_removed: '♾️', credits_added: '➕', order_submitted: '🧾', order_approved: '✔️', order_rejected: '✖️', impersonated: '👁️' };
function ActivityLog({ events, t, lang }) {
  const [all, setAll] = useState(false);
  const list = all ? events : events.slice(0, 40);
  const metaText = (e) => { const m = e.meta || {}; const parts = []; if (m.email) parts.push(m.email); if (m.source) parts.push(`${t('platform.source')}: ${m.source}`); if (m.plan) parts.push(m.plan); if (m.status) parts.push(m.status); if (m.amount != null) parts.push(`${m.amount}`); if (m.asUser) parts.push(m.asUser); if (m.by) parts.push(`${t('platform.by')} ${m.by}`); if (m.action) parts.push(m.action); if (m.backfilled) parts.push(t('platform.backfilled')); return parts.join(' · '); };
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold uppercase text-slate-400 mb-2 inline-flex items-center gap-1"><Activity size={13} />{t('platform.activity')} <span className="text-slate-300">({events.length})</span></p>
      {events.length === 0 ? <p className="text-sm text-slate-400">—</p> : (
        <ol className="divide-y divide-slate-100 max-h-[28rem] overflow-y-auto pe-1">
          {list.map((e) => (
            <li key={e.id} className="flex gap-3 py-2 text-sm">
              <span className="text-base leading-6 w-6 text-center shrink-0">{EVENT_ICON[e.type] || '•'}</span>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-slate-800">{t(`platform.events.${e.type}`)} <span className="text-xs font-normal text-slate-400 whitespace-nowrap">· {fmtDateTime(e.at, lang)}</span></p>
                <p className="text-xs text-slate-500 truncate" dir="ltr">{[e.country && `${flag(e.country)} ${[e.city, e.country].filter(Boolean).join(', ')}`, e.ip, e.device, e.tz].filter(Boolean).join(' · ')}</p>
                {metaText(e) && <p className="text-xs text-slate-500 truncate">{metaText(e)}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
      {events.length > 40 && !all && <button className="btn-ghost text-xs mt-2" onClick={() => setAll(true)}>{t('platform.showAll')} ({events.length})</button>}
    </div>
  );
}
const derived = (r) => { if (!r.status) return 'unlimited'; if (r.status === 'trial' && r.trial_ends_at && new Date(r.trial_ends_at) < new Date()) return 'trial_expired'; return r.status; };

const Row = ({ k, v }) => <div className="flex justify-between gap-3 py-1 text-sm border-b border-slate-100 last:border-0"><span className="text-slate-500">{k}</span><span className="font-medium text-slate-800 text-end">{v}</span></div>;

function CompanyModal({ id, onClose, toast }) {
  const { t, lang } = useI18n();
  const { data, loading, error, reload } = useQuery(`/platform/companies/${id}`);
  const plans = useQuery('/platform/plans');
  const [form, setForm] = useState({ planId: '', cycle: 'monthly', days: 7, credits: '', note: '' });
  const [busy, setBusy] = useState(null);
  useEffect(() => { if (data?.subscription?.planId) setForm((f) => ({ ...f, planId: data.subscription.planId })); }, [data]);
  const act = async (label, fn) => { setBusy(label); try { await fn(); toast.success(t('common.saved')); reload(); } catch (e) { toast.error(e.message); } finally { setBusy(null); } };
  const sub = (body) => api.put(`/platform/companies/${id}/subscription`, body);
  const impersonate = async () => {
    const { data: d } = await api.post(`/platform/companies/${id}/impersonate`);
    // open the company in a new tab with its own session (sessionStorage is per tab)
    const w = window.open('/', '_blank'); if (w) { w.addEventListener('load', () => { try { w.sessionStorage.setItem('cw_token', d.token); w.localStorage.removeItem('cw_token'); w.location.href = '/'; } catch { /* ignore */ } }); }
  };
  return (
    <Modal open onClose={onClose} title={data ? `${data.company.name} · ${data.company.code}` : t('platform.company')} size="xl">
      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-4">
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase text-slate-400 mb-2">{t('platform.subscription')}</p>
              <Row k={t('common.status')} v={<StatusBadge status={data.status} label={t(`platform.status.${data.status}`)} />} />
              <Row k={t('platform.plan')} v={data.plan ? data.plan.name : t('platform.selfHosted')} />
              {data.subscription?.trialEndsAt && <Row k={t('platform.trialEnds')} v={fmtDate(data.subscription.trialEndsAt, lang)} />}
              {data.subscription?.currentPeriodEnd && <Row k={t('platform.periodEnds')} v={fmtDate(data.subscription.currentPeriodEnd, lang)} />}
              {data.daysLeft != null && <Row k={t('platform.daysLeft')} v={data.daysLeft} />}
              {data.wallet && <Row k="SMS" v={`${fmtNum(data.wallet.planBalance)} + ${fmtNum(data.wallet.purchasedBalance)}`} />}
            </div>
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase text-slate-400 mb-2">{t('platform.usage')}</p>
              {['compounds', 'vehicles', 'admins', 'staff'].map((k) => <Row key={k} k={t(k === 'admins' ? 'platform.admins' : `nav.${k === 'staff' ? 'staff' : k}`)} v={`${fmtNum(data.usage[k])} / ${lim(data.limits[k], t)}`} />)}
            </div>
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase text-slate-400 mb-2 inline-flex items-center gap-1"><Globe size={13} />{t('platform.signupInfo')}</p>
              {(() => { const su = data.events.find((e) => e.type === 'signup'); const ve = data.events.find((e) => e.type === 'email_verified') || (data.admins.find((a) => a.emailVerifiedAt) ? { at: data.admins.find((a) => a.emailVerifiedAt).emailVerifiedAt } : null); return (<>
                <Row k={t('platform.registeredAt')} v={fmtDateTime(su?.at || data.company.createdAt, lang)} />
                <Row k={t('platform.country')} v={su?.country ? `${flag(su.country)} ${[su.city, su.country].filter(Boolean).join(', ')}` : (data.company.signupCountry || '—')} />
                <Row k={t('platform.source')} v={data.company.signupSource || su?.meta?.source || '—'} />
                <Row k={t('platform.device')} v={<span className="text-xs" dir="ltr">{su?.device || '—'}</span>} />
                {su?.tz && <Row k={t('platform.timezone')} v={<span dir="ltr">{su.tz}{su.lang ? ` · ${su.lang}` : ''}</span>} />}
                <Row k={t('platform.emailCol')} v={ve ? <span className="text-emerald-700">{t('platform.verifiedAt')} {fmtDateTime(ve.at, lang)}</span> : <span className="text-amber-600">{t('platform.notVerified')}</span>} />
                <Row k={t('platform.lastSeen')} v={data.admins.some((a) => a.lastSeenAt || a.lastLoginAt) ? fmtDateTime(data.admins.map((a) => a.lastSeenAt || a.lastLoginAt).filter(Boolean).sort().at(-1), lang) : '—'} />
              </>); })()}
            </div>
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase text-slate-400 mb-2">{t('platform.admins')}</p>
              {data.admins.map((a) => <p key={a.id} className="text-sm text-slate-700 truncate">{a.name} <span className="text-xs text-slate-400" dir="ltr">{a.email}</span></p>)}
              <button className="btn-secondary mt-3 text-xs" onClick={impersonate}><LogIn size={13} />{t('platform.supportAccess')}</button>
            </div>
          </div>
          <div className="space-y-4 lg:col-span-2">
            <div className="card p-4 space-y-3">
              <p className="text-xs font-semibold uppercase text-slate-400">{t('platform.actions')}</p>
              <div className="grid sm:grid-cols-3 gap-3">
                <Field label={t('platform.plan')}><Select value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value })}><option value="">—</option>{(plans.data || []).map((p) => <option key={p.id} value={p.id}>{p.name} · {fmtMoney(p.priceMonthly, 'EGP', lang)}</option>)}</Select></Field>
                <Field label={t('platform.cycle')}><Select value={form.cycle} onChange={(e) => setForm({ ...form, cycle: e.target.value })}><option value="monthly">{t('platform.monthly')}</option><option value="yearly">{t('platform.yearly')}</option></Select></Field>
                <Field label={t('platform.note')}><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="btn-primary" disabled={!form.planId || !!busy} onClick={() => act('activate', () => sub({ action: 'activate', planId: form.planId, cycle: form.cycle, note: form.note }))}>{busy === 'activate' ? <Spinner /> : <Check size={14} />}{t('platform.activatePeriod')}</button>
                <button className="btn-secondary" disabled={!!busy} onClick={() => act('trial', () => sub({ action: 'start_trial', planId: form.planId || null, days: Number(form.days) || 14, note: form.note }))}><Clock size={14} />{t('platform.startTrial')}</button>
                <div className="inline-flex items-center gap-1"><Input type="number" min="1" className="w-20" value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} /><button className="btn-secondary" disabled={!!busy} onClick={() => act('extend', () => sub({ action: 'extend_trial', days: Number(form.days) || 7 }))}>{t('platform.extendTrialDays')}</button></div>
                {data.saas && data.status !== 'suspended' && <button className="btn-secondary text-red-600" disabled={!!busy} onClick={() => act('suspend', () => sub({ action: 'set_status', status: 'suspended', note: form.note }))}><X size={14} />{t('platform.suspend')}</button>}
                {data.saas && <button className="btn-ghost text-xs" disabled={!!busy} onClick={() => { if (confirm(t('platform.removeConfirm'))) act('remove', () => sub({ action: 'remove' })); }}>{t('platform.makeUnlimited')}</button>}
              </div>
              <div className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
                <Field label={t('platform.addCredits')}><Input type="number" className="w-32" value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })} placeholder="±" /></Field>
                <button className="btn-secondary" disabled={!form.credits || !!busy} onClick={() => act('credits', () => api.post(`/platform/companies/${id}/credits`, { amount: Number(form.credits), note: form.note }).then(() => setForm({ ...form, credits: '' })))}><Coins size={14} />{t('platform.apply')}</button>
              </div>
            </div>
            <ActivityLog events={data.events || []} t={t} lang={lang} />
            <div className="grid md:grid-cols-2 gap-4">
              <div className="card p-4"><p className="text-xs font-semibold uppercase text-slate-400 mb-2">{t('platform.orders')}</p>{data.orders.length === 0 ? <p className="text-sm text-slate-400">—</p> : data.orders.slice(0, 8).map((o) => <Row key={o.id} k={`${o.orderCode} · ${o.type === 'plan' ? (o.plan?.name || t('platform.plan')) : `${o.smsQty} SMS`}`} v={<><span className="me-2">{fmtMoney(o.amount, o.currency, lang)}</span><StatusBadge status={o.status} label={t(`platform.orderStatus.${o.status}`)} /></>} />)}</div>
              <div className="card p-4"><p className="text-xs font-semibold uppercase text-slate-400 mb-2">{t('platform.ledger')}</p>{data.ledger.slice(0, 8).map((l) => <Row key={l.id} k={<span className="text-xs">{fmtDateTime(l.createdAt, lang)} · {t(`platform.ledgerKind.${l.kind}`)}</span>} v={<span className={l.amount < 0 ? 'text-red-600' : 'text-emerald-600'}>{l.amount > 0 ? '+' : ''}{fmtNum(l.amount)}</span>} />)}</div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ───────────────────────── Plans ─────────────────────────
const EMPTY_PLAN = { name: '', nameAr: '', description: '', descriptionAr: '', priceMonthly: 0, priceYearly: '', maxCompounds: '', maxVehicles: '', maxAdmins: '', maxStaff: '', smsMonthly: 0, isActive: true, isPublic: true, sortOrder: 0 };
function Plans() {
  const { t, lang } = useI18n(); const toast = useToast();
  const { data, loading, error, reload } = useQuery('/platform/plans');
  const [edit, setEdit] = useState(null); const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...edit }; for (const k of ['maxCompounds', 'maxVehicles', 'maxAdmins', 'maxStaff', 'priceYearly']) body[k] = body[k] === '' || body[k] === null ? null : Number(body[k]);
      body.priceMonthly = Number(body.priceMonthly); body.smsMonthly = Number(body.smsMonthly); body.sortOrder = Number(body.sortOrder || 0);
      delete body.companies; delete body.createdAt; delete body.updatedAt;
      if (edit.id) await api.put(`/platform/plans/${edit.id}`, body); else await api.post('/platform/plans', body);
      toast.success(t('common.saved')); setEdit(null); reload();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const del = async (p) => { if (!confirm(t('common.deleteConfirm', { name: p.name }))) return; try { await api.delete(`/platform/plans/${p.id}`); reload(); } catch (e) { toast.error(e.message); } };
  const N = ({ v }) => <span className="font-medium">{lim(v, t)}</span>;
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center"><p className="text-sm text-slate-500">{t('platform.plansHint')}</p><button className="btn-primary" onClick={() => setEdit({ ...EMPTY_PLAN })}><Plus size={14} />{t('platform.newPlan')}</button></div>
      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {data.map((p) => (
            <div key={p.id} className={`card p-5 ${p.isActive ? '' : 'opacity-60'}`}>
              <div className="flex items-start justify-between gap-2"><div><h3 className="font-semibold text-navy-900">{lang === 'ar' && p.nameAr ? p.nameAr : p.name}</h3><p className="text-xs text-slate-500">{p.companies} {t('platform.companiesOnPlan')}{!p.isPublic && ` · ${t('platform.hidden')}`}{!p.isActive && ` · ${t('platform.inactive')}`}</p></div>
                <div className="flex gap-1"><button className="btn-ghost text-xs" onClick={() => setEdit({ ...p, priceYearly: p.priceYearly ?? '', maxCompounds: p.maxCompounds ?? '', maxVehicles: p.maxVehicles ?? '', maxAdmins: p.maxAdmins ?? '', maxStaff: p.maxStaff ?? '' })}>{t('common.edit')}</button>{!p.companies && <button className="btn-ghost text-xs text-red-600" onClick={() => del(p)}><Trash2 size={13} /></button>}</div></div>
              <p className="mt-3 text-2xl font-semibold text-navy-900">{fmtMoney(p.priceMonthly, 'EGP', lang)}<span className="text-sm font-normal text-slate-500"> / {t('platform.month')}</span></p>
              {p.priceYearly != null && <p className="text-xs text-slate-500">{fmtMoney(p.priceYearly, 'EGP', lang)} / {t('platform.year')}</p>}
              <ul className="mt-4 space-y-1.5 text-sm text-slate-600">
                <li>{t('nav.compounds')}: <N v={p.maxCompounds} /></li><li>{t('nav.vehicles')}: <N v={p.maxVehicles} /></li><li>{t('platform.admins')}: <N v={p.maxAdmins} /></li><li>{t('nav.staff')}: <N v={p.maxStaff} /></li><li>SMS / {t('platform.month')}: <span className="font-medium">{fmtNum(p.smsMonthly)}</span></li>
              </ul>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? t('platform.editPlan') : t('platform.newPlan')} size="lg"
        footer={<><button className="btn-secondary" onClick={() => setEdit(null)}>{t('common.cancel')}</button><button className="btn-primary" disabled={busy || !edit?.name} onClick={save}>{busy ? <Spinner /> : <Save size={14} />}{t('common.save')}</button></>}>
        {edit && <div className="grid sm:grid-cols-2 gap-3">
          <Field label={t('platform.planName')}><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <Field label={t('platform.planNameAr')}><Input dir="rtl" value={edit.nameAr || ''} onChange={(e) => setEdit({ ...edit, nameAr: e.target.value })} /></Field>
          <Field label={t('platform.priceMonthly')}><Input type="number" min="0" value={edit.priceMonthly} onChange={(e) => setEdit({ ...edit, priceMonthly: e.target.value })} /></Field>
          <Field label={t('platform.priceYearly')} hint={t('platform.priceYearlyHint')}><Input type="number" min="0" value={edit.priceYearly} onChange={(e) => setEdit({ ...edit, priceYearly: e.target.value })} /></Field>
          {[['maxCompounds', 'nav.compounds'], ['maxVehicles', 'nav.vehicles'], ['maxAdmins', 'platform.admins'], ['maxStaff', 'nav.staff']].map(([k, l]) => <Field key={k} label={t(l)} hint={t('platform.emptyUnlimited')}><Input type="number" min="0" value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></Field>)}
          <Field label={t('platform.smsMonthly')}><Input type="number" min="0" value={edit.smsMonthly} onChange={(e) => setEdit({ ...edit, smsMonthly: e.target.value })} /></Field>
          <Field label={t('platform.sortOrder')}><Input type="number" value={edit.sortOrder} onChange={(e) => setEdit({ ...edit, sortOrder: e.target.value })} /></Field>
          <Field label={t('platform.description')} className="sm:col-span-2"><Textarea rows={2} value={edit.description || ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
          <Field label={t('platform.descriptionAr')} className="sm:col-span-2"><Textarea dir="rtl" rows={2} value={edit.descriptionAr || ''} onChange={(e) => setEdit({ ...edit, descriptionAr: e.target.value })} /></Field>
          <div className="flex flex-col gap-2 sm:col-span-2"><Toggle checked={!!edit.isActive} onChange={(v) => setEdit({ ...edit, isActive: v })} label={t('platform.planActive')} /><Toggle checked={!!edit.isPublic} onChange={(v) => setEdit({ ...edit, isPublic: v })} label={t('platform.planPublic')} /></div>
        </div>}
      </Modal>
    </div>
  );
}

// ───────────────────────── SMS pricing ─────────────────────────
function SmsPricing() {
  const { t, lang } = useI18n(); const toast = useToast();
  const { data, loading, error, reload } = useQuery('/platform/sms-tiers');
  const [tiers, setTiers] = useState(null); const [busy, setBusy] = useState(false); const [qty, setQty] = useState(3000); const [quote, setQuote] = useState(null);
  useEffect(() => { if (data) setTiers(data.map((x) => ({ minQty: x.minQty, maxQty: x.maxQty ?? '', unitPrice: Number(x.unitPrice) }))); }, [data]);
  useEffect(() => { if (qty > 0) api.get(`/platform/sms-quote?qty=${qty}`).then((r) => setQuote(r.data)).catch(() => setQuote(null)); }, [qty, data]);
  const save = async () => { setBusy(true); try { await api.put('/platform/sms-tiers', tiers.map((x) => ({ ...x, maxQty: x.maxQty === '' ? null : Number(x.maxQty) }))); toast.success(t('common.saved')); reload(); } catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  if (loading || !tiers) return <Loading />; if (error) return <ErrorBox error={error} onRetry={reload} />;
  return (
    <div className="grid lg:grid-cols-3 gap-5">
      <div className="card p-5 lg:col-span-2 space-y-3">
        <p className="text-sm text-slate-600">{t('platform.tiersHint')}</p>
        <table className="w-full text-sm"><thead><tr className="text-xs uppercase text-slate-400"><th className="text-start py-1">{t('platform.from')}</th><th className="text-start">{t('platform.to')}</th><th className="text-start">{t('platform.unitPrice')}</th><th /></tr></thead>
          <tbody>{tiers.map((x, i) => <tr key={i} className="border-t border-slate-100"><td className="py-1.5 pe-2"><Input type="number" min="1" value={x.minQty} onChange={(e) => setTiers(tiers.map((y, j) => j === i ? { ...y, minQty: Number(e.target.value) } : y))} /></td><td className="pe-2"><Input type="number" min="1" placeholder="∞" value={x.maxQty} onChange={(e) => setTiers(tiers.map((y, j) => j === i ? { ...y, maxQty: e.target.value } : y))} /></td><td className="pe-2"><Input type="number" step="0.01" min="0" value={x.unitPrice} onChange={(e) => setTiers(tiers.map((y, j) => j === i ? { ...y, unitPrice: e.target.value } : y))} /></td><td><button className="btn-ghost text-red-600" onClick={() => setTiers(tiers.filter((_, j) => j !== i))}><Trash2 size={14} /></button></td></tr>)}</tbody></table>
        <div className="flex gap-2"><button className="btn-secondary" onClick={() => setTiers([...tiers, { minQty: (Number(tiers.at(-1)?.maxQty) || 0) + 1, maxQty: '', unitPrice: 1 }])}><Plus size={14} />{t('platform.addTier')}</button><button className="btn-primary" disabled={busy} onClick={save}>{busy ? <Spinner /> : <Save size={14} />}{t('common.save')}</button></div>
      </div>
      <div className="card p-5">
        <p className="text-xs font-semibold uppercase text-slate-400 mb-2">{t('platform.quoteTitle')}</p>
        <Field label={t('platform.quantity')}><Input type="number" min="1" value={qty} onChange={(e) => setQty(Number(e.target.value))} /></Field>
        {quote && <div className="mt-3 text-sm space-y-1"><p>{t('platform.unitPrice')}: <b>{quote.unitPrice != null ? fmtMoney(quote.unitPrice, 'EGP', lang) : '—'}</b></p><p>{t('platform.total')}: <b className="text-lg text-navy-900">{quote.amount != null ? fmtMoney(quote.amount, 'EGP', lang) : '—'}</b></p><p className="text-xs text-slate-500">{t('platform.slabNote')}</p></div>}
      </div>
    </div>
  );
}

// ───────────────────────── Orders ─────────────────────────
function Orders() {
  const { t, lang } = useI18n(); const toast = useToast();
  const [status, setStatus] = useState('pending');
  const { data, loading, error, reload } = useQuery(`/platform/orders?status=${status}`);
  const [reject, setReject] = useState(null); const [note, setNote] = useState(''); const [busy, setBusy] = useState(null);
  const approve = async (o) => { if (!confirm(t('platform.approveConfirm', { amount: fmtMoney(o.amount, o.currency, lang), company: o.company?.name }))) return; setBusy(o.id); try { await api.post(`/platform/orders/${o.id}/approve`, {}); toast.success(t('common.saved')); reload(); } catch (e) { toast.error(e.message); } finally { setBusy(null); } };
  const doReject = async () => { setBusy(reject.id); try { await api.post(`/platform/orders/${reject.id}/reject`, { note }); setReject(null); setNote(''); reload(); } catch (e) { toast.error(e.message); } finally { setBusy(null); } };
  const columns = [
    { key: 'code', header: t('platform.order'), render: (o) => <div><p className="font-mono text-xs">{o.orderCode}</p><p className="text-xs text-slate-500">{fmtDateTime(o.createdAt, lang)}</p></div> },
    { key: 'company', header: t('platform.company'), render: (o) => <div><p className="font-medium">{o.company?.name}</p><p className="text-xs text-slate-400 font-mono">{o.company?.code}</p></div> },
    { key: 'what', header: t('platform.item'), render: (o) => o.type === 'plan' ? `${o.plan?.name || ''} · ${t(`platform.${o.billingCycle || 'monthly'}`)}` : `${fmtNum(o.smsQty)} SMS × ${fmtMoney(o.unitPrice, o.currency, lang)}` },
    { key: 'amount', header: t('platform.amount'), render: (o) => <b>{fmtMoney(o.amount, o.currency, lang)}</b> },
    { key: 'ref', header: t('platform.reference'), render: (o) => <span className="text-xs">{o.reference || '—'}{o.note && <span className="block text-slate-400">{o.note}</span>}</span> },
    { key: 'receipt', header: t('platform.receipt'), render: (o) => o.receiptPath ? <a className="text-brand-600 text-xs underline" href={`/api/platform/orders/${o.id}/receipt`} target="_blank" rel="noreferrer" onClick={(e) => { e.preventDefault(); openReceipt(o.id); }}>{t('platform.view')}</a> : '—' },
    { key: 'status', header: t('common.status'), render: (o) => <StatusBadge status={o.status} label={t(`platform.orderStatus.${o.status}`)} /> },
    { key: 'actions', header: '', render: (o) => o.status === 'pending' ? <div className="flex gap-1"><button className="btn-primary text-xs" disabled={busy === o.id} onClick={() => approve(o)}><Check size={13} />{t('platform.approve')}</button><button className="btn-secondary text-xs" disabled={busy === o.id} onClick={() => setReject(o)}><X size={13} />{t('platform.reject')}</button></div> : <span className="text-xs text-slate-400">{o.reviewNote}</span> },
  ];
  return (
    <div className="space-y-4">
      <Tabs value={status} onChange={setStatus} tabs={['pending', 'approved', 'rejected', 'cancelled'].map((s) => ({ value: s, label: t(`platform.orderStatus.${s}`) }))} />
      <DataTable columns={columns} rows={data || []} loading={loading} error={error} onRetry={reload} emptyTitle={t('platform.noOrders')} />
      <Modal open={!!reject} onClose={() => setReject(null)} title={t('platform.rejectOrder')} size="sm" footer={<><button className="btn-secondary" onClick={() => setReject(null)}>{t('common.cancel')}</button><button className="btn-primary" disabled={!note.trim() || !!busy} onClick={doReject}>{t('platform.reject')}</button></>}>
        <Field label={t('platform.rejectReason')}><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </Modal>
    </div>
  );
}
async function openReceipt(id) { const r = await api.get(`/platform/orders/${id}/receipt`, { responseType: 'blob' }); window.open(URL.createObjectURL(r.data), '_blank'); }

// ───────────────────────── Settings ─────────────────────────
// Defined at module level (not inside the page) so React keeps the inputs mounted between keystrokes
function Sec({ k, title, children, hint, busy, save, t }) {
  return <div className="card p-5"><div className="flex items-center justify-between mb-3"><div><h3 className="font-semibold text-navy-900">{title}</h3>{hint && <p className="text-xs text-slate-500">{hint}</p>}</div><button className="btn-primary" disabled={busy === k} onClick={() => save(k)}>{busy === k ? <Spinner /> : <Save size={14} />}{t('common.save')}</button></div><div className="grid sm:grid-cols-2 gap-3">{children}</div></div>;
}
function PlatformSettings() {
  const { t } = useI18n(); const toast = useToast();
  const { data, loading, error, reload } = useQuery('/platform/settings');
  const plans = useQuery('/platform/plans');
  const [s, setS] = useState(null); const [busy, setBusy] = useState(null); const [testTo, setTestTo] = useState(''); const [testMobile, setTestMobile] = useState(''); const [testRes, setTestRes] = useState(null);
  useEffect(() => { if (data) setS(data); }, [data]);
  const save = async (key) => { setBusy(key); try { const { data: d } = await api.put(`/platform/settings/${key}`, s[key]); setS({ ...s, [key]: d }); toast.success(t('common.saved')); } catch (e) { toast.error(e.message); } finally { setBusy(null); } };
  const upd = (key, patch) => setS({ ...s, [key]: { ...s[key], ...patch } });
  if (loading || !s) return <Loading />; if (error) return <ErrorBox error={error} onRetry={reload} />;
  const p = s.platform;
  return (
    <div className="space-y-5">
      <Sec k="platform" busy={busy} save={save} t={t} title={t('platform.settings.general')}>
        <Field label={t('platform.settings.name')}><Input value={p.name} onChange={(e) => upd('platform', { name: e.target.value })} /></Field>
        <Field label={t('platform.settings.nameAr')}><Input dir="rtl" value={p.nameAr || ''} onChange={(e) => upd('platform', { nameAr: e.target.value })} /></Field>
        <Field label={t('platform.settings.supportEmail')}><Input dir="ltr" value={p.supportEmail || ''} onChange={(e) => upd('platform', { supportEmail: e.target.value })} /></Field>
        <Field label={t('platform.settings.notifyEmail')} hint={t('platform.settings.notifyEmailHint')}><Input dir="ltr" value={p.notifyEmail || ''} onChange={(e) => upd('platform', { notifyEmail: e.target.value })} /></Field>
        <Field label={t('platform.settings.supportPhone')}><Input dir="ltr" value={p.supportPhone || ''} onChange={(e) => upd('platform', { supportPhone: e.target.value })} /></Field>
        <Field label={t('platform.settings.supportWhatsapp')}><Input dir="ltr" value={p.supportWhatsapp || ''} onChange={(e) => upd('platform', { supportWhatsapp: e.target.value })} /></Field>
        <Field label={t('platform.settings.baseUrl')} hint={t('platform.settings.baseUrlHint')} className="sm:col-span-2"><Input dir="ltr" value={p.baseUrl || ''} onChange={(e) => upd('platform', { baseUrl: e.target.value.trim() })} placeholder="https://talentlinkservice.com" /></Field>
        <Field label={t('platform.settings.currency')}><Input value={p.currency || 'EGP'} onChange={(e) => upd('platform', { currency: e.target.value.toUpperCase() })} /></Field>
        <Field label={t('platform.settings.trialDays')}><Input type="number" min="0" value={p.trialDays} onChange={(e) => upd('platform', { trialDays: Number(e.target.value) })} /></Field>
        <Field label={t('platform.settings.trialPlan')}><Select value={p.trialPlanId || ''} onChange={(e) => upd('platform', { trialPlanId: e.target.value || null })}><option value="">{t('platform.settings.firstPublic')}</option>{(plans.data || []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
        <Field label={t('platform.settings.trialSms')}><Input type="number" min="0" value={p.trialSms} onChange={(e) => upd('platform', { trialSms: Number(e.target.value) })} /></Field>
        <Field label={t('platform.settings.graceDays')} hint={t('platform.settings.graceHint')}><Input type="number" min="0" value={p.graceDays} onChange={(e) => upd('platform', { graceDays: Number(e.target.value) })} /></Field>
        <Field label={t('platform.settings.lowSms')}><Input type="number" min="0" max="100" value={p.lowSmsPercent} onChange={(e) => upd('platform', { lowSmsPercent: Number(e.target.value) })} /></Field>
        <Field label="Turnstile site key" hint={t('platform.settings.turnstileHint')}><Input dir="ltr" value={p.turnstileSiteKey || ''} onChange={(e) => upd('platform', { turnstileSiteKey: e.target.value.trim() })} /></Field>
        <Field label="Meta (Facebook) Pixel ID" hint={t('platform.settings.pixelHint')}><Input dir="ltr" inputMode="numeric" value={p.fbPixelId || ''} onChange={(e) => upd('platform', { fbPixelId: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="Turnstile secret key"><Input dir="ltr" type="password" autoComplete="new-password" value={p.turnstileSecret || ''} onChange={(e) => upd('platform', { turnstileSecret: e.target.value.trim() })} /></Field>
        <div className="flex items-end"><Toggle checked={p.signupEnabled !== false} onChange={(v) => upd('platform', { signupEnabled: v })} label={t('platform.settings.signupEnabled')} /></div>
        <Field label={t('settings.instapayAddress')} className="sm:col-span-1"><Input dir="ltr" value={p.payment?.instapayAddress || ''} onChange={(e) => upd('platform', { payment: { ...p.payment, instapayAddress: e.target.value } })} /></Field>
        <Field label={t('settings.instapayName')}><Input value={p.payment?.instapayName || ''} onChange={(e) => upd('platform', { payment: { ...p.payment, instapayName: e.target.value } })} /></Field>
        <Field label={t('settings.instapayLink')} className="sm:col-span-2"><Input dir="ltr" value={p.payment?.instapayLink || ''} onChange={(e) => upd('platform', { payment: { ...p.payment, instapayLink: e.target.value } })} /></Field>
        <Field label={t('settings.instructions')}><Textarea rows={2} value={p.payment?.instructions || ''} onChange={(e) => upd('platform', { payment: { ...p.payment, instructions: e.target.value } })} /></Field>
        <Field label={t('settings.instructionsAr')}><Textarea dir="rtl" rows={2} value={p.payment?.instructionsAr || ''} onChange={(e) => upd('platform', { payment: { ...p.payment, instructionsAr: e.target.value } })} /></Field>
        <Field label={t('platform.settings.terms')}><Textarea rows={4} value={p.terms || ''} onChange={(e) => upd('platform', { terms: e.target.value })} /></Field>
        <Field label={t('platform.settings.termsAr')}><Textarea dir="rtl" rows={4} value={p.termsAr || ''} onChange={(e) => upd('platform', { termsAr: e.target.value })} /></Field>
      </Sec>
      <Sec k="sms" busy={busy} save={save} t={t} title={t('platform.settings.sms')} hint={t('platform.settings.smsHint')}>
        <Field label={t('settings.smsProvider')}><Select value={s.sms.provider} onChange={(e) => upd('sms', { provider: e.target.value })}><option value="none">—</option><option value="smsmisr">SMS Misr</option><option value="generic">Generic HTTP</option></Select></Field>
        <Field label={t('settings.smsEnv')}><Select value={s.sms.environment} onChange={(e) => upd('sms', { environment: e.target.value })}><option value="live">Live</option><option value="test">Test</option></Select></Field>
        <Field label="Username"><Input dir="ltr" autoComplete="off" value={s.sms.username || ''} onChange={(e) => upd('sms', { username: e.target.value })} /></Field>
        <Field label="Password / Token"><Input dir="ltr" type="password" autoComplete="new-password" value={s.sms.password || ''} onChange={(e) => upd('sms', { password: e.target.value })} /></Field>
        <Field label={t('settings.smsSender')}><Input dir="ltr" value={s.sms.senderId || ''} onChange={(e) => upd('sms', { senderId: e.target.value })} /></Field>
        <Field label={t('settings.otpTemplate')}><Input dir="ltr" value={s.sms.otpTemplate || ''} onChange={(e) => upd('sms', { otpTemplate: e.target.value })} /></Field>
        <div className="sm:col-span-2 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3"><Field label={t('settings.smsTestTo')}><Input dir="ltr" value={testMobile} onChange={(e) => setTestMobile(e.target.value)} className="w-48" /></Field><button className="btn-secondary" disabled={!testMobile} onClick={async () => { try { const { data: d } = await api.post('/platform/settings/sms/test', { mobile: testMobile }); setTestRes(d.status); } catch (e) { setTestRes(e.message); } }}><Send size={14} />{t('settings.smsTest')}</button>{testRes && <span className="text-sm text-slate-600">{String(testRes)}</span>}</div>
      </Sec>
      <Sec k="email" busy={busy} save={save} t={t} title={t('platform.settings.email')} hint={t('platform.settings.emailHint')}>
        <Field label={t('platform.settings.emailProvider')}><Select value={s.email.provider || 'smtp'} onChange={(e) => upd('email', { provider: e.target.value })}><option value="brevo">Brevo (API)</option><option value="smtp">SMTP</option></Select></Field>
        {(s.email.provider || 'smtp') === 'brevo' ? (
          <Field label="Brevo API key" hint={t('platform.settings.brevoHint')}><Input dir="ltr" type="password" autoComplete="new-password" placeholder="xkeysib-…" value={s.email.apiKey || ''} onChange={(e) => upd('email', { apiKey: e.target.value })} /></Field>
        ) : (<>
        <Field label={t('settings.smtpHost')}><Input dir="ltr" value={s.email.host || ''} onChange={(e) => upd('email', { host: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label={t('settings.smtpPort')}><Input dir="ltr" type="number" value={s.email.port} onChange={(e) => upd('email', { port: Number(e.target.value) })} /></Field><Field label={t('settings.smtpSecure')}><label className="inline-flex items-center gap-2 mt-2 text-sm"><input type="checkbox" checked={!!s.email.secure} onChange={(e) => upd('email', { secure: e.target.checked, port: e.target.checked ? 465 : 587 })} />SSL</label></Field></div>
        <Field label={t('settings.smtpUser')}><Input dir="ltr" autoComplete="off" value={s.email.user || ''} onChange={(e) => upd('email', { user: e.target.value })} /></Field>
        <Field label={t('settings.smtpPassword')}><Input dir="ltr" type="password" autoComplete="new-password" value={s.email.password || ''} onChange={(e) => upd('email', { password: e.target.value })} /></Field>
        </>)}
        <Field label={t('settings.fromEmail')} hint={(s.email.provider || 'smtp') === 'brevo' ? t('platform.settings.brevoSenderHint') : undefined}><Input dir="ltr" value={s.email.from || ''} onChange={(e) => upd('email', { from: e.target.value })} /></Field>
        <Field label={t('settings.fromName')}><Input value={s.email.fromName || ''} onChange={(e) => upd('email', { fromName: e.target.value })} /></Field>
        <div className="sm:col-span-2 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3"><Field label={t('settings.emailTestTo')}><Input dir="ltr" type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} className="w-64" /></Field><button className="btn-secondary" disabled={!testTo} onClick={async () => { try { const { data: d } = await api.post('/platform/settings/email/test', { to: testTo }); (d.ok ? toast.success(t('settings.emailSent')) : toast.error(d.error)); } catch (e) { toast.error(e.message); } }}><Send size={14} />{t('settings.emailTest')}</button></div>
      </Sec>
    </div>
  );
}
