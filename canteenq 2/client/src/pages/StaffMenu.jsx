import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import { money } from '../format';

const EMPTY = { name: '', price: '', category: '', description: '', available: true };

export default function StaffMenu() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems((await api.get('/menu')).items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  function startEdit(item) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      price: String(item.price),
      category: item.category,
      description: item.description || '',
      available: item.available,
    });
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function reset() {
    setEditingId('');
    setForm(EMPTY);
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (editingId) {
        await api.patch(`/menu/${editingId}`, form);
        toast(`Saved ${form.name}`, 'success');
      } else {
        await api.post('/menu', form);
        toast(`Added ${form.name}`, 'success');
      }
      reset();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggle(item) {
    try {
      await api.patch(`/menu/${item.id}`, { available: !item.available });
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, available: !i.available } : i)));
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function remove(item) {
    if (!window.confirm(`Delete ${item.name}? Past orders keep their record of it.`)) return;
    try {
      await api.delete(`/menu/${item.id}`);
      toast(`Deleted ${item.name}`, 'success');
      if (editingId === item.id) reset();
      await load();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  const categories = [...new Set(items.map((i) => i.category))];

  return (
    <div>
      <h1>Menu</h1>

      <form className="panel form form-grid" onSubmit={handleSubmit}>
        <h2 className="form-title">{editingId ? 'Edit item' : 'Add an item'}</h2>
        <label>
          Name
          <input value={form.name} onChange={set('name')} required maxLength={80} />
        </label>
        <label>
          Price (₹)
          <input type="number" min="0" step="0.5" value={form.price} onChange={set('price')} required />
        </label>
        <label>
          Category
          <input value={form.category} onChange={set('category')} list="categories" placeholder="Snacks, Meals, Drinks…" />
          <datalist id="categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label>
          Description
          <input value={form.description} onChange={set('description')} maxLength={200} />
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={form.available} onChange={set('available')} />
          Available to order
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add item'}
          </button>
          {editingId && (
            <button type="button" className="btn" onClick={reset}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <p className="page-message">Loading…</p>
      ) : items.length === 0 ? (
        <p className="empty">No items yet. Add the first one above.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th className="num">Price</th>
                <th>Availability</th>
                <th>
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.name}</strong>
                    {item.description && <div className="muted small">{item.description}</div>}
                  </td>
                  <td>{item.category}</td>
                  <td className="num">{money(item.price)}</td>
                  <td>
                    <button
                      type="button"
                      className={`switch ${item.available ? 'switch-on' : ''}`}
                      role="switch"
                      aria-checked={item.available}
                      onClick={() => toggle(item)}
                    >
                      {item.available ? 'Available' : 'Sold out'}
                    </button>
                  </td>
                  <td className="actions">
                    <button type="button" className="btn btn-small" onClick={() => startEdit(item)}>
                      Edit
                    </button>
                    <button type="button" className="btn btn-small btn-danger" onClick={() => remove(item)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
