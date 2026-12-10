# Staff portal: Admin + Delivery agent

A separate app (`staff.html`) in the same project. The storefront files are untouched. Both talk to **the same database** (today the mock in localStorage, later Firebase).

| | URL (dev) | Who |
|---|---|---|
| Store | `http://localhost:5173/` | Customers only |
| Staff login | `http://localhost:5173/staff` | Admin or Delivery agent (chosen on the login page) |

Demo logins (mock mode): Admin `admin@indsupply.in / admin123` · Agent `9011111111 / agent123` (also `9022222222`).
Staff and customer sessions are stored under different keys, so both can be logged in in one browser. The staff UI has no link to the store, and the store has no link to the staff portal.

## Order and payment flow

```
Customer places order ──► PLACED ──(admin: Confirm)──► CONFIRMED ──(Mark packed)──► PACKED
        ──(admin: Dispatch + choose agent)──► OUT_FOR_DELIVERY ──(agent or admin: Delivered)──► DELIVERED
```
- **Online (Razorpay):** customer pays at checkout; the backend verifies the signature and the order turns **Paid automatically**. The agent sees "Already paid online, do not collect". Delivery is blocked while an online order is still unpaid.
- **Cash on delivery:** the agent taps Delivered → **"Cash received · Mark delivered"** (order turns Paid, cash is recorded against the agent) or "Delivered, payment still pending" (record it later from the order).
- **Cash hand-over:** Payments → *Cash from agents* lists cash each agent holds. Admin taps "Received ₹X" when the agent hands it over. Cash the admin collects himself is settled automatically.
- Agent "Couldn't deliver" → order goes back to Packed (reason saved), admin can dispatch again.
- Admin can cancel until it is out for delivery (stock is added back; a paid online order is marked Refunded, **your backend must also call the Razorpay refund API**).

## Admin screens
Dashboard (new orders, ready to dispatch, on the road, money in/out, 14-day chart, low stock) · Orders (status tabs, search, one-tap next step, detail page) · Products (inline **price** and **stock** edit, add/edit, **photo upload**, hide/show) · Categories · Delivery agents (create login, deactivate, cash held) · Payments · Customers.
Delivery agent screens: My deliveries (to deliver / completed, cash to collect, cash in hand), delivery detail with Call, Navigate (Google Maps), items, big collect/paid banner.

## Razorpay setup
Frontend is done (`src/lib/payment.js`). You add only the keys:
1. Razorpay Dashboard → Settings → API Keys → generate **Test** keys (`rzp_test_…`). Switch to Live after KYC.
2. Frontend `.env`: `VITE_RAZORPAY_KEY_ID=rzp_test_xxx` and `VITE_USE_MOCK=false` (or return `key` from `/payments/create`).
3. Backend only (never in the frontend): `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
4. Dashboard → Webhooks → URL `https://<your-api>/payments/webhook`, events `payment.captured`, `payment.failed`, `refund.processed`, with your webhook secret.

Backend reference (Python, `pip install razorpay`):
```python
import razorpay, hmac, hashlib, os
rz = razorpay.Client(auth=(os.environ["RAZORPAY_KEY_ID"], os.environ["RAZORPAY_KEY_SECRET"]))

# POST /payments/create  {orderId}
def create_payment(order):            # order = your saved order, total computed on the server
    r = rz.order.create({"amount": round(order["summary"]["total"] * 100), "currency": "INR",
                         "receipt": order["number"], "notes": {"orderId": order["id"]}})
    save(order["id"], razorpayOrderId=r["id"])
    return {"gatewayOrderId": r["id"], "amount": order["summary"]["total"], "currency": "INR",
            "key": os.environ["RAZORPAY_KEY_ID"]}

# POST /payments/verify  {orderId, gatewayPaymentId, gatewayOrderId, signature}
def verify_payment(order, b):
    rz.utility.verify_payment_signature({            # raises SignatureVerificationError if forged
        "razorpay_order_id": order["razorpayOrderId"],
        "razorpay_payment_id": b["gatewayPaymentId"], "razorpay_signature": b["signature"]})
    mark_paid(order["id"], transactionId=b["gatewayPaymentId"])

# POST /payments/webhook  (backup: marks Paid even if the customer closed the tab after paying)
def webhook(raw_body: bytes, signature: str):
    rz.utility.verify_webhook_signature(raw_body.decode(), signature, os.environ["RAZORPAY_WEBHOOK_SECRET"])
    # on event "payment.captured": look up the order by payload.payment.entity.order_id, then mark_paid(...)
```
Rules: amount in **paise**; always compute the amount on the server; mark Paid only after signature or webhook verification; make `mark_paid` idempotent.

## New backend endpoints (on top of the README contract)
All behind `Authorization: Bearer`. `ADMIN` = admin only, `STAFF` = admin or the assigned agent.

