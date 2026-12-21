import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { Button, Field, Notice, Spinner } from '../../components/ui/index.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useUI } from '../../context/UIContext.jsx';
import { useReference } from '../../context/ReferenceContext.jsx';
import {
  fetchDelegations, fetchMyContact, saveMyContact, saveMyProfile, uploadImage,
} from '../../lib/api.js';
import { isValidTunisianPhone, normalizeTunisianPhone } from '../../lib/format.js';
import { compressImage, MAX_UPLOAD_BYTES } from '../../lib/imageCompress.js';
import { PROFESSIONS, OTHER } from '../../lib/professions.js';

const EMPTY = {
  display_name: '', headline_ar: '', headline_fr: '', bio_ar: '', bio_fr: '',
  wilaya_id: '', delegation_id: '', sector: '', experience_years: '',
  service_radius_km: 15, availability: 'available', avatar_url: '',
  age: '', height_cm: '', weight_kg: '',
};

export default function ProfileEditor() {
  const { t, locale } = useI18n();
  const { user, profile, refresh } = useAuth();
  const { notify } = useUI();
  const { wilayas } = useReference();

  const [form, setForm] = useState(EMPTY);
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [delegations, setDelegations] = useState([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!profile) return;
    setForm({
      ...EMPTY,
      ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, profile[k] ?? EMPTY[k]])),
    });
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    fetchMyContact(user.id).then((c) => {
      setPhone(c?.phone ?? '');
      setWhatsapp(c?.whatsapp ?? '');
    }).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!form.wilaya_id) { setDelegations([]); return; }
    fetchDelegations(Number(form.wilaya_id)).then((d) => setDelegations(d ?? [])).catch(() => setDelegations([]));
  }, [form.wilaya_id]);

  const profIndex = PROFESSIONS.findIndex(([ar, fr]) => ar === form.headline_ar || fr === form.headline_fr);
  const profValue = profIndex >= 0 ? String(profIndex) : (form.headline_ar || form.headline_fr ? OTHER : '');
  function setProfession(v) {
    if (v === OTHER) { setForm((f) => ({ ...f, headline_ar: '', headline_fr: '' })); return; }
    if (v === '') { setForm((f) => ({ ...f, headline_ar: '', headline_fr: '' })); return; }
    const [ar, fr] = PROFESSIONS[Number(v)];
    setForm((f) => ({ ...f, headline_ar: ar, headline_fr: fr }));
  }

  function set(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  async function onAvatar(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES * 2) { notify(t('error.generic'), 'error'); return; }
    setUploading(true);
    try {
      const compressed = await compressImage(file, { maxSize: 600, quality: 0.85 });
      const { url } = await uploadImage('avatars', user.id, compressed);
      set('avatar_url', url);
      notify(t('profile.form.saved'), 'success');
    } catch { notify(t('error.generic'), 'error'); }
    finally { setUploading(false); }
  }

  async function submit(e) {
    e.preventDefault();
    const next = {};
    if (!form.display_name.trim()) next.display_name = t('profile.form.required');
    if (!(form.headline_ar || form.headline_fr)) next.headline_ar = t('profile.form.required');
    if (!form.wilaya_id) next.wilaya_id = t('profile.form.required');
    if (!isValidTunisianPhone(phone)) next.phone = t('profile.form.invalidPhone');
    if (whatsapp && !isValidTunisianPhone(whatsapp)) next.whatsapp = t('profile.form.invalidPhone');
    setErrors(next);
    if (Object.keys(next).length) { notify(t('profile.form.required'), 'error'); return; }

    setBusy(true);
    try {
      await saveMyContact(user.id, {
        phone: normalizeTunisianPhone(phone),
        whatsapp: whatsapp ? normalizeTunisianPhone(whatsapp) : normalizeTunisianPhone(phone),
        email: user.email,
      });
      await saveMyProfile(user.id, {
        ...form,
        wilaya_id: Number(form.wilaya_id),
        delegation_id: form.delegation_id ? Number(form.delegation_id) : null,
        experience_years: form.experience_years === '' ? null : Number(form.experience_years),
        age: form.age === '' || form.age == null ? null : Number(form.age),
        height_cm: form.height_cm === '' || form.height_cm == null ? null : Number(form.height_cm),
        weight_kg: form.weight_kg === '' || form.weight_kg == null ? null : Number(form.weight_kg),
        service_radius_km: Number(form.service_radius_km) || 15,
        // Completing the profile is what makes it appear in search results.
        onboarding_completed: true,
        accepted_terms_at: profile?.accepted_terms_at ?? new Date().toISOString(),
      });
      await refresh();
      notify(t('profile.form.saved'), 'success');
    } catch (err) {
      notify(err.message || t('error.generic'), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (!profile) return <Spinner size={22} />;

  return (
    <form className="form-card" onSubmit={submit}>
      <h2 className="section-title">{t('profile.form.title')}</h2>

      <div className="avatar-upload">
        {form.avatar_url ? <img src={form.avatar_url} alt="" width="72" height="72" /> : <span className="avatar-placeholder" />}
        <label className="btn btn-outline btn-sm">
          {uploading ? t('action.saving') : t('action.edit')}
          <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onAvatar} />
        </label>
      </div>

      <Field label={t('profile.form.displayName')} error={errors.display_name}>
        <input value={form.display_name} onChange={(e) => set('display_name', e.target.value)} required />
      </Field>

      <div className="form-grid">
        <Field label={`${t('profile.form.headline')} (AR)`} error={errors.headline_ar}>
          <select value={profValue} onChange={(e) => setProfession(e.target.value)}>
            <option value="">—</option>
            {PROFESSIONS.map(([ar], i) => <option key={ar} value={i}>{ar}</option>)}
            <option value={OTHER}>{t('profile.form.other')}</option>
          </select>
          {profValue === OTHER ? (
            <input value={form.headline_ar} onChange={(e) => set('headline_ar', e.target.value)}
              placeholder={t('profile.form.headlinePlaceholder')} style={{ marginTop: 8 }} />
          ) : null}
        </Field>
        <Field label={`${t('profile.form.headline')} (FR)`}>
          <select value={profValue} onChange={(e) => setProfession(e.target.value)} dir="ltr">
            <option value="">—</option>
            {PROFESSIONS.map(([, fr], i) => <option key={fr} value={i}>{fr}</option>)}
            <option value={OTHER}>{t('profile.form.other')}</option>
          </select>
          {profValue === OTHER ? (
            <input value={form.headline_fr} onChange={(e) => set('headline_fr', e.target.value)}
              placeholder="Plombier professionnel" dir="ltr" style={{ marginTop: 8 }} />
          ) : null}
        </Field>
        <Field label={t('profile.form.wilaya')} error={errors.wilaya_id}>
          <select value={form.wilaya_id} onChange={(e) => { set('wilaya_id', e.target.value); set('delegation_id', ''); }} required>
            <option value="">—</option>
            {wilayas.map((w) => (
              <option key={w.id} value={w.id}>{locale === 'fr' ? w.name_fr : w.name_ar}</option>
            ))}
          </select>
        </Field>
        <Field label={t('profile.form.delegation')}>
          <select value={form.delegation_id} onChange={(e) => set('delegation_id', e.target.value)} disabled={!delegations.length}>
            <option value="">—</option>
            {delegations.map((d) => (
              <option key={d.id} value={d.id}>{locale === 'fr' ? d.name_fr : d.name_ar}</option>
            ))}
          </select>
        </Field>
        <Field label={t('profile.form.sector')}>
          <input value={form.sector ?? ''} onChange={(e) => set('sector', e.target.value)} />
        </Field>
        <Field label={t('profile.form.experience')}>
          <input type="number" min="0" max="70" inputMode="numeric"
            value={form.experience_years ?? ''} onChange={(e) => set('experience_years', e.target.value)} />
        </Field>
        <Field label={t('profile.form.age')}>
          <input type="number" min="16" max="100" inputMode="numeric"
            value={form.age ?? ''} onChange={(e) => set('age', e.target.value)} />
        </Field>
        <Field label={t('profile.form.height')}>
          <input type="number" min="100" max="250" inputMode="numeric"
            value={form.height_cm ?? ''} onChange={(e) => set('height_cm', e.target.value)} />
        </Field>
        <Field label={t('profile.form.weight')}>
          <input type="number" min="30" max="300" inputMode="numeric"
            value={form.weight_kg ?? ''} onChange={(e) => set('weight_kg', e.target.value)} />
        </Field>
        <Field label={t('profile.form.radius')}>
          <input type="number" min="1" max="300" inputMode="numeric"
            value={form.service_radius_km} onChange={(e) => set('service_radius_km', e.target.value)} />
        </Field>
        <Field label={t('profile.form.availability')}>
          <select value={form.availability} onChange={(e) => set('availability', e.target.value)}>
            <option value="available">{t('provider.available')}</option>
            <option value="busy">{t('provider.busy')}</option>
            <option value="unavailable">{t('provider.unavailable')}</option>
          </select>
        </Field>
      </div>

      <Field label={`${t('profile.form.bio')} (AR)`}>
        <textarea rows="3" value={form.bio_ar ?? ''} onChange={(e) => set('bio_ar', e.target.value)}
          placeholder={t('profile.form.bioPlaceholder')} maxLength={1200} />
      </Field>
      <Field label={`${t('profile.form.bio')} (FR)`}>
        <textarea rows="3" value={form.bio_fr ?? ''} onChange={(e) => set('bio_fr', e.target.value)} dir="ltr" maxLength={1200} />
      </Field>

      <Notice tone="info" title={t('profile.form.phoneHint')} />

      <div className="form-grid">
        <Field label={t('profile.form.phone')} error={errors.phone}>
          <input type="tel" inputMode="tel" dir="ltr" value={phone}
            onChange={(e) => setPhone(e.target.value)} placeholder={t('profile.form.phonePlaceholder')} required />
        </Field>
        <Field label={t('profile.form.whatsapp')} error={errors.whatsapp}>
          <input type="tel" inputMode="tel" dir="ltr" value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)} placeholder={t('profile.form.phonePlaceholder')} />
        </Field>
      </div>

      <Button type="submit" loading={busy} icon={Save}>{t('action.save')}</Button>
    </form>
  );
}
