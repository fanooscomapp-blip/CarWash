// Original illustrations and product mock-ups for the landing page. Pure SVG/CSS, no external images,
// so they load instantly, scale to any screen and respect the user's language and reduced-motion setting.
import { Check, Camera, MessageSquare, CreditCard, Bell } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';

// ───────────────────────── Hero scene: a compound street at sunrise, a washer at work, the owner's phone buzzing ─────────────────────────
export function HeroScene() {
  const { t, lang } = useI18n();
  const ar = lang === 'ar';
  return (
    <div className="relative mx-auto w-full max-w-xl select-none" aria-hidden="true">
      <svg viewBox="0 0 640 460" className="w-full h-auto drop-shadow-2xl" xmlns="http://www.w3.org/2000/svg" direction={ar ? 'rtl' : 'ltr'} style={{ direction: ar ? 'rtl' : 'ltr' }}>
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dbe7ff" /><stop offset="1" stopColor="#f8fbff" /></linearGradient>
          <linearGradient id="road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#334155" /><stop offset="1" stopColor="#1e293b" /></linearGradient>
          <linearGradient id="carRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f87171" /><stop offset="1" stopColor="#dc2626" /></linearGradient>
          <linearGradient id="carBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#60a5fa" /><stop offset="1" stopColor="#1f5eff" /></linearGradient>
          <linearGradient id="carWhite" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#cbd5e1" /></linearGradient>
          <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e0f2fe" /><stop offset="1" stopColor="#7dd3fc" /></linearGradient>
          <clipPath id="frame"><rect x="0" y="0" width="640" height="460" rx="28" /></clipPath>
        </defs>
        <g clipPath="url(#frame)">
          <rect width="640" height="460" fill="url(#sky)" />
          {/* sun */}
          <circle cx="520" cy="96" r="46" fill="#fde68a" opacity="0.9" />
          <circle cx="520" cy="96" r="70" fill="#fde68a" opacity="0.25" className="la-pulse" />
          {/* far buildings */}
          <g fill="#c7d2fe" opacity="0.7">
            <rect x="40" y="150" width="70" height="140" rx="4" /><rect x="120" y="120" width="54" height="170" rx="4" /><rect x="430" y="140" width="90" height="150" rx="4" /><rect x="530" y="170" width="60" height="120" rx="4" />
          </g>
          {/* compound buildings */}
          <g>
            <rect x="70" y="190" width="150" height="120" rx="6" fill="#0b1f3a" />
            <rect x="240" y="160" width="190" height="150" rx="6" fill="#112b4f" />
            <rect x="450" y="200" width="130" height="110" rx="6" fill="#0b1f3a" />
            {/* windows */}
            {[...Array(4)].map((_, r) => [...Array(5)].map((_, c) => <rect key={`a${r}${c}`} x={84 + c * 26} y={204 + r * 24} width="14" height="12" rx="2" fill={(r + c) % 3 ? '#fef3c7' : '#334155'} opacity="0.9" />))}
            {[...Array(5)].map((_, r) => [...Array(6)].map((_, c) => <rect key={`b${r}${c}`} x={256 + c * 29} y={174 + r * 24} width="16" height="12" rx="2" fill={(r * 2 + c) % 4 ? '#fef3c7' : '#334155'} opacity="0.9" />))}
            {[...Array(3)].map((_, r) => [...Array(4)].map((_, c) => <rect key={`c${r}${c}`} x={464 + c * 28} y={214 + r * 24} width="14" height="12" rx="2" fill={(r + c * 2) % 3 ? '#fef3c7' : '#334155'} opacity="0.9" />))}
          </g>
          {/* palms */}
          <g stroke="#15803d" strokeWidth="5" strokeLinecap="round" fill="none">
            <path d="M48 310 q4 -40 0 -70" stroke="#92400e" /><path d="M48 240 q-30 -10 -40 10 M48 240 q30 -10 40 10 M48 240 q-10 -30 -30 -30 M48 240 q10 -30 30 -30 M48 240 q0 -35 10 -40" />
            <path d="M600 310 q4 -40 0 -70" stroke="#92400e" /><path d="M600 240 q-30 -10 -40 10 M600 240 q30 -10 40 10 M600 240 q-10 -30 -30 -30 M600 240 q10 -30 30 -30" />
          </g>
          {/* ground + road */}
          <rect x="0" y="306" width="640" height="154" fill="#e2e8f0" />
          <rect x="0" y="330" width="640" height="100" fill="url(#road)" />
          <g stroke="#f8fafc" strokeWidth="3" strokeDasharray="22 18" opacity="0.6"><line x1="0" y1="380" x2="640" y2="380" /></g>
          {/* parking bays */}
          <g stroke="#94a3b8" strokeWidth="2" opacity="0.6"><line x1="80" y1="310" x2="80" y2="330" /><line x1="230" y1="310" x2="230" y2="330" /><line x1="400" y1="310" x2="400" y2="330" /><line x1="560" y1="310" x2="560" y2="330" /></g>

          {/* car 1 — done (sparkles) */}
          <g transform="translate(90 336)">
            <Car fill="url(#carBlue)" />
            <g className="la-twinkle" fill="#fff"><Star x={28} y={-6} /><Star x={96} y={-14} s={0.7} /><Star x={130} y={4} s={0.6} /></g>
            <g transform="translate(62 -32)"><Badge ok /></g>
          </g>
          {/* car 2 — being washed */}
          <g transform="translate(262 336)">
            <Car fill="url(#carRed)" />
            {/* foam */}
            <g fill="#fff" opacity="0.95"><circle cx="40" cy="14" r="9" /><circle cx="54" cy="8" r="12" /><circle cx="70" cy="14" r="9" /><circle cx="86" cy="10" r="11" /><circle cx="100" cy="16" r="8" /></g>
            {/* bubbles */}
            {[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={30 + i * 20} cy={6} r={3 + (i % 3)} fill="#bfdbfe" stroke="#60a5fa" strokeWidth="1" className="la-bubble" style={{ animationDelay: `${i * 0.45}s` }} />)}
            {/* washer */}
            <g transform="translate(142 -28)">
              <circle cx="0" cy="0" r="11" fill="#fcd9b6" /><path d="M-12 -2 q12 -14 24 0" fill="#0b1f3a" />
              <rect x="-13" y="12" width="26" height="34" rx="8" fill="#1f5eff" /><rect x="-9" y="20" width="18" height="6" rx="2" fill="#fff" opacity="0.6" />
              <rect x="-10" y="46" width="8" height="22" rx="3" fill="#0b1f3a" /><rect x="2" y="46" width="8" height="22" rx="3" fill="#0b1f3a" />
              <g className="la-arm" style={{ transformOrigin: '-12px 16px' }}><rect x="-36" y="12" width="26" height="8" rx="4" fill="#fcd9b6" /><rect x="-46" y="4" width="14" height="22" rx="4" fill="#fde047" /></g>
              <rect x="14" y="14" width="7" height="24" rx="3" fill="#fcd9b6" />
            </g>
            {/* bucket */}
            <g transform="translate(178 26)"><path d="M0 0 h20 l-3 20 h-14 z" fill="#38bdf8" /><ellipse cx="10" cy="0" rx="10" ry="3" fill="#0ea5e9" /></g>
          </g>
          {/* car 3 — waiting */}
          <g transform="translate(432 336)"><Car fill="url(#carWhite)" /><g transform="translate(62 -32)"><Badge /></g></g>

          {/* owner's phone with SMS (pops in) */}
          <g transform="translate(410 40)"><g className="la-float" style={{ animationDelay: '1.2s' }}>
            <rect x="0" y="0" width="118" height="66" rx="12" fill="#fff" stroke="#e2e8f0" />
            <rect x="12" y="12" width="26" height="26" rx="6" fill="#dcfce7" /><path d="M19 25 l5 5 l9 -10" stroke="#16a34a" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <text x={ar ? 106 : 46} y="24" fontSize="10" fontWeight="700" fill="#0b1f3a" textAnchor="start">{t('landing.sceneWashed')}</text>
            <text x={ar ? 106 : 46} y="40" fontSize="9" fill="#64748b" textAnchor="start">07:42 · {t('landing.scenePhotos')}</text>
            <rect x="12" y="46" width="94" height="10" rx="5" fill="#f1f5f9" /><rect x="12" y="46" width="60" height="10" rx="5" fill="#1f5eff" opacity="0.25" />
          </g></g>
          {/* dashboard chip */}
          <g transform="translate(28 36)"><g className="la-float">
            <rect x="0" y="0" width="150" height="58" rx="12" fill="#0b1f3a" />
            <text x={ar ? 138 : 12} y="20" fontSize="9" fill="#94a3b8" textAnchor="start">{t('landing.sceneToday')}</text>
            <text x={ar ? 138 : 12} y="44" fontSize="20" fontWeight="800" fill="#fff" textAnchor="start">48 <tspan fontSize="10" fontWeight="500" fill="#86efac">· 46 {t('landing.sceneDone')}</tspan></text>
            <circle cx={ar ? 20 : 132} cy="29" r="12" fill="none" stroke="#1e3a5f" strokeWidth="4" /><circle cx={ar ? 20 : 132} cy="29" r="12" fill="none" stroke="#22c55e" strokeWidth="4" strokeDasharray="72 75" strokeLinecap="round" transform={`rotate(-90 ${ar ? 20 : 132} 29)`} />
          </g></g>
        </g>
      </svg>
    </div>
  );
}

