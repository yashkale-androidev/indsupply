// Contract tests for the staff side of the mock backend (admin + delivery agents).
import { beforeEach, describe, expect, it } from 'vitest';
import { adminApi, authApi, cartApi, orderApi, paymentApi, productApi } from '../src/api/services.js';
import { staffApi, staffAuth } from '../src/staff/api.js';
import { tokenStore } from '../src/api/http.js';

const ADDRESS = { name: 'Rajesh', mobile: '9876543210', line1: 'Plot 12', city: 'Pune', pincode: '411018' };
const as = async (role, identifier, password) => { const r = await staffAuth.login({ role, identifier, password }); tokenStore.set(r.token); return r.user; };
const admin = () => as('ADMIN', 'admin@indsupply.in', 'admin123');
const agent = (n = 1) => as('AGENT', n === 1 ? '9011111111' : '9022222222', 'agent123');
const customer = async () => { const r = await authApi.login({ identifier: 'demo@indsupply.in', password: 'demo123' }); tokenStore.set(r.token); };
/** A customer places an order; returns it. */
const place = async (paymentMethod, qty = 5) => { await customer(); await cartApi.add('p-9', qty); return orderApi.create({ address: ADDRESS, paymentMethod }); };
/** Admin takes it all the way to "out for delivery" with agent 1. */
const dispatchIt = async (order) => {
  await admin(); const [a1] = (await staffApi.agents()).filter((a) => a.mobile === '9011111111');
  await staffApi.step(order.id, 'CONFIRMED'); await staffApi.step(order.id, 'PACKED');
  return staffApi.dispatch(order.id, a1.id);
};

describe('staff login', () => {
  it('only lets each account in through its own role', async () => {
    expect((await admin()).role).toBe('ADMIN');
    expect((await agent()).role).toBe('AGENT');
    await expect(staffAuth.login({ role: 'AGENT', identifier: 'admin@indsupply.in', password: 'admin123' })).rejects.toMatchObject({ status: 401 });
    await expect(staffAuth.login({ role: 'ADMIN', identifier: '9011111111', password: 'agent123' })).rejects.toMatchObject({ status: 401 });
    await expect(staffAuth.login({ role: 'ADMIN', identifier: 'demo@indsupply.in', password: 'demo123' })).rejects.toMatchObject({ status: 401 });
    await expect(staffAuth.login({ role: 'AGENT', identifier: '9011111111', password: 'wrong' })).rejects.toMatchObject({ status: 401 });
  });
  it('keeps delivery agents out of the customer login', async () => {
    await expect(authApi.login({ identifier: '9011111111', password: 'agent123' })).rejects.toMatchObject({ status: 401 });
    await expect(authApi.verifyOtp({ identifier: '9011111111', otp: '123456' })).rejects.toMatchObject({ status: 401 });
  });
  it('blocks a deactivated agent', async () => {
    await admin(); const [a] = await staffApi.agents();
    await staffApi.updateAgent(a.id, { ...a, active: false });
    await expect(staffAuth.login({ role: 'AGENT', identifier: a.mobile, password: 'agent123' })).rejects.toMatchObject({ status: 403 });
  });
  it('isolates what each role may call', async () => {
    await agent();
    await expect(staffApi.overview()).rejects.toMatchObject({ status: 403 });
    await expect(adminApi.products()).rejects.toMatchObject({ status: 403 });
    await customer();
    await expect(staffApi.deliveries('active')).rejects.toMatchObject({ status: 403 });
    await expect(staffApi.overview()).rejects.toMatchObject({ status: 403 });
  });
});

