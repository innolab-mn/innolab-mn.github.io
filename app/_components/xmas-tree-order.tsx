"use client";
// Order page for the family-name Christmas tree: a compact, icon-led editor around a live 3D preview.
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Locale } from '@/lib/i18n';
import { getPaymentDetails } from '@/lib/payment-settings';
import { turnstileSiteKey } from '@/lib/turnstile';
import { money, type Bank } from '@/lib/shop';
import {
  cleanName, dateLabel, deliveryDays, deliveryOptions, depthRange, hasTurns, letterSpacingRange, lineSpacingRange,
  maxBottomText, maxNameLength, maxNames, orderTotal, standPalette, submitTreeOrder, textPalette, treeFonts, treeLines,
  treeSizes, treeStands, turnFee, turnRange, ubDatePlus, ubDistricts, aimags, unitPrice,
  type DeliveryMethod, type TreeDesign, type TreeSize, type TreeStand,
} from '@/lib/xmas-tree';
import type { TreeMetrics, TreeScene } from './xmas-tree-scene';
import { useMember } from './use-member';
import { CopyValue, Notice } from './feedback';
import Turnstile from './turnstile';

const paths: Record<string, string> = {
  names: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  font: 'M4 7V4h16v3M9 20h6M12 4v16',
  color: 'M12 22a10 10 0 1 1 10-10c0 2.5-2 3.5-4 3.5h-2a2 2 0 0 0-1.4 3.4A1.8 1.8 0 0 1 12 22zM7.5 11h.01M10 7h.01M15 7h.01',
  shape: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  stand: 'M2 21h20M4 21v-4h16v4M7 17v-3h10v3M12 14V4M9 7l3-3 3 3',
  order: 'M6 6h15l-1.6 9H7.6zM6 6 5 3H2M9 20.5h.01M18 20.5h.01',
  up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', x: 'M18 6 6 18M6 6l12 12', plus: 'M12 5v14M5 12h14',
  ccw: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5', cw: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5',
  play: 'M7 4l13 8-13 8z', pause: 'M7 4h3v16H7zM14 4h3v16h-3z', focus: 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6',
  sort: 'M3 6h6M3 12h10M3 18h16', truck: 'M1 6h13v10H1zM14 9h4l3 3v4h-7M5.5 19.5h.01M17.5 19.5h.01',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11zM12 10h.01', check: 'M20 6 9 17l-5-5', alert: 'M12 3 2 21h20zM12 10v4M12 17h.01',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01', star: 'M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.8-6-3.4-6 3.4 1.3-6.8-5-4.7 6.8-.8z',
  hspace: 'M8 7l-5 5 5 5M16 7l5 5-5 5M3 12h18', vspace: 'M7 8l5-5 5 5M7 16l5 5 5-5M12 3v18', depth: 'M12 2l9 5v10l-9 5-9-5V7zM12 22V12M21 7l-9 5-9-5',
  wand: 'M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8 19 13M17.8 6.2 19 5M3 21l9-9M12.2 6.2 11 5', calendar: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18',
  tree: 'M12 3 4 20h16z', even: 'M4 5h16v14H4z', user: 'M20 21a8 8 0 0 0-16 0M12 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10',
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7', bus: 'M5 17V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v11zM5 11h14M8 20v-3M16 20v-3M8 14h.01M16 14h.01', note: 'M4 4h16v12H8l-4 4z', home: 'M3 11l9-8 9 8M5 10v10h14V10',
};
function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <svg className="xt-icon-svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
// Small pictures of each stand for the stand picker.
const standPictures: Record<TreeStand, ReactNode> = {
  none: <path d="M8 26h48" strokeDasharray="4 4" />,
  plate: <rect x="6" y="20" width="52" height="8" rx="3" />,
  step: <><rect x="6" y="22" width="52" height="7" rx="2" /><rect x="11" y="16" width="42" height="6" rx="2" /></>,
  round: <ellipse cx="32" cy="23" rx="27" ry="6" />,
  gift: <><rect x="10" y="12" width="44" height="17" rx="2" /><path d="M32 12v17M10 20h44M26 12c0-5 6-5 6 0 0-5 6-5 6 0" /></>,
  log: <><path d="M6 28h52v-6a10 6 0 0 0-52 0z" /><path d="M10 22a3 3 0 0 0 0 5" /></>,
};

