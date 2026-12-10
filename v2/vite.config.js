import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

// The staff portal (admin + delivery agents) is a second page, staff.html, so it ships as its own bundle and
// never links to the storefront. /staff and /staff/* open it (dev + preview). In production add the same rewrite
// on your host (see STAFF_PORTAL.md), or serve it from its own subdomain.
const staffEntry = () => {
  const rewrite = (req, _res, next) => { if (req.method === 'GET' && /^\/staff(\/|\?|$)/.test(req.url || '')) req.url = '/staff.html'; next(); };
  return { name: 'staff-entry', configureServer(s) { s.middlewares.use(rewrite); }, configurePreviewServer(s) { s.middlewares.use(rewrite); } };
};

// In dev, requests to /api are proxied to your backend (VITE_PROXY_TARGET), so no CORS setup is needed locally.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), tailwindcss(), staffEntry()],
    build: { rollupOptions: { input: { main: fileURLToPath(new URL('./index.html', import.meta.url)), staff: fileURLToPath(new URL('./staff.html', import.meta.url)) } } },
    test: { environment: 'jsdom', globals: true, setupFiles: ['./tests/setup.js'], css: false },
    server: {
      port: 5173,
      proxy: { '/api': { target: env.VITE_PROXY_TARGET || 'http://localhost:8080', changeOrigin: true } },
    },
  };
});
