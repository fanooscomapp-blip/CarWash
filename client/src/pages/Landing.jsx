// Public landing page: what the product does, how it works, plans, start free trial. Deliberately simple.
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Languages, Check, ArrowRight, Phone, Mail, Building2, Truck, ParkingSquare, MessageCircle, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useI18n } from '../lib/i18n.jsx';
import { fmtMoney, fmtNum } from '../lib/format.js';
import FlowDemo from '../components/FlowDemo.jsx';
import Logo from '../components/Logo.jsx';
import { HeroScene, MockSubscription, MockPhone, MockSms } from '../components/LandingArt.jsx';
import { loadPixel, pixelPageView } from '../lib/pixel.js';
import { captureAttribution } from '../lib/attribution.js';

// Adds .is-in to every .la-reveal element as it scrolls into view (one-shot).
function useReveal(ready) {
  useEffect(() => {
    if (!ready || typeof IntersectionObserver === 'undefined') return;
    const els = document.querySelectorAll('.la-reveal');
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: 0.15 });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ready]);
}

export function useLanding() {
  useEffect(() => { captureAttribution(); }, []);
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/signup/landing').then((r) => setData(r.data)).catch(() => setData({ platform: {}, plans: [], tiers: [] })); }, []);
  useEffect(() => { if (data?.platform?.fbPixelId && !loadPixel(data.platform.fbPixelId)) pixelPageView(); }, [data?.platform?.fbPixelId, typeof window !== 'undefined' ? window.location.pathname : '']);
  return data;
}

