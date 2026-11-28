import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import TokenTicket from '../components/TokenTicket';
import { money, slotLabel } from '../format';
import { useSocketEvent } from '../hooks/useSocketEvent';

export default function Menu() {
  const [items, setItems] = useState([]);
  const [slots, setSlots] = useState([]);
  const [cart, setCart] = useState({}); // { menuItemId: quantity }
  const [slot, setSlot] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);
  const [placed, setPlaced] = useState(null);

  const loadMenu = useCallback(async () => {
    const data = await api.get('/menu');
    setItems(data.items);
    // Drop anything from the cart that is now sold out or removed
    setCart((c) => {
      const ok = new Set(data.items.filter((i) => i.available).map((i) => i.id));
      return Object.fromEntries(Object.entries(c).filter(([id]) => ok.has(id)));
    });
  }, []);

  const loadSlots = useCallback(async () => {
    const data = await api.get('/slots');
    setSlots(data.slots);
    // Forget the chosen slot if it filled up or the time passed
    setSlot((current) => {
      const s = data.slots.find((x) => x.slot === current);
      return s && !s.full && !s.past ? current : '';
    });
  }, []);

  const loadAll = useCallback(async () => {
    try {
      await Promise.all([loadMenu(), loadSlots()]);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [loadMenu, loadSlots]);

  useEffect(() => {
    loadAll();
    const timer = setInterval(() => loadSlots().catch(() => {}), 60000); // slots expire as time passes
    return () => clearInterval(timer);
  }, [loadAll, loadSlots]);

  useSocketEvent('menu:changed', () => loadMenu().catch(() => {}));
  useSocketEvent('slots:changed', () => loadSlots().catch(() => {}));
  useSocketEvent('connect', () => loadAll());

  const byCategory = useMemo(() => {
    const groups = new Map();
    for (const item of items) {
      if (!groups.has(item.category)) groups.set(item.category, []);
      groups.get(item.category).push(item);
    }
    return [...groups.entries()];
  }, [items]);

  const lines = items.filter((i) => cart[i.id]).map((i) => ({ ...i, quantity: cart[i.id] }));
  const total = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  const count = lines.reduce((sum, l) => sum + l.quantity, 0);

  const change = (id, delta) =>
    setCart((c) => {
      const next = Math.min(10, Math.max(0, (c[id] || 0) + delta));
      const copy = { ...c };
      if (next === 0) delete copy[id];
      else copy[id] = next;
      return copy;
    });

  async function placeOrder() {
    setError('');
    setPlacing(true);
    try {
      const data = await api.post('/orders', {
        items: lines.map((l) => ({ menuItemId: l.id, quantity: l.quantity })),
        pickupSlot: slot,
      });
      setPlaced(data.order);
      setCart({});
      setSlot('');
      loadAll();
    } catch (err) {
      setError(err.message);
      loadAll(); // the menu or slots probably changed
    } finally {
      setPlacing(false);
    }
  }

  if (loading) return <p className="page-message">Loading the menu…</p>;

  if (placed) {
    return (
      <section className="placed">
        <h1>Order placed</h1>
        <p className="muted">Keep this token. Its status updates here as the kitchen works on it.</p>
        <TokenTicket order={placed} />
        <div className="row">
          <Link to="/orders" className="btn btn-primary">
            See my orders
          </Link>
          <button type="button" className="btn" onClick={() => setPlaced(null)}>
            Order something else
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="order-layout">
      <section>
        <h1>Today’s menu</h1>
        {items.length === 0 && <p className="empty">The menu is empty. Staff can add items under Menu.</p>}

        {byCategory.map(([category, list]) => (
          <div key={category} className="menu-group">
            <h2>{category}</h2>
            <ul className="menu-list">
              {list.map((item) => (
                <li key={item.id} className={`menu-item ${item.available ? '' : 'is-soldout'}`}>
                  <div>
                    <p className="menu-name">{item.name}</p>
                    {item.description && <p className="muted small">{item.description}</p>}
                  </div>
                  <div className="menu-side">
                    <span className="price">{money(item.price)}</span>
                    {item.available ? (
                      cart[item.id] ? (
                        <div className="stepper" role="group" aria-label={`Quantity of ${item.name}`}>
                          <button type="button" onClick={() => change(item.id, -1)} aria-label={`Remove one ${item.name}`}>
                            −
                          </button>
                          <span>{cart[item.id]}</span>
                          <button type="button" onClick={() => change(item.id, 1)} aria-label={`Add one ${item.name}`}>
                            +
                          </button>
                        </div>
                      ) : (
                        <button type="button" className="btn btn-small" onClick={() => change(item.id, 1)}>
                          Add
                        </button>
                      )
                    ) : (
                      <span className="soldout">Sold out</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <aside className="cart" aria-label="Your order">
        <h2>Your order</h2>

        {lines.length === 0 ? (
          <p className="empty">Add something from the menu to start.</p>
        ) : (
          <ul className="cart-lines">
            {lines.map((l) => (
              <li key={l.id}>
                <span>
                  {l.quantity} × {l.name}
                </span>
                <span>{money(l.price * l.quantity)}</span>
              </li>
            ))}
            <li className="cart-total">
              <span>Total</span>
              <span>{money(total)}</span>
            </li>
          </ul>
        )}

        <h3>Pick-up time</h3>
        <div className="slot-grid" role="radiogroup" aria-label="Pick-up time">
          {slots.map((s) => {
            const disabled = s.full || s.past;
            return (
              <button
                key={s.slot}
                type="button"
                role="radio"
                aria-checked={slot === s.slot}
                disabled={disabled}
                className={`slot ${slot === s.slot ? 'slot-selected' : ''}`}
                onClick={() => setSlot(s.slot)}
              >
                <span>{slotLabel(s.slot)}</span>
                <small>{s.past ? 'passed' : s.full ? 'full' : `${s.capacity - s.count} left`}</small>
              </button>
            );
          })}
        </div>
        {slots.length > 0 && slots.every((s) => s.full || s.past) && (
          <p className="muted small">No pick-up times left today.</p>
        )}

        {error && <p className="form-error" role="alert">{error}</p>}

        <button
          type="button"
          className="btn btn-primary btn-wide"
          disabled={placing || count === 0 || !slot}
          onClick={placeOrder}
        >
          {placing ? 'Placing order…' : count === 0 ? 'Place order' : `Place order · ${money(total)}`}
        </button>
        {count > 0 && !slot && <p className="muted small">Choose a pick-up time to continue.</p>}
      </aside>
    </div>
  );
}