describe('order flow: cash on delivery', () => {
  it('goes confirm -> pack -> dispatch -> agent collects cash -> admin receives it', async () => {
    const order = await place('COD');
    await admin();
    await expect(staffApi.dispatch(order.id, 'u-agent1')).rejects.toMatchObject({ status: 409 }); // not packed yet
    await expect(staffApi.step(order.id, 'PACKED')).rejects.toMatchObject({ status: 409 });       // must confirm first
    const out = await dispatchIt(order);
    expect(out).toMatchObject({ status: 'OUT_FOR_DELIVERY', agentName: 'Sunil Pawar' });

    await agent(1);
    const mine = await staffApi.deliveries('active');
    expect(mine.items.map((o) => o.id)).toContain(order.id);
    expect(mine.summary.cashToCollect).toBeGreaterThan(0);
    const delivered = await staffApi.deliver(order.id, true);
    expect(delivered).toMatchObject({ status: 'DELIVERED', paymentStatus: 'PAID', cash: { byName: 'Sunil Pawar', settled: false } });
    const before = (await staffApi.deliveries('active')).summary.cashInHand;
    expect(before).toBeGreaterThanOrEqual(order.summary.total);

    await admin();
    const cash = await staffApi.cash();
    const row = cash.agents.find((a) => a.id === 'u-agent1');
    expect(row.orders.map((o) => o.id)).toContain(order.id);
    const rec = await staffApi.settleCash('u-agent1');
    expect(rec.amount).toBe(row.total);
    expect((await staffApi.cash()).agents.find((a) => a.id === 'u-agent1')).toBeUndefined();
    await expect(staffApi.settleCash('u-agent1')).rejects.toMatchObject({ status: 409 });
  });
  it('lets cash be recorded after a delivery with payment pending, by the agent', async () => {
    const order = await place('COD'); await dispatchIt(order);
    await agent(1);
    expect((await staffApi.deliver(order.id, false)).paymentStatus).toBe('PENDING');
    expect(await staffApi.receiveCash(order.id)).toMatchObject({ paymentStatus: 'PAID', transactionId: `CASH-${order.number}` });
    await expect(staffApi.receiveCash(order.id)).rejects.toMatchObject({ status: 409 });
  });
  it('marks cash the admin takes himself as already settled', async () => {
    const order = await place('COD'); await dispatchIt(order);
    expect((await staffApi.deliver(order.id, true)).cash).toMatchObject({ settled: true });
    expect((await staffApi.cash()).agents.flatMap((a) => a.orders).map((o) => o.id)).not.toContain(order.id);
  });
});

describe('order flow: online payment', () => {
  it('will not deliver until Razorpay payment has been verified, and then collects nothing', async () => {
    const order = await place('UPI_ONLINE'); await dispatchIt(order);
    await agent(1);
    await expect(staffApi.deliver(order.id, false)).rejects.toMatchObject({ status: 409, message: /online payment/i });
    await customer(); await paymentApi.verify({ orderId: order.id, gatewayPaymentId: 'pay_abc' });
    await agent(1);
    const done = await staffApi.deliver(order.id, true); // agent taps "cash received" by mistake: ignored for prepaid orders
    expect(done).toMatchObject({ status: 'DELIVERED', paymentStatus: 'PAID', transactionId: 'pay_abc', cash: null });
  });
});

describe('delivery agent rules', () => {
  it("cannot open or change another agent's order", async () => {
    const order = await place('COD'); await dispatchIt(order);
    await agent(2);
    await expect(staffApi.delivery(order.id)).rejects.toMatchObject({ status: 404 });
    await expect(staffApi.deliver(order.id, true)).rejects.toMatchObject({ status: 404 });
    expect((await staffApi.deliveries('active')).items.map((o) => o.id)).not.toContain(order.id);
  });
  it('can return an order that could not be delivered, which goes back to Packed', async () => {
    const order = await place('COD'); await dispatchIt(order);
    await agent(1);
    await expect(staffApi.failDelivery(order.id, ' ')).rejects.toMatchObject({ status: 422 });
    const back = await staffApi.failDelivery(order.id, 'Customer not available');
    expect(back).toMatchObject({ status: 'PACKED', agentId: null });
    expect(back.timeline.map((t) => t.status)).not.toContain('OUT_FOR_DELIVERY');
    expect(back.deliveryAttempts[0].reason).toBe('Customer not available');
    await admin();
    expect((await staffApi.dispatch(order.id, 'u-agent2')).agentName).toBe('Imran Shaikh');
  });
});

