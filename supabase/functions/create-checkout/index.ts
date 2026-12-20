// --------------------------------------------------------------------------
// create-checkout
// Starts a Konnect payment for one of the plans in public.plans and records a
// pending row in public.payments. The price is read from the database, never
// from the request body, so a tampered client cannot buy Pro for 1 millime.
// --------------------------------------------------------------------------
import { json, preflight } from "../_shared/cors.ts";
import { adminClient, clientIp, rateLimit, requireUser } from "../_shared/supabase.ts";
import { initPayment } from "../_shared/konnect.ts";

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return json(req, { error: "method_not_allowed" }, 405);

  try {
    const { user } = await requireUser(req);
    if (!user) return json(req, { error: "unauthorized" }, 401);

    const admin = adminClient();

    // 10 checkout attempts per user per hour, and 30 per IP, so a stolen
    // token cannot be used to hammer the gateway.
    const okUser = await rateLimit(admin, `checkout:u:${user.id}`, 10, 3600);
    const okIp = await rateLimit(admin, `checkout:ip:${clientIp(req)}`, 30, 3600);
    if (!okUser || !okIp) return json(req, { error: "rate_limited" }, 429);

    const body = await req.json().catch(() => ({}));
    const planCode = String(body.plan_code ?? "").trim();
    if (!planCode) return json(req, { error: "plan_code_required" }, 400);

    const { data: plan, error: planError } = await admin
      .from("plans")
      .select("code, name_ar, name_fr, price_tnd, is_active, is_addon")
      .eq("code", planCode)
      .maybeSingle();

    if (planError || !plan || !plan.is_active) {
      return json(req, { error: "plan_not_found" }, 404);
    }
    if (Number(plan.price_tnd) <= 0) {
      return json(req, { error: "plan_is_free" }, 400);
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("role, display_name, first_name, last_name")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.role !== "provider") {
      return json(req, { error: "provider_account_required" }, 403);
    }

    const { data: contact } = await admin
      .from("private_contacts").select("phone, email").eq("user_id", user.id).maybeSingle();

    const siteUrl = Deno.env.get("PUBLIC_SITE_URL") ?? "";
    const orderId = `${user.id}:${plan.code}:${Date.now()}`;

    const payment = await initPayment({
      amountTnd: Number(plan.price_tnd),
      orderId,
      description: `Win Nalqa - ${plan.name_fr} (${plan.code})`,
      firstName: profile.first_name ?? profile.display_name ?? "",
      lastName: profile.last_name ?? "",
      email: contact?.email ?? user.email ?? "",
      phoneNumber: contact?.phone ?? "",
      webhookUrl: `${Deno.env.get("SUPABASE_URL")}/functions/v1/konnect-webhook`,
      successUrl: `${siteUrl}/billing/success`,
      failUrl: `${siteUrl}/billing/failed`,
    });

    const { error: insertError } = await admin.from("payments").insert({
      user_id: user.id,
      plan_code: plan.code,
      amount_tnd: plan.price_tnd,
      gateway: "konnect",
      gateway_payment_ref: payment.paymentRef,
      status: "pending",
      gateway_payload: { order_id: orderId, pay_url: payment.payUrl },
    });
    if (insertError) {
      return json(req, { error: "could_not_record_payment", detail: insertError.message }, 500);
    }

    await admin.from("audit_log").insert({
      user_id: user.id,
      action: "checkout_started",
      table_name: "payments",
      metadata: { plan: plan.code, amount_tnd: plan.price_tnd, ref: payment.paymentRef },
      ip_address: clientIp(req),
      user_agent: req.headers.get("user-agent"),
    });

    return json(req, { pay_url: payment.payUrl, payment_ref: payment.paymentRef });
  } catch (e) {
    console.error("create-checkout failed", e);
    return json(req, { error: "checkout_failed", detail: String((e as Error).message) }, 500);
  }
});
