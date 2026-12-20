import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Save, Trash2, Wrench } from 'lucide-react';
import { Button, EmptyState, Field, Notice, Spinner } from '../../components/ui/index.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useUI } from '../../context/UIContext.jsx';
import { useReference } from '../../context/ReferenceContext.jsx';
import { deleteService, fetchMyServices, saveService } from '../../lib/api.js';
import { formatTnd } from '../../lib/format.js';

const PRICE_UNITS = ['visit', 'hour', 'day', 'm2', 'fixed', 'quote'];

function blank(categoryId) {
  return {
    id: null, category_id: categoryId ?? '', title_ar: '', title_fr: '',
    description_ar: '', description_fr: '', price_from: '', price_to: '',
    price_unit: 'visit', emergency_service: false, tasks: [],
  };
}

export default function ServicesEditor() {
  const { t, locale } = useI18n();
  const { user, plan } = useAuth();
  const { notify } = useUI();
  const { categories } = useReference();

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);

  const maxServices = plan?.max_services ?? 2;
  const atLimit = services.length >= maxServices;

  useEffect(() => {
    if (!user) return;
    fetchMyServices(user.id)
      .then((rows) => setServices(rows ?? []))
      .catch(() => setServices([]))
      .finally(() => setLoading(false));
  }, [user]);

  function startNew() {
    if (atLimit) { notify(t('services.limit', { n: maxServices }), 'error'); return; }
    setDraft(blank(categories[0]?.id));
  }

  async function save(e) {
    e.preventDefault();
    if (!draft.title_ar.trim() || !draft.category_id) {
      notify(t('profile.form.required'), 'error');
      return;
    }
    setBusy(true);
    try {
      const saved = await saveService(user.id, {
        ...draft,
        tasks: (draft.tasksText ?? '').split('\n').map((x) => x.trim()).filter(Boolean),
      });
      setServices((list) => {
        const without = list.filter((s) => s.id !== saved.id);
        return [...without, saved].sort((a, b) => a.created_at.localeCompare(b.created_at));
      });
      setDraft(null);
      notify(t('services.saved'), 'success');
    } catch (err) {
      notify(err.message || t('error.generic'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    try {
      await deleteService(id);
      setServices((list) => list.filter((s) => s.id !== id));
      notify(t('services.deleted'), 'success');
    } catch { notify(t('error.generic'), 'error'); }
  }

  if (loading) return <Spinner size={22} />;

  return (
    <>
      <div className="section-head">
        <div>
          <h2 className="section-title">{t('services.title')}</h2>
          <p className="muted">{t('services.sub')}</p>
        </div>
        <Button onClick={startNew} icon={Plus} size="sm" disabled={atLimit}>{t('services.add')}</Button>
      </div>

      {atLimit ? (
        <Notice tone="warn" title={t('services.limit', { n: maxServices })}>
          <div className="notice-action">
            <Link className="btn btn-primary btn-sm" to="/pricing">{t('action.upgrade')}</Link>
          </div>
        </Notice>
      ) : null}

      {draft ? (
        <form className="form-card" onSubmit={save}>
          <div className="form-grid">
            <Field label={t('services.category')}>
              <select value={draft.category_id} onChange={(e) => setDraft({ ...draft, category_id: e.target.value })} required>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{locale === 'fr' ? c.name_fr : c.name_ar}</option>
                ))}
              </select>
            </Field>
            <Field label={`${t('services.name')} (AR)`}>
              <input value={draft.title_ar} onChange={(e) => setDraft({ ...draft, title_ar: e.target.value })}
                placeholder={t('services.namePlaceholder')} required />
            </Field>
            <Field label={`${t('services.name')} (FR)`}>
              <input value={draft.title_fr ?? ''} dir="ltr"
                onChange={(e) => setDraft({ ...draft, title_fr: e.target.value })} />
            </Field>
            <Field label={t('services.priceUnit')}>
              <select value={draft.price_unit} onChange={(e) => setDraft({ ...draft, price_unit: e.target.value })}>
                {PRICE_UNITS.map((u) => <option key={u} value={u}>{t(`unit.${u}`)}</option>)}
              </select>
            </Field>
            <Field label={t('services.priceFrom')}>
              <input type="number" min="0" step="0.5" inputMode="decimal" dir="ltr"
                value={draft.price_from} onChange={(e) => setDraft({ ...draft, price_from: e.target.value })} />
            </Field>
            <Field label={t('services.priceTo')}>
              <input type="number" min="0" step="0.5" inputMode="decimal" dir="ltr"
                value={draft.price_to} onChange={(e) => setDraft({ ...draft, price_to: e.target.value })} />
            </Field>
          </div>

          <Field label={t('services.description')}>
            <textarea rows="3" value={draft.description_ar ?? ''}
              onChange={(e) => setDraft({ ...draft, description_ar: e.target.value })} maxLength={800} />
          </Field>

          <Field label={locale === 'fr' ? 'Tâches incluses (une par ligne)' : 'الأشغال المشمولة (واحدة في كل سطر)'}>
            <textarea rows="3" value={draft.tasksText ?? (draft.tasks ?? []).join('\n')}
              onChange={(e) => setDraft({ ...draft, tasksText: e.target.value })} />
          </Field>

          <label className="check-row">
            <input type="checkbox" checked={draft.emergency_service}
              onChange={(e) => setDraft({ ...draft, emergency_service: e.target.checked })} />
            {t('services.emergency')}
          </label>

          <div className="form-actions">
            <Button type="submit" loading={busy} icon={Save}>{t('action.save')}</Button>
            <Button type="button" variant="ghost" onClick={() => setDraft(null)}>{t('action.cancel')}</Button>
          </div>
        </form>
      ) : null}

      {services.length ? (
        <div className="service-list">
          {services.map((s) => {
            const from = formatTnd(s.price_from, locale);
            return (
              <article key={s.id} className="service-row">
                <div>
                  <b>{locale === 'fr' ? (s.title_fr || s.title_ar) : s.title_ar}</b>
                  <small className="muted">
                    {s.categories ? (locale === 'fr' ? s.categories.name_fr : s.categories.name_ar) : ''}
                  </small>
                  {s.emergency_service ? <span className="chip chip-urgent">24/7</span> : null}
                </div>
                <div className="service-row-actions">
                  <span className="service-price"><b>{from ?? t('unit.quote')}</b></span>
                  <button className="iconbtn" onClick={() => setDraft({ ...s, tasksText: (s.tasks ?? []).join('\n') })}
                    aria-label={t('action.edit')}><Save size={15} /></button>
                  <button className="iconbtn danger" onClick={() => remove(s.id)}
                    aria-label={t('action.delete')}><Trash2 size={15} /></button>
                </div>
              </article>
            );
          })}
        </div>
      ) : !draft ? (
        <EmptyState icon={Wrench} title={t('services.empty')} body={t('services.sub')}
          action={<Button onClick={startNew} icon={Plus}>{t('services.add')}</Button>} />
      ) : null}
    </>
  );
}
