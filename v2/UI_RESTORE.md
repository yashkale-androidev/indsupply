# Complete restored frontend — recovery

This is the complete v2 frontend, including package.json, lockfile, Vite configuration, both HTML entry points, source, and tests. It includes the latest customer and staff UI restoration. Extract into the repository root (the directory containing backend), not inside v2. Back up any existing v2 first. No backend files, .env secrets, node_modules or build outputs are included.

From repository root:
  cd v2
  if (!(Test-Path .env)) { Copy-Item .env.example .env }
  npm ci
  npm run dev -- --port 5175 --strictPort

Keep Django running at 127.0.0.1:8000. Use http://localhost:5175/login for customer and http://localhost:5175/staff/login for staff. Select the assigned Admin, Supplier or Delivery Agent role. Pending business APIs show pending states rather than fake data. Actual backend and Cloudinary testing must be done locally. See LIVE_TEST.md for API integration notes. Previous verification: build passed, 54 mock tests and 12 stubbed client API-contract tests passed.
