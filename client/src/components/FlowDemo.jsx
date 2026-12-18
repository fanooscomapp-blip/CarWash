// Animated "how it works" storyboard for the landing page: owner registers → admin approves → washer washes → admin sees.
// Pure CSS/React (no video): four scenes, each plays a few sub-steps, auto-advances, clickable, loops. Respects reduced motion.
import { useEffect, useState } from 'react';
import { Car, Check, Camera, Smartphone, LayoutDashboard, UserCheck, Timer, Upload, CreditCard, Play, Pause } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';

const SCENES = [
  { key: 'owner', icon: Smartphone, subs: 4 },
  { key: 'admin', icon: UserCheck, subs: 3 },
  { key: 'washer', icon: Camera, subs: 5 },
  { key: 'board', icon: LayoutDashboard, subs: 4 },
];
const SUB_MS = 1100;

export default function FlowDemo() {
  const { t } = useI18n();
  const [scene, setScene] = useState(0); const [sub, setSub] = useState(0); const [playing, setPlaying] = useState(() => !(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setSub((s) => {
        if (s + 1 < SCENES[scene].subs) return s + 1;
        setScene((sc) => (sc + 1) % SCENES.length); return 0;
      });
    }, SUB_MS);
    return () => clearInterval(id);
  }, [playing, scene]);
  const go = (i) => { setScene(i); setSub(0); };
  const S = SCENES[scene];
  return (
    <div className="rounded-3xl border border-slate-200 bg-white shadow-xl shadow-navy-900/5 overflow-hidden">
      {/* Scene tabs */}
      <div className="grid grid-cols-4 border-b border-slate-100">
        {SCENES.map((s, i) => { const Icon = s.icon; const active = i === scene; return (
          <button key={s.key} onClick={() => go(i)} className={`relative flex flex-col items-center gap-1 px-2 py-3 text-xs sm:text-sm font-medium transition-colors ${active ? 'text-navy-900' : 'text-slate-400 hover:text-slate-600'}`}>
            <span className={`grid h-8 w-8 place-items-center rounded-full ${active ? 'bg-brand-600 text-white' : i < scene ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100'}`}>{i < scene ? <Check size={16} /> : <Icon size={16} />}</span>
            <span className="hidden sm:block">{t(`flow.${s.key}.tab`)}</span>
            {active && <span className="absolute bottom-0 inset-x-6 h-0.5 bg-brand-600 rounded-full overflow-hidden"><span key={`${scene}-${sub}`} className="block h-full bg-navy-900 flow-progress" style={{ animationDuration: `${SUB_MS}ms`, animationPlayState: playing ? 'running' : 'paused' }} /></span>}
          </button>); })}
      </div>
      {/* Stage */}
      <div className="relative grid lg:grid-cols-5 gap-6 p-5 sm:p-8 min-h-[360px]">
        <div className="lg:col-span-2 flex flex-col justify-center">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{t('flow.step')} {scene + 1} / 4</p>
          <h3 className="mt-1 text-xl sm:text-2xl font-bold text-navy-900">{t(`flow.${S.key}.title`)}</h3>
          <p className="mt-2 text-sm text-slate-600">{t(`flow.${S.key}.text`)}</p>
          <ul className="mt-4 space-y-1.5">
            {Array.from({ length: S.subs }).map((_, i) => <li key={i} className={`flex items-center gap-2 text-sm transition-all duration-300 ${i <= sub ? 'text-slate-800' : 'text-slate-300'}`}><span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${i < sub ? 'bg-emerald-500 text-white' : i === sub ? 'bg-brand-600 text-white' : 'bg-slate-100'}`}>{i < sub ? <Check size={12} /> : i + 1}</span>{t(`flow.${S.key}.s${i + 1}`)}</li>)}
          </ul>
          <button onClick={() => setPlaying(!playing)} className="mt-5 inline-flex items-center gap-1.5 self-start text-xs text-slate-500 hover:text-navy-900">{playing ? <Pause size={13} /> : <Play size={13} />}{playing ? t('flow.pause') : t('flow.play')}</button>
        </div>
        <div className="lg:col-span-3 flex items-center justify-center">
          {scene === 0 && <OwnerPhone sub={sub} t={t} />}
          {scene === 1 && <AdminApprove sub={sub} t={t} />}
          {scene === 2 && <WasherPhone sub={sub} t={t} />}
          {scene === 3 && <Board sub={sub} t={t} />}
        </div>
      </div>
      <style>{`
        @keyframes flowProgress { from { width: 0 } to { width: 100% } }
        .flow-progress { animation-name: flowProgress; animation-timing-function: linear; animation-fill-mode: forwards; }
        @keyframes flowPop { 0% { opacity: 0; transform: translateY(6px) scale(.98) } 100% { opacity: 1; transform: none } }
        .flow-pop { animation: flowPop .35s ease-out both; }
        @keyframes flowTap { 0%,100% { transform: scale(1) } 50% { transform: scale(.96) } }
        .flow-tap { animation: flowTap .5s ease-in-out; }
        @media (prefers-reduced-motion: reduce) { .flow-pop, .flow-tap, .flow-progress { animation: none !important } }
      `}</style>
    </div>
  );
}

/* ───────── scene pieces (stylised, not real screens) ───────── */
function Phone({ children, dark = false, title }) {
  return (
    <div className={`w-[230px] sm:w-[250px] rounded-[2rem] border-[6px] ${dark ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-800 bg-white'} shadow-2xl overflow-hidden`}>
      <div className={`mx-auto mt-1 h-1.5 w-16 rounded-full ${dark ? 'bg-white/20' : 'bg-slate-200'}`} />
      {title && <div className={`px-4 pt-3 text-xs font-semibold ${dark ? 'text-white/70' : 'text-slate-500'}`}>{title}</div>}
      <div className="p-4 min-h-[300px]">{children}</div>
    </div>
  );
}
const Plate = ({ text = 'س ب ج 4 7 2' }) => <span dir="ltr" className="inline-flex items-center rounded border-2 border-slate-700 bg-white px-1.5 py-0.5 text-[11px] font-bold tracking-widest text-slate-800"><span className="me-1.5 inline-block h-3.5 w-2 rounded-sm bg-blue-600" />{text}</span>;
const Field = ({ label, value, filled }) => <div className="mb-2"><p className="text-[10px] text-slate-400">{label}</p><div className={`h-7 rounded-md border px-2 text-xs flex items-center ${filled ? 'border-slate-300 text-slate-800' : 'border-dashed border-slate-200 text-slate-300'}`}>{filled ? value : '…'}</div></div>;

function OwnerPhone({ sub, t }) {
  return (
    <Phone title={t('flow.owner.phoneTitle')}>
      <Field label={t('flow.owner.plate')} value={<Plate />} filled={sub >= 0} />
      <Field label={t('flow.owner.car')} value="Kia Sportage · أبيض" filled={sub >= 0} />
      <p className="text-[10px] text-slate-400 mb-1">{t('flow.owner.plan')}</p>
      <div className="flex gap-1.5 mb-3">{['3 / أسبوع', 'يومي'].map((x, i) => <span key={x} className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${sub >= 1 && i === 0 ? 'border-brand-600 bg-brand-50 text-brand-700 font-semibold flow-pop' : 'border-slate-200 text-slate-500'}`}>{x}</span>)}</div>
      <div className={`rounded-lg border px-2.5 py-2 text-[11px] flex items-center gap-2 mb-3 transition-colors ${sub >= 2 ? 'border-emerald-300 bg-emerald-50 text-emerald-800 flow-pop' : 'border-slate-200 text-slate-400'}`}><CreditCard size={14} />{sub >= 2 ? t('flow.owner.paid') : 'InstaPay'}</div>
      <div className={`rounded-lg border-2 border-dashed px-2.5 py-2 text-[11px] flex items-center gap-2 ${sub >= 3 ? 'border-emerald-400 bg-emerald-50 text-emerald-800 flow-pop' : 'border-slate-200 text-slate-400'}`}><Upload size={14} />{sub >= 3 ? t('flow.owner.receipt') : t('flow.owner.receiptHint')}</div>
      <button className={`mt-3 w-full rounded-lg py-2 text-xs font-semibold text-white ${sub >= 3 ? 'bg-brand-600 flow-tap' : 'bg-slate-300'}`}>{t('flow.owner.submit')}</button>
    </Phone>
  );
}

function AdminApprove({ sub, t }) {
  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-xl">
      <div className="flex items-center justify-between mb-3"><p className="text-sm font-semibold text-navy-900">{t('flow.admin.inbox')}</p><span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-700">1 {t('flow.admin.new')}</span></div>
      <div className={`rounded-xl bg-white border p-3 ${sub >= 2 ? 'border-emerald-300' : 'border-slate-200'} flow-pop`}>
        <div className="flex items-center gap-3"><Car size={18} className="text-brand-600" /><div className="flex-1"><p className="text-sm font-medium text-slate-800">Kia Sportage · <Plate /></p><p className="text-[11px] text-slate-500">محمد أحمد · وحدة B-12 · 3 / أسبوع</p></div></div>
        <div className={`mt-3 rounded-lg border px-2.5 py-2 text-[11px] flex items-center gap-2 ${sub >= 1 ? 'border-emerald-300 bg-emerald-50 text-emerald-800 flow-pop' : 'border-slate-200 bg-slate-50 text-slate-500'}`}><CreditCard size={14} />{sub >= 1 ? t('flow.admin.receiptOk') : t('flow.admin.checking')}</div>
        <div className="mt-3 flex gap-2">
          <button className={`flex-1 rounded-lg py-1.5 text-xs font-semibold text-white ${sub >= 2 ? 'bg-emerald-600 flow-tap' : 'bg-slate-300'}`}>{sub >= 2 ? <span className="inline-flex items-center gap-1"><Check size={13} />{t('flow.admin.approved')}</span> : t('flow.admin.approve')}</button>
          <button className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-500">{t('flow.admin.reject')}</button>
        </div>
      </div>
      {sub >= 2 && <div className="mt-3 rounded-lg bg-navy-900 px-3 py-2 text-[11px] text-white flow-pop">✓ {t('flow.admin.created')}</div>}
    </div>
  );
}

function WasherPhone({ sub, t }) {
  const cars = [{ p: 'س ب ج 4 7 2', c: 'Kia Sportage', u: 'B-12', col: 'bg-white' }, { p: 'ن ر ق 9 1 5', c: 'Toyota Corolla', u: 'A-3', col: 'bg-slate-700' }, { p: 'م ع د 3 3 8', c: 'Hyundai Tucson', u: 'C-7', col: 'bg-red-600' }];
  if (sub === 0) return (
    <Phone dark title={t('flow.washer.today')}>
      <p className="text-[11px] text-white/60 mb-2">{t('flow.washer.count', { n: 3 })}</p>
      {cars.map((x, i) => <div key={i} className="mb-2 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 flow-pop" style={{ animationDelay: `${i * 120}ms` }}><span className={`h-6 w-9 rounded ${x.col} border border-white/30`} /><div className="flex-1"><Plate text={x.p} /><p className="text-[10px] text-white/70 mt-0.5">{x.c} · {x.u}</p></div></div>)}
    </Phone>
  );
  return (
    <Phone dark title="Kia Sportage · B-12">
      <div className="rounded-xl bg-white/10 p-3 mb-3"><Plate /><p className="text-[10px] text-white/70 mt-1">{t('flow.washer.parking')}: B-12 · {t('flow.washer.map')}</p></div>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className={`aspect-[4/3] rounded-lg grid place-items-center text-[10px] ${sub >= 1 ? 'bg-gradient-to-br from-slate-300 to-slate-500 text-white flow-pop' : 'border border-dashed border-white/30 text-white/50'}`}>{sub >= 1 ? '✓ ' : ''}{t('flow.washer.before')}</div>
        <div className={`aspect-[4/3] rounded-lg grid place-items-center text-[10px] ${sub >= 3 ? 'bg-gradient-to-br from-sky-200 to-sky-500 text-white flow-pop' : 'border border-dashed border-white/30 text-white/50'}`}>{sub >= 3 ? '✓ ' : ''}{t('flow.washer.after')}</div>
      </div>
      {sub === 2 && <div className="rounded-lg bg-brand-600 px-3 py-2 text-xs flex items-center gap-2 flow-pop"><Timer size={14} className="animate-pulse" />{t('flow.washer.washing')} · 07:42</div>}
      {sub === 1 && <button className="w-full rounded-lg bg-brand-600 py-2 text-xs font-semibold flow-tap">{t('flow.washer.start')}</button>}
      {sub === 3 && <button className="w-full rounded-lg bg-emerald-500 py-2 text-xs font-semibold flow-tap">{t('flow.washer.finish')}</button>}
      {sub >= 4 && <div className="rounded-lg bg-emerald-500/20 border border-emerald-400 px-3 py-2 text-xs text-emerald-200 flow-pop">✓ {t('flow.washer.done')} · 12 {t('flow.washer.min')}</div>}
    </Phone>
  );
}

function Board({ sub, t }) {
  const staff = [{ n: 'أحمد', total: 28, done: [9, 14, 21, 28][sub] }, { n: 'محمود', total: 30, done: [6, 12, 19, 25][sub] }, { n: 'يوسف', total: 26, done: [4, 9, 13, 18][sub] }];
  const cars = [[true, true, false, false, false, false], [true, true, true, false, false, false], [true, true, true, true, false, false], [true, true, true, true, true, false]][sub];
  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
      <div className="flex items-center justify-between mb-3"><p className="text-sm font-semibold text-navy-900">{t('flow.board.title2')}</p><span className="text-[11px] text-slate-500">{t('flow.board.live')}</span></div>
      <div className="grid grid-cols-3 gap-2 mb-3">
        {staff.map((s) => <div key={s.n} className="rounded-xl border border-slate-200 p-2.5"><p className="text-xs font-semibold text-slate-800">{s.n}</p><p className="text-[11px] text-slate-500">{s.done} / {s.total}</p><div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-emerald-500 transition-all duration-700" style={{ width: `${(s.done / s.total) * 100}%` }} /></div></div>)}
      </div>
      <div className="space-y-1.5">
        {cars.map((d, i) => <div key={i} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]"><span className={`grid h-5 w-5 place-items-center rounded-full ${d ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500'}`}>{d ? <Check size={12} /> : <Car size={11} />}</span><span className="flex-1 text-slate-700">{['Kia Sportage · B-12', 'Toyota Corolla · A-3', 'Hyundai Tucson · C-7', 'BMW X3 · D-1', 'Nissan Sunny · A-9', 'MG ZS · B-4'][i]}</span><span className={`font-medium ${d ? 'text-emerald-700' : 'text-slate-400'}`}>{d ? t('flow.board.done') : t('flow.board.pending')}</span></div>)}
      </div>
      <p className="mt-3 text-[11px] text-slate-500">{t('flow.board.sms')}</p>
    </div>
  );
}
