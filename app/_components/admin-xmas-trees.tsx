"use client";
// Admin list of family-name Christmas tree orders, with a 3D view of each design and STL/GLB downloads for printing.
import { useEffect, useRef, useState } from 'react';
import type { Locale } from '@/lib/i18n';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/shop';
import { dateLabel, deliveryOptions, depthValue, treeFonts, treeLines, sizeCm, treeStands, defaultNameColor, type TreeDesign, type TreeStand } from '@/lib/xmas-tree';
import type { TreeScene } from './xmas-tree-scene';
import { ConfirmDialog, CopyValue, Notice, type Confirmation } from './feedback';

type TreeOrder = {
  id: string; design: Partial<TreeDesign> & { names: string[] }; size: string; material: string; quantity: number;
  delivery: string; district: string; address: string; last_name: string; first_name: string; phone: string; email: string;
  note: string; delivery_fee: number; total: number; volume_cm3?: number | null; delivery_date: string; status: string; created_at: string;
};
const statuses = ['pending_payment', 'paid', 'in_production', 'shipped', 'delivered', 'cancelled'] as const;
const statusLabel = (s: string, en: boolean) => ({
  pending_payment: en ? 'Awaiting payment' : 'Төлбөр хүлээгдэж буй', paid: en ? 'Paid' : 'Төлөгдсөн',
  in_production: en ? 'Printing' : 'Хэвлэж байна', shipped: en ? 'Out for delivery' : 'Хүргэлтэнд гарсан',
  delivered: en ? 'Delivered' : 'Хүргэгдсэн', cancelled: en ? 'Cancelled' : 'Цуцлагдсан',
}[s] || s);
const nextStatuses: Record<string, string[]> = {
  pending_payment: ['paid', 'cancelled'], paid: ['in_production', 'cancelled'], in_production: ['shipped', 'cancelled'],
  shipped: ['delivered'], delivered: [], cancelled: [],
};

/** Fills fields that older orders did not store, so every order renders. */
function fullDesign(d: TreeOrder['design']): TreeDesign {
  const raw = d as Record<string, unknown>;
  // Early orders stored stand as true/false and one or two shared name colours instead of one per name.
  const stand: TreeStand = typeof raw.stand === 'string' && treeStands.some(s => s.id === raw.stand) ? raw.stand as TreeStand : raw.stand === false ? 'none' : 'step';
  const shared = [raw.nameColor, raw.nameColors === 'alternate' ? raw.altColor : raw.nameColor].filter((c): c is string => typeof c === 'string');
  const colors = Array.isArray(d.colors) ? d.colors : d.names.map((_, i) => shared[i % 2] || defaultNameColor(i));
  return {
    shape: 'tree', font: 'rubik', topper: 'star', bottomText: '', uppercase: true, letterSpacing: -0.13, hole: true,
    starColor: '#f4c20d', textColor: '#f2f0ea', standColor: '#1f7a3a',
    ...d, colors, stand, depth: depthValue(d.depth),
  } as TreeDesign;
}

