import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/ui/index.jsx';
import { useI18n } from '../i18n/index.jsx';
import { useSeo } from '../lib/seo.js';

export default function NotFound() {
  const { t, locale } = useI18n();
  useSeo({ title: t('error.notFound'), description: '', locale, noIndex: true });
  return (
    <main className="subpage">
      <EmptyState
        icon={Compass}
        title={t('error.notFound')}
        body={t('error.notFoundSub')}
        action={<Link className="btn btn-primary" to="/">{t('nav.home')}</Link>}
      />
    </main>
  );
}
