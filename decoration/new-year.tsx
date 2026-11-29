import type { Locale } from '@/lib/i18n';
// Server-rendered New Year artwork: blinking garlands, a circuit-board tree with a
// glowing star, a gift, a small robot snowman and slow snowfall. All motion is CSS.
export default function NewYear({ locale = 'mn' }: { locale?: Locale }) {
  const pauseLabel = locale === 'en' ? 'Pause decoration animations' : 'Чимэглэлийн хөдөлгөөнийг түр зогсоох';
  const bulbs = (points: [number, number][], offset = 0) => points.map(([x, y], i) => <g key={i} className={`ny-bulb ny-bulb-${(i + offset) % 4}`} transform={`translate(${x} ${y})`}><rect x="-2.5" y="-3" width="5" height="4" rx="1" className="ny-bulb-cap"/><path d="M0 1c-5 4-5 11 0 13 5-2 5-9 0-13Z"/></g>);
  return <>
    <input className="decoration-motion-toggle" type="checkbox" id="decoration-motion-toggle" aria-label={pauseLabel} />
    <label className="decoration-motion-control" htmlFor="decoration-motion-toggle" title={pauseLabel}>
      <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path className="decoration-pause-icon" d="M7 5v10M13 5v10"/><path className="decoration-play-icon" d="m7 4 9 6-9 6Z"/></svg>
    </label>
    <div className="new-year-scene" aria-hidden="true">
      <svg className="ny-garland ny-garland-left" viewBox="0 0 230 90" fill="none" strokeLinecap="round" aria-hidden="true" focusable="false">
        <path className="ny-wire" d="M0 8Q55 62 115 30T230 6"/>
        {bulbs([[18, 25], [44, 42], [72, 47], [100, 38], [128, 26], [156, 19], [184, 14], [210, 9]])}
      </svg>
      <svg className="ny-garland ny-garland-right" viewBox="0 0 230 90" fill="none" strokeLinecap="round" aria-hidden="true" focusable="false">
        <path className="ny-wire" d="M230 8Q175 62 115 30T0 6"/>
        {bulbs([[212, 25], [186, 42], [158, 47], [130, 38], [102, 26], [74, 19], [46, 14], [20, 9]], 2)}
      </svg>
      <svg className="ny-snow ny-snow-left" viewBox="0 0 120 260" aria-hidden="true" focusable="false">
        {[[18, 10, 0], [62, 40, 1], [96, 4, 2], [38, 90, 3], [84, 120, 1], [14, 160, 2]].map(([x, y, n], i) => <g key={i} className={`ny-flake ny-flake-${n}`} transform={`translate(${x} ${y})`}><path d="M0-6V6M-5.2-3 5.2 3M-5.2 3 5.2-3"/></g>)}
      </svg>
      <svg className="ny-snow ny-snow-right" viewBox="0 0 120 260" aria-hidden="true" focusable="false">
        {[[100, 20, 2], [56, 6, 0], [24, 70, 1], [90, 110, 3], [40, 150, 0], [104, 190, 1]].map(([x, y, n], i) => <g key={i} className={`ny-flake ny-flake-${n}`} transform={`translate(${x} ${y})`}><path d="M0-6V6M-5.2-3 5.2 3M-5.2 3 5.2-3"/></g>)}
      </svg>
      <svg className="ny-tree" viewBox="0 0 190 190" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <ellipse className="ny-ground" cx="92" cy="178" rx="84" ry="8"/>
        <path className="ny-snowbank" d="M8 178q20-14 44-6 18-10 40-2 24-12 48-2 22-6 42 10Z"/>
        <rect className="ny-trunk" x="80" y="150" width="22" height="22" rx="3"/>
        <path className="ny-tier" d="M91 112 30 160h122Z"/><path className="ny-tier" d="M91 76 42 124h98Z"/><path className="ny-tier" d="M91 42 54 88h74Z"/>
        <g className="ny-traces"><path d="M60 150h18l8-8h20M118 152l-10-10M70 114h16l6 6h18M100 78l-8 8H80"/><circle cx="60" cy="150" r="2.5"/><circle cx="118" cy="152" r="2.5"/><circle cx="70" cy="114" r="2.5"/><circle cx="110" cy="120" r="2.5"/><circle cx="100" cy="78" r="2.5"/></g>
        <path className="ny-tinsel" d="M60 98q32 14 62-2M46 136q46 18 94-4"/>
        {[[66, 132, 0], [112, 142, 1], [92, 128, 2], [76, 100, 3], [106, 96, 0], [88, 64, 1], [128, 154, 2], [52, 154, 3]].map(([x, y, n], i) => <circle key={i} className={`ny-led ny-bulb-${n}`} cx={x} cy={y} r="4.5"/>)}
        <g className="ny-star-glow"><circle cx="91" cy="30" r="16"/></g>
        <path className="ny-star" d="m91 14 4.6 9.6 10.4 1.4-7.6 7.2 1.9 10.3L91 37.6l-9.3 4.9 1.9-10.3-7.6-7.2 10.4-1.4Z"/>
        <g className="ny-gift" transform="translate(132 140)"><rect width="36" height="30" rx="3" className="ny-gift-box"/><rect x="-3" y="-8" width="42" height="10" rx="2" className="ny-gift-lid"/><path className="ny-ribbon" d="M18-8v38M-3-3h42"/><path className="ny-bow" d="M18-8c-12-10-16 2-6 2m6-2c12-10 16 2 6 2"/></g>
      </svg>
      <svg className="ny-snowman" viewBox="0 0 110 160" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <ellipse className="ny-ground" cx="56" cy="150" rx="40" ry="6"/>
        <g className="ny-bob">
          <path className="ny-arm" d="M24 92 6 78m0 0-4-6m4 6-7 1M86 92l16-16m0 0 2-7m-2 7 7-1"/>
          <circle className="ny-snowball" cx="56" cy="118" r="30"/>
          <circle className="ny-snowball" cx="56" cy="66" r="23"/>
          <rect className="ny-visor" x="40" y="56" width="32" height="14" rx="6"/>
          <circle className="ny-eye" cx="49" cy="63" r="2.6"/><circle className="ny-eye" cx="63" cy="63" r="2.6"/>
          <path className="ny-carrot" d="m56 72 12 3-12 3Z"/>
          <path className="ny-scarf" d="M36 84q20 10 40 0l2 7q-22 9-44 0Zm32 6 4 18h-8l-2-16"/>
          <path className="ny-hat" d="M38 46h36l-4-22H42Z"/><path className="ny-hat-band" d="M41 40h30"/>
          <path className="ny-antenna" d="M56 24V12"/><circle className="ny-led ny-bulb-1" cx="56" cy="9" r="4"/>
          <g className="ny-buttons"><rect x="51" y="104" width="10" height="7" rx="2"/><rect x="51" y="118" width="10" height="7" rx="2"/></g>
          <path className="ny-panel" d="M44 134h24"/>
        </g>
      </svg>
    </div>
  </>;
}
