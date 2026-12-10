import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { setTokenKey } from '../api/http.js';
import StaffApp from './StaffApp.jsx';
import { StaffProvider } from './state.jsx';
import '../index.css';

setTokenKey('indsupply_staff_token'); // staff and customer logins never share a session

// Same domain: "/staff". Own subdomain (staff.indsupply.in): set VITE_STAFF_BASE=/
const base = (import.meta.env.VITE_STAFF_BASE || '/staff').replace(/\/$/, '');

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={base || undefined}>
      <StaffProvider>
        <StaffApp />
      </StaffProvider>
    </BrowserRouter>
  </StrictMode>,
);