function Car({ fill }) {
  return (
    <g>
      <path d="M8 30 q0 -12 12 -14 l18 -16 q4 -4 10 -4 h50 q6 0 10 4 l18 16 q12 2 12 14 v12 q0 6 -6 6 h-118 q-6 0 -6 -6 z" fill={fill} />
      <path d="M42 14 l12 -12 h18 v14 h-32 z M78 2 h22 l12 12 h-34 z" fill="url(#glass)" />
      <rect x="2" y="30" width="10" height="6" rx="2" fill="#fde68a" /><rect x="126" y="30" width="10" height="6" rx="2" fill="#f87171" />
      <circle cx="34" cy="48" r="10" fill="#0f172a" /><circle cx="34" cy="48" r="4" fill="#94a3b8" /><circle cx="104" cy="48" r="10" fill="#0f172a" /><circle cx="104" cy="48" r="4" fill="#94a3b8" />
    </g>
  );
}
function Star({ x, y, s = 1 }) { return <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -9 l2.5 6.5 l6.5 2.5 l-6.5 2.5 l-2.5 6.5 l-2.5 -6.5 l-6.5 -2.5 l6.5 -2.5 z" />; }
function Badge({ ok }) {
  return ok
    ? <g><circle r="12" fill="#22c55e" /><path d="M-5 0 l3.5 3.5 l7 -7" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
    : <g><circle r="12" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" /><circle r="3" fill="#94a3b8" /></g>;
}

// ───────────────────────── Feature mock-ups ─────────────────────────
export function MockSubscription() {
  const { t } = useI18n();
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm text-start">
      <div className="flex items-center justify-between">
        <div><p className="text-xs text-slate-500">{t('landing.mockUnit')}</p><p className="font-semibold text-navy-900">B-204 · ABC 1234</p></div>
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">{t('landing.mockActive')}</span>
      </div>
      <div className="mt-3 flex items-end justify-between text-xs text-slate-500"><span>{t('landing.mockPlan')}</span><span>{t('landing.mockDaysLeft', { n: 9 })}</span></div>
      <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-brand-600 la-grow" style={{ width: '70%' }} /></div>
      <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 p-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-white text-brand-700 shadow-sm"><CreditCard size={16} /></span>
        <div className="flex-1 text-xs"><p className="font-medium text-navy-900">{t('landing.mockReceipt')}</p><p className="text-slate-500">InstaPay · 1,200 EGP</p></div>
        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white la-pop"><Check size={12} />{t('landing.mockApproved')}</span>
      </div>
    </div>
  );
}

