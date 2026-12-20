import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, MapPin, Plus } from 'lucide-react';
import { Button, EmptyState, Field, Notice, Spinner } from '../components/ui/index.jsx';
import { useI18n } from '../i18n/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import { useReference } from '../context/ReferenceContext.jsx';
import { createJobRequest, fetchJobRequests } from '../lib/api.js';
import { formatTnd, relativeTime } from '../lib/format.js';
import { useSeo } from '../lib/seo.js';

export default function Requests() {
  const { t, locale } = useI18n();
  const { user, isProvider } = useAuth();
  const { openAuth, notify } = useUI();
  const { categories, wilayas } = useReference();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({
    title: '', description: '', category_id: '', wilaya_id: '', budget_tnd: '',
  });

  useSeo({ title: t('requests.title'), description: t('requests.sub'), locale });

  useEffect(() => {
    fetchJobRequests({})
      .then((rows) => setRequests(rows ?? []))
      .catch(() => setRequests([]))
      .finally(() => setLoading(false));
  }, []);

  async function submit(e) {
    e.preventDefault();
    if (!user) { openAuth({ mode: 'login' }); return; }
    if (!draft.title.trim() || !draft.description.trim()) {
      notify(t('profile.form.required'), 'error');
      return;
    }
    setBusy(true);
    try {
      const created = await createJobRequest(user.id, draft);
      setRequests((list) => [{ ...created, categories: null, wilayas: null }, ...list]);
      setDraft({ title: '', description: '', category_id: '', wilaya_id: '', budget_tnd: '' });
      setFormOpen(false);
      notify(t('requests.posted'), 'success');
    } catch (err) {
      notify(err.message || t('error.generic'), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="subpage">
      <div className="section-head">
        <div>
          <span className="overline">{t('nav.requests')}</span>
          <h1>{t('requests.title')}</h1>
          <p>{t('requests.sub')}</p>
        </div>
        <Button icon={Plus} size="sm" onClick={() => (user ? setFormOpen((v) => !v) : openAuth({ mode: 'login' }))}>
          {t('requests.post')}
        </Button>
      </div>

      {isProvider ? (
        <Notice tone="info" title={locale === 'fr' ? 'Pour les professionnels' : 'للمهنيين'}>
          {locale === 'fr'
            ? 'Répondez à une demande en contactant le client depuis son profil ; la demande est enregistrée comme un contact.'
            : 'جاوب على الطلب عبر الاتصال بالحريف. التواصل يتسجّل كطلب في لوحتك.'}
        </Notice>
      ) : null}

      {formOpen ? (
        <form className="form-card" onSubmit={submit}>
          <Field label={t('requests.titleField')}>
            <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder={t('requests.titlePlaceholder')} required maxLength={120} />
          </Field>
          <Field label={t('requests.details')}>
            <textarea rows="4" value={draft.description} required maxLength={1500}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              placeholder={t('provider.messagePlaceholder')} />
          </Field>
          <div className="form-grid">
            <Field label={t('search.category')}>
              <select value={draft.category_id} onChange={(e) => setDraft({ ...draft, category_id: e.target.value })}>
                <option value="">—</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{locale === 'fr' ? c.name_fr : c.name_ar}</option>
                ))}
              </select>
            </Field>
            <Field label={t('search.wilaya')}>
              <select value={draft.wilaya_id} onChange={(e) => setDraft({ ...draft, wilaya_id: e.target.value })}>
                <option value="">—</option>
                {wilayas.map((w) => (
                  <option key={w.id} value={w.id}>{locale === 'fr' ? w.name_fr : w.name_ar}</option>
                ))}
              </select>
            </Field>
            <Field label={t('requests.budget')}>
              <input type="number" min="0" step="1" dir="ltr" inputMode="decimal"
                value={draft.budget_tnd} onChange={(e) => setDraft({ ...draft, budget_tnd: e.target.value })} />
            </Field>
          </div>
          <div className="form-actions">
            <Button type="submit" loading={busy}>{t('action.publish')}</Button>
            <Button type="button" variant="ghost" onClick={() => setFormOpen(false)}>{t('action.cancel')}</Button>
          </div>
        </form>
      ) : null}

      {loading ? <Spinner size={22} label={t('error.loading')} /> : requests.length ? (
        <div className="request-list">
          {requests.map((r) => (
            <article key={r.id} className="request-card">
              <header>
                <b>{r.title}</b>
                <small>{relativeTime(r.created_at, locale)}</small>
              </header>
              <p>{r.description}</p>
              <footer>
                {r.categories ? (
                  <span className="chip">{locale === 'fr' ? r.categories.name_fr : r.categories.name_ar}</span>
                ) : null}
                {r.wilayas ? (
                  <span className="chip"><MapPin size={12} aria-hidden="true" />
                    {locale === 'fr' ? r.wilayas.name_fr : r.wilayas.name_ar}
                  </span>
                ) : null}
                {r.budget_tnd ? (
                  <span className="chip chip-price">
                    {t('requests.budgetLabel', { price: formatTnd(r.budget_tnd, locale) })}
                  </span>
                ) : null}
              </footer>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState icon={Briefcase} title={t('requests.empty')} body={t('requests.sub')}
          action={<Link className="btn btn-ghost" to="/search">{t('action.showAll')}</Link>} />
      )}
    </main>
  );
}
