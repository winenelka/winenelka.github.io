// --------------------------------------------------------------------------
// reveal-contact
//
// Gives a signed-in client the provider's phone and WhatsApp number, and
// records the lead in the same step. Under the provider-pays model this is
// deliberately FREE for clients: client demand is the thing a provider is
// subscribing to, so putting a paywall here would starve the product.
//
// What it does guard against is scraping. private_contacts is never readable
// from the browser; it is only ever reachable through this function, which
// requires a session, enforces per-user and per-IP limits, and writes an
// audit record for every reveal.
// --------------------------------------------------------------------------
import { json, preflight } from "../_shared/cors.ts";
import { adminClient, clientIp, rateLimit, requireUser } from "../_shared/supabase.ts";

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return json(req, { error: "method_not_allowed" }, 405);

  try {
    const { user } = await requireUser(req);
    if (!user) {
      return json(req, { error: "auth_required", message_ar: "سجّل الدخول باش تشوف رقم الهاتف", message_fr: "Connectez-vous pour voir le numero" }, 401);
    }

    const body = await req.json().catch(() => ({}));
    const providerId = String(body.provider_id ?? "").trim();
    const serviceId = body.service_id ? String(body.service_id) : null;
    const channel = ["call", "whatsapp", "form", "request"].includes(String(body.channel))
      ? String(body.channel) : "form";
    const message = body.message ? String(body.message).slice(0, 1000) : null;

    if (!providerId) return json(req, { error: "provider_id_required" }, 400);
    if (providerId === user.id) return json(req, { error: "self_reveal" }, 400);

    const admin = adminClient();
    const ip = clientIp(req);

    // 30 reveals per account per day, 60 per IP per day. Enough for a real
    // client shopping around, useless for a scraper.
    const okUser = await rateLimit(admin, `reveal:u:${user.id}`, 30, 86400);
    const okIp = await rateLimit(admin, `reveal:ip:${ip}`, 60, 86400);
    if (!okUser || !okIp) {
      return json(req, {
        error: "rate_limited",
        message_ar: "وصلت للحد اليومي. عاود جرّب غدوة.",
        message_fr: "Limite quotidienne atteinte. Reessayez demain.",
      }, 429);
    }

    const { data: provider } = await admin
      .from("profiles")
      .select("id, display_name, role, is_blocked")
      .eq("id", providerId)
      .maybeSingle();

    if (!provider || provider.role !== "provider" || provider.is_blocked) {
      return json(req, { error: "provider_not_found" }, 404);
    }

    // Record the lead first: the provider must learn about every client who
    // asked for their number, which is what they are paying for.
    const { data: leadId, error: leadError } = await admin.rpc("create_lead", {
      p_provider: providerId,
      p_service: serviceId,
      p_channel: channel,
      p_message: message,
      p_client_phone: null,
    });

    // A duplicate or rate-limited lead is not a reason to withhold the
    // number from a client who already contacted this provider today.
    const leadBlocked = leadError && !/DUPLICATE_LEAD|RATE_LIMIT/.test(leadError.message);
    if (leadBlocked) {
      return json(req, { error: "lead_failed", detail: leadError.message }, 400);
    }

    const { data: contact } = await admin
      .from("private_contacts")
      .select("phone, whatsapp")
      .eq("user_id", providerId)
      .maybeSingle();

    if (!contact?.phone && !contact?.whatsapp) {
      return json(req, {
        error: "no_contact_on_file",
        message_ar: "هذا المهني ما زال ما أضافش رقم اتصال.",
        message_fr: "Ce professionnel n a pas encore ajoute de numero.",
      }, 404);
    }

    await admin.from("audit_log").insert({
      user_id: user.id,
      action: "reveal_contact",
      table_name: "private_contacts",
      record_id: providerId,
      metadata: { channel, lead_id: leadId ?? null, service_id: serviceId },
      ip_address: ip,
      user_agent: req.headers.get("user-agent"),
    });

    return json(req, {
      phone: contact.phone,
      whatsapp: contact.whatsapp ?? contact.phone,
      lead_id: leadId ?? null,
      revealed_at: new Date().toISOString(),
    });
  } catch (e) {
    console.error("reveal-contact failed", e);
    return json(req, { error: "reveal_failed" }, 500);
  }
});
