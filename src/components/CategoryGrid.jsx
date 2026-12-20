import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { useReference } from '../context/ReferenceContext.jsx';
import { categoryIcon } from '../lib/icons.js';

export function CategoryGrid({ limit }) {
  const { locale } = useI18n();
  const { categories } = useReference();
  const list = limit ? categories.slice(0, limit) : categories;

  return (
    <div className="category-grid">
      {list.map((c, i) => {
        const Icon = categoryIcon(c.icon);
        const name = locale === 'fr' ? c.name_fr : c.name_ar;
        const sub = locale === 'fr' ? c.name_ar : c.name_fr;
        return (
          <Link key={c.id} to={`/search?c=${c.slug}`} className="category-tile">
            <span className={`cat-icon ci-${i % 6}`}><Icon size={23} aria-hidden="true" /></span>
            <b>{name}</b>
            <small>{sub}</small>
          </Link>
        );
      })}
    </div>
  );
}