export function PublicHeader({ data }) {
  const { t, lang, setLang } = useI18n();
  const name = (lang === 'ar' && data?.platform?.nameAr) || data?.platform?.name || t('app.name');
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center"><span className="sm:hidden"><Logo size={30} /></span><span className="hidden sm:inline-flex"><Logo size={36} /></span></Link>
        <nav className="flex items-center gap-2 sm:gap-4 text-sm">
          <a href="/#features" className="hidden md:inline text-slate-600 hover:text-navy-900">{t('landing.footFeatures')}</a>
          <a href="/#how" className="hidden md:inline text-slate-600 hover:text-navy-900">{t('landing.howItWorks')}</a>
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
  useReveal(!!data);
  if (!loading && user) return <Navigate to="/dashboard" replace />;
  const p = data?.platform || {}; const cur = p.currency || 'EGP'; const days = p.trialDays ?? 14;
  const name = (lang === 'ar' && p.nameAr) || p.name || t('app.name');
  const pName = (x) => (lang === 'ar' && x.nameAr) || x.name;
  const canSignup = p.signupEnabled !== false;
  const wa = p.supportWhatsapp ? `https://wa.me/${String(p.supportWhatsapp).replace(/\D/g, '').replace(/^0/, '20')}` : null;
  const features = [
    { k: 'f2', Mock: MockSubscription },
    { k: 'f3', Mock: MockPhone },
    { k: 'f4', Mock: MockSms },
  ];
  const audiences = [[Building2, 'for1'], [Truck, 'for2'], [ParkingSquare, 'for3']];
  return (
    <div className="min-h-full bg-white text-slate-800">
      <PublicHeader data={data} />

      {/* Hero — message + living illustration */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div className="pointer-events-none absolute -top-40 -end-40 h-[32rem] w-[32rem] rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-48 -start-32 h-[28rem] w-[28rem] rounded-full bg-sky-400/20 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2">
          <div className="text-center lg:text-start">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-slate-200"><ShieldCheck size={14} className="text-emerald-300" />{t('landing.badgeNoCard')} · {t('landing.badgeAll', { days })}</span>
            <h1 className="mt-5 text-3xl font-bold leading-tight sm:text-5xl">{t('landing.heroTitle')}</h1>
            <p className="mt-5 text-lg text-slate-300">{t('landing.heroText')}</p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              {canSignup && <Link to="/signup" className="btn-primary bg-brand-600 hover:bg-brand-500 px-7 py-3.5 text-base shadow-lg shadow-brand-600/30">{t('landing.startTrialDays', { days })}<ArrowRight size={18} className="rtl:rotate-180" /></Link>}
              <a href="#how" className="inline-flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-slate-200 hover:text-white">{t('landing.howItWorks')} ↓</a>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-slate-300 lg:justify-start">
              {[t('landing.badgeNoCard'), t('landing.badgeMinutes'), t('landing.allFeatures')].map((x, i) => <span key={i} className="inline-flex items-center gap-1.5"><Check size={15} className="text-emerald-400" />{x}</span>)}
            </div>
          </div>
          <HeroScene />
        </div>
      </section>

      {/* Who it is for */}
      <section className="border-b border-slate-100 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <p className="text-center text-xs font-semibold uppercase tracking-wider text-slate-500">{t('landing.forTitle')}</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {audiences.map(([Icon, k], i) => (
              <div key={k} className="la-reveal flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-4" style={{ transitionDelay: `${i * 0.1}s` }}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-brand-700 shadow-sm"><Icon size={20} /></span>
                <div><p className="font-semibold text-navy-900">{t(`landing.${k}`)}</p><p className="mt-0.5 text-sm text-slate-600">{t(`landing.${k}Text`)}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Three things it does — each with a live mock-up */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-center text-2xl font-bold text-navy-900 sm:text-3xl">{t('landing.featuresTitle')}</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {features.map(({ k, Mock }, i) => (
            <div key={k} className="la-reveal flex flex-col rounded-3xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white p-6 shadow-sm" style={{ transitionDelay: `${i * 0.12}s` }}>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-navy-900">{t(`landing.${k}`)}</h3>
                <p className="mt-1.5 text-sm text-slate-600">{t(`landing.${k}Text`)}</p>
              </div>
              <div className="mt-6"><Mock /></div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works — animated storyboard */}
      <section id="how" className="bg-slate-50">
        <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
          <h2 className="text-center text-2xl font-bold text-navy-900 sm:text-3xl">{t('landing.howItWorks')}</h2>
          <p className="mt-2 text-center text-slate-600">{t('landing.howText')}</p>
          <div className="mt-8"><FlowDemo /></div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <h2 className="text-center text-2xl font-bold text-navy-900 sm:text-3xl">{t('landing.pricing')}</h2>
        <p className="mt-2 text-center text-slate-600">{t('landing.pricingText', { days })}</p>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {(data?.plans || []).map((x, i) => (
            <div key={x.id} className={`la-reveal flex flex-col rounded-2xl border p-6 ${i === 1 ? 'border-brand-600 shadow-lg shadow-brand-600/10' : 'border-slate-200'}`} style={{ transitionDelay: `${i * 0.1}s` }}>
              {i === 1 && <span className="mb-3 self-start rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-semibold text-white">{t('landing.popular')}</span>}
              <h3 className="text-lg font-semibold text-navy-900">{pName(x)}</h3>
              <p className="mt-3 text-3xl font-bold text-navy-900">{fmtMoney(x.priceMonthly, cur, lang)}<span className="text-sm font-normal text-slate-500"> / {t('platform.month')}</span></p>
              <ul className="mt-4 flex-1 space-y-1.5 text-sm text-slate-700">
                {[[t('nav.compounds'), x.maxCompounds], [t('nav.vehicles'), x.maxVehicles], [t('landing.washers'), x.maxStaff]].map(([l, v]) => <li key={l} className="flex items-center gap-2"><Check size={15} className="text-emerald-600" />{l}: <b>{v == null ? t('landing.unlimited') : fmtNum(v)}</b></li>)}
                <li className="flex items-center gap-2"><Check size={15} className="text-emerald-600" />{t('landing.smsIncluded', { n: fmtNum(x.smsMonthly) })}</li>
                <li className="flex items-center gap-2"><Check size={15} className="text-emerald-600" />{t('landing.allFeatures')}</li>
              </ul>
              {canSignup && <Link to="/signup" className={`mt-5 w-full justify-center ${i === 1 ? 'btn-primary' : 'btn-secondary'}`}>{t('landing.startTrial')}</Link>}
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">{t('landing.pricingFoot', { days })}</p>
      </section>

      {/* Final call to action */}
      {canSignup && (
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-900 via-navy-800 to-brand-600 px-6 py-12 text-center text-white sm:px-12">
            <div className="pointer-events-none absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 20% 30%, #fff 2px, transparent 2px), radial-gradient(circle at 70% 60%, #fff 1.5px, transparent 1.5px), radial-gradient(circle at 45% 85%, #fff 1px, transparent 1px)', backgroundSize: '120px 120px, 160px 160px, 90px 90px' }} />
            <h2 className="relative text-2xl font-bold sm:text-3xl">{t('landing.ctaTitle')}</h2>
            <p className="relative mx-auto mt-3 max-w-xl text-slate-200">{t('landing.ctaText')}</p>
            <Link to="/signup" className="btn-primary relative mt-7 bg-white px-7 py-3.5 text-base text-navy-900 hover:bg-slate-100">{t('landing.ctaButton')}<ArrowRight size={18} className="rtl:rotate-180" /></Link>
            <p className="relative mt-3 text-xs text-slate-300">{t('landing.noCard')}</p>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-12">
          <div className="md:col-span-5">
            <Logo size={34} />
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-600">{t('landing.footTagline')}</p>
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-500"><ShieldCheck size={14} className="text-emerald-600" />{t('landing.footMadeFor')}</p>
          </div>
          <FootCol title={t('landing.footProduct')} items={[['#features', t('landing.footFeatures')], ['#how', t('landing.howItWorks')], ['#pricing', t('landing.pricing')], canSignup && ['/signup', t('landing.footSignup')], ['/login', t('auth.signIn')]]} />
          <FootCol title={t('landing.footHelp')} items={[['/help', t('landing.footHelpCenter')], ['/terms', t('landing.terms')]]} />
          <div className="md:col-span-3">
            <p className="text-sm font-semibold text-navy-900">{t('landing.footContact')}</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              {p.supportPhone && <li><a href={`tel:${p.supportPhone}`} className="inline-flex items-center gap-2 hover:text-navy-900" dir="ltr"><Phone size={15} className="text-slate-400" />{p.supportPhone}</a></li>}
              {wa && <li><a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-navy-900"><MessageCircle size={15} className="text-emerald-600" />WhatsApp</a></li>}
              {p.supportEmail && <li><a href={`mailto:${p.supportEmail}`} className="inline-flex items-center gap-2 hover:text-navy-900"><Mail size={15} className="text-slate-400" />{p.supportEmail}</a></li>}
              {!p.supportPhone && !wa && !p.supportEmail && <li className="text-slate-400">—</li>}
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-200">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6">
            <span>© {new Date().getFullYear()} {name}. {t('landing.footRights')}</span>
            <LangSwitch />
          </div>
        </div>
      </footer>
    </div>
  );
}

function FootCol({ title, items }) {
  return (
    <div className="md:col-span-2">
      <p className="text-sm font-semibold text-navy-900">{title}</p>
      <ul className="mt-3 space-y-2 text-sm text-slate-600">
        {items.filter(Boolean).map(([href, label]) => <li key={href}>{href.startsWith('#') ? <a href={`/${href}`} className="hover:text-navy-900">{label}</a> : <Link to={href} className="hover:text-navy-900">{label}</Link>}</li>)}
      </ul>
    </div>
  );
}

function LangSwitch() {
  const { lang, setLang } = useI18n();
  return <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} className="inline-flex items-center gap-1 hover:text-navy-900"><Languages size={14} />{lang === 'ar' ? 'English' : 'العربية'}</button>;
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
