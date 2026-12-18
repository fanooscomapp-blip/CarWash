// In-app guide: where to start and how each part works, step by step. Content comes from i18n (help.sections).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ChevronDown, ArrowRight, RotateCcw } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { PageHeader } from '../components/ui.jsx';
import { ShareLinks, useOnboarding } from '../components/GettingStarted.jsx';
import { helpAr, helpEn } from '../i18n/help.js';

export default function Help() {
  const { t, lang } = useI18n(); const { data, dismiss } = useOnboarding();
  const sections = lang === 'ar' ? helpAr : helpEn;
  const [open, setOpen] = useState(0);
  return (
    <div className="max-w-4xl">
      <PageHeader title={t('help.title')} subtitle={t('help.subtitle')} actions={data?.dismissed && <button className="btn-secondary text-xs" onClick={() => dismiss(false)}><RotateCcw size={13} />{t('help.showChecklist')}</button>} />
      {data && <div className="card p-5 mb-6"><p className="font-semibold text-navy-900 mb-1">{t('onboarding.linksTitle')}</p><p className="text-sm text-slate-500 mb-3">{t('help.linksIntro')}</p><ShareLinks links={data.links} /></div>}
      <div className="space-y-2">
        {sections.map((s, i) => (
          <div key={i} className="card overflow-hidden">
            <button className="w-full flex items-center gap-3 px-5 py-4 text-start" onClick={() => setOpen(open === i ? -1 : i)}>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy-900 text-white text-sm font-bold">{i + 1}</span>
              <span className="flex-1 font-semibold text-navy-900">{s.title}</span>
              <ChevronDown size={18} className={`text-slate-400 transition-transform ${open === i ? 'rotate-180' : ''}`} />
            </button>
            {open === i && (
              <div className="px-5 pb-5 pt-1 border-t border-slate-100">
                {s.intro && <p className="text-sm text-slate-600 mb-3">{s.intro}</p>}
                <ol className="space-y-2">{s.steps.map((st, j) => <li key={j} className="flex gap-2 text-sm text-slate-700"><span className="text-slate-400 w-5 shrink-0">{j + 1}.</span><span>{st}</span></li>)}</ol>
                {s.tip && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">💡 {s.tip}</p>}
                {s.to && <Link to={s.to} className="btn-primary mt-4 text-xs">{s.cta || t('help.openPage')}<ArrowRight size={13} className="rtl:rotate-180" /></Link>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