describe('admin order control', () => {
  it('cancels before dispatch, restores stock, and refuses once out for delivery', async () => {
    const order = await place('COD', 7);
    const afterOrder = (await productApi.get('p-9')).stock;
    await admin();
    const c = await staffApi.step(order.id, 'CANCELLED');
    expect(c.status).toBe('CANCELLED');
    expect((await productApi.get('p-9')).stock).toBe(afterOrder + 7);
    const o2 = await place('COD'); await dispatchIt(o2);
    await expect(staffApi.step(o2.id, 'CANCELLED')).rejects.toMatchObject({ status: 409 });
  });
  it('shows what needs action on the overview', async () => {
    await place('COD'); await admin();
    const ov = await staffApi.overview();
    expect(ov.newOrders).toBeGreaterThan(0);
    expect(ov.needsAction[0]).toMatchObject({ number: expect.any(String) });
    expect(ov.salesSeries).toHaveLength(14);
  });
  it('updates a price and stock, which the storefront sees immediately', async () => {
    await admin(); const p = (await adminApi.products()).find((x) => x.id === 'p-9');
    await adminApi.updateProduct(p.id, { ...p, price: 130, stock: 77 });
    await customer();
    expect(await productApi.get('p-9')).toMatchObject({ price: 130, stock: 77 });
  });
  it('stores an uploaded product photo and rejects other files', async () => {
    await admin();
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    const { url } = await staffApi.uploadImage(png);
    const p = await adminApi.createProduct({ name: 'Photo Bolt', sku: 'PH-1', category: 'fasteners', price: 5, stock: 10, imageUrl: url });
    expect(p.imageUrl).toBe(png);
    await expect(staffApi.uploadImage('data:text/html;base64,PGI+')).rejects.toMatchObject({ status: 422 });
  });
});

describe('agent management', () => {
  beforeEach(admin);
  it('validates, creates an agent who can then log in, and blocks duplicates', async () => {
    await expect(staffApi.createAgent({ name: '', mobile: '12', password: '1' })).rejects.toMatchObject({ status: 422, details: { name: expect.any(String), mobile: expect.any(String), password: expect.any(String) } });
    const a = await staffApi.createAgent({ name: 'New Rider', mobile: '9033333333', password: 'rider123', vehicle: 'MH 20 XY 9' });
    expect(a).toMatchObject({ role: 'AGENT', active: true });
    expect(a.password).toBeUndefined();
    await expect(staffApi.createAgent({ name: 'Dup', mobile: '9033333333', password: 'rider123' })).rejects.toMatchObject({ status: 422 });
    expect((await staffAuth.login({ role: 'AGENT', identifier: '9033333333', password: 'rider123' })).user.name).toBe('New Rider');
    await staffApi.deleteAgent(a.id);
  });
  it('refuses to delete an agent with delivery history', async () => {
    await expect(staffApi.deleteAgent('u-agent1')).rejects.toMatchObject({ status: 409 });
  });
});

describe('one shared database', () => {
  it('picks up changes made by another tab (storefront and staff portal run separately)', async () => {
    await customer(); await cartApi.add('p-9', 1); // any write saves the database
    expect((await productApi.get('p-9')).price).toBe(120);
    const db = JSON.parse(localStorage.getItem('indsupply_mock_db_v2'));
    db.products.find((p) => p.id === 'p-9').price = 150;
    localStorage.setItem('indsupply_mock_db_v2', JSON.stringify(db)); // what the other tab would have saved
    expect((await productApi.get('p-9')).price).toBe(150);
  });
});