function TreeViewer({ order, en }: { order: TreeOrder; en: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<TreeScene | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const heightMm = sizeCm(order.size) * 10;
  useEffect(() => {
    let live = true;
    import('./xmas-tree-scene').then(({ createTreeScene }) => {
      if (!live || !canvas.current) return;
      scene.current = createTreeScene(canvas.current, () => setState('error'));
      scene.current.update(fullDesign(order.design)).then(m => { if (live && m) setState('ready'); });
    }).catch(() => live && setState('error'));
    return () => { live = false; scene.current?.dispose(); scene.current = null; };
  }, [order]);
  function save(blob: Blob, name: string) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const base = `xmas_tree_${order.id.slice(0, 8)}_${order.size}`;
  return <div className="xt-admin-viewer">
    <canvas ref={canvas} className="xt-canvas" role="img" aria-label={treeLines(fullDesign(order.design)).map(l => l.text).join(', ')} />
    {state !== 'ready' && <p className="xt-overlay" role="status">{state === 'error' ? (en ? '3D view failed to load.' : '3D харагдац ачаалсангүй.') : (en ? 'Loading…' : 'Ачаалж байна…')}</p>}
    <div className="xt-tools">
      <button type="button" className="button" disabled={state !== 'ready'} onClick={() => scene.current && save(scene.current.exportStl(heightMm), `${base}.stl`)}>STL ↓ <small>({heightMm} {en ? 'mm tall' : 'мм өндөр'})</small></button>
      <button type="button" className="button button-outline" disabled={state !== 'ready'} onClick={async () => scene.current && save(await scene.current.exportGlb(), `${base}.glb`)}>GLB ↓</button>
      <button type="button" className="button button-outline" disabled={state !== 'ready'} onClick={() => scene.current?.resetView()}>↺</button>
    </div>
  </div>;
}

export default function AdminXmasTrees({ locale }: { locale: Locale }) {
  const en = locale === 'en'; const t = (mn: string, english: string) => (en ? english : mn);
  const [orders, setOrders] = useState<TreeOrder[]>([]);
  const [status, setStatus] = useState(''); const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [revision, setRevision] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [pending, setPending] = useState<(Confirmation & { id: string; next: string }) | null>(null);

  useEffect(() => {
    let live = true; setLoading(true); setError('');
    let request = getSupabase()!.from('xmas_tree_orders').select('*').order('created_at', { ascending: false }).range(page * 50, page * 50 + 49);
    if (status) request = request.eq('status', status);
    request.then(({ data, error }) => {
      if (!live) return;
      if (error) setError(t('Захиалга ачаалсангүй. Migration ажилласан эсэхийг шалгана уу.', 'Could not load orders. Check that the migration has been applied.'));
      else setOrders((data || []) as TreeOrder[]);
      setLoading(false);
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, page, revision]);

  async function setOrderStatus(id: string, next: string) {
    setBusy(true); setError(''); setMessage('');
    const { error } = await getSupabase()!.rpc('admin_xmas_tree_order_status', { order_id: id, new_status: next });
    if (error) setError(t('Төлөв хадгалагдсангүй. Эрхээ шалгаад дахин оролдоно уу.', 'Status was not saved. Check your permissions and try again.'));
    else { setMessage(t('Хадгаллаа.', 'Saved.')); setRevision(x => x + 1); }
    setBusy(false);
  }

  return <section className="xt-admin">
    <label className="admin-status-filter">{t('Захиалгын төлөв', 'Order status')}
      <select value={status} onChange={e => { setStatus(e.target.value); setPage(0); }}>
        <option value="">{t('Бүх захиалга', 'All orders')}</option>{statuses.map(s => <option key={s} value={s}>{statusLabel(s, en)}</option>)}</select></label>
    {error && <Notice tone="error">{error}</Notice>}{message && <Notice>{message}</Notice>}
    {loading ? <p role="status">{t('Ачаалж байна…', 'Loading…')}</p> : !orders.length ? <div className="empty-state">{t('Гацуурын захиалга алга.', 'No tree orders yet.')}</div>
      : orders.map(order => {
        const d = fullDesign(order.design);
        const delivery = deliveryOptions.find(x => x.id === order.delivery);
        return <article className="order-card admin-order xt-admin-order" key={order.id}>
          <header><div><p className="eyebrow">{new Date(order.created_at).toLocaleString(en ? 'en-US' : 'mn-MN')}</p>
            <h2>{order.last_name} {order.first_name}</h2><CopyValue value={order.id} label={t('Захиалгын дугаар', 'Order reference')} locale={locale} /></div>
            <span className={`order-status status-${order.status}`}>{statusLabel(order.status, en)}</span></header>
          <p className="xt-admin-names">{treeLines(d).map((l, i) => <span key={i}><i className="xt-admin-dot" style={{ background: l.color }} />{l.text} </span>)}{d.bottomText ? ` · ${d.bottomText}` : ''}</p>
          <dl className="facts">
            <div><dt>{t('Өндөр', 'Height')}</dt><dd>{sizeCm(order.size)} {t('см', 'cm')} · {order.material.toUpperCase()} × {order.quantity}</dd></div>
            <div><dt>{t('Загвар', 'Design')}</dt><dd>{treeFonts.find(f => f.id === d.font)?.label || d.font} · {t('зузаан', 'depth')} {Math.round(d.depth * 100)} · {t('суурь', 'base')} {treeStands.find(s => s.id === d.stand)?.[en ? 'en' : 'mn']} · {order.volume_cm3 ? `${order.volume_cm3} см³ · ` : ''}{t('үсгийн зай', 'letters')} {Math.round(d.letterSpacing * 100)} · {d.hole !== false ? t('утасны нүхтэй', 'string hole') : t('нүхгүй', 'no hole')}</dd></div>
            <div><dt>{t('Од · доод бичиг · суурь', 'Star · bottom · base')}</dt><dd className="xt-admin-colors">{[d.starColor, d.textColor, ...(d.stand !== 'none' ? [d.standColor] : [])].map((c, i) => <span key={i} style={{ background: c }} title={c} />)}</dd></div>
            <div><dt>{t('Утас, имэйл', 'Phone, email')}</dt><dd><a href={'tel:' + order.phone}>{order.phone}</a> · {order.email}</dd></div>
            <div><dt>{t('Хүргэлт', 'Delivery')}</dt><dd>{delivery ? (en ? delivery.en : delivery.mn) : order.delivery}{order.district && ` · ${order.district}, ${order.address}`} · {dateLabel(String(order.delivery_date).slice(0, 10), en)}</dd></div>
            {order.note && <div><dt>{t('Нэмэлт хүсэлт', 'Notes')}</dt><dd className="shop-break">{order.note}</dd></div>}
          </dl>
          <strong>{money(Number(order.total), locale)}</strong>
          <div className="actions">
            <button type="button" className="button button-outline" aria-expanded={open === order.id} onClick={() => setOpen(open === order.id ? null : order.id)}>{open === order.id ? t('3D хаах', 'Hide 3D') : t('3D харах, STL татах', 'View 3D, download STL')}</button>
            {(nextStatuses[order.status] || []).map(next => <button key={next} type="button" className="button button-outline" disabled={busy}
              onClick={() => setPending({ id: order.id, next, title: t('Захиалгын төлөв өөрчлөх үү?', 'Update order status?'),
                description: next === 'paid' ? t('Гүйлгээний дүн, утгыг дансны хуулгатай тулгасны дараа баталгаажуулна уу.', 'Confirm only after matching the amount and reference with your bank statement.') : t('Шинэ төлөвийг шалгаад хадгална уу.', 'Review the new status before saving.'),
                detail: `${order.last_name} ${order.first_name} · ${statusLabel(order.status, en)} → ${statusLabel(next, en)}`, action: statusLabel(next, en), danger: next === 'cancelled' })}>{statusLabel(next, en)}</button>)}
          </div>
          {open === order.id && <TreeViewer order={order} en={en} />}
        </article>;
      })}
    <div className="actions admin-pagination"><button className="button button-outline" disabled={!page || loading} onClick={() => setPage(x => x - 1)}>{t('Өмнөх', 'Previous')}</button><span>{page + 1}</span><button className="button button-outline" disabled={orders.length < 50 || loading} onClick={() => setPage(x => x + 1)}>{t('Дараах', 'Next')}</button></div>
    <ConfirmDialog locale={locale} confirmation={pending} onCancel={() => setPending(null)} onConfirm={() => { if (!pending) return; const change = pending; setPending(null); void setOrderStatus(change.id, change.next); }} />
  </section>;
}
