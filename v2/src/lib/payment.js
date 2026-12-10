import { paymentApi } from '../api/services.js';
import { USE_MOCK } from '../api/http.js';

/**
 * Online payment hook. Flow:
 *   1. POST /orders            -> order (paymentStatus PENDING)
 *   2. POST /payments/create   -> gateway order details from YOUR backend
 *   3. open Razorpay Checkout here (openRazorpay below)
 *   4. POST /payments/verify   -> backend verifies the Razorpay signature and marks the order PAID
 * Never collect or send raw card details from this app; the gateway's hosted checkout handles that.
 */
const loadScript = (src) => new Promise((resolve, reject) => {
  if (document.querySelector(`script[src="${src}"]`) && window.Razorpay) return resolve();
  const el = document.createElement('script');
  el.src = src; el.async = true; el.onload = resolve; el.onerror = () => reject(new Error('Could not load the payment window. Check your internet connection.'));
  document.body.appendChild(el);
});

/** Opens Razorpay Checkout for an order created by POST /payments/create and resolves with the payment proof. */
async function openRazorpay(intent, order) {
  await loadScript('https://checkout.razorpay.com/v1/checkout.js');
  const key = intent.key || import.meta.env.VITE_RAZORPAY_KEY_ID;
  if (!key) throw new Error('Razorpay key is missing. Set VITE_RAZORPAY_KEY_ID or return `key` from /payments/create.');
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key,
      order_id: intent.gatewayOrderId,
      amount: Math.round(intent.amount * 100), // rupees -> paise
      currency: intent.currency || 'INR',
      name: 'IndSupply',
      description: `Order ${order.number}`,
      prefill: { name: order.address?.name, contact: order.address?.mobile },
      notes: { orderId: order.id, orderNumber: order.number },
      theme: { color: '#f9a401' },
      handler: (r) => resolve({ gatewayPaymentId: r.razorpay_payment_id, gatewayOrderId: r.razorpay_order_id, signature: r.razorpay_signature }),
      modal: { ondismiss: () => reject(new Error('Payment cancelled.')) },
    });
    rzp.on('payment.failed', (r) => reject(new Error(r.error?.description || 'Payment failed. Please try again.')));
    rzp.open();
  });
}

export async function payForOrder(order) {
  const intent = await paymentApi.create(order.id);
  const result = USE_MOCK ? { gatewayPaymentId: `mock_pay_${Date.now()}` } : await openRazorpay(intent, order);
  return paymentApi.verify({ orderId: order.id, ...result });
}
