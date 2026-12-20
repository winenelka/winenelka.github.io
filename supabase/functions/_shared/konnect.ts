// --------------------------------------------------------------------------
// Konnect gateway client.
//
// Secrets (Supabase -> Edge Functions -> Secrets), never VITE_* :
//   KONNECT_API_KEY          x-api-key from your Konnect dashboard
//   KONNECT_WALLET_ID        receiverWalletId of your merchant wallet
//   KONNECT_ENV              "sandbox" | "production"
//   PUBLIC_SITE_URL          e.g. https://winenelka.tn
//
// Verify field names and the amount unit against the Konnect documentation
// for your account before going live; gateways do change these.
// Konnect expects the amount in millimes (1 TND = 1000 millimes).
// --------------------------------------------------------------------------

const BASE = Deno.env.get("KONNECT_ENV") === "production"
  ? "https://api.konnect.network/api/v2"
  : "https://api.preprod.konnect.network/api/v2";

export interface InitPaymentArgs {
  amountTnd: number;
  orderId: string;
  description: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string;
  webhookUrl: string;
  successUrl: string;
  failUrl: string;
}

export interface InitPaymentResult {
  payUrl: string;
  paymentRef: string;
}

function apiKey(): string {
  const key = Deno.env.get("KONNECT_API_KEY");
  if (!key) throw new Error("KONNECT_API_KEY is not configured");
  return key;
}

export async function initPayment(args: InitPaymentArgs): Promise<InitPaymentResult> {
  const body = {
    receiverWalletId: Deno.env.get("KONNECT_WALLET_ID"),
    token: "TND",
    amount: Math.round(args.amountTnd * 1000), // millimes
    type: "immediate",
    description: args.description,
    acceptedPaymentMethods: ["bank_card", "e-DINAR", "wallet", "flouci"],
    lifespan: 30, // minutes
    checkoutForm: false,
    addPaymentFeesToAmount: false,
    firstName: args.firstName ?? "",
    lastName: args.lastName ?? "",
    phoneNumber: args.phoneNumber ?? "",
    email: args.email ?? "",
    orderId: args.orderId,
    webhook: args.webhookUrl,
    silentWebhook: true,
    successUrl: args.successUrl,
    failUrl: args.failUrl,
    theme: "light",
  };

  const res = await fetch(`${BASE}/payments/init-payment`, {
    method: "POST",
    headers: { "x-api-key": apiKey(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const text = await res.text();
  if (!res.ok) throw new Error(`Konnect init-payment failed (${res.status}): ${text}`);

  const data = JSON.parse(text);
  if (!data.payUrl || !data.paymentRef) {
    throw new Error(`Konnect init-payment returned an unexpected body: ${text}`);
  }
  return { payUrl: data.payUrl, paymentRef: data.paymentRef };
}

export interface VerifiedPayment {
  completed: boolean;
  status: string;
  amountTnd: number;
  method: string | null;
  orderId: string | null;
  raw: unknown;
}

/**
 * Re-reads the payment from Konnect. This is the only statement about a
 * payment that may be trusted: webhook query parameters are attacker
 * controlled, so nothing is activated on their word.
 */
export async function verifyPayment(paymentRef: string): Promise<VerifiedPayment> {
  const res = await fetch(`${BASE}/payments/${encodeURIComponent(paymentRef)}`, {
    headers: { "x-api-key": apiKey() },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Konnect verify failed (${res.status}): ${text}`);

  const data = JSON.parse(text);
  const p = data.payment ?? data;
  const status = String(p.status ?? "").toLowerCase();
  const tx = Array.isArray(p.transactions) ? p.transactions[0] : null;

  return {
    completed: status === "completed",
    status,
    amountTnd: Number(p.amount ?? 0) / 1000,
    method: tx?.method ?? p.paymentDetails?.method ?? null,
    orderId: p.orderId ?? null,
    raw: data,
  };
}
