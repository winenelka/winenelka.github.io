import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  BadgeCheck, Briefcase, CheckCircle2, Flag, MapPin, Star, UserX, Zap,
} from 'lucide-react';
import { ContactPanel } from '../components/provider/ContactPanel.jsx';
import { Button, EmptyState, Modal, Rating, Spinner } from '../components/ui/index.jsx';
import { useI18n } from '../i18n/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import { fetchProvider, reportProfile, trackProfileView } from '../lib/api.js';
import { avatarTone, formatTnd, initials, relativeTime } from '../lib/format.js';
import { providerJsonLd, useSeo } from '../lib/seo.js';

export default function ProviderProfile() {
  const { slug } = useParams();
  const { t, locale, pick } = useI18n();
  const { user } = useAuth();
  const { openAuth, notify } = useUI();
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('fake');
  const [reportDetails, setReportDetails] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchProvider(slug)
      .then((data) => {
        if (cancelled) return;
        setProvider(data ?? null);
        if (data?.id) trackProfileView(data.id);
      })
      .catch(() => { if (!cancelled) setProvider(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [slug]);

  const headline = provider ? pick(provider, 'headline') : '';
  const wilaya = provider ? (locale === 'fr' ? provider.wilaya_fr : provider.wilaya_ar) : '';
  const delegation = provider ? (locale === 'fr' ? provider.delegation_fr : provider.delegation_ar) : '';

  useSeo({
    title: provider ? `${provider.display_name} — ${headline}${wilaya ? `, ${wilaya}` : ''}` : t('error.loading'),
    description: provider
      ? `${headline}${wilaya ? ` ${locale === 'fr' ? 'à' : 'في'} ${wilaya}` : ''}. ${pick(provider, 'bio').slice(0, 140)}`
      : t('app.meta.description'),
    locale,
    noIndex: !provider,
    jsonLd: providerJsonLd(provider, locale),
  });

  async function submitReport() {
    if (!user) { openAuth({ mode: 'login' }); return; }
    try {
      await reportProfile(user.id, { providerId: provider.id, reason: reportReason, details: reportDetails });
      notify(locale === 'fr' ? 'Signalement envoyé' : 'تم إرسال التبليغ', 'success');
      setReportOpen(false);
      setReportDetails('');
    } catch { notify(t('error.generic'), 'error'); }
  }

  if (loading) {
    return <main className="subpage"><Spinner size={26} label={t('error.loading')} /></main>;
  }
  if (!provider) {
    return (
      <main className="subpage">
        <EmptyState
          icon={UserX}
          title={t('provider.notFound')}
          body={t('error.notFoundSub')}
          action={<Link className="btn btn-ghost" to="/search">{t('action.showAll')}</Link>}
        />
      </main>
    );
  }

  const tone = avatarTone(provider.id);
  const services = provider.services ?? [];
  const reviews = provider.reviews ?? [];
  const media = provider.media ?? [];

  return (
    <main className="subpage profile-page">
      <header className="profile-hero">
        <div className={`avatar avatar-${tone} big-avatar`}>
          {provider.avatar_url
            ? <img src={provider.avatar_url} alt="" width="84" height="84" />
            : initials(provider.display_name)}
          <span className={`presence is-${provider.availability}`} />
        </div>

        <div className="profile-hero-text">
          <h1>
            {provider.display_name}
            {provider.is_verified || provider.has_badge
              ? <BadgeCheck className="verified" size={20} title={t('provider.verified')} />
              : null}
          </h1>
          <p className="profile-headline">{headline}</p>
          <div className="profile-facts">
            {wilaya ? (
              <span><MapPin size={14} aria-hidden="true" />{delegation ? `${delegation}، ${wilaya}` : wilaya}</span>
            ) : null}
            <span><Briefcase size={14} aria-hidden="true" />
              {provider.experience_years
                ? t('provider.experience', { n: provider.experience_years })
                : t('provider.experienceUnknown')}
            </span>
            {provider.service_radius_km
              ? <span><Zap size={14} aria-hidden="true" />{t('provider.radius', { n: provider.service_radius_km })}</span>
              : null}
          </div>
          <div className="profile-stats">
            <div>
              <Rating value={provider.rating_avg} count={provider.rating_count} size={17} />
            </div>
            <div>
              <CheckCircle2 size={16} aria-hidden="true" />
              <b>{t('provider.jobsDone', { n: provider.completed_jobs ?? 0 })}</b>
            </div>
            <div>
              <span className={`presence is-${provider.availability}`} />
              <b>{t(`provider.${provider.availability}`)}</b>
            </div>
          </div>
        </div>
      </header>

      <div className="profile-columns">
        <div className="profile-main">
          {pick(provider, 'bio') ? (
            <section>
              <h2 className="section-title">{t('provider.about')}</h2>
              <p className="profile-bio">{pick(provider, 'bio')}</p>
            </section>
          ) : null}

          <section>
            <h2 className="section-title">{t('provider.services')}</h2>
            {services.length ? (
              <div className="service-list">
                {services.map((s) => {
                  const from = formatTnd(s.price_from, locale);
                  const to = formatTnd(s.price_to, locale);
                  return (
                    <article key={s.id} className="service-row">
                      <div>
                        <b>{locale === 'fr' ? (s.title_fr || s.title_ar) : s.title_ar}</b>
                        {s.emergency_service ? <span className="chip chip-urgent">24/7</span> : null}
                        {(locale === 'fr' ? s.description_fr : s.description_ar) ? (
                          <p>{locale === 'fr' ? s.description_fr : s.description_ar}</p>
                        ) : null}
                        {s.tasks?.length ? (
                          <ul className="task-list">
                            {s.tasks.map((task) => (
                              <li key={task}><CheckCircle2 size={13} aria-hidden="true" />{task}</li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                      <div className="service-price">
                        <b>{from ? (to && to !== from ? `${from} – ${to}` : from) : t('unit.quote')}</b>
                        {from ? <small>{t(`unit.${s.price_unit}`)}</small> : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="muted">{t('services.empty')}</p>
            )}
          </section>

          {media.length ? (
            <section>
              <h2 className="section-title">{t('provider.portfolio')}</h2>
              <div className="portfolio-grid">
                {media.map((m) => (
                  <img key={m.path} src={m.path} alt={m.caption ?? ''} loading="lazy" />
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <h2 className="section-title">{t('provider.reviewsTitle')}</h2>
            {reviews.length ? (
              <div className="review-list">
                {reviews.map((r, i) => (
                  <article key={i} className="review">
                    <header>
                      <b>{r.client_name ?? '—'}</b>
                      <span className="review-stars">
                        {Array.from({ length: 5 }, (_, n) => (
                          <Star key={n} size={13} fill={n < r.rating ? 'currentColor' : 'none'} />
                        ))}
                      </span>
                      <small>{relativeTime(r.created_at, locale)}</small>
                    </header>
                    {r.comment ? <p>{r.comment}</p> : null}
                    {r.provider_reply ? <p className="review-reply">{r.provider_reply}</p> : null}
                  </article>
                ))}
              </div>
            ) : (
              <p className="muted">{t('provider.noReviews')}</p>
            )}
          </section>

          <button className="report-link" onClick={() => setReportOpen(true)}>
            <Flag size={14} aria-hidden="true" />{t('provider.report')}
          </button>
        </div>

        <aside className="profile-aside">
          <ContactPanel provider={provider} serviceId={services[0]?.id} />
        </aside>
      </div>

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} size="sm" title={t('provider.report')}>
        <div className="auth-fields">
          <label className="field">
            <span className="field-label">{t('provider.report')}</span>
            <select value={reportReason} onChange={(e) => setReportReason(e.target.value)}>
              <option value="fake">{locale === 'fr' ? 'Profil faux' : 'ملف مزيّف'}</option>
              <option value="scam">{locale === 'fr' ? 'Arnaque' : 'نصب'}</option>
              <option value="abusive">{locale === 'fr' ? 'Comportement abusif' : 'سلوك مسيء'}</option>
              <option value="unreachable">{locale === 'fr' ? 'Injoignable' : 'ما يجاوبش'}</option>
              <option value="price_gouging">{locale === 'fr' ? 'Prix abusifs' : 'أسعار مبالغ فيها'}</option>
              <option value="wrong_category">{locale === 'fr' ? 'Mauvaise catégorie' : 'تصنيف خاطئ'}</option>
              <option value="other">{locale === 'fr' ? 'Autre' : 'أخرى'}</option>
            </select>
          </label>
          <label className="field">
            <textarea rows="3" value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} />
          </label>
          <Button onClick={submitReport} className="full">{t('action.send')}</Button>
        </div>
      </Modal>
    </main>
  );
}
