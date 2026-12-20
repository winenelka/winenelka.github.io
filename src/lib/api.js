import { supabase, callFunction, isConfigured } from './supabase.js';

/** Every database call lives here, so RLS assumptions are reviewable in one
 *  file instead of scattered through the UI. */

function guard() {
  if (!isConfigured) {
    const e = new Error('SUPABASE_NOT_CONFIGURED');
    e.code = 'not_configured';
    throw e;
  }
}

function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

// ------------------------------------------------------------- reference
export async function fetchCategories() {
  guard();
  return unwrap(await supabase
    .from('categories')
    .select('id, slug, name_ar, name_fr, icon, keywords, is_regulated, sort_order')
    .eq('is_active', true)
    .order('sort_order'));
}

export async function fetchWilayas() {
  guard();
  return unwrap(await supabase
    .from('wilayas').select('id, code, name_ar, name_fr').order('id'));
}

export async function fetchDelegations(wilayaId) {
  guard();
  if (!wilayaId) return [];
  return unwrap(await supabase
    .from('delegations').select('id, name_ar, name_fr')
    .eq('wilaya_id', wilayaId).order('name_fr'));
}

export async function fetchPlans() {
  guard();
  return unwrap(await supabase
    .from('plans')
    .select('*')
    .eq('is_active', true)
    .order('sort_order'));
}

// ---------------------------------------------------------------- search
export async function searchProviders({
  query = '', categoryId = null, wilayaId = null, minRating = 0,
  availableOnly = false, verifiedOnly = false, limit = 24, offset = 0, ids = null,
} = {}) {
  guard();
  return unwrap(await supabase.rpc('search_providers', {
    p_query: query || null,
    p_category: categoryId,
    p_wilaya: wilayaId,
    p_min_rating: Number(minRating) || 0,
    p_available_only: availableOnly,
    p_verified_only: verifiedOnly,
    p_limit: limit,
    p_offset: offset,
    p_ids: ids,
  }));
}

/** Resolves a known set of provider ids (used by favourites). */
export async function fetchProvidersByIds(ids) {
  if (!ids?.length) return [];
  return searchProviders({ ids, limit: 60 });
}

export async function fetchProvider(slug) {
  guard();
  return unwrap(await supabase.rpc('get_provider', { p_slug: slug }));
}

export async function trackProfileView(providerId) {
  if (!isConfigured || !providerId) return;
  await supabase.rpc('increment_profile_views', { p_provider: providerId });
}

// ------------------------------------------------------------- my account
export async function fetchMyProfile(userId) {
  guard();
  return unwrap(await supabase
    .from('profiles').select('*').eq('id', userId).maybeSingle());
}

export async function fetchMyContact(userId) {
  guard();
  return unwrap(await supabase
    .from('private_contacts').select('phone, whatsapp, email')
    .eq('user_id', userId).maybeSingle());
}

/** Only the columns the database grants to end users. role, is_verified and
 *  the counters are deliberately absent — the server owns those. */
const EDITABLE_PROFILE_FIELDS = [
  'display_name', 'first_name', 'last_name', 'avatar_url',
  'headline_ar', 'headline_fr', 'bio_ar', 'bio_fr', 'locale',
  'wilaya_id', 'delegation_id', 'sector', 'latitude', 'longitude',
  'service_radius_km', 'experience_years', 'availability',
  'onboarding_completed', 'accepted_terms_at',
];

export async function saveMyProfile(userId, patch) {
  guard();
  const clean = {};
  for (const key of EDITABLE_PROFILE_FIELDS) {
    if (key in patch) clean[key] = patch[key] === '' ? null : patch[key];
  }
  return unwrap(await supabase
    .from('profiles').update(clean).eq('id', userId).select().single());
}

