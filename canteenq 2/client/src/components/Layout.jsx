import { Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocketEvent } from '../hooks/useSocketEvent';
import Navbar from './Navbar';

// Shown on every page: tells a student when their own order changes, wherever they are in the app.
export default function Layout() {
  const { user } = useAuth();
  const toast = useToast();

  useSocketEvent('order:updated', (order) => {
    if (order.user?.id !== user.id) return;
    if (order.status === 'ready') toast(`Token #${order.tokenNumber} is ready. Come and pick it up!`, 'success');
    else if (order.status === 'preparing') toast(`Token #${order.tokenNumber} is being prepared.`, 'info');
  });

  return (
    <>
      <Navbar />
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
