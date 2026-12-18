// Public landing page: what the product does, how it works, plans, start free trial. Deliberately simple.
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Droplets, Languages, Building2, Car, Smartphone, MessageSquare, MapPin, BarChart3, Check, ArrowRight, Phone, Mail } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useI18n } from '../lib/i18n.jsx';
import { fmtMoney, fmtNum } from '../lib/format.js';

export function useLanding() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/signup/landing').then((r) => setData(r.data)).catch(() => setData({ platform: {}, plans: [], tiers: [] })); }, []);
  return data;
}

export function PublicHeader({ data }) {
  const { t, lang, setLang } = useI18n();
  const name = (lang === 'ar' && data?.platform?.nameAr) || data?.platform?.name || t('app.name');
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 text-navy-900"><span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white"><Droplets size={20} /></span><span className="font-semibold">{name}</span></Link>
        <nav className="flex items-center gap-2 sm:gap-4 text-sm">
          <a href="/#pricing" className="hidden sm:inline text-slate-600 hover:text-navy-900">{t('landing.pricing')}</a>
          <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} className="inline-flex items-center gap-1 text-slate-600 hover:text-navy-900"><Languages size={16} />{lang === 'ar' ? 'English' : 'العربية'}</button>
          <Link to="/login" className="btn-secondary">{t('auth.signIn')}</Link>
          {data?.platform?.signupEnabled !== false && <Link to="/signup" className="btn-primary hidden sm:inline-flex">{t('landing.startTrial')}</Link>}
        </nav>
      </div>
    </header>
  );
}