| Endpoint | Who | Purpose |
|---|---|---|
| `POST /staff/auth/login` `{role, identifier, password}` | public | role must match the account (`ADMIN`/`AGENT`); inactive agents get 403 |
| `GET /admin/overview` | ADMIN | dashboard numbers, `needsAction`, `lowStock`, 14-day series |
| `GET /admin/orders/:id` | ADMIN | order + customer |
| `POST /admin/orders/:id/step` `{status}` | ADMIN | `CONFIRMED`, `PACKED`, `CANCELLED` (only valid next step, else 409) |
| `POST /admin/orders/:id/dispatch` `{agentId}` | ADMIN | `PACKED` → `OUT_FOR_DELIVERY`, sets agent |
| `GET /delivery/orders?scope=active\|done` | STAFF | agent: own orders + `summary{active,deliveredToday,cashToCollect,cashInHand}` |
| `GET /delivery/orders/:id` | STAFF | agent only for own orders (else 404) |
| `POST /delivery/orders/:id/deliver` `{cashReceived}` | STAFF | needs `OUT_FOR_DELIVERY`; online unpaid → 409; COD + `cashReceived` → Paid + cash record |
| `POST /delivery/orders/:id/cash` | STAFF | record cash later (COD, pending) |
| `POST /delivery/orders/:id/fail` `{reason}` | STAFF | back to `PACKED`, agent cleared, attempt saved |
| `GET/POST /admin/agents`, `PUT/DELETE /admin/agents/:id` | ADMIN | agent accounts (delete refused if history → deactivate) |
| `GET /admin/cash`, `POST /admin/cash/settle` `{agentId}` | ADMIN | cash held by agents, mark handed over |
| `POST /admin/uploads` `{dataUrl}` → `{url}` | ADMIN | product photo (use Firebase Storage) |

Order gets new fields: `agentId, agentName, dispatchedAt, deliveredAt, cash{amount,by,byName,at,mode,settled,settledAt}, deliveryAttempts[]`; timeline entries get `by`.

## Firebase (Firestore) collections
Firestore has collections and documents (not tables). Create these:

| Collection | Doc id | Fields |
|---|---|---|
| `users` | Firebase Auth `uid` | `role` (`CUSTOMER`/`ADMIN`/`AGENT`), `name, company, mobile, email, gstin, gstLegalName, address{line1,city,state,pincode}, active, vehicle` (agents), `createdAt` |
| `categories` | slug | `name, description, art, sortOrder` |
| `products` | auto | `sku, name, brand, category(slug), unit, price, stock, description, imageUrl, imagePath, art, specs{}, active, createdAt, updatedAt` |
| `carts/{uid}/items` | productId | `qty, addedAt` |
| `orders` | auto | `number, userId, status, paymentMethod, paymentStatus, transactionId, razorpayOrderId, billingType, gstin, gstLegalName, deliveryType, items[{productId,name,sku,unit,price,qty,imageUrl}], address{}, summary{subtotal,gst,delivery,total}, timeline[{status,at,by}], agentId, agentName, dispatchedAt, deliveredAt, cash{…}, deliveryAttempts[], createdAt` |
| `payments` | auto | `orderId, mode(ONLINE/CASH), gateway, razorpayOrderId, razorpayPaymentId, amount, status, createdAt` (one row per attempt, written by the backend only) |
| `cashHandovers` | auto | `agentId, agentName, amount, orderIds[], receivedBy, at` |
| `counters` | `orders` | `seq` (increment in a transaction to make `IS-2026-000121`) |
| `supportTickets` | auto | `name, email, mobile, message, type, createdAt, status` |
| `settings` | `store` | `gstRate, freeDeliveryAbove, deliveryFee, businessName, gstin` |

**Composite indexes:** `orders(userId, createdAt desc)`, `orders(status, createdAt desc)`, `orders(agentId, status, deliveredAt desc)`, `orders(paymentMethod, paymentStatus)`, `products(category, active)`.
**Auth:** Firebase Auth. Store the role as a **custom claim** (`role`) set by the backend; agents sign in with mobile+password (use a synthetic email like `9011111111@staff.indsupply.in`, or phone auth).
**Storage:** `products/{productId}/{file}`, public read, admin-only write.
**Security rules (outline):** customers read/write only their own `users/{uid}` (not `role`), own cart, and read their own orders; everyone reads active `products`/`categories`; **all writes to `orders`, `products` stock, `payments`, `cashHandovers` go through your backend** (Admin SDK), because totals, stock and payment status must never be trusted from a browser. Agents read only orders where `agentId == auth.uid`.
**Backend must do atomically (transaction):** create order (validate price/stock, reduce stock, order number), cancel (restore stock), dispatch, deliver + cash, settle cash.

## Still to add later (common in e-commerce)
Customer SMS/WhatsApp on confirm/dispatch/deliver · delivery OTP or signature proof · invoice PDF from backend tax data · Razorpay refund on cancel · credit/ledger for regular B2B buyers · discounts/coupons · stock history and purchase entry · reports (sales by product, by day) · role for a second admin/staff · audit log.

## Hosting
- Same domain: add a rewrite so `/staff/**` serves `staff.html` (Firebase Hosting: `{"source":"/staff{,/**}","destination":"/staff.html"}` before the `**` → `/index.html` rule).
- Own subdomain (e.g. `staff.indsupply.in`): build with `VITE_STAFF_BASE=/`, create a second Hosting site and rewrite `**` → `/staff.html`.

## Not changed
No file in `src/pages`, `src/components` or `src/context` was edited. Edited data-layer files: `src/api/http.js` (separate token key), `src/api/mock.js` (agents, cash, staff routes, shared DB refresh), `src/lib/payment.js` (Razorpay checkout), `vite.config.js`, `.env.example`.
The old `/admin` pages still exist inside the storefront app (not linked for customers). To remove them, delete the 6 `admin/*` imports and the `<Route element={<RequireAuth role="ADMIN" />}>…</Route>` block in `src/App.jsx` and the admin-login route.
