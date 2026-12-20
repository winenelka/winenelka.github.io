import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useI18n } from '../i18n/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSeo } from '../lib/seo.js';

/**
 * Landing page after the gateway redirect. It deliberately says "we are
 * verifying" rather than "you are subscribed": the only thing that activates
 * a subscription is the server-side webhook, so this page must never imply
 * success on the strength of a redirect a user could have typed themselves.
 */
export default function BillingResult({ outcome }) {
  const { t, locale } = useI18n();
  const { refresh } = useAuth();
  const ok = outcome === 'success';

  useSeo({
    title: ok ? t('billing.success.title') : t('billing.failed.title'),
    description: '', locale, noIndex: true,
  });

  useEffect(() => {
    if (!ok) return undefined;
    // The webhook usually lands within seconds; poll a few times so the
    // dashboard reflects it without a manual reload.
    const timers = [4000, 10000, 20000].map((ms) => setTimeout(() => refresh(), ms));
    return () => timers.forEach(clearTimeout);
  }, [ok, refresh]);

  return (
    <main className="subpage narrow">
      <div className={`result-card ${ok ? 'result-ok' : 'result-fail'}`}>
        {ok ? <CheckCircle2 size={44} /> : <XCircle size={44} />}
        <h1>{ok ? t('billing.success.title') : t('billing.failed.title')}</h1>
        <p>{ok ? t('billing.success.body') : t('billing.failed.body')}</p>
        <div className="result-actions">
          <Link className="btn btn-primary" to="/dashboard/billing">{t('billing.backToDashboard')}</Link>
          {!ok ? <Link className="btn btn-outline" to="/pricing">{t('nav.pricing')}</Link> : null}
        </div>
      </div>
    </main>
  );
}
