import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Loading } from '../components/ui.jsx';
import AdminShell from './AdminShell.jsx';
import AgentShell from './AgentShell.jsx';
import { useStaff } from './state.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Orders from './pages/Orders.jsx';
import OrderDetail from './pages/OrderDetail.jsx';
import Products from './pages/Products.jsx';
import Categories from './pages/Categories.jsx';
import Agents from './pages/Agents.jsx';
import Payments from './pages/Payments.jsx';
import Customers from './pages/Customers.jsx';
import Deliveries from './pages/Deliveries.jsx';
import DeliveryDetail from './pages/DeliveryDetail.jsx';

const home = (role) => (role === 'AGENT' ? '/deliveries' : '/');

/** Each role only ever sees its own area. Wrong role -> sent to its own home, never to the other panel. */
function RequireRole({ role }) {
  const { user, ready } = useStaff();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={home(user.role)} replace />;
  return <Outlet />;
}

export default function StaffApp() {
  const { user } = useStaff();
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route element={<RequireRole role="ADMIN" />}>
        <Route element={<AdminShell />}>
          <Route index element={<Dashboard />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:id" element={<OrderDetail />} />
          <Route path="products" element={<Products />} />
          <Route path="categories" element={<Categories />} />
          <Route path="agents" element={<Agents />} />
          <Route path="payments" element={<Payments />} />
          <Route path="customers" element={<Customers />} />
        </Route>
      </Route>
      <Route element={<RequireRole role="AGENT" />}>
        <Route path="deliveries" element={<AgentShell />}>
          <Route index element={<Deliveries />} />
          <Route path=":id" element={<DeliveryDetail />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to={user ? home(user.role) : '/login'} replace />} />
    </Routes>
  );
}
