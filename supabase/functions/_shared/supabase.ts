import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

/** Client bound to the caller's JWT. Subject to RLS — use for reads. */
export function userClient(req: Request): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
      auth: { persistSession: false } },
  );
}

/** Service-role client. Bypasses RLS: never hand its results to a caller
 *  without checking who the caller is first. */
export function adminClient(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
}

export async function requireUser(req: Request) {
  const supabase = userClient(req);
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { user: null, supabase };
  return { user: data.user, supabase };
}

/** Fixed-window counter held in public.rate_limits. */
export async function rateLimit(
  admin: SupabaseClient,
  bucket: string,
  max: number,
  windowSeconds: number,
): Promise<boolean> {
  const now = new Date();
  const { data } = await admin.from("rate_limits").select("*").eq("bucket", bucket).maybeSingle();
  if (!data) {
    await admin.from("rate_limits").insert({ bucket, hits: 1, window_start: now.toISOString() });
    return true;
  }
  const started = new Date(data.window_start).getTime();
  if (now.getTime() - started > windowSeconds * 1000) {
    await admin.from("rate_limits")
      .update({ hits: 1, window_start: now.toISOString() }).eq("bucket", bucket);
    return true;
  }
  if (data.hits >= max) return false;
  await admin.from("rate_limits").update({ hits: data.hits + 1 }).eq("bucket", bucket);
  return true;
}

export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
}
