// --------------------------------------------------------------------------
// konnect-webhook
//
// Konnect calls this with ?payment_ref=... . That parameter is attacker
// controlled, so it is treated as a hint and nothing more: the payment is
// re-read from the Konnect API, the amount is compared against the plan
// price stored in our own database, and only then is the subscription
// activated by activate_subscription(), which is itself idempotent.
//
// Deploy with --no-verify-jwt (the gateway cannot send a Supabase JWT).
// --------------------------------------------------------------------------
import { adminClient } from "../_shared/supabase.ts";
import { verifyPayment } from "../_shared/konnect.ts";

function ok(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  const admin = adminClient();
  let ref = "";

  try {
    const url = new URL(req.url);
    ref = url.searchParams.get("payment_ref") ??
      url.searchParams.get("paymentRef") ?? "";

    if (!ref && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      ref = String(body.payment_ref ?? body.paymentRef ?? "");
    }
    if (!ref) return ok({ error: "payment_ref_missing" }, 400);

    // 1. Find our own pending record. An unknown reference is ignored.
    const { data: payment } = await admin
      .from("payments")
      .select("id, user_id, plan_code, amount_tnd, status")
      .eq("gateway_payment_ref", ref)
      .maybeSingle();

    if (!payment) {
      await admin.from("audit_log").insert({
        action: "webhook_unknown_ref", table_name: "payments",
        metadata: { ref }, ip_address: req.headers.get("x-forwarded-for"),
      });
      return ok({ ignored: true, reason: "unknown_reference" });
    }

    if (payment.status === "succeeded") {
      return ok({ ok: true, reason: "already_processed" });
    }

    // 2. Ask Konnect what actually happened.
    const verified = await verifyPayment(ref);

    if (!verified.completed) {
      await admin.from("payments").update({
        status: verified.status === "failed" ? "failed" : "pending",
        failure_reason: verified.status,
        gateway_payload: verified.raw as Record<string, unknown>,
        updated_at: new Date().toISOString(),
      }).eq("id", payment.id);
      return ok({ ok: false, reason: "not_completed", status: verified.status });
    }

    // 3. The amount must match the plan price we recorded. A short payment
    //    never activates anything.
    const expected = Number(payment.amount_tnd);
    if (Math.abs(verified.amountTnd - expected) > 0.001) {
      await admin.from("payments").update({
        status: "failed",
        failure_reason: `amount_mismatch expected=${expected} got=${verified.amountTnd}`,
        gateway_payload: verified.raw as Record<string, unknown>,
        updated_at: new Date().toISOString(),
      }).eq("id", payment.id);
      await admin.from("audit_log").insert({
        user_id: payment.user_id, action: "webhook_amount_mismatch",
        table_name: "payments", record_id: payment.id,
        metadata: { expected, received: verified.amountTnd, ref },
      });
      return ok({ ok: false, reason: "amount_mismatch" }, 400);
    }

    // 4. Activate. Only service_role may execute this function.
    const { data: result, error } = await admin.rpc("activate_subscription", {
      p_payment_ref: ref,
      p_gateway_payload: verified.raw,
      p_method: verified.method,
    });
    if (error) {
      console.error("activate_subscription failed", error);
      return ok({ ok: false, reason: "activation_failed", detail: error.message }, 500);
    }

    return ok(result ?? { ok: true });
  } catch (e) {
    console.error("konnect-webhook failed", e);
    // Return 500 so the gateway retries rather than marking it delivered.
    return ok({ ok: false, reason: "webhook_error", ref }, 500);
  }
});
