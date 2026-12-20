import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Sparkles, Users } from 'lucide-react';
import { Button, Notice, Spinner } from '../components/ui/index.jsx';
import { useI18n } from '../i18n/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import { fetchPlans, startCheckout } from '../lib/api.js';
import { formatTnd } from '../lib/format.js';
import { useSeo } from '../lib/seo.js';
import { FALLBACK_PLANS } from '../lib/referenceData.js';
import { isConfigured } from '../lib/supabase.js';

export default function Pricing() {
  const { t, locale } = useI18n();
  const { user, profile, plan } = useAuth();
  const { openAuth, notify } = useUI();
  const navigate = useNavigate();
  const [plans, setPlans] = useState(FALLBACK_PLANS);
  const [loading, setLoading] = useState(isConfigured);
  const [pending, setPending] = useState(null);

  useSeo({
    title: t('pricing.title'),
    description: t('pricing.sub'),
    locale,
  });

  useEffect(() => {
    if (!isConfigured) { setLoading(false); return; }
    fetchPlans()
      .then((rows) => { if (rows?.length) setPlans(rows); })
      .catch(() => { /* bundled plans stay visible */ })
      .finally(() => setLoading(false));
  }, []);

  // Free-launch mode: everything is free until the provider database is big.
  // No checkout is attempted; paid plans return later with Konnect.
  const FREE_LAUNCH = true;

  async function choose(planRow) {
    if (FREE_LAUNCH) {
      if (!user) { openAuth({ role: 'provider', mode: 'signup' }); return; }
      if (profile?.role === 'provider' || profile?.role === 'admin') {
        navigate('/dashboard/profile');
      } else {
        notify(t('pricing.freeLaunch'), 'info');
        navigate('/dashboard/profile');
      }
      return;
    }
    if (!user) { openAuth({ role: 'provider', mode: 'signup' }); return; }
    if (profile?.role !== 'provider') {
      notify(t('dash.notProvider'), 'error');
      return;
    }
    if (Number(planRow.price_tnd) === 0) { navigate('/dashboard/profile'); return; }
    if (!isConfigured) { notify(t('pricing.launchNote'), 'info'); return; }

    setPending(planRow.code);
    try {
      const { pay_url: payUrl } = await startCheckout(planRow.code);
      if (!payUrl) throw new Error('no_pay_url');
      notify(t('billing.processing'), 'info');
      window.location.href = payUrl;
    } catch (e) {
      const code = e?.payload?.error ?? e.message;
      notify(
        code === 'provider_account_required' ? t('dash.notProvider')
          : code === 'rate_limited' ? t('error.rateLimited')
            : t('billing.notConfigured'),
        'error',
      );
      setPending(null);
    }
  }

  const subscriptions = plans.filter((p) => !p.is_addon);
  const addons = plans.filter((p) => p.is_addon);

  return (
    <main className="subpage">
      <div className="section-head">
        <div>
          <span className="overline"><Sparkles size={14} aria-hidden="true" />{t('nav.pricing')}</span>
          <h1>{t('pricing.title')}</h1>
          <p>{t('pricing.sub')}</p>
        </div>
      </div>

      <Notice tone="success" title={t('pricing.clientsFree')} icon={Users}>
        {locale === 'fr'
          ? 'Chercher, comparer, voir un numéro et contacter un pro : tout est gratuit côté client.'
          : 'البحث، المقارنة، كشف الرقم والاتصال بالمهني: كلّه مجاني للحريف.'}
      </Notice>

      <Notice tone="info" title={t('launch.badge')}>{t('pricing.launchNote')}</Notice>

      {loading ? <Spinner size={24} label={t('error.loading')} /> : (
        <>
          <div className="plan-grid">
            {subscriptions.map((p) => {
              const features = locale === 'fr' ? p.features_fr : p.features_ar;
              const isCurrent = plan?.plan_code === p.code;
              const highlight = p.code === 'pro';
              const price = Number(p.price_tnd);
              return (
                <article key={p.code} className={`plan-card ${highlight ? 'plan-featured' : ''}`}>
                  {highlight ? <span className="plan-flag">{t('pricing.popular')}</span> : null}
                  <h2>{locale === 'fr' ? p.name_fr : p.name_ar}</h2>
                  <p className="plan-tagline">{locale === 'fr' ? p.tagline_fr : p.tagline_ar}</p>
                  <div className="plan-price">
                    <b>{FREE_LAUNCH || price === 0 ? t('pricing.free') : formatTnd(price, locale)}</b>
                    {price > 0 ? (
                      <small>
                        {FREE_LAUNCH
                          ? t('pricing.futurePrice', { price: formatTnd(price, locale) })
                          : (p.duration_days === 30 ? t('pricing.perMonth') : t('pricing.perPeriod', { n: p.duration_days }))}
                      </small>
                    ) : null}
                  </div>
                  <ul className="plan-features">
                    {(features ?? []).map((f) => (
                      <li key={f}><CheckCircle2 size={15} aria-hidden="true" />{f}</li>
                    ))}
                  </ul>
                  <Button
                    variant={highlight ? 'primary' : 'outline'}
                    loading={pending === p.code}
                    disabled={isCurrent}
                    onClick={() => choose(p)}
                    className="full"
                  >
                    {FREE_LAUNCH ? t('pricing.registerFree')
                      : isCurrent ? t('pricing.current')
                        : price === 0 ? t('pricing.choose')
                          : t('billing.pay', { price: formatTnd(price, locale) })}
                  </Button>
                </article>
              );
            })}
          </div>

          {addons.length ? (
            <section className="addon-section">
              <h2 className="section-title">{locale === 'fr' ? 'Options' : 'إضافات'}</h2>
              <div className="plan-grid plan-grid-compact">
                {addons.map((p) => (
                  <article key={p.code} className="plan-card plan-addon">
                    <h3>{locale === 'fr' ? p.name_fr : p.name_ar}</h3>
                    <p className="plan-tagline">{locale === 'fr' ? p.tagline_fr : p.tagline_ar}</p>
                    <div className="plan-price">
                      <b>{FREE_LAUNCH ? t('pricing.free') : formatTnd(p.price_tnd, locale)}</b>
                      <small>{FREE_LAUNCH ? t('pricing.futurePrice', { price: formatTnd(p.price_tnd, locale) }) : t('pricing.oneTime')}</small>
                    </div>
                    <ul className="plan-features">
                      {((locale === 'fr' ? p.features_fr : p.features_ar) ?? []).map((f) => (
                        <li key={f}><CheckCircle2 size={15} aria-hidden="true" />{f}</li>
                      ))}
                    </ul>
                    <Button variant="outline" loading={pending === p.code} onClick={() => choose(p)} className="full">
                      {FREE_LAUNCH ? t('pricing.registerFree') : t('billing.pay', { price: formatTnd(p.price_tnd, locale) })}
                    </Button>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </main>
  );
}
