import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Loading,Card } from '../components/ui.jsx';
import AdminShell from './AdminShell.jsx';
import AgentShell from './AgentShell.jsx';
import { useStaff } from './state.jsx';
import Login from './pages/Login.jsx';
import { USE_MOCK } from '../api/http.js';
import LiveProducts from './pages/LiveProducts.jsx';
import LiveCatalogEditor from './pages/LiveCatalogEditor.jsx';
import { RoleHome } from './pages/LiveDashboard.jsx';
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

const Pending = () => <Card className="p-6"><h1 className="font-display text-xl font-bold">Module not connected yet</h1><p className="mt-2 text-sm text-muted">This feature will be enabled after its Django backend is implemented.</p></Card>;

const home = (role) => (role === 'AGENT' ? '/deliveries' : role === 'SUPPLIER' ? '/supplier' : '/');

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
          <Route index element={<Dashboard/>} />
          <Route path="orders" element={<Orders/>} />
          <Route path="orders/:id" element={USE_MOCK?<OrderDetail/>:<Pending/>} />
          <Route path="products" element={USE_MOCK?<Products/>:<LiveProducts/>} />
          <Route path="categories" element={USE_MOCK?<Categories/>:<LiveCatalogEditor key="category" kind="category"/>} />
          {!USE_MOCK && <Route path="brands" element={<LiveCatalogEditor key="brand" kind="brand"/>} />}
          <Route path="agents" element={<Agents/>} />
          <Route path="payments" element={<Payments/>} />
          <Route path="customers" element={<Customers/>} />
        </Route>
      </Route>
      <Route element={<RequireRole role="AGENT" />}>
        <Route path="deliveries" element={<AgentShell/>}>
          <Route index element={<Deliveries />} />
          <Route path=":id" element={USE_MOCK?<DeliveryDetail/>:<Pending/>} />
        </Route>
      </Route>
      {!USE_MOCK && <Route element={<RequireRole role="SUPPLIER"/>}><Route path="supplier/*" element={<RoleHome/>}/></Route>}
      <Route path="*" element={<Navigate to={user ? home(user.role) : '/login'} replace />} />
    </Routes>
  );
}