const today = ubDatePlus(0);
const nextYear = String(Number(today.slice(0, 4)) + (Number(today.slice(5, 7)) >= 10 ? 1 : 0));
const initialDesign: TreeDesign = {
  names: ['Ээж', 'Аав', 'Болор', 'Мөнхзул', 'Тэмүүлэн'], turns: [0, 0, 0, 0, 0],
  shape: 'tree', font: 'rubik', depth: 0.5, topper: 'star', bottomText: nextYear, uppercase: true,
  letterSpacing: -0.13, lineSpacing: -0.12,
  nameColor: '#c62828', nameColors: 'alternate', altColor: '#1f7a3a', starColor: '#f4c20d', textColor: '#c62828',
  standColor: '#6b4226', stand: 'plate',
};
type Tab = 'names' | 'font' | 'color' | 'shape' | 'stand' | 'order';
type Receipt = { id: string; total: number; deliveryDate: string; reference: string; delivery: DeliveryMethod };
const MIN_LINE_MM = 9;
const sizeCmLabel = (id: string) => `${treeSizes.find(s => s.id === id)?.cm ?? id}см`;

function Swatches({ label, icon, value, onChange, options = textPalette, disabled }: { label: string; icon: ReactNode; value: string; onChange: (hex: string) => void; options?: { mn: string; hex: string }[]; disabled: boolean }) {
  return <div className="xt-swatch-row" role="radiogroup" aria-label={label}>
    <span className="xt-swatch-icon" title={label}>{icon}</span>
    {options.map(c => <button key={c.hex} type="button" role="radio" aria-checked={value === c.hex} aria-label={`${label}: ${c.mn}`} title={c.mn}
      className={`xt-swatch ${value === c.hex ? 'is-on' : ''}`} style={{ background: c.hex }} disabled={disabled} onClick={() => onChange(c.hex)} />)}
  </div>;
}
function Range({ icon, label, value, min, max, step, onChange, show, disabled }: { icon: string; label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show: string; disabled: boolean }) {
  return <label className="xt-range" title={label}>
    <Icon name={icon} /><span className="sr-only">{label}</span>
    <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={e => onChange(Number(e.target.value))} />
    <output>{show}</output>
  </label>;
}

