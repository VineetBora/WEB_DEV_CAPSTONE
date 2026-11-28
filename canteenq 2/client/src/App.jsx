import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Menu from './pages/Menu';
import MyOrders from './pages/MyOrders';
import NotFound from './pages/NotFound';
import Register from './pages/Register';
import Reports from './pages/Reports';
import StaffMenu from './pages/StaffMenu';
import StaffOrders from './pages/StaffOrders';
import Users from './pages/Users';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Any logged in user */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Menu />} />
          <Route path="/orders" element={<MyOrders />} />

          {/* Staff and admin only */}
          <Route element={<ProtectedRoute roles={['staff', 'admin']} />}>
            <Route path="/staff/orders" element={<StaffOrders />} />
            <Route path="/staff/menu" element={<StaffMenu />} />
            <Route path="/staff/reports" element={<Reports />} />
          </Route>

          {/* Admin only */}
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin/users" element={<Users />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
