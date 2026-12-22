import { useId } from 'react';
// TalentLink Service brand: a water drop whose inner stroke is a "link"/check swoosh — service done, cleanly.
// <LogoMark/> is the icon; <Logo/> adds the wordmark (TalentLink in navy, Service in cyan). Colours follow `tone`.
export function LogoMark({ size = 36, tone = 'color', className = '' }) {
  // Unique per instance: a shared id would resolve to the first copy in the DOM, and if that one is display:none the gradient never paints.
  const id = `tl-g-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const fill = tone === 'white' ? '#ffffff' : tone === 'navy' ? '#0f2443' : `url(#${id})`;
  const stroke = tone === 'white' ? '#0f2443' : '#ffffff';
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="14" y1="8" x2="52" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#38bdf8" /><stop offset="0.55" stopColor="#2563eb" /><stop offset="1" stopColor="#1e40af" />
        </linearGradient>
      </defs>
      {/* drop */}
      <path d="M32 4.5C32 4.5 11 27.2 11 40.2C11 51.8 20.4 60.5 32 60.5C43.6 60.5 53 51.8 53 40.2C53 27.2 32 4.5 32 4.5Z" fill={fill} />
      {/* highlight */}
      
      {/* link / check swoosh */}
      <path d="M21 41L29 49L44 32" fill="none" stroke={stroke} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo({ size = 36, tone = 'color', showText = true, stacked = false, className = '', sub }) {
  const navy = tone === 'white' ? 'text-white' : 'text-navy-900';
  const cyan = tone === 'white' ? 'text-sky-300' : 'text-sky-600';
  const fs = Math.round(size * 0.56);
  return (
    <span className={`inline-flex ${stacked ? 'flex-col items-center gap-2' : 'items-center gap-2.5'} ${className}`} dir="ltr">
      <LogoMark size={size} tone={tone} />
      {showText && (
        <span className={`leading-none whitespace-nowrap ${stacked ? "text-center" : ""}`} style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
          <span className={`font-extrabold tracking-tight ${navy}`} style={{ fontSize: fs }}>TalentLink</span>
          <span className={`font-medium ${cyan}`} style={{ fontSize: fs }}> Service</span>
          {sub && <span className="block text-[11px] font-medium text-slate-400 mt-1">{sub}</span>}
        </span>
      )}
    </span>
  );
}
