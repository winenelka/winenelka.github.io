import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Briefcase, CheckCircle2, Eye, Lock, MapPin, Navigation,
  Search, ShieldCheck, Tag, Wrench,
} from 'lucide-react';
import { SearchBar } from '../components/SearchBar.jsx';
import { CategoryGrid } from '../components/CategoryGrid.jsx';
import { ProviderCard } from '../components/provider/ProviderCard.jsx';
import { EmptyState, SkeletonGrid } from '../components/ui/index.jsx';
import { useI18n } from '../i18n/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import { useProviderSearch } from '../hooks/useProviderSearch.js';
import { useSeo } from '../lib/seo.js';

export default function Home() {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const { user, isProvider } = useAuth();
  const { openAuth } = useUI();
  const [query, setQuery] = useState('');

  useSeo({
    title: locale === 'fr' ? 'Artisans et services en Tunisie' : 'حرفيون وخدمات في تونس',
    description: t('app.meta.description'),
    locale,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: t('app.name'),
      url: window.location.origin,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${window.location.origin}/search?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  });

  // The home page shows the top-ranked providers, which is also the shop
  // window for the paid plans.
  const { items, loading } = useProviderSearch({ limit: 6 });

  function submit(value, categoryId) {
    const params = new URLSearchParams();
    if (value?.trim()) params.set('q', value.trim());
    if (categoryId) params.set('cid', categoryId);
    navigate(`/search?${params.toString()}`);
  }

  function becomeProvider() {
    if (!user) { openAuth({ role: 'provider', mode: 'signup' }); return; }
    navigate('/dashboard/profile');
  }

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><span />{t('app.tagline')}</span>
          <h1>
            {t('home.hero.title1')}
            <br />
            <em>{t('home.hero.title2')}</em>
          </h1>
          <p>{t('home.hero.sub')}</p>
          <SearchBar value={query} onChange={setQuery} onSubmit={submit} />
          <div className="hero-points">
            <span><ShieldCheck size={16} aria-hidden="true" />{t('home.hero.point1')}</span>
            <span><MapPin size={16} aria-hidden="true" />{t('home.hero.point2')}</span>
            <span><CheckCircle2 size={16} aria-hidden="true" />{t('home.hero.point3')}</span>
          </div>
        </div>

        <div className="hero-art" aria-hidden="true">
          <div className="art-orb orb1" />
          <div className="art-orb orb2" />
          <div className="hero-card main-art">
            <div className="art-icon"><Wrench size={31} /></div>
            <div>
              <b>{t('home.results.title')}</b>
              <span>{t('app.tagline')}</span>
            </div>
            <span className="art-check"><CheckCircle2 size={22} /></span>
            <div className="art-lines"><i /><i /><i /></div>
          </div>
          <div className="art-pin"><MapPin size={29} /></div>
        </div>
      </section>

      <main className="main-content">
        <section className="category-section">
          <div className="section-head">
            <div>
              <span className="overline">{t('home.categories.overline')}</span>
              <h2>{t('home.categories.title')}</h2>
              <p>{t('home.categories.sub')}</p>
            </div>
            <Link className="text-link" to="/search">
              {t('home.categories.all')}
              <ArrowLeft size={16} className="dir-flip" aria-hidden="true" />
            </Link>
          </div>
          <CategoryGrid />
        </section>

        <section className="results-section">
          <div className="section-head">
            <div>
              <span className="overline">{t('home.results.overline')}</span>
              <h2>{t('home.results.title')}</h2>
              <p>{t('home.results.sub')}</p>
            </div>
          </div>

          {loading ? <SkeletonGrid count={6} /> : items.length ? (
            <div className="people-grid">
              {items.map((p) => <ProviderCard key={p.id} provider={p} />)}
            </div>
          ) : (
            <EmptyState
              icon={Navigation}
              title={t('search.emptyLaunch.title')}
              body={t('search.emptyLaunch.body')}
              action={(
                <button className="btn btn-primary" onClick={becomeProvider}>
                  {t('launch.ctaProvider')}
                  <ArrowLeft size={16} className="dir-flip" aria-hidden="true" />
                </button>
              )}
            />
          )}
        </section>


        <section className="launch-section" aria-labelledby="launch-title">
          <span className="eyebrow"><span />{t('launch.badge')}</span>
          <h2 id="launch-title">{t('launch.title')}</h2>
          <p>{t('launch.sub')}</p>
          <div className="launch-actions">
            <button className="btn btn-primary" onClick={becomeProvider}>
              {t('launch.ctaProvider')}
              <ArrowLeft size={16} className="dir-flip" aria-hidden="true" />
            </button>
            <Link className="btn btn-outline" to="/pricing">{t('launch.ctaPricing')}</Link>
          </div>
          <div className="hero-points launch-points">
            <span><CheckCircle2 size={16} aria-hidden="true" />{t('launch.point1')}</span>
            <span><CheckCircle2 size={16} aria-hidden="true" />{t('launch.point2')}</span>
            <span><CheckCircle2 size={16} aria-hidden="true" />{t('launch.point3')}</span>
          </div>
        </section>

        <section className="how-section">
          <div className="section-head">
            <div>
              <span className="overline">{t('home.how.overline')}</span>
              <h2>{t('home.how.title')}</h2>
            </div>
          </div>
          <div className="guide-grid">
            {[
              [Search, 'home.how.step1.title', 'home.how.step1.body'],
              [Eye, 'home.how.step2.title', 'home.how.step2.body'],
              [CheckCircle2, 'home.how.step3.title', 'home.how.step3.body'],
            ].map(([Icon, title, body], i) => (
              <div className="guide-item" key={title}>
                <span>{`0${i + 1}`}</span>
                <div>
                  <h3><Icon size={17} aria-hidden="true" /> {t(title)}</h3>
                  <p>{t(body)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="how-section">
          <div className="section-head">
            <div>
              <span className="overline">{t('home.trust.overline')}</span>
              <h2>{t('home.trust.title')}</h2>
            </div>
          </div>
          <div className="guide-grid">
            {[
              [Lock, 'home.trust.item1.title', 'home.trust.item1.body'],
              [ShieldCheck, 'home.trust.item2.title', 'home.trust.item2.body'],
              [Tag, 'home.trust.item3.title', 'home.trust.item3.body'],
            ].map(([Icon, title, body]) => (
              <div className="guide-item" key={title}>
                <span><Icon size={18} aria-hidden="true" /></span>
                <div><h3>{t(title)}</h3><p>{t(body)}</p></div>
              </div>
            ))}
          </div>
          <div className="pricing-strip">
            <div>
              <h3>{t('home.pricingStrip.title')}</h3>
              <p>{t('home.pricingStrip.body')}</p>
            </div>
            <Link className="btn btn-outline" to="/pricing">{t('launch.ctaPricing')}</Link>
          </div>
        </section>

        <section className="faq-section">
          <div className="section-head">
            <div>
              <span className="overline">{t('home.faq.overline')}</span>
              <h2>{t('home.faq.title')}</h2>
            </div>
          </div>
          {[1, 2, 3, 4, 5].map((n) => (
            <details className="faq-item" key={n}>
              <summary>{t(`home.faq.q${n}`)}</summary>
              <p>{t(`home.faq.a${n}`)}</p>
            </details>
          ))}
        </section>

        {!isProvider ? (
          <section className="cta-banner">
            <div className="cta-symbol"><Briefcase size={28} aria-hidden="true" /></div>
            <div>
              <h2>{t('home.cta.title')}</h2>
              <p>{t('home.cta.sub')}</p>
            </div>
            <button onClick={becomeProvider}>
              {t('home.cta.button')}
              <ArrowLeft size={17} className="dir-flip" aria-hidden="true" />
            </button>
          </section>
        ) : null}
      </main>
    </>
  );
}
