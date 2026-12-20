import { Link } from 'react-router-dom';
import { BadgeCheck, Briefcase, Heart, MapPin, Zap } from 'lucide-react';
import { Rating } from '../ui/index.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { avatarTone, formatTnd, initials } from '../../lib/format.js';

export function ProviderCard({ provider, saved = false, onToggleSave }) {
  const { t, locale } = useI18n();
  const headline = locale === 'fr'
    ? provider.headline_fr || provider.headline_ar
    : provider.headline_ar || provider.headline_fr;
  const wilaya = locale === 'fr' ? provider.wilaya_fr : provider.wilaya_ar;
  const delegation = locale === 'fr' ? provider.delegation_fr : provider.delegation_ar;
  const titles = (locale === 'fr' ? provider.service_titles_fr : provider.service_titles_ar) ?? [];
  const price = formatTnd(provider.price_from, locale);
  const tone = avatarTone(provider.id);

  return (
    <article className="person-card">
      {provider.is_boosted ? (
        <span className="boost-flag"><Zap size={12} aria-hidden="true" />{t('pricing.popular')}</span>
      ) : null}

      <div className="person-top">
        <Link to={`/pro/${provider.slug}`} className={`avatar avatar-${tone}`} aria-label={provider.display_name}>
          {provider.avatar_url
            ? <img src={provider.avatar_url} alt="" loading="lazy" width="56" height="56" />
            : initials(provider.display_name)}
          <span className={`presence is-${provider.availability}`} title={t(`provider.${provider.availability}`)} />
        </Link>

        <div className="person-info">
          <h3>
            <Link to={`/pro/${provider.slug}`}>{provider.display_name}</Link>
            {provider.is_verified || provider.has_badge
              ? <BadgeCheck className="verified" size={16} title={t('provider.verified')} />
              : null}
          </h3>
          <p>{headline}</p>
          {wilaya ? (
            <span className="person-zone">
              <MapPin size={13} aria-hidden="true" />
              {delegation ? `${delegation}، ${wilaya}` : wilaya}
            </span>
          ) : null}
        </div>

        {onToggleSave ? (
          <button
            className={`save-btn ${saved ? 'saved' : ''}`}
            onClick={() => onToggleSave(provider.id, saved)}
            aria-label={t('nav.saved')}
            aria-pressed={saved}
          >
            <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
          </button>
        ) : null}
      </div>

      {titles.length ? (
        <div className="person-skills">
          {titles.slice(0, 2).map((s) => <span key={s}>{s}</span>)}
          {titles.length > 2 ? <span>+{titles.length - 2}</span> : null}
        </div>
      ) : null}

      <div className="person-meta">
        <Rating value={provider.rating_avg} count={provider.rating_count} />
        <span className="experience">
          <Briefcase size={14} aria-hidden="true" />
          {provider.experience_years
            ? t('provider.experience', { n: provider.experience_years })
            : t('provider.experienceUnknown')}
        </span>
      </div>

      <div className="person-bottom">
        <span className="price-label">
          {price ? t('provider.priceFrom', { price }) : t('unit.quote')}
        </span>
        <Link className="btn btn-outline btn-sm" to={`/pro/${provider.slug}`}>
          {t('action.viewProfile')}
        </Link>
      </div>
    </article>
  );
}
