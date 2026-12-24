// Floating WhatsApp button for companies on the platform (SaaS). Hidden for self-hosted / operator accounts and when
// no support number is configured in Platform → Settings. The pre-filled message carries the company code so support
// knows who is writing without asking.
import { MessageCircle } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { useI18n } from '../lib/i18n.jsx';
import { useSaasState } from './SaasShell.jsx';

export function supportWaLink(number, text) {
  const n = String(number || '').replace(/\D/g, '').replace(/^0/, '20');
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null;
}

export default function SupportFab() {
  const { t, lang } = useI18n(); const { company, user } = useAuth(); const s = useSaasState();
  if (!s?.saas || user?.isPlatformAdmin) return null;
  const href = supportWaLink(s.platform?.supportWhatsapp, lang === 'ar' ? `مرحباً، أنا ${user?.name || ''} من ${company?.name || ''} (كود ${company?.code || ''}) — أحتاج مساعدة بخصوص: ` : `Hi, I'm ${user?.name || ''} from ${company?.name || ''} (code ${company?.code || ''}) — I need help with: `);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noreferrer" title={t('support.whatsapp')} aria-label={t('support.whatsapp')}
      className="fixed bottom-5 start-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/30 hover:bg-[#1ebe5b] focus:outline-none focus:ring-2 focus:ring-emerald-300 print:hidden">
      <MessageCircle size={20} /><span className="hidden sm:inline">{t('support.whatsapp')}</span>
    </a>
  );
}