export default function XmasTreeOrder({ locale }: { locale: Locale }) {
  const en = locale === 'en';
  const t = (mn: string, english: string) => (en ? english : mn);
  const { member, ready } = useMember();
  const [design, setDesign] = useState<TreeDesign>(initialDesign);
  const [tab, setTab] = useState<Tab>('names');
  const [size, setSize] = useState<TreeSize>('20');
  const [quantity, setQuantity] = useState(1);
  const [delivery, setDelivery] = useState<DeliveryMethod>('ub');
  const [district, setDistrict] = useState(''); const [address, setAddress] = useState('');
  const [lastName, setLastName] = useState(''); const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState(''); const [email, setEmail] = useState(''); const [note, setNote] = useState('');
  const [captcha, setCaptcha] = useState(''); const [captchaReset, setCaptchaReset] = useState(0);
  const [busy, setBusy] = useState(false); const [fixing, setFixing] = useState(false); const [error, setError] = useState('');
  const [sceneState, setSceneState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [rotate, setRotate] = useState(false);
  const [metrics, setMetrics] = useState<TreeMetrics | null>(null);
  const [bank, setBank] = useState<Bank | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<TreeScene | null>(null);
  const request = useRef<string | null>(null); const dirty = useRef(false);
  const nameRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    let active = true;
    import('./xmas-tree-scene').then(({ createTreeScene }) => {
      if (!active || !canvasRef.current) return;
      try {
        sceneRef.current = createTreeScene(canvasRef.current, () => setSceneState('error'));
        sceneRef.current.update(design).then(m => { if (!active) return; if (m) setMetrics(m); setSceneState(s => s === 'error' ? s : 'ready'); });
      } catch { setSceneState('error'); }
    }).catch(() => active && setSceneState('error'));
    return () => { active = false; sceneRef.current?.dispose(); sceneRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (!fixing) sceneRef.current?.update(design).then(m => { if (m) setMetrics(m); }); }, [design, fixing]);
  useEffect(() => { sceneRef.current?.setAutoRotate(rotate); }, [rotate]);
  useEffect(() => { getPaymentDetails().then(setBank).catch(() => setBank(null)); }, []);
  useEffect(() => {
    if (member && !dirty.current) { setLastName(member.lastName); setFirstName(member.firstName); setPhone(member.phone); setEmail(member.email); if (member.address) setAddress(member.address); }
  }, [member]);
  useEffect(() => { if (receipt) { window.scrollTo(0, 0); document.getElementById('xt-success')?.focus(); } }, [receipt]);

  const lines = useMemo(() => treeLines(design), [design]);
  const turned = hasTurns(design);
  const heightMm = (treeSizes.find(s => s.id === size)?.cm || 30) * 10;
  const mm = metrics ? heightMm / metrics.height : 0;
  const volumeCm3 = metrics ? Math.round(metrics.volume * mm ** 3 / 1000) : 0;
  const unit = unitPrice(size, turned);
  const total = orderTotal(unit, quantity, delivery);
  const deliveryDate = ubDatePlus(deliveryDays);
  const floating = metrics?.floating || [];
  const smallestMm = metrics ? metrics.smallestLine * mm : 0;
  const printable = !!metrics && !floating.length;
  const fee = deliveryOptions.find(d => d.id === delivery)!.fee;

  function change() { dirty.current = true; request.current = null; setError(''); }
  function edit(patch: Partial<TreeDesign>) { change(); setDesign(d => ({ ...d, ...patch })); }
  function editNames(fn: (names: string[], turns: number[]) => void) {
    change(); setDesign(d => { const names = [...d.names], turns = d.names.map((_, i) => d.turns[i] || 0); fn(names, turns); return { ...d, names, turns }; });
  }
  function addName() {
    if (design.names.length >= maxNames) return;
    editNames((names, turns) => { names.push(''); turns.push(0); });
    setTimeout(() => nameRefs.current[design.names.length]?.focus(), 0);
  }
  const move = (i: number, by: number) => editNames((names, turns) => { const j = i + by; if (j < 0 || j >= names.length) return; [names[i], names[j]] = [names[j], names[i]]; [turns[i], turns[j]] = [turns[j], turns[i]]; });
  const turn = (i: number, by: number) => editNames((_, turns) => { turns[i] = Math.max(turnRange.min, Math.min(turnRange.max, (turns[i] || 0) + by)); });
  const sortByLength = () => editNames((names, turns) => {
    const order = names.map((_, i) => i).sort((a, b) => cleanName(names[a]).length - cleanName(names[b]).length);
    const n2 = order.map(i => names[i]), t2 = order.map(i => turns[i]); names.splice(0, names.length, ...n2); turns.splice(0, turns.length, ...t2);
  });

  /** Pulls letters and lines together (and straightens turned names) until nothing floats. */
  async function autoFix() {
    const scene = sceneRef.current; if (!scene || fixing) return;
    setFixing(true); change();
    let d = design, m = metrics;
    for (let step = 0; step < 12 && m?.floating.length; step++) {
      d = { ...d,
        letterSpacing: Math.max(letterSpacingRange.min, Math.round((d.letterSpacing - 0.02) * 100) / 100),
        lineSpacing: step % 2 ? Math.max(lineSpacingRange.min, Math.round((d.lineSpacing - 0.03) * 100) / 100) : d.lineSpacing,
        turns: step % 2 ? d.turns.map(v => v > 0 ? Math.max(0, v - 5) : Math.min(0, v + 5)) : d.turns };
      m = await scene.update(d);
    }
    setDesign(d); if (m) setMetrics(m); setFixing(false);
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    if (busy) return;
    if (!lines.length) { setTab('names'); setError(t('Дор хаяж нэг нэр оруулна уу.', 'Add at least one name.')); return; }
    if (!printable) { setError(floating.length ? t('Агаарт гарсан хэсэгтэй тул захиалах боломжгүй. "Засах" товчийг дарна уу.', 'Some parts float in the air. Press "Fix" first.') : t('Загвар хэвлэх хэмжээнд багтахгүй байна.', 'The design is outside printable limits.')); return; }
    if (tab !== 'order') { setTab('order'); return; }
    const form = document.getElementById('xt-form') as HTMLFormElement | null;
    if (form && !form.reportValidity()) return;
    if (delivery !== 'pickup' && !district) { setError(delivery === 'ub' ? t('Дүүргээ сонгоно уу.', 'Choose your district.') : t('Аймгаа сонгоно уу.', 'Choose your aimag.')); return; }
    if (!captcha) { setError(t('"Би робот биш" шалгалтыг дуусгана уу.', 'Please complete the human check.')); return; }
    setBusy(true); setError('');
    try {
      request.current ||= crypto.randomUUID();
      const kept = design.names.map((n, i) => ({ n: cleanName(n), t: design.turns[i] || 0 })).filter(x => x.n);
      const data = await submitTreeOrder({
        requestId: request.current,
        design: { ...design, names: kept.map(x => x.n), turns: kept.map(x => x.t), bottomText: design.bottomText.trim() },
        size, material: 'pla', quantity, delivery, volume: volumeCm3,
        district: delivery !== 'pickup' ? district : '', address: delivery !== 'pickup' ? address.trim() : '',
        lastName: lastName.trim(), firstName: firstName.trim(), phone: phone.trim(), email: email.trim(), note: note.trim(),
        expectedTotal: total, captchaToken: captcha,
      });
      if (!data?.id) throw new Error('unavailable');
      setReceipt({ id: data.id, total: Number(data.total), deliveryDate: data.delivery_date || deliveryDate, delivery, reference: `${phone.trim()} ${firstName.trim()}` });
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg === 'price_changed') request.current = null;
      setError(msg === 'price_changed' ? t('Үнэ өөрчлөгдсөн байна. Хуудсаа дахин ачаална уу.', 'The price changed. Please reload the page.')
        : msg === 'invalid_design' || msg === 'invalid_volume' ? t('Загварыг шалгана уу.', 'Please check the design.')
        : msg === 'invalid_order' ? t('Нэр, утас, имэйл, хаягаа шалгана уу.', 'Check your name, phone, email and address.')
        : msg === 'rate_limited' ? t('Түр хүлээгээд дахин оролдоно уу.', 'Please wait and try again.')
        : msg.startsWith('captcha') ? t('"Би робот биш" шалгалтыг дахин хийнэ үү.', 'Please redo the human check.')
        : t('Захиалга баталгаажсангүй. Дахин илгээнэ үү.', 'The order was not confirmed. Please retry.'));
      setCaptcha(''); setCaptchaReset(x => x + 1);
    } finally { setBusy(false); }
  }

  const header = <header className="xt-top">
    <a href="/" className="xt-brand" aria-label="InnoLab"><img src="/favicon.svg" alt="" width="30" height="30" /><span>InnoLab</span></a>
    <a href="/about" className="xt-about"><Icon name="info" size={18} />{t('Бидний тухай', 'About us')}</a>
  </header>;
  const bankDetails = bank && <dl className="facts"><div><dt>{t('Банк', 'Bank')}</dt><dd>{bank.bank_name}</dd></div><div><dt>{t('Данс', 'Account')}</dt><dd><CopyValue value={bank.account_number} label={t('Данс / IBAN', 'Account / IBAN')} locale={locale} /></dd></div><div><dt>{t('Эзэмшигч', 'Holder')}</dt><dd>{bank.account_name}</dd></div></dl>;

  if (receipt) return <div className="xt-app">{header}<main className="xt-receipt">
    <span className="xt-done"><Icon name="check" size={32} /></span>
    <h1 id="xt-success" tabIndex={-1}>{t('Захиалга хүлээн авлаа', 'Order received')}</h1>
    <p className="xt-receipt-names">{lines.map(l => l.text).join(' · ')}</p>
    <div className="xt-pay"><span>{t('Төлөх', 'To pay')}</span><strong>{money(receipt.total, locale)}</strong></div>
    {bank ? bankDetails : <Notice>{t('Төлбөрийн мэдээллийг 86001161 дугаараас хүргэнэ.', 'We will send payment details from 86001161.')}</Notice>}
    <CopyValue value={receipt.reference} label={t('Гүйлгээний утга', 'Transfer reference')} locale={locale} />
    <p className="xt-eta"><Icon name="truck" /> <strong>{dateLabel(receipt.deliveryDate, en)}</strong> · {t(`${deliveryDays} хоногт`, `in ${deliveryDays} days`)}</p>
    <a className="button" href="/"><Icon name="home" /> InnoLab</a>
  </main></div>;

  const tabs: [Tab, string, string][] = [['names', 'names', t('Нэр', 'Names')], ['font', 'font', t('Фонт', 'Font')], ['color', 'color', t('Өнгө', 'Colour')],
    ['shape', 'shape', t('Хэлбэр', 'Shape')], ['stand', 'stand', t('Суурь', 'Base')], ['order', 'order', t('Захиалах', 'Order')]];

  return <div className={`xt-app ${tab === 'order' ? 'is-ordering' : ''}`}>
    {header}
    <main className="xt-main">
      <h1 className="xt-title">{t('Гэр бүлийн нэртэй гацуур', 'Family-name Christmas tree')}</h1>
      <div className="xt-stage">
        <canvas ref={canvasRef} className="xt-canvas" role="img" aria-label={lines.map(l => l.text).join(', ')} />
        {sceneState !== 'ready' && <p className="xt-overlay" role="status">{sceneState === 'error' ? t('3D ачаалсангүй', '3D failed to load') : <span className="xt-spinner" aria-label={t('Ачаалж байна', 'Loading')} />}</p>}
        <div className="xt-stage-tools">
          <button type="button" className="xt-fab" onClick={() => setRotate(r => !r)} aria-pressed={rotate} aria-label={t('Эргүүлэх', 'Spin')} title={t('Эргүүлэх', 'Spin')}><Icon name={rotate ? 'pause' : 'play'} /></button>
          <button type="button" className="xt-fab" onClick={() => sceneRef.current?.resetView()} aria-label={t('Харагдац', 'Reset view')} title={t('Харагдац', 'Reset view')}><Icon name="focus" /></button>
        </div>
        {metrics && <div className={`xt-check ${floating.length ? 'is-bad' : smallestMm < MIN_LINE_MM ? 'is-warn' : 'is-ok'}`} role="status" aria-live="polite">
          {floating.length ? <>
            <Icon name="alert" size={18} />
            <span>{t('Агаарт:', 'Floating:')} {floating.map(f => f.line === 0 ? '★' : `${f.text}${f.letters ? ` (${f.letters})` : ''}`).join(', ')}</span>
            <button type="button" className="xt-fix" onClick={autoFix} disabled={fixing}><Icon name="wand" size={16} />{t('Засах', 'Fix')}</button>
          </> : smallestMm < MIN_LINE_MM ? <><Icon name="alert" size={18} /><span>{t(`Жижиг мөр ${smallestMm.toFixed(0)}мм`, `Small line ${smallestMm.toFixed(0)}mm`)}</span></>
            : <><Icon name="check" size={18} /><span>{t('Хэвлэхэд бэлэн', 'Print-ready')}</span></>}
        </div>}
      </div>

      <div className="xt-editor">
        <nav className="xt-tabs" role="tablist" aria-label={t('Тохиргоо', 'Settings')}>
          {tabs.map(([id, icon, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'is-on' : ''} onClick={() => setTab(id)}><Icon name={icon} /><span>{label}</span></button>)}
        </nav>

        <div className="xt-panel" role="tabpanel">
          {tab === 'names' && <>
            <ol className="xt-names">{design.names.map((name, i) => <li key={i}>
              <input ref={el => { nameRefs.current[i] = el; }} value={name} maxLength={maxNameLength} placeholder={t('Нэр', 'Name')} aria-label={t(`${i + 1}-р нэр`, `Name ${i + 1}`)} disabled={busy}
                onChange={e => editNames(names => { names[i] = e.target.value.slice(0, maxNameLength); })}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (i === design.names.length - 1) addName(); else nameRefs.current[i + 1]?.focus(); } }} />
              <span className="xt-turn" role="group" aria-label={t('Эргүүлэх', 'Turn')}>
                <button type="button" className="xt-ib" aria-label={t('Зүүн тийш эргүүлэх', 'Turn left')} disabled={busy || (design.turns[i] || 0) <= turnRange.min} onClick={() => turn(i, -turnRange.step)}><Icon name="ccw" size={16} /></button>
                <output className={design.turns[i] ? 'is-on' : ''}>{design.turns[i] || 0}°</output>
                <button type="button" className="xt-ib" aria-label={t('Баруун тийш эргүүлэх', 'Turn right')} disabled={busy || (design.turns[i] || 0) >= turnRange.max} onClick={() => turn(i, turnRange.step)}><Icon name="cw" size={16} /></button>
              </span>
              <button type="button" className="xt-ib" aria-label={t('Дээш', 'Up')} disabled={busy || i === 0} onClick={() => move(i, -1)}><Icon name="up" size={16} /></button>
              <button type="button" className="xt-ib" aria-label={t('Доош', 'Down')} disabled={busy || i === design.names.length - 1} onClick={() => move(i, 1)}><Icon name="down" size={16} /></button>
              <button type="button" className="xt-ib" aria-label={t('Устгах', 'Remove')} disabled={busy || design.names.length <= 1} onClick={() => editNames((names, turns) => { names.splice(i, 1); turns.splice(i, 1); })}><Icon name="x" size={16} /></button>
            </li>)}</ol>
            <div className="xt-row">
              <button type="button" className="xt-chip" disabled={busy || design.names.length >= maxNames} onClick={addName}><Icon name="plus" size={18} />{t('Нэр', 'Name')}</button>
              <button type="button" className="xt-chip" disabled={busy} onClick={sortByLength} title={t('Богино нэрийг дээр', 'Short names on top')}><Icon name="sort" size={18} />{t('Эрэмбэлэх', 'Sort')}</button>
              <button type="button" className={`xt-chip ${design.topper === 'star' ? 'is-on' : ''}`} aria-pressed={design.topper === 'star'} disabled={busy} onClick={() => edit({ topper: design.topper === 'star' ? 'none' : 'star' })}><Icon name="star" size={18} />{t('Од', 'Star')}</button>
            </div>
            <label className="xt-inline-field"><Icon name="calendar" /><span className="sr-only">{t('Доод бичиг', 'Bottom text')}</span>
              <input value={design.bottomText} maxLength={maxBottomText} placeholder={nextYear} disabled={busy} onChange={e => edit({ bottomText: e.target.value })} /></label>
            {turned && <p className="xt-hint"><Icon name="ccw" size={14} /> +{money(turnFee, locale)}</p>}
          </>}

          {tab === 'font' && <div className="xt-fonts" role="radiogroup" aria-label={t('Фонт', 'Font')}>{treeFonts.map(f =>
            <button key={f.id} type="button" role="radio" aria-checked={design.font === f.id} className={`xt-font ${design.font === f.id ? 'is-on' : ''}`} disabled={busy} onClick={() => edit({ font: f.id, letterSpacing: f.tracking })}>
              <img src={`/creative/fonts/${f.id}.svg`} alt="" loading="lazy" width={150} height={40} /><span>{f.label}</span></button>)}</div>}

          {tab === 'color' && <div className="xt-colors">
            <Swatches label={t('Нэр 1', 'Names 1')} icon={<b>1</b>} value={design.nameColor} disabled={busy} onChange={hex => edit({ nameColor: hex })} />
            <Swatches label={t('Нэр 2', 'Names 2')} icon={<b>2</b>} value={design.nameColors === 'alternate' ? design.altColor : design.nameColor} disabled={busy} onChange={hex => edit({ altColor: hex, nameColors: 'alternate' })} />
            {design.topper === 'star' && <Swatches label={t('Од', 'Star')} icon={<Icon name="star" />} value={design.starColor} disabled={busy} onChange={hex => edit({ starColor: hex })} />}
            {design.bottomText.trim() && <Swatches label={t('Доод бичиг', 'Bottom text')} icon={<Icon name="calendar" />} value={design.textColor} disabled={busy} onChange={hex => edit({ textColor: hex })} />}
            {design.stand !== 'none' && <Swatches label={t('Суурь', 'Base')} icon={<Icon name="stand" />} options={standPalette} value={design.standColor} disabled={busy} onChange={hex => edit({ standColor: hex })} />}
          </div>}

          {tab === 'shape' && <>
            <div className="xt-row">
              <div className="xt-seg" role="radiogroup" aria-label={t('Хэлбэр', 'Shape')}>
                {(['tree', 'even'] as const).map(id => <button key={id} type="button" role="radio" aria-checked={design.shape === id} className={design.shape === id ? 'is-on' : ''} title={id === 'tree' ? t('Гацуур', 'Tree') : t('Тэгш', 'Even')} aria-label={id === 'tree' ? t('Гацуур', 'Tree') : t('Тэгш', 'Even')} disabled={busy} onClick={() => edit({ shape: id })}><Icon name={id} /></button>)}
              </div>
              <div className="xt-seg" role="radiogroup" aria-label={t('Үсэг', 'Letters')}>
                {([[true, 'АА'], [false, 'Аа']] as const).map(([id, label]) => <button key={label} type="button" role="radio" aria-checked={design.uppercase === id} className={design.uppercase === id ? 'is-on' : ''} disabled={busy} onClick={() => edit({ uppercase: id })}>{label}</button>)}
              </div>
            </div>
            <Range icon="hspace" label={t('Үсэг хоорондын зай', 'Letter spacing')} {...letterSpacingRange} value={design.letterSpacing} show={String(Math.round(design.letterSpacing * 100))} disabled={busy} onChange={v => edit({ letterSpacing: v })} />
            <Range icon="vspace" label={t('Мөр хоорондын зай', 'Line spacing')} {...lineSpacingRange} value={design.lineSpacing} show={String(Math.round(design.lineSpacing * 100))} disabled={busy} onChange={v => edit({ lineSpacing: v })} />
            <Range icon="depth" label={t('Үсгийн зузаан', 'Letter depth')} {...depthRange} value={design.depth} show={String(Math.round(design.depth * 100))} disabled={busy} onChange={v => edit({ depth: v })} />
          </>}

          {tab === 'stand' && <div className="xt-stands" role="radiogroup" aria-label={t('Суурь', 'Base')}>{treeStands.map(s =>
            <button key={s.id} type="button" role="radio" aria-checked={design.stand === s.id} className={`xt-stand ${design.stand === s.id ? 'is-on' : ''}`} disabled={busy} onClick={() => edit({ stand: s.id })}>
              <svg viewBox="0 0 64 32" width="64" height="32" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" aria-hidden="true">{standPictures[s.id]}</svg>
              <span>{en ? s.en : s.mn}</span></button>)}</div>}

          {tab === 'order' && <form id="xt-form" className="xt-order" onSubmit={submit}>
            <div className="xt-seg xt-seg-wide" role="radiogroup" aria-label={t('Хэмжээ', 'Size')}>{treeSizes.map(s =>
              <button key={s.id} type="button" role="radio" aria-checked={size === s.id} className={size === s.id ? 'is-on' : ''} disabled={busy} onClick={() => { change(); setSize(s.id); }}><b>{s.cm}см</b><small>{money(s.price, locale)}</small></button>)}</div>
            <div className="xt-row">
              <div className="xt-stepper" role="group" aria-label={t('Тоо ширхэг', 'Quantity')}>
                <button type="button" className="xt-ib" aria-label={t('Хасах', 'Decrease')} disabled={busy || quantity <= 1} onClick={() => { change(); setQuantity(q => Math.max(1, q - 1)); }}>−</button>
                <output>{quantity}</output>
                <button type="button" className="xt-ib" aria-label={t('Нэмэх', 'Increase')} disabled={busy || quantity >= 20} onClick={() => { change(); setQuantity(q => Math.min(20, q + 1)); }}>+</button>
              </div>
              <div className="xt-seg" role="radiogroup" aria-label={t('Хүргэлт', 'Delivery')}>{deliveryOptions.map(d =>
                <button key={d.id} type="button" role="radio" aria-checked={delivery === d.id} className={delivery === d.id ? 'is-on' : ''} disabled={busy} onClick={() => { change(); setDelivery(d.id); setDistrict(''); }}><Icon name={d.id === 'ub' ? 'truck' : d.id === 'rural' ? 'bus' : 'pin'} size={18} />{en ? d.en : d.mn}</button>)}</div>
            </div>
            {delivery !== 'pickup' && <div className="xt-fields">
              <label className="xt-inline-field"><Icon name="pin" /><span className="sr-only">{delivery === 'ub' ? t('Дүүрэг', 'District') : t('Аймаг', 'Aimag')}</span>
                <select required value={district} disabled={busy} onChange={e => { change(); setDistrict(e.target.value); }}><option value="">{delivery === 'ub' ? t('Дүүрэг', 'District') : t('Аймаг', 'Aimag')}</option>{(delivery === 'ub' ? ubDistricts : aimags).map(d => <option key={d}>{d}</option>)}</select></label>
              <label className="xt-inline-field"><Icon name={delivery === 'ub' ? 'home' : 'bus'} /><span className="sr-only">{t('Хаяг', 'Address')}</span>
                <input required minLength={5} maxLength={300} autoComplete="street-address" placeholder={delivery === 'ub' ? t('Хороо, байр, тоот', 'Khoroo, building, apt') : t('Сум, хүлээн авагч, унааны мэдээлэл', 'Soum, receiver, bus details')} value={address} disabled={busy} onChange={e => { change(); setAddress(e.target.value); }} /></label>
              {delivery === 'rural' && <p className="xt-hint xt-wide"><Icon name="bus" size={14} /> {t('Унаанд тавьж явуулна. Унааны төлбөрийг хүлээн авагч төлнө.', 'Sent by bus; the receiver pays the fare.')}</p>}
            </div>}
            <div className="xt-fields">
              <label className="xt-inline-field"><Icon name="user" /><span className="sr-only">{t('Овог', 'Last name')}</span><input required maxLength={60} autoComplete="family-name" placeholder={t('Овог', 'Last name')} value={lastName} disabled={busy} onChange={e => { change(); setLastName(e.target.value); }} /></label>
              <label className="xt-inline-field"><Icon name="user" /><span className="sr-only">{t('Нэр', 'First name')}</span><input required maxLength={60} autoComplete="given-name" placeholder={t('Нэр', 'First name')} value={firstName} disabled={busy} onChange={e => { change(); setFirstName(e.target.value); }} /></label>
              <label className="xt-inline-field"><Icon name="phone" /><span className="sr-only">{t('Утас', 'Phone')}</span><input required type="tel" inputMode="tel" autoComplete="tel" pattern="\+?[0-9 ()\-]{6,30}" maxLength={30} placeholder="9911 2233" value={phone} disabled={busy} onChange={e => { change(); setPhone(e.target.value); }} /></label>
              <label className="xt-inline-field"><Icon name="mail" /><span className="sr-only">{t('Имэйл', 'Email')}</span><input required type="email" autoComplete="email" maxLength={254} placeholder="name@example.com" value={email} disabled={busy} onChange={e => { change(); setEmail(e.target.value); }} /></label>
              <label className="xt-inline-field xt-wide"><Icon name="note" /><span className="sr-only">{t('Нэмэлт', 'Notes')}</span><input maxLength={500} placeholder={t('Нэмэлт хүсэлт', 'Notes')} value={note} disabled={busy} onChange={e => { change(); setNote(e.target.value); }} /></label>
            </div>
            <dl className="xt-bill">
              <div><dt>PLA · {sizeCmLabel(size)} · {volumeCm3} см³</dt><dd>{money(unit - (turned ? turnFee : 0), locale)}</dd></div>
              {turned && <div><dt><Icon name="ccw" size={14} /> {t('Эргүүлсэн', 'Turned names')}</dt><dd>+{money(turnFee, locale)}</dd></div>}
              {quantity > 1 && <div><dt>× {quantity}</dt><dd>{money(unit * quantity, locale)}</dd></div>}
              <div><dt><Icon name={delivery === 'ub' ? 'truck' : delivery === 'rural' ? 'bus' : 'pin'} size={14} /> {dateLabel(deliveryDate, en)}</dt><dd>{fee ? money(fee, locale) : t('Үнэгүй', 'Free')}</dd></div>
            </dl>
            {turnstileSiteKey ? <Turnstile locale={locale} action="creative_order" reset={captchaReset} onToken={setCaptcha} /> : <Notice tone="error">{t('Хамгаалалтын шалгалт тохируулагдаагүй байна.', 'The human check is not configured.')}</Notice>}
            <details className="xt-bank"><summary>{t('Төлбөр: дансаар', 'Payment: bank transfer')}</summary>{bank ? bankDetails : <p>{t('Төлбөрийн мэдээллийг 86001161 дугаараас хүргэнэ.', 'We will send payment details from 86001161.')}</p>}</details>
          </form>}
          {error && <Notice tone="error">{error}</Notice>}
        </div>
      </div>
    </main>

    <div className="xt-bar">
      <div className="xt-bar-price"><strong>{metrics ? money(total, locale) : '…'}</strong><small><Icon name="truck" size={14} /> {dateLabel(deliveryDate, en)}</small></div>
      <button type="button" className="button xt-buy" disabled={busy || fixing || !ready || !metrics || (tab === 'order' && (!turnstileSiteKey || !printable))} onClick={() => submit()}>
        {busy ? <span className="xt-spinner" /> : <Icon name={tab === 'order' ? 'check' : 'order'} />}{tab === 'order' ? t('Захиалах', 'Place order') : t('Үргэлжлүүлэх', 'Continue')}
      </button>
    </div>
  </div>;
}
