import { useEffect, useState } from 'react';
import { api } from '../api';
import { longDate, money } from '../format';

const PERIODS = [
  { id: 'day', label: 'Selected day' },
  { id: '7', label: 'Last 7 days' },
  { id: '30', label: 'Last 30 days' },
];

export default function Reports() {
  const [date, setDate] = useState('');
  const [period, setPeriod] = useState('day');
  const [summary, setSummary] = useState(null);
  const [daily, setDaily] = useState([]);
  const [periodItems, setPeriodItems] = useState([]);
  const [error, setError] = useState('');

  // Daily summary (re-runs when the date changes; the first run lets the server pick "today")
  useEffect(() => {
    let cancelled = false;
    api
      .get(`/reports/summary${date ? `?date=${date}` : ''}`)
      .then((data) => {
        if (cancelled) return;
        setSummary(data);
        if (!date) setDate(data.date);
        setError('');
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [date]);

  useEffect(() => {
    api
      .get('/reports/daily-sales?days=7')
      .then((d) => setDaily(d.sales))
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    if (period === 'day') return;
    api
      .get(`/reports/top-items?days=${period}&limit=10`)
      .then((d) => setPeriodItems(d.topItems))
      .catch((err) => setError(err.message));
  }, [period]);

  const topItems = period === 'day' ? summary?.topItems || [] : periodItems;
  const maxQty = Math.max(1, ...topItems.map((i) => i.quantity));
  const maxRevenue = Math.max(1, ...daily.map((d) => d.revenue));

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Reports</h1>
          {summary && <p className="muted">{longDate(summary.date)}</p>}
        </div>
        <label className="inline-field">
          Day
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      {summary && (
        <div className="stats">
          <div className="stat">
            <p className="stat-value">{summary.totalOrders}</p>
            <p className="stat-label">Orders</p>
          </div>
          <div className="stat">
            <p className="stat-value">{money(summary.revenue)}</p>
            <p className="stat-label">Sales</p>
          </div>
          <div className="stat">
            <p className="stat-value">{summary.itemsSold}</p>
            <p className="stat-label">Items sold</p>
          </div>
          <div className="stat">
            <p className="stat-value">{money(summary.averageOrder)}</p>
            <p className="stat-label">Average order</p>
          </div>
        </div>
      )}

      <div className="report-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>Most ordered items</h2>
            <div className="segmented" role="group" aria-label="Period">
              {PERIODS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={period === p.id}
                  className={period === p.id ? 'is-active' : ''}
                  onClick={() => setPeriod(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          {topItems.length === 0 ? (
            <p className="empty">No orders in this period.</p>
          ) : (
            <ol className="bars">
              {topItems.map((i) => (
                <li key={i.menuItem}>
                  <div className="bar-label">
                    <span>{i.name}</span>
                    <span>
                      {i.quantity} sold · {money(i.revenue)}
                    </span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${(i.quantity / maxQty) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel">
          <h2>Daily sales, last 7 days</h2>
          <ul className="bars">
            {daily.map((d) => (
              <li key={d.date}>
                <div className="bar-label">
                  <span>{new Date(`${d.date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                  <span>
                    {money(d.revenue)} · {d.orders} {d.orders === 1 ? 'order' : 'orders'}
                  </span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill bar-fill-sales" style={{ width: `${(d.revenue / maxRevenue) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
