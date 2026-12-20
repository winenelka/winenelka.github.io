import { Link } from 'react-router-dom';
import { Navigation } from 'lucide-react';
import { useI18n } from '../../i18n/index.jsx';

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="footer">
      <div className="footer-brand">
        <span className="brandmark"><Navigation size={20} /></span>
        <b>{t('app.name')}</b>
      </div>
      <p>{t('footer.about')}</p>
      <nav className="footer-links">
        <Link to="/search">{t('footer.search')}</Link>
        <Link to="/pricing">{t('footer.pricing')}</Link>
        <Link to="/legal/terms">{t('footer.terms')}</Link>
        <Link to="/legal/privacy">{t('footer.privacy')}</Link>
        <Link to="/guide">{t('nav.guide')}</Link>
      </nav>
      <span>{t('footer.rights', { year: new Date().getFullYear() })}</span>
    </footer>
  );
}