export function MockPhone() {
  const { t } = useI18n();
  const rows = [['A-12', 'Kia Sportage', 2], ['A-15', 'Hyundai Tucson', 1], ['B-03', 'Toyota Corolla', 0]];
  return (
    <div className="mx-auto w-44 rounded-[1.6rem] border-[6px] border-navy-900 bg-white shadow-xl overflow-hidden text-start">
      <div className="bg-navy-900 px-3 pb-2 pt-3 text-white"><p className="text-[10px] text-slate-300">{t('landing.mockToday')}</p><p className="text-sm font-bold">3 {t('nav.vehicles')} · {t('landing.mockRoute')}</p></div>
      <ul className="divide-y divide-slate-100">
        {rows.map(([u, car, st], i) => (
          <li key={u} className="flex items-center gap-2 px-2.5 py-2">
            <span className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ${st === 2 ? 'bg-emerald-500 text-white la-tick' : st === 1 ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'}`} style={{ animationDelay: `${i * 0.3}s` }}>{st === 2 ? <Check size={12} /> : st === 1 ? <Camera size={11} /> : i + 1}</span>
            <div className="flex-1 min-w-0"><p className="truncate text-[11px] font-semibold text-navy-900">{u} · {car}</p><p className="text-[10px] text-slate-500">{st === 2 ? t('landing.mockDone') : st === 1 ? t('landing.mockInProgress') : t('landing.mockPending')}</p></div>
          </li>
        ))}
      </ul>
      <div className="px-2.5 pb-3 pt-1"><div className="rounded-lg bg-brand-600 py-1.5 text-center text-[11px] font-semibold text-white">{t('landing.mockTakePhoto')}</div></div>
    </div>
  );
}

export function MockSms() {
  const { t } = useI18n();
  const msgs = [[Bell, t('landing.smsReminder'), 'bg-amber-50 text-amber-800'], [MessageSquare, t('landing.smsCode'), 'bg-slate-100 text-slate-700'], [Check, t('landing.smsDone'), 'bg-emerald-50 text-emerald-800']];
  return (
    <div className="space-y-2 text-start">
      {msgs.map(([Icon, text, cls], i) => (
        <div key={i} className={`flex items-start gap-2 rounded-2xl ${cls} px-3 py-2 text-xs leading-5 la-slide`} style={{ animationDelay: `${i * 0.35}s` }}>
          <Icon size={14} className="mt-0.5 shrink-0" /><span>{text}</span>
        </div>
      ))}
    </div>
  );
}
