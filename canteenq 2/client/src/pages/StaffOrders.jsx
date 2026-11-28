import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import { longDate, money, slotLabel } from '../format';
import { useSocketEvent } from '../hooks/useSocketEvent';

const COLUMNS = [
  { status: 'placed', title: 'New', next: 'preparing', action: 'Start preparing' },
  { status: 'preparing', title: 'Preparing', next: 'ready', action: 'Mark ready' },
  { status: 'ready', title: 'Ready', next: null, action: null },
];

export default function StaffOrders() {
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [summary, setSummary] = useState(null);
  const [date, setDate] = useState('');
  const [slotFilter, setSlotFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadSummary = useCallback(async () => {
    try {
      setSummary(await api.get('/slots/summary'));
    } catch {
      /* the board still works without the strip */
    }
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [list] = await Promise.all([api.get('/orders'), loadSummary()]);
      setOrders(list.orders);
      setDate(list.date);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [loadSummary]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Live updates from students placing orders and from other staff members
  useSocketEvent('order:new', (order) => {
    setOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [...prev, order]));
    loadSummary();
  });
  useSocketEvent('order:updated', (order) => {
    setOrders((prev) => prev.map((o) => (o.id === order.id ? order : o)));
    loadSummary();
  });
  useSocketEvent('connect', () => loadAll());

  async function advance(order, next) {
    setBusyId(order.id);
    try {
      const data = await api.patch(`/orders/${order.id}/status`, { status: next });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? data.order : o)));
      loadSummary();
    } catch (err) {
      toast(err.message, 'error');
      loadAll();
    } finally {
      setBusyId('');
    }
  }

  if (loading) return <p className="page-message">Loading today’s orders…</p>;

  const visible = slotFilter ? orders.filter((o) => o.pickupSlot === slotFilter) : orders;
  const slots = summary?.slots || [];

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Live orders</h1>
          {date && <p className="muted">{longDate(date)}</p>}
        </div>
        {summary && (
          <p className="due-total">
            <strong>{summary.pendingOrders}</strong> to prepare
          </p>
        )}
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      <section aria-label="Orders due per pick-up time">
        <h2 className="visually-hidden">Orders due per pick-up time</h2>
        <div className="slot-strip">
          <button
            type="button"
            className={`slot-chip ${slotFilter === '' ? 'slot-chip-active' : ''}`}
            onClick={() => setSlotFilter('')}
          >
            <span className="slot-chip-time">All times</span>
            <span className="slot-chip-count">{summary?.totalOrders ?? orders.length}</span>
          </button>
          {slots.map((s) => (
            <button
              key={s.slot}
              type="button"
              className={`slot-chip ${slotFilter === s.slot ? 'slot-chip-active' : ''} ${s.pending > 0 ? 'slot-chip-due' : ''}`}
              onClick={() => setSlotFilter(slotFilter === s.slot ? '' : s.slot)}
              aria-pressed={slotFilter === s.slot}
              title={`${s.placed} new, ${s.preparing} preparing, ${s.ready} ready`}
            >
              <span className="slot-chip-time">{slotLabel(s.slot)}</span>
              <span className="slot-chip-count">{s.pending} due</span>
              <span className="slot-chip-sub">{s.total} total</span>
            </button>
          ))}
        </div>
      </section>

      {orders.length === 0 ? (
        <p className="empty">No orders yet today. New ones appear here the moment students place them.</p>
      ) : (
        <div className="board">
          {COLUMNS.map((col) => {
            const list = visible.filter((o) => o.status === col.status);
            return (
              <section key={col.status} className={`column column-${col.status}`}>
                <h2>
                  {col.title} <span className="column-count">{list.length}</span>
                </h2>
                {list.length === 0 && <p className="muted small">Nothing here.</p>}
                {list.map((o) => (
                  <article key={o.id} className="order-card">
                    <div className="order-card-head">
                      <span className="order-token">#{o.tokenNumber}</span>
                      <span className="order-slot">{slotLabel(o.pickupSlot)}</span>
                    </div>
                    <p className="order-who">{o.user?.name || 'Student'}</p>
                    <ul className="order-items">
                      {o.items.map((i) => (
                        <li key={i.menuItem}>
                          {i.quantity} × {i.name}
                        </li>
                      ))}
                    </ul>
                    <div className="order-card-foot">
                      <strong>{money(o.total)}</strong>
                      {col.next && (
                        <button
                          type="button"
                          className="btn btn-primary btn-small"
                          disabled={busyId === o.id}
                          onClick={() => advance(o, col.next)}
                        >
                          {col.action}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
