import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard } from 'lucide-react';
import { EmptyState, Notice, Spinner } from '../../components/ui/index.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { fetchMyPayments } from '../../lib/api.js';
import { formatDate, formatTnd } from '../../lib/format.js';

const STATUS_LABEL = {
  succeeded: { ar: 'مدفوع', fr: 'Paye' },
  pending: { ar: 'في الانتظار', fr: 'En attente' },
  failed: { ar: 'فشل', fr: 'Echoue' },
  refunded: { ar: 'مُرجع', fr: 'Rembourse' },
  expired: { ar: 'منتهي', fr: 'Expire' },
};

export default function Billing() {
  const { t, locale } = useI18n();
  const { user, plan } = useAuth();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetchMyPayments(user.id)
      .then((rows) => setPayments(rows ?? []))
      .catch(() => setPayments([]))
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <>
      <h2 className="section-title">{t('billing.title')}</h2>

      {plan ? (
        <div className="billing-card">
          <div>
            <small>{t('billing.currentPlan')}</small>
            <b>{locale === 'fr' ? plan.name_fr : plan.name_ar}</b>
            <span className="muted">
              {plan.ends_at ? t('billing.expires', { date: formatDate(plan.ends_at, locale) }) : t('billing.noSub')}
            </span>
          </div>
          <Link className="btn btn-primary" to="/pricing">{t('action.upgrade')}</Link>
        </div>
      ) : null}

      {plan?.plan_code === 'free' ? (
        <Notice tone="info" title={t('leads.quotaLeft', {
          n: Math.max(0, (plan.lead_quota ?? 0) - (plan.leads_used ?? 0)),
          total: plan.lead_quota ?? 0,
        })} />
      ) : null}

      <h3 className="section-title">{t('billing.history')}</h3>
      {loading ? <Spinner size={22} /> : payments.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{locale === 'fr' ? 'Date' : 'التاريخ'}</th>
                <th>{locale === 'fr' ? 'Montant' : 'المبلغ'}</th>
                <th>{locale === 'fr' ? 'Statut' : 'الحالة'}</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>{formatDate(p.paid_at ?? p.created_at, locale)}</td>
                  <td dir="ltr">{formatTnd(p.amount_tnd, locale)}</td>
                  <td>
                    <span className={`pay-status pay-${p.status}`}>
                      {STATUS_LABEL[p.status]?.[locale] ?? p.status}
                    </span>
                    <small className="muted"> {p.plan_code}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={CreditCard} title={t('billing.noPayments')} />
      )}
    </>
  );
}
