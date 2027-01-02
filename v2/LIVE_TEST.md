# IndSupply — live frontend integration checkpoint

This is an updated copy of the supplied v2 frontend. No Django files, database credentials, or actual server records were edited. Existing React layout and separate staff entry have been retained. The old mock demo can still be run explicitly.

## Apply to your project on Windows
1. Stop the Vite dev server. Back up your existing v2 folder or inspect the changes in Git before replacing anything.
2. Extract the ZIP in the repository root (the archive contains a v2 folder). Replace matching frontend files only. No .env, node_modules, dist, backend folder or private credentials are included.
3. Inside v2, set these values in .env (remove conflicting values; preserve other settings as needed):
   VITE_USE_MOCK=false
   VITE_LIVE_CATALOG=true
   VITE_API_BASE_URL=/api
   VITE_PROXY_TARGET=http://127.0.0.1:8000
   VITE_STAFF_BASE=/staff
4. In backend, stay on feature/product-image-management or a branch containing both auth-session and image changes. Verify manage.py check and showmigrations core first. Run:
   .\.venv\Scripts\python.exe manage.py runserver
5. In a second PowerShell terminal, cd into v2. Run:
   npm ci
   npm run dev -- --port 5175 --strictPort
6. Open http://localhost:5175/login and http://localhost:5175/staff/login. Backend FRONTEND_URL should match http://localhost:5175 for local email links. Staff production domain can use VITE_STAFF_BASE=/ and requires the hosting rewrite for staff.html.

## Smoke test in a development DB only
- Register a new test customer using valid test details and a mobile number you control. Enter the console OTP in development. Verify activation then log in separately.
- Test mobile + password, optional verified email + password, and OTP login. Test wrong OTP/password and expired/resend states.
- Account > Security: request email verification, open the email link from the development console; verify and refresh account status. Test password recovery, logout, and logout-all.
- In the staff portal: use an existing eligible ADMIN username and password. Supplier/agent logins use the same portal and are shown role-specific placeholders, not admin controls.
- Add a temporary product: name, unique SKU, category, base price, MOQ, optional brand/supplier, description, etc. After product save the image modal opens. Upload a small valid PNG/JPG/WebP (up to 5 MB). If storage is not configured, product creation still succeeds and image errors appear separately; retry the image operation rather than creating another product.
- Test primary image, replace, delete, alt text and ordering. Check product cards/detail gallery on storefront. Category images and brand logos have separate upload buttons in staff catalog.
- Only delete test records that you personally created. Do not test against production data.
- In browser DevTools -> Network confirm calls go to /api/auth/* and /api/products/* with trailing slashes; never share JWT, password, OTP, Cloudinary secret or entire sensitive network response.

## API assumptions to check against your installed backend
The adapter uses the API names/payloads supplied in the conversation: registration uses accept_terms; OTP request/verify use registration_token or mobile_number/challenge_id; password reset confirm uses reset_token, new_password and confirm_password. Product updates use PATCH; product/list responses may be bare arrays or results/items/products objects. Image uploads use multipart with repeated images (single replacement uses image). The actual serializers and live API are authoritative. If a field differs, report the validation field name only. To see exact fields without secrets, run:
   .\.venv\Scripts\python.exe manage.py shell -c "from core.serializers import PasswordResetConfirmSerializer; print(list(PasswordResetConfirmSerializer().fields))"

## Remaining launch blockers
- Actual backend smoke test has not been run from this workspace because the running Django/Neon instance is on your Windows machine.
- Cloudinary credentials and live upload must be verified. SMS and email delivery are still development-only until their real providers are configured.
- Google sign-in is disabled until its backend exists.
- Supplier & agent business dashboards and ownership permissions, cart/checkout, stock, orders/payments, business/GST/profile editing and delivery APIs are not connected. The live frontend deliberately does not simulate successful purchases or dashboard financial data.
- JWTs are stored in separate customer/staff sessionStorage records (persist on reload within a browser tab, not a shared persistent login across all tabs). Moving refresh credentials to HttpOnly cookies is a future server-side improvement. Real authentication and authorization remain enforced by Django.
- Existing local backend PRs still need review/merge according to repository rules.

## Frontend verification
- npm run build: passed.
- npm test: 54 existing mock regression tests passed (the incoming corrupted test import was repaired).
- npm run test:live: 10 new frontend API-contract and interaction tests passed against a stubbed fetch transport. These are not tests of the real Django implementation or Cloudinary.
