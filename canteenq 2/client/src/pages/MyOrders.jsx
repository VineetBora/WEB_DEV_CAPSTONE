import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';
import TokenTicket from '../components/TokenTicket';
import { dateTime, money } from '../format';
import { useSocketEvent } from '../hooks/useSocketEvent';

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (nextPage = 1) => {
    try {
      const data = await api.get(`/orders/mine?page=${nextPage}&limit=10`);
      setOrders((prev) => {
        if (nextPage === 1) return data.orders;
        const seen = new Set(prev.map((o) => o.id));
        return [...prev, ...data.orders.filter((o) => !seen.has(o.id))];
      });
      setPage(data.page);
      setPages(data.pages);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(1);
  }, [load]);

  // Live: the kitchen changes a status and it changes here, no refresh needed
  useSocketEvent('order:updated', (order) =>
    setOrders((prev) => prev.map((o) => (o.id === order.id ? order : o)))
  );
  useSocketEvent('connect', () => load(1));

  if (loading) return <p className="page-message">Loading your orders…</p>;

  const active = orders.filter((o) => o.status !== 'ready');
  const past = orders.filter((o) => o.status === 'ready');

  return (
    <div>
      <h1>My orders</h1>
      {error && <p className="form-error" role="alert">{error}</p>}

      {orders.length === 0 && !error && (
        <p className="empty">
          You have not ordered yet. <Link to="/">Pick something from the menu.</Link>
        </p>
      )}

      {active.length > 0 && (
        <section>
          <h2>In progress</h2>
          <div className="ticket-grid">
            {active.map((o) => (
              <div key={o.id} className="ticket-wrap">
                <TokenTicket order={o} />
                <OrderLines order={o} />
              </div>
            ))}
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section>
          <h2>Ready and earlier</h2>
          <ul className="history">
            {past.map((o) => (
              <li key={o.id}>
                <div className="history-token">#{o.tokenNumber}</div>
                <div className="history-body">
                  <p>{o.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}</p>
                  <p className="muted small">{dateTime(o.createdAt)}</p>
                </div>
                <div className="history-side">
                  <strong>{money(o.total)}</strong>
                  <StatusBadge status={o.status} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {page < pages && (
        <button type="button" className="btn" onClick={() => load(page + 1)}>
          Show older orders
        </button>
      )}
    </div>
  );
}

function OrderLines({ order }) {
  return (
    <div className="order-lines">
      <ul>
        {order.items.map((i) => (
          <li key={i.menuItem}>
            <span>
              {i.quantity} × {i.name}
            </span>
            <span>{money(i.price * i.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="order-total">
        <span>Total</span>
        <strong>{money(order.total)}</strong>
      </p>
    </div>
  );
}
