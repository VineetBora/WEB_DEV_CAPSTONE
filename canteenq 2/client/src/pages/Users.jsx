import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const ROLES = ['student', 'staff', 'admin'];

export default function Users() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/users')
      .then((d) => setUsers(d.users))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function changeRole(user, role) {
    try {
      const data = await api.patch(`/users/${user.id}/role`, { role });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? data.user : u)));
      toast(`${user.name} is now ${role}`, 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  if (loading) return <p className="page-message">Loading…</p>;

  return (
    <div>
      <h1>Users</h1>
      <p className="muted">New sign-ups are students. Change a role here to give someone staff or admin access.</p>
      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <strong>{u.name}</strong>
                </td>
                <td>{u.email}</td>
                <td>
                  <select
                    value={u.role}
                    disabled={u.id === me.id}
                    onChange={(e) => changeRole(u, e.target.value)}
                    aria-label={`Role of ${u.name}`}
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  {u.id === me.id && <span className="muted small"> (you)</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
