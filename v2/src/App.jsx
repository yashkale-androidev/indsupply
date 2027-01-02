import { Link, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { RequireAuth } from './components/Guards.jsx';
import { Button, EmptyState } from './components/ui.jsx';
import Home from './pages/Home.jsx';
import Categories from './pages/Categories.jsx';
import ProductList from './pages/ProductList.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import OrderConfirmation from './pages/OrderConfirmation.jsx';
import Orders from './pages/Orders.jsx';
import OrderDetail from './pages/OrderDetail.jsx';
import Profile from './pages/Profile.jsx';
import Auth from './pages/Auth.jsx';
import LiveAuth from './pages/LiveAuth.jsx';
import AccountSecurity from './pages/AccountSecurity.jsx';
import VerifyEmail from './pages/VerifyEmail.jsx';
import { USE_MOCK } from './api/http.js';
import Contact from './pages/Contact.jsx';
import Info from './pages/Info.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AdminProducts from './pages/admin/AdminProducts.jsx';
import AdminCategories from './pages/admin/AdminCategories.jsx';
import AdminOrders from './pages/admin/AdminOrders.jsx';
import AdminCustomers from './pages/admin/AdminCustomers.jsx';

const NotFound = () => (
  <EmptyState art="box" title="Page not found" text="The page you are looking for does not exist or has moved." action={<Button as={Link} to="/">Go to home</Button>} />
);

function PendingCommerce(){return <EmptyState title="Coming soon" text="This feature will be enabled after its backend APIs are connected." action={<Button as={Link} to="/products">Browse products</Button>}/>;}

function StaffRedirect(){return <div className="mx-auto max-w-md p-8"><h1 className="font-display text-xl font-bold">Staff portal</h1><p className="my-4 text-sm">Admin, supplier and delivery accounts sign in separately.</p><Button as="a" href={import.meta.env.VITE_STAFF_PORTAL_URL || "/staff/login"}>Go to staff login</Button></div>;}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="categories" element={<Categories />} />
        <Route path="products" element={<ProductList />} />
        <Route path="category/:slug" element={<ProductList />} />
        <Route path="search" element={<ProductList />} />
        <Route path="products/:id" element={<ProductDetail />} />
        <Route path="login" element={USE_MOCK ? <Auth/> : <LiveAuth/>} />
        <Route path="verify-email" element={<VerifyEmail/>} />
        <Route path="contact" element={<Contact />} />
        <Route path="info/:slug" element={<Info />} />
        <Route path="admin/login" element={USE_MOCK?<Auth admin/>:<StaffRedirect/>} />
        <Route path="cart" element={<Cart/>} />
        <Route element={<RequireAuth />}>
          <Route path="checkout" element={<Checkout/>} />
          <Route path="order-confirmation/:id" element={USE_MOCK?<OrderConfirmation/>:<PendingCommerce/>} />
          <Route path="account/orders" element={USE_MOCK?<Orders/>:<AccountSecurity section="orders"/>} />
          <Route path="account/orders/:id" element={USE_MOCK?<OrderDetail/>:<PendingCommerce/>} />
          <Route path="account/profile" element={USE_MOCK?<Profile/>:<AccountSecurity section="profile"/>} />
          {!USE_MOCK && ['business','addresses','quotations','wishlist'].map(section=><Route key={section} path={'account/'+section} element={<AccountSecurity section={section}/>}/>)}
          <Route path="account/security" element={USE_MOCK?<Profile/>:<AccountSecurity/>} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
      {USE_MOCK && <Route element={<RequireAuth role="ADMIN" />}>
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="customers" element={<AdminCustomers />} />
        </Route>
      </Route>}
    </Routes>
  );
}