export default function Landing() {
  const { user, loading } = useAuth(); const { t, lang } = useI18n();
  const data = useLanding();
  if (!loading && user) return <Navigate to="/dashboard" replace />;
  const p = data?.platform || {}; const cur = p.currency || 'EGP';
  const name = (lang === 'ar' && p.nameAr) || p.name || t('app.name');
  const pName = (x) => (lang === 'ar' && x.nameAr) || x.name;
  const features = [
    { icon: Building2, k: 'f1' }, { icon: Car, k: 'f2' }, { icon: Smartphone, k: 'f3' }, { icon: MessageSquare, k: 'f4' }, { icon: MapPin, k: 'f5' }, { icon: BarChart3, k: 'f6' },
  ];
  return (
    <div className="min-h-full bg-white text-slate-800">
      <PublicHeader data={data} />
      {/* Hero */}
      <section className="bg-gradient-to-b from-navy-900 to-navy-800 text-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-24 grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <p className="text-brand-300 font-semibold text-sm mb-3">{name}</p>
            <h1 className="text-3xl sm:text-5xl font-bold leading-tight">{t('landing.heroTitle')}</h1>
            <p className="mt-5 text-lg text-slate-300 max-w-xl">{t('landing.heroText')}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {p.signupEnabled !== false && <Link to="/signup" className="btn-primary bg-brand-600 hover:bg-brand-500 text-base px-6 py-3">{t('landing.startTrialDays', { days: p.trialDays ?? 14 })}<ArrowRight size={18} className="rtl:rotate-180" /></Link>}
              <a href="#how" className="btn-secondary bg-white/10 border-white/20 text-white hover:bg-white/20 text-base px-6 py-3">{t('landing.howItWorks')}</a>
            </div>
            <p className="mt-4 text-sm text-slate-400">{t('landing.noCard')}</p>
          </div>
          <div className="hidden lg:block">
            <div className="rounded-2xl bg-white/10 border border-white/15 p-6 backdrop-blur space-y-3">
              {[t('landing.demo1'), t('landing.demo2'), t('landing.demo3'), t('landing.demo4')].map((x, i) => <div key={i} className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3 text-sm"><span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-500/90 text-white"><Check size={15} /></span>{x}</div>)}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
        <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 text-center">{t('landing.featuresTitle')}</h2>
        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map(({ icon: Icon, k }) => <div key={k} className="rounded-2xl border border-slate-200 p-6"><span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon size={22} /></span><h3 className="mt-4 font-semibold text-navy-900">{t(`landing.${k}`)}</h3><p className="mt-1.5 text-sm text-slate-600">{t(`landing.${k}Text`)}</p></div>)}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="bg-slate-50">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
          <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 text-center">{t('landing.howItWorks')}</h2>
          <div className="mt-10 grid md:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => <div key={n} className="text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-navy-900 text-white text-lg font-bold">{n}</span><h3 className="mt-4 font-semibold text-navy-900">{t(`landing.step${n}`)}</h3><p className="mt-1 text-sm text-slate-600">{t(`landing.step${n}Text`)}</p></div>)}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
        <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 text-center">{t('landing.pricing')}</h2>
        <p className="mt-2 text-center text-slate-600">{t('landing.pricingText', { days: p.trialDays ?? 14 })}</p>
        <div className="mt-10 grid md:grid-cols-3 gap-6">
          {(data?.plans || []).map((x, i) => (
            <div key={x.id} className={`rounded-2xl border p-6 flex flex-col ${i === 1 ? 'border-brand-600 shadow-lg shadow-brand-600/10' : 'border-slate-200'}`}>
              {i === 1 && <span className="self-start rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-semibold text-white mb-3">{t('landing.popular')}</span>}
              <h3 className="text-lg font-semibold text-navy-900">{pName(x)}</h3>
              {(lang === 'ar' ? x.descriptionAr : x.description) && <p className="text-sm text-slate-500 mt-1">{lang === 'ar' ? x.descriptionAr : x.description}</p>}
              <p className="mt-4 text-3xl font-bold text-navy-900">{fmtMoney(x.priceMonthly, cur, lang)}<span className="text-sm font-normal text-slate-500"> / {t('platform.month')}</span></p>
              {x.priceYearly != null && <p className="text-xs text-slate-500">{t('landing.yearly', { price: fmtMoney(x.priceYearly, cur, lang) })}</p>}
              <ul className="mt-5 space-y-2 text-sm text-slate-700 flex-1">
                {[[t('nav.compounds'), x.maxCompounds], [t('nav.vehicles'), x.maxVehicles], [t('platform.admins'), x.maxAdmins], [t('landing.washers'), x.maxStaff]].map(([l, v]) => <li key={l} className="flex items-center gap-2"><Check size={15} className="text-emerald-600" />{l}: <b>{v == null ? t('landing.unlimited') : fmtNum(v)}</b></li>)}
                <li className="flex items-center gap-2"><Check size={15} className="text-emerald-600" />{t('landing.smsIncluded', { n: fmtNum(x.smsMonthly) })}</li>
                <li className="flex items-center gap-2"><Check size={15} className="text-emerald-600" />{t('landing.allFeatures')}</li>
              </ul>
              {p.signupEnabled !== false && <Link to="/signup" className={`mt-6 w-full justify-center ${i === 1 ? 'btn-primary' : 'btn-secondary'}`}>{t('landing.startTrial')}</Link>}
            </div>
          ))}
        </div>
        {!!data?.tiers?.length && <p className="mt-6 text-center text-sm text-slate-500">{t('landing.smsExtra')}: {data.tiers.map((x) => `${fmtNum(x.minQty)}–${x.maxQty ? fmtNum(x.maxQty) : '∞'} → ${fmtMoney(x.unitPrice, cur, lang)}`).join(' · ')}</p>}
      </section>

      {/* CTA + footer */}
      <section className="bg-navy-900 text-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold">{t('landing.ctaTitle')}</h2>
          <p className="mt-2 text-slate-300">{t('landing.ctaText')}</p>
          {p.signupEnabled !== false && <Link to="/signup" className="btn-primary bg-brand-600 hover:bg-brand-500 mt-6 text-base px-6 py-3">{t('landing.startTrial')}</Link>}
        </div>
      </section>
      <footer className="border-t border-slate-200">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
          <span>© {new Date().getFullYear()} {name}</span>
          <div className="flex flex-wrap items-center gap-4">
            {p.supportPhone && <a href={`tel:${p.supportPhone}`} className="inline-flex items-center gap-1"><Phone size={14} />{p.supportPhone}</a>}
            {p.supportEmail && <a href={`mailto:${p.supportEmail}`} className="inline-flex items-center gap-1"><Mail size={14} />{p.supportEmail}</a>}
            <Link to="/terms" className="hover:text-navy-900">{t('landing.terms')}</Link>
            <Link to="/login" className="hover:text-navy-900">{t('auth.signIn')}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function Terms() {
  const { t, lang } = useI18n(); const data = useLanding();
  const text = data ? ((lang === 'ar' && data.platform.termsAr) || data.platform.terms || t('landing.termsEmpty')) : '';
  return (
    <div className="min-h-full bg-white">
      <PublicHeader data={data} />
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-12"><h1 className="text-2xl font-bold text-navy-900">{t('landing.terms')}</h1><div className="prose prose-slate mt-6 whitespace-pre-wrap text-slate-700 text-sm leading-7">{text}</div></div>
    </div>
  );
}
