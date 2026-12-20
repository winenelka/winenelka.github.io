import { NavLink } from 'react-router-dom';
import { Briefcase, Heart, Search, Tag, UserRound } from 'lucide-react';
import { useI18n } from '../../i18n/index.jsx';

// Five items, not seven. The old bottom bar carried seven and each target was
// under the 44 px minimum on a small phone.
const ITEMS = [
  { to: '/', key: 'nav.home', icon: Search, exact: true },
  { to: '/requests', key: 'nav.requests', icon: Briefcase },
  { to: '/saved', key: 'nav.saved', icon: Heart },
  { to: '/pricing', key: 'nav.pricing', icon: Tag },
  { to: '/dashboard', key: 'nav.dashboard', icon: UserRound },
];

export function BottomNav() {
  const { t } = useI18n();
  return (
    <nav className="bottom-nav" aria-label="mobile">
      {ITEMS.map(({ to, key, icon: Icon, exact }) => (
        <NavLink key={to} to={to} end={exact}
          className={({ isActive }) => (isActive ? 'bottom-active' : undefined)}>
          <Icon size={20} aria-hidden="true" />
          <small>{t(key)}</small>
        </NavLink>
      ))}
    </nav>
  );
}
