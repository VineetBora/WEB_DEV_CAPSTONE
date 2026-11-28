import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isStaff = user.role === 'staff' || user.role === 'admin';

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to={isStaff ? '/staff/orders' : '/'} className="brand">
          Canteen<span>Q</span>
        </NavLink>

        <nav className="nav-links" aria-label="Main">
          {isStaff ? (
            <>
              <NavLink to="/staff/orders">Live orders</NavLink>
              <NavLink to="/staff/menu">Menu</NavLink>
              <NavLink to="/staff/reports">Reports</NavLink>
              {user.role === 'admin' && <NavLink to="/admin/users">Users</NavLink>}
            </>
          ) : (
            <>
              <NavLink to="/" end>
                Order food
              </NavLink>
              <NavLink to="/orders">My orders</NavLink>
            </>
          )}
        </nav>

        <div className="nav-user">
          <span className="nav-name">
            {user.name} <span className="role-tag">{user.role}</span>
          </span>
          <button type="button" className="btn btn-quiet" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
