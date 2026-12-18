// Tenant billing: current plan & usage, trial countdown, choose/renew a plan, buy SMS credits (slab price preview),
// pay by InstaPay + upload the receipt, order history and SMS ledger.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CreditCard, MessageSquare, Upload, Check, Clock, ExternalLink, Copy, Coins, ShieldCheck, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { useQuery } from '../lib/hooks.js';
import { fmtDate, fmtDateTime, fmtMoney, fmtNum } from '../lib/format.js';
import { PageHeader, Loading, ErrorBox, Modal, Field, Input, Select, Textarea, Spinner, useToast, StatusBadge } from '../components/ui.jsx';

const BUNDLES = [500, 1000, 2000, 5000, 10000];

export default function Billing() {
  const { t, lang } = useI18n(); const toast = useToast();
  const { data, loading, error, reload } = useQuery('/admin/billing');
  const [order, setOrder] = useState(null); // { type: 'plan'|'sms', planId?, cycle?, qty? }
  if (loading) return <Loading />; if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data.saas) return <div><PageHeader title={t('billing.title')} /><div className="card p-8 text-center text-slate-500">{t('billing.selfHosted')}</div></div>;
  const cur = data.currency || 'EGP';
  const pName = (p) => (lang === 'ar' && p?.nameAr) || p?.name || '';
  const status = data.status;
  const tone = status === 'active' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : status === 'trial' ? 'bg-brand-50 border-brand-100 text-brand-800' : 'bg-red-50 border-red-200 text-red-800';
  const w = data.wallet;
  const monthly = data.limits.smsMonthly || 0;
  const afterDone = () => { setOrder(null); reload(); window.dispatchEvent(new Event('cw:billing-changed')); };
  return (
    <div className="space-y-6">
      <PageHeader title={t('billing.title')} subtitle={t('billing.subtitle')} />

      {/* Status strip */}
      <div className={`rounded-xl border px-5 py-4 flex flex-wrap items-center gap-4 ${tone}`}>
        <div className="flex-1 min-w-[220px]">
          <p className="text-xs uppercase tracking-wide opacity-70">{t('billing.currentPlan')}</p>
          <p className="text-xl font-semibold">{pName(data.plan) || '—'} <span className="text-sm font-normal opacity-80">· {t(`platform.status.${status}`)}</span></p>
          <p className="text-sm opacity-80 mt-0.5">
            {status === 'trial' && t('billing.trialLeft', { days: Math.max(0, data.daysLeft ?? 0), date: fmtDate(data.subscription.trialEndsAt, lang) })}
            {status === 'active' && t('billing.renewsOn', { date: fmtDate(data.subscription.currentPeriodEnd, lang), days: data.daysLeft })}
            {status === 'past_due' && t('billing.pastDueMsg', { days: data.graceDays })}
            {(status === 'trial_expired' || status === 'suspended' || status === 'cancelled') && t('saas.suspended')}
          </p>
        </div>
        <button className="btn-primary" onClick={() => setOrder({ type: 'plan', planId: data.plan?.id || data.plans[0]?.id, cycle: data.subscription.billingCycle || 'monthly' })}><CreditCard size={15} />{status === 'active' ? t('billing.renewOrChange') : t('billing.choosePlan')}</button>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        {/* Usage */}
        <div className="card p-5">
          <h3 className="font-semibold text-navy-900 mb-3">{t('billing.usage')}</h3>
          {[['compounds', 'nav.compounds'], ['vehicles', 'nav.vehicles'], ['admins', 'platform.admins'], ['staff', 'nav.staff']].map(([k, l]) => <UsageBar key={k} label={t(l)} used={data.usage[k]} limit={data.limits[k]} t={t} />)}
        </div>
        {/* SMS wallet */}
        <div className="card p-5">
          <h3 className="font-semibold text-navy-900 mb-3 flex items-center gap-2"><MessageSquare size={16} />{t('billing.smsWallet')}</h3>
          <p className="text-3xl font-semibold text-navy-900">{fmtNum(w?.total || 0)} <span className="text-sm font-normal text-slate-500">{t('billing.credits')}</span></p>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">{t('billing.planCredits')}</span><span>{fmtNum(w?.planBalance || 0)} / {fmtNum(monthly)}</span></div>
            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-brand-600" style={{ width: `${monthly ? Math.min(100, ((w?.planBalance || 0) / monthly) * 100) : 0}%` }} /></div>
            <div className="flex justify-between"><span className="text-slate-500">{t('billing.purchasedCredits')}</span><span>{fmtNum(w?.purchasedBalance || 0)}</span></div>
            <p className="text-xs text-slate-400">{t('billing.resetOn', { date: w?.planResetAt ? fmtDate(w.planResetAt, lang) : '—' })}</p>
          </div>
          <button className="btn-secondary mt-4 w-full" onClick={() => setOrder({ type: 'sms', qty: 1000 })}><Coins size={15} />{t('billing.buySms')}</button>
        </div>
        {/* Payment details */}
        <div className="card p-5">
          <h3 className="font-semibold text-navy-900 mb-3 flex items-center gap-2"><ShieldCheck size={16} />{t('billing.howToPay')}</h3>
          <PayInfo payment={data.payment} lang={lang} t={t} />
          {(data.platform.supportPhone || data.platform.supportWhatsapp || data.platform.supportEmail) && <p className="mt-3 text-xs text-slate-500">{t('billing.support')}: {[data.platform.supportPhone, data.platform.supportWhatsapp && `WhatsApp ${data.platform.supportWhatsapp}`, data.platform.supportEmail].filter(Boolean).join(' · ')}</p>}
        </div>
      </div>

      {/* Plans */}
      <div>
        <h3 className="font-semibold text-navy-900 mb-3">{t('billing.plans')}</h3>
        <div className="grid md:grid-cols-3 gap-4">
          {data.plans.map((p) => { const current = p.id === data.plan?.id; return (
            <div key={p.id} className={`card p-5 relative ${current ? 'ring-2 ring-brand-500' : ''}`}>
              {current && <span className="absolute top-3 end-3 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">{t('billing.current')}</span>}
              <h4 className="font-semibold text-navy-900">{pName(p)}</h4>
              <p className="mt-2 text-2xl font-semibold text-navy-900">{fmtMoney(p.priceMonthly, cur, lang)}<span className="text-sm font-normal text-slate-500"> / {t('platform.month')}</span></p>
              {p.priceYearly != null && <p className="text-xs text-slate-500">{fmtMoney(p.priceYearly, cur, lang)} / {t('platform.year')}</p>}
              <ul className="mt-3 space-y-1 text-sm text-slate-600">
                <li>{t('nav.compounds')}: <b>{p.maxCompounds ?? '∞'}</b></li><li>{t('nav.vehicles')}: <b>{p.maxVehicles ?? '∞'}</b></li><li>{t('platform.admins')}: <b>{p.maxAdmins ?? '∞'}</b></li><li>{t('nav.staff')}: <b>{p.maxStaff ?? '∞'}</b></li><li>SMS / {t('platform.month')}: <b>{fmtNum(p.smsMonthly)}</b></li>
              </ul>
              <button className={`mt-4 w-full ${current ? 'btn-secondary' : 'btn-primary'}`} onClick={() => setOrder({ type: 'plan', planId: p.id, cycle: 'monthly' })}>{current ? t('billing.renew') : t('billing.select')}</button>
            </div>); })}
        </div>
      </div>

      {/* History */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card">
          <div className="px-4 py-3 border-b border-slate-100 font-semibold text-navy-900">{t('billing.orders')}</div>
          {data.orders.length === 0 ? <p className="p-4 text-sm text-slate-400">{t('billing.noOrders')}</p> : <ul className="divide-y divide-slate-100">{data.orders.map((o) => (
            <li key={o.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <div className="flex-1 min-w-0"><p className="font-medium text-slate-800">{o.type === 'plan' ? `${pName(o.plan)} · ${t(`platform.${o.billingCycle || 'monthly'}`)}` : `${fmtNum(o.smsQty)} SMS`}</p><p className="text-xs text-slate-500">{o.orderCode} · {fmtDateTime(o.createdAt, lang)}{o.reviewNote && <span className="text-red-600"> · {o.reviewNote}</span>}</p></div>
              <span className="font-semibold">{fmtMoney(o.amount, o.currency, lang)}</span>
              <StatusBadge status={o.status} label={t(`platform.orderStatus.${o.status}`)} />
              {o.status === 'pending' && <button className="btn-ghost text-xs text-red-600" onClick={async () => { await api.post(`/admin/billing/orders/${o.id}/cancel`); reload(); }}><X size={13} /></button>}
            </li>))}</ul>}
        </div>
        <div className="card">
          <div className="px-4 py-3 border-b border-slate-100 font-semibold text-navy-900">{t('billing.ledger')}</div>
          <ul className="divide-y divide-slate-100">{data.ledger.map((l) => <li key={l.id} className="flex items-center gap-3 px-4 py-2 text-sm"><span className="flex-1 text-slate-600"><span className="text-xs text-slate-400">{fmtDateTime(l.createdAt, lang)}</span> · {t(`platform.ledgerKind.${l.kind}`)}{l.note && <span className="text-xs text-slate-400"> · {l.note}</span>}</span><span className={`font-semibold ${l.amount < 0 ? 'text-red-600' : 'text-emerald-600'}`}>{l.amount > 0 ? '+' : ''}{fmtNum(l.amount)}</span></li>)}</ul>
        </div>
      </div>

      {order && <OrderModal order={order} data={data} onClose={() => setOrder(null)} onDone={afterDone} toast={toast} />}
    </div>
  );
}

function UsageBar({ label, used, limit, t }) {
  const pct = limit ? Math.min(100, (used / limit) * 100) : 0;
  const tone = limit && used >= limit ? 'bg-red-500' : pct >= 80 ? 'bg-orange-500' : 'bg-brand-600';
  return (
    <div className="mb-3">
      <div className="flex justify-between text-sm"><span className="text-slate-600">{label}</span><span className="font-medium text-slate-800">{fmtNum(used)} / {limit == null ? '∞' : fmtNum(limit)}</span></div>
      <div className="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full ${limit == null ? 'bg-slate-300' : tone}`} style={{ width: limit == null ? '100%' : `${pct}%` }} /></div>
      {limit != null && used >= limit && <p className="text-[11px] text-red-600 mt-0.5">{t('billing.limitReached')}</p>}
    </div>
  );
}

function PayInfo({ payment, lang, t }) {
  const toast = useToast();
  if (!payment?.instapayAddress && !payment?.instapayLink) return <p className="text-sm text-slate-400">{t('billing.noPayInfo')}</p>;
  return (
    <div className="space-y-2 text-sm">
      {payment.instapayAddress && <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"><div><p className="text-xs text-slate-500">InstaPay</p><p className="font-mono font-semibold" dir="ltr">{payment.instapayAddress}</p>{payment.instapayName && <p className="text-xs text-slate-500">{payment.instapayName}</p>}</div><button className="btn-ghost" onClick={() => { navigator.clipboard?.writeText(payment.instapayAddress); toast.success(t('common.copied')); }}><Copy size={14} /></button></div>}
      {payment.instapayLink && <a href={payment.instapayLink} target="_blank" rel="noreferrer" className="btn-secondary w-full justify-center"><ExternalLink size={14} />{t('billing.openInstapay')}</a>}
      {(lang === 'ar' ? payment.instructionsAr : payment.instructions) && <p className="text-xs text-slate-500">{lang === 'ar' ? payment.instructionsAr : payment.instructions}</p>}
    </div>
  );
}

function OrderModal({ order, data, onClose, onDone, toast }) {
  const { t, lang } = useI18n(); const cur = data.currency || 'EGP';
  const [o, setO] = useState(order); const [file, setFile] = useState(null); const [ref, setRef] = useState(''); const [busy, setBusy] = useState(false); const [quote, setQuote] = useState(null); const fileRef = useRef();
  const plan = data.plans.find((p) => p.id === o.planId);
  const amount = o.type === 'plan' ? (plan ? (o.cycle === 'yearly' ? Number(plan.priceYearly ?? Number(plan.priceMonthly) * 12) : Number(plan.priceMonthly)) : 0) : (quote?.amount ?? null);
  useEffect(() => { if (o.type === 'sms' && o.qty > 0) { const id = setTimeout(() => api.get(`/admin/billing/sms-quote?qty=${o.qty}`).then((r) => setQuote(r.data)).catch(() => setQuote(null)), 250); return () => clearTimeout(id); } }, [o.qty, o.type]);
  const submit = async () => {
    setBusy(true);
    try {
      const fd = new FormData(); fd.append('type', o.type);
      if (o.type === 'plan') { fd.append('planId', o.planId); fd.append('billingCycle', o.cycle); } else fd.append('smsQty', String(o.qty));
      if (ref) fd.append('reference', ref); if (file) fd.append('receipt', file);
      await api.post('/admin/billing/orders', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success(t('billing.orderPlaced')); onDone();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={o.type === 'plan' ? t('billing.orderPlan') : t('billing.orderSms')} size="lg"
      footer={<><button className="btn-secondary" onClick={onClose}>{t('common.cancel')}</button><button className="btn-primary" disabled={busy || amount == null || (amount > 0 && !file)} onClick={submit}>{busy ? <Spinner /> : <Check size={14} />}{t('billing.sendForReview')}</button></>}>
      <div className="grid md:grid-cols-2 gap-5">
        <div className="space-y-3">
          {o.type === 'plan' ? <>
            <Field label={t('platform.plan')}><Select value={o.planId} onChange={(e) => setO({ ...o, planId: e.target.value })}>{data.plans.map((p) => <option key={p.id} value={p.id}>{(lang === 'ar' && p.nameAr) || p.name}</option>)}</Select></Field>
            <Field label={t('platform.cycle')}><div className="grid grid-cols-2 gap-2">{['monthly', 'yearly'].map((c) => <button key={c} type="button" onClick={() => setO({ ...o, cycle: c })} className={`rounded-lg border px-3 py-2 text-sm ${o.cycle === c ? 'border-brand-600 bg-brand-50 text-brand-700 font-semibold' : 'border-slate-200 text-slate-600'}`}>{t(`platform.${c}`)}<span className="block text-xs opacity-70">{plan ? fmtMoney(c === 'yearly' ? (plan.priceYearly ?? Number(plan.priceMonthly) * 12) : plan.priceMonthly, cur, lang) : ''}</span></button>)}</div></Field>
            <p className="text-xs text-slate-500">{t('billing.planNote')}</p>
          </> : <>
            <Field label={t('platform.quantity')}><div className="flex flex-wrap gap-1.5 mb-2">{BUNDLES.map((q) => <button key={q} type="button" onClick={() => setO({ ...o, qty: q })} className={`rounded-full border px-3 py-1 text-xs ${o.qty === q ? 'border-brand-600 bg-brand-50 text-brand-700 font-semibold' : 'border-slate-200 text-slate-600'}`}>{fmtNum(q)}</button>)}</div><Input type="number" min="1" value={o.qty} onChange={(e) => setO({ ...o, qty: Number(e.target.value) })} /></Field>
            {quote && <div className="rounded-lg bg-slate-50 p-3 text-sm space-y-1"><div className="flex justify-between"><span className="text-slate-500">{t('platform.unitPrice')}</span><span>{quote.unitPrice != null ? fmtMoney(quote.unitPrice, cur, lang) : '—'}</span></div><div className="text-xs text-slate-400">{t('billing.tiers')}: {quote.tiers.map((x) => `${fmtNum(x.minQty)}–${x.maxQty ? fmtNum(x.maxQty) : '∞'} → ${fmtMoney(x.unitPrice, cur, lang)}`).join(' · ')}</div></div>}
            <p className="text-xs text-slate-500">{t('billing.smsNote')}</p>
          </>}
          <div className="rounded-xl border border-navy-900/10 bg-navy-900 text-white p-4"><p className="text-xs uppercase opacity-70">{t('platform.total')}</p><p className="text-3xl font-semibold">{amount != null ? fmtMoney(amount, cur, lang) : '—'}</p></div>
        </div>
        <div className="space-y-3">
          <p className="text-sm font-semibold text-slate-700">1. {t('billing.step1')}</p>
          <PayInfo payment={data.payment} lang={lang} t={t} />
          <p className="text-sm font-semibold text-slate-700 pt-2">2. {t('billing.step2')}</p>
          <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <button type="button" onClick={() => fileRef.current?.click()} className={`w-full rounded-xl border-2 border-dashed px-4 py-5 text-sm ${file ? 'border-emerald-400 bg-emerald-50 text-emerald-700' : 'border-slate-300 text-slate-500 hover:border-brand-400'}`}><Upload size={18} className="mx-auto mb-1" />{file ? file.name : t('billing.uploadReceipt')}</button>
          <Field label={t('billing.reference')}><Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder={t('billing.referenceHint')} /></Field>
          <p className="text-xs text-slate-500 flex items-start gap-1"><Clock size={13} className="mt-0.5 shrink-0" />{t('billing.reviewNote')}</p>
        </div>
      </div>
    </Modal>
  );
}
