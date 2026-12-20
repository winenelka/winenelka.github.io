import { ShieldCheck } from 'lucide-react';
import { Notice } from '../components/ui/index.jsx';
import { useI18n } from '../i18n/index.jsx';
import { useSeo } from '../lib/seo.js';

const CLIENT_STEPS = {
  ar: [
    ['01', 'ابحث عن الخدمة', 'اكتب اسم الخدمة بالعربي أو بالفرنسي أو حتى بالأحرف اللاتينية — "سبّاك"، "plombier" و"sabbak" الكلّ يخدم.'],
    ['02', 'صفّي النتائج', 'حدّد الولاية والتقييم والتوفّر باش تلقى الأقرب والأنسب ليك.'],
    ['03', 'راجع الملف', 'اقرأ الخدمات والأسعار والتقييمات. الأسعار معروضة مسبقاً باش تعرف شنوّة تستنى.'],
    ['04', 'اتصل مباشرة', 'سجّل الدخول ويظهرلك الرقم. مجاني بالكامل للحرفاء، بلا اشتراك.'],
    ['05', 'قيّم تجربتك', 'كي تكمل الخدمة، قيّم المهني. التقييمات تجي كان من خدمات متمّمة.'],
  ],
  fr: [
    ['01', 'Cherchez le service', 'Tapez en arabe, en français ou en lettres latines : "سباك", "plombier" et "sabbak" fonctionnent tous.'],
    ['02', 'Filtrez', 'Choisissez le gouvernorat, la note et la disponibilité pour trouver le plus proche.'],
    ['03', 'Consultez le profil', 'Services, tarifs et avis. Les prix sont affichés à l’avance.'],
    ['04', 'Contactez directement', 'Connectez-vous et le numéro apparaît. Entièrement gratuit pour les clients.'],
    ['05', 'Laissez un avis', 'Une fois le travail fait, notez le professionnel. Seuls les travaux réalisés donnent droit à un avis.'],
  ],
};

const PROVIDER_STEPS = {
  ar: [
    ['01', 'أنشئ حساب مهني', 'اختار "نقدّم خدمات" وقت التسجيل.'],
    ['02', 'كمّل ملفك', 'الاسم، المهنة، الولاية ورقم الهاتف. الملف الناقص ما يظهرش في نتائج البحث.'],
    ['03', 'زيد خدماتك وأسعارك', 'كل خدمة بسعرها. الوضوح في السعر يجيب حرفاء أكثر.'],
    ['04', 'استقبل الطلبات', 'كل حريف يطلب الاتصال بيك يوصلك في لوحة الطلبات.'],
    ['05', 'اكشف الأرقام', 'الخطة المجانية فيها 3 أرقام في الشهر. الاشتراك يعطيك أكثر وظهور أعلى.'],
    ['06', 'ابنِ تقييمك', 'علّم الخدمات المتمّمة باش الحرفاء ينجموا يقيّموك.'],
  ],
  fr: [
    ['01', 'Créez un compte pro', 'Choisissez "Je propose des services" à l’inscription.'],
    ['02', 'Complétez votre profil', 'Nom, métier, gouvernorat et téléphone. Un profil incomplet n’apparaît pas.'],
    ['03', 'Ajoutez services et tarifs', 'Un prix par service. La clarté attire plus de clients.'],
    ['04', 'Recevez les demandes', 'Chaque client qui demande à vous contacter arrive dans votre tableau de bord.'],
    ['05', 'Débloquez les numéros', 'Le plan gratuit donne 3 numéros par mois. L’abonnement en donne plus, et un meilleur classement.'],
    ['06', 'Construisez votre note', 'Marquez les travaux réalisés pour que les clients puissent vous noter.'],
  ],
};

export default function Guide() {
  const { t, locale } = useI18n();
  useSeo({ title: t('guide.title'), description: t('guide.sub'), locale });
  const clientSteps = CLIENT_STEPS[locale] ?? CLIENT_STEPS.ar;
  const providerSteps = PROVIDER_STEPS[locale] ?? PROVIDER_STEPS.ar;

  return (
    <main className="subpage">
      <div className="section-head">
        <div>
          <span className="overline">{t('nav.guide')}</span>
          <h1>{t('guide.title')}</h1>
          <p>{t('guide.sub')}</p>
        </div>
      </div>

      <h2 className="section-title">{t('guide.client')}</h2>
      <div className="guide-grid">
        {clientSteps.map(([n, title, body]) => (
          <div className="guide-item" key={n}>
            <span>{n}</span>
            <div><h3>{title}</h3><p>{body}</p></div>
          </div>
        ))}
      </div>

      <h2 className="section-title">{t('guide.provider')}</h2>
      <div className="guide-grid">
        {providerSteps.map(([n, title, body]) => (
          <div className="guide-item" key={n}>
            <span>{n}</span>
            <div><h3>{title}</h3><p>{body}</p></div>
          </div>
        ))}
      </div>

      <Notice tone="warn" title={t('provider.safety.title')} icon={ShieldCheck}>
        {t('provider.safety.body')}
      </Notice>
    </main>
  );
}
