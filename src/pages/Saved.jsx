import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { ProviderCard } from '../components/provider/ProviderCard.jsx';
import { Button, EmptyState, SkeletonGrid } from '../components/ui/index.jsx';
import { useI18n } from '../i18n/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import { fetchFavorites, fetchProvidersByIds, toggleFavorite } from '../lib/api.js';
import { useSeo } from '../lib/seo.js';

export default function Saved() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { openAuth, notify } = useUI();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(Boolean(user));

  useSeo({ title: t('saved.title'), description: t('saved.sub'), locale, noIndex: true });

  useEffect(() => {
    if (!user) { setItems([]); setLoading(false); return; }
    setLoading(true);
    (async () => {
      try {
        const favs = await fetchFavorites(user.id);
        const ids = (favs ?? []).map((f) => f.provider_id).filter(Boolean);
        if (!ids.length) { setItems([]); return; }
        setItems(await fetchProvidersByIds(ids));
      } catch { setItems([]); }
      finally { setLoading(false); }
    })();
  }, [user]);

  async function onToggleSave(providerId, isSaved) {
    if (!user) { openAuth({ mode: 'login' }); return; }
    setItems((list) => list.filter((p) => p.id !== providerId));
    try { await toggleFavorite(user.id, providerId, isSaved); }
    catch { notify(t('error.generic'), 'error'); }
  }

  return (
    <main className="subpage">
      <div className="section-head">
        <div>
          <span className="overline">{t('nav.saved')}</span>
          <h1>{t('saved.title')}</h1>
          <p>{t('saved.sub')}</p>
        </div>
      </div>

      {!user ? (
        <EmptyState icon={Heart} title={t('auth.required')} body={t('saved.emptySub')}
          action={<Button onClick={() => openAuth({ mode: 'login' })}>{t('action.login')}</Button>} />
      ) : loading ? <SkeletonGrid count={3} /> : items.length ? (
        <div className="people-grid">
          {items.map((p) => (
            <ProviderCard key={p.id} provider={p} saved onToggleSave={onToggleSave} />
          ))}
        </div>
      ) : (
        <EmptyState icon={Heart} title={t('saved.empty')} body={t('saved.emptySub')} />
      )}
    </main>
  );
}