export async function saveMyContact(userId, { phone, whatsapp, email }) {
  guard();
  return unwrap(await supabase.from('private_contacts').upsert({
    user_id: userId,
    phone: phone || null,
    whatsapp: whatsapp || null,
    email: email || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' }).select().single());
}

// ------------------------------------------------------------- my services
export async function fetchMyServices(userId) {
  guard();
  return unwrap(await supabase
    .from('services')
    .select('*, categories(id, slug, name_ar, name_fr)')
    .eq('provider_id', userId)
    .order('created_at'));
}

export async function saveService(userId, service) {
  guard();
  const row = {
    provider_id: userId,
    category_id: service.category_id,
    title_ar: service.title_ar,
    title_fr: service.title_fr || null,
    description_ar: service.description_ar || null,
    description_fr: service.description_fr || null,
    tasks: service.tasks ?? [],
    price_from: service.price_from === '' ? null : service.price_from,
    price_to: service.price_to === '' ? null : service.price_to,
    price_unit: service.price_unit ?? 'quote',
    emergency_service: Boolean(service.emergency_service),
    is_active: service.is_active ?? true,
  };
  if (service.id) {
    return unwrap(await supabase
      .from('services').update(row).eq('id', service.id).select().single());
  }
  return unwrap(await supabase.from('services').insert(row).select().single());
}

export async function deleteService(id) {
  guard();
  return unwrap(await supabase.from('services').delete().eq('id', id));
}

// ------------------------------------------------------------------ plan
export async function fetchMyPlan() {
  guard();
  const rows = unwrap(await supabase.rpc('my_plan'));
  return Array.isArray(rows) ? rows[0] ?? null : rows;
}

// ----------------------------------------------------------------- leads
export async function fetchMyLeads({ asProvider = true, limit = 50 } = {}) {
  guard();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const column = asProvider ? 'provider_id' : 'client_id';
  return unwrap(await supabase
    .from('my_leads').select('*').eq(column, user.id)
    .order('created_at', { ascending: false }).limit(limit));
}

export async function unlockLead(leadId) {
  guard();
  const rows = unwrap(await supabase.rpc('unlock_lead', { p_lead: leadId }));
  return Array.isArray(rows) ? rows[0] ?? null : rows;
}

export async function setLeadStatus(leadId, status, note) {
  guard();
  return unwrap(await supabase.from('leads')
    .update({ status, ...(note !== undefined ? { provider_note: note } : {}) })
    .eq('id', leadId));
}

/** Reveals the provider's number and records the lead in one server call. */
export async function revealContact({ providerId, serviceId, channel, message }) {
  guard();
  return callFunction('reveal-contact', {
    provider_id: providerId,
    service_id: serviceId ?? null,
    channel: channel ?? 'form',
    message: message ?? null,
  });
}

export async function submitReview({ leadId, rating, comment, punctuality, priceFairness }) {
  guard();
  return unwrap(await supabase.rpc('submit_review', {
    p_lead: leadId,
    p_rating: rating,
    p_comment: comment ?? null,
    p_punctuality: punctuality ?? null,
    p_price_fairness: priceFairness ?? null,
  }));
}

// -------------------------------------------------------------- favorites
export async function fetchFavorites(userId) {
  guard();
  return unwrap(await supabase
    .from('favorites').select('provider_id').eq('user_id', userId)
    .not('provider_id', 'is', null));
}

export async function toggleFavorite(userId, providerId, isSaved) {
  guard();
  if (isSaved) {
    return unwrap(await supabase.from('favorites').delete()
      .eq('user_id', userId).eq('provider_id', providerId));
  }
  return unwrap(await supabase.from('favorites')
    .insert({ user_id: userId, provider_id: providerId }));
}

// ----------------------------------------------------------- job requests
export async function fetchJobRequests({ categoryId = null, wilayaId = null, limit = 30 } = {}) {
  guard();
  let q = supabase
    .from('job_requests')
    .select('*, categories(slug, name_ar, name_fr), wilayas(name_ar, name_fr)')
    .eq('status', 'open')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(limit);
  if (categoryId) q = q.eq('category_id', categoryId);
  if (wilayaId) q = q.eq('wilaya_id', wilayaId);
  return unwrap(await q);
}

export async function createJobRequest(userId, payload) {
  guard();
  return unwrap(await supabase.from('job_requests').insert({
    client_id: userId,
    category_id: payload.category_id || null,
    title: payload.title,
    description: payload.description,
    wilaya_id: payload.wilaya_id || null,
    delegation_id: payload.delegation_id || null,
    budget_tnd: payload.budget_tnd === '' ? null : payload.budget_tnd,
  }).select().single());
}

// ---------------------------------------------------------------- billing
export async function fetchMyPayments(userId) {
  guard();
  return unwrap(await supabase
    .from('payments')
    .select('id, plan_code, amount_tnd, status, method, paid_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(25));
}

export async function startCheckout(planCode) {
  guard();
  return callFunction('create-checkout', { plan_code: planCode });
}

// ------------------------------------------------------------ moderation
export async function reportProfile(userId, { providerId, reason, details }) {
  guard();
  return unwrap(await supabase.from('reports').insert({
    reporter_id: userId,
    reported_user_id: providerId,
    reason,
    details: details || null,
  }));
}

// ------------------------------------------------------------------ media
export async function uploadImage(bucket, userId, file) {
  guard();
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(bucket)
    .upload(path, file, { cacheControl: '31536000', upsert: false });
  if (error) throw error;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return { path, url: data.publicUrl };
}
