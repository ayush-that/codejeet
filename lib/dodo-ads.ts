import DodoPayments from "dodopayments";
import type { Pool } from "pg";
import type { AdOrderInput, AdPackageId } from "@/lib/advertising";
import {
  createAdOrder,
  getAdOrder,
  markAdOrderPaid,
  saveCheckoutSession,
  type AdOrder,
} from "@/lib/ads-repository";

const ORDER_KEY = "codejeet_ad_order";

const PRODUCT_ENV: Record<AdPackageId, string> = {
  "question-row": "DODO_PRODUCT_QUESTION_ROW",
  "top-bar": "DODO_PRODUCT_TOP_BAR",
  "corner-card": "DODO_PRODUCT_CORNER_CARD",
  "content-card": "DODO_PRODUCT_CONTENT_CARD",
  bundle: "DODO_PRODUCT_BUNDLE",
};

function productId(packageId: AdPackageId) {
  return process.env[PRODUCT_ENV[packageId]] || null;
}

function client() {
  const bearerToken = process.env.DODO_PAYMENTS_API_KEY;
  if (!bearerToken) return null;
  return new DodoPayments({
    bearerToken,
    webhookKey: process.env.DODO_PAYMENTS_WEBHOOK_KEY ?? null,
    environment: process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live_mode" : "test_mode",
    timeout: 10_000,
    maxRetries: 1,
  });
}

export async function startAdCheckout(pool: Pool, order: AdOrderInput, origin: string) {
  const api = client();
  const product = productId(order.packageId);
  if (!api || !product) return null;

  const id = crypto.randomUUID();
  await createAdOrder(pool, id, order);
  const session = await api.checkoutSessions.create({
    product_cart: [{ product_id: product, quantity: 1 }],
    customer: { email: order.email, name: order.advertiser },
    billing_currency: "USD",
    metadata: { [ORDER_KEY]: id },
    feature_flags: { allow_currency_selection: false, allow_discount_code: false },
    return_url: `${origin}/advertise/success?order=${id}`,
    cancel_url: `${origin}/advertise`,
  });
  if (!session.checkout_url) throw new Error("Dodo returned no checkout URL");
  await saveCheckoutSession(pool, id, session.session_id);
  return session.checkout_url;
}

// Books the order only when Dodo itself reports this exact checkout as paid for
// the product the order was priced at. Returns false when the payment does not
// belong to an ad order, so unrelated Dodo events can be acknowledged.
async function settle(pool: Pool, api: DodoPayments, paymentId: string) {
  const payment = await api.payments.retrieve(paymentId);
  const orderId = payment.metadata?.[ORDER_KEY];
  if (typeof orderId !== "string") return false;

  const order = await getAdOrder(pool, orderId);
  const cart = payment.product_cart ?? [];
  if (
    !order ||
    payment.status !== "succeeded" ||
    !order.checkoutSessionId ||
    payment.checkout_session_id !== order.checkoutSessionId ||
    cart.length !== 1 ||
    cart[0].product_id !== productId(order.packageId) ||
    cart[0].quantity !== 1
  ) {
    return false;
  }
  await markAdOrderPaid(pool, order.id, payment.payment_id);
  return true;
}

export async function handleDodoWebhook(pool: Pool, body: string, headers: Headers) {
  const api = client();
  if (!api || !process.env.DODO_PAYMENTS_WEBHOOK_KEY) return 503;

  let event;
  try {
    event = api.webhooks.unwrap(body, {
      headers: {
        "webhook-id": headers.get("webhook-id") ?? "",
        "webhook-signature": headers.get("webhook-signature") ?? "",
        "webhook-timestamp": headers.get("webhook-timestamp") ?? "",
      },
    });
  } catch {
    return 401;
  }
  if (event.type !== "payment.succeeded") return 200;
  await settle(pool, api, event.data.payment_id);
  return 200;
}

// The return page confirms the payment itself, so an ad still goes live when a
// webhook is late or missing.
export async function refreshAdOrder(pool: Pool, id: string): Promise<AdOrder | null> {
  const order = await getAdOrder(pool, id);
  const api = client();
  if (!order || order.paidAt || !order.checkoutSessionId || !api) return order;

  const session = await api.checkoutSessions.retrieve(order.checkoutSessionId);
  if (session.payment_id && session.payment_status === "succeeded") {
    await settle(pool, api, session.payment_id);
  }
  return getAdOrder(pool, id);
}
