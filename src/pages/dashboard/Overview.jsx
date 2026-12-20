import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Inbox, Star, Unlock } from 'lucide-react';
import { Notice, Spinner } from '../../components/ui/index.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { fetchMyLeads } from '../../lib/api.js';
import { formatDate, relativeTime } from '../../lib/format.js';

export default function Overview() {
  const { t, locale } = useI18n();
  const { profile, plan } = useAuth();
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMyLeads({ asProvider: true, limit: 5 })
      .then((rows) => setLeads(rows ?? []))
      .catch(() => setLeads([]))
      .finally(() => setLoading(false));
  }, []);

  const quotaText = !plan ? null
    : plan.lead_quota === null
      ? t('leads.quotaUnlimited')
      : t('leads.quotaLeft', {
        n: Math.max(0, plan.lead_quota - (plan.leads_used ?? 0)),
        total: plan.lead_quota,
      });

  return (
    <>
      <div className="stat-grid">
        <StatCard icon={Eye} label={t('dash.stat.views')} value={profile?.profile_views ?? 0} />
        <StatCard icon={Inbox} label={t('dash.stat.leads')} value={profile?.leads_received ?? 0} />
        <StatCard icon={Star} label={t('dash.stat.rating')}
          value={profile?.rating_count ? `${Number(profile.rating_avg).toFixed(1)} / 5` : '—'}
          sub={profile?.rating_count ? t('provider.reviews', { n: profile.rating_count }) : t('provider.noReviews')} />
        <StatCard icon={Unlock} label={t('dash.stat.unlocked')}
          value={plan?.leads_used ?? 0} sub={quotaText} />
      </div>

      {plan ? (
        <Notice tone={plan.plan_code === 'free' ? 'warn' : 'success'}
          title={`${t('billing.currentPlan')}: ${locale === 'fr' ? plan.name_fr : plan.name_ar}`}>
          {plan.ends_at
            ? t('billing.expires', { date: formatDate(plan.ends_at, locale) })
            : t('billing.noSub')}
          {plan.plan_code === 'free' ? (
            <div className="notice-action">
              <Link className="btn btn-primary btn-sm" to="/pricing">{t('action.upgrade')}</Link>
            </div>
          ) : null}
        </Notice>
      ) : null}

      <section>
        <h2 className="section-title">{t('leads.title')}</h2>
        {loading ? <Spinner size={22} /> : leads.length ? (
          <ul className="mini-leads">
            {leads.map((l) => (
              <li key={l.id}>
                <span className={`lead-dot lead-${l.status}`} />
                <b>{l.client_name ?? '—'}</b>
                <small>{t(`leads.channel.${l.channel}`)}</small>
                <span className="mini-lead-time">{relativeTime(l.created_at, locale)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="muted">{t('leads.empty')}</p>}
        <Link className="text-link" to="/dashboard/leads">{t('leads.title')}</Link>
      </section>
    </>
  );
}

function StatCard({ icon: Icon, label, value, sub }) {
  return (
    <article className="stat-card">
      <span className="stat-icon"><Icon size={18} aria-hidden="true" /></span>
      <b>{value}</b>
      <small>{label}</small>
      {sub ? <span className="stat-sub">{sub}</span> : null}
    </article>
  );
}
