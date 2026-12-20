import { useParams } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Notice } from '../components/ui/index.jsx';
import { useI18n } from '../i18n/index.jsx';
import { useSeo } from '../lib/seo.js';

// Operator details are read from build-time env vars so the same code can
// serve a test deployment and the real company.
const OPERATOR = {
  name: import.meta.env.VITE_LEGAL_COMPANY || 'وين نلقى؟ Win Nalqa',
  rne: import.meta.env.VITE_LEGAL_RNE || '—',
  address: import.meta.env.VITE_LEGAL_ADDRESS || 'Tunisie',
  email: import.meta.env.VITE_SUPPORT_EMAIL || '',
  phone: import.meta.env.VITE_SUPPORT_PHONE || '',
};
export const LEGAL_COMPLETE = Boolean(import.meta.env.VITE_LEGAL_COMPANY);

const TERMS = {
  ar: [
    ['1. من نحن', `${OPERATOR.name}، ${OPERATOR.address}، معرّف: ${OPERATOR.rne}. المنصّة تربط الحرفاء بمقدّمي خدمات في تونس.`],
    ['2. دور المنصّة', 'المنصّة وسيط تعريفي فقط. نحن ما نقدّموش الخدمة بنفسنا، وما نكونوش طرفاً في العقد بين الحريف والمهني. الاتفاق على السعر، الجودة، الضمان والمواعيد مسؤولية الطرفين.'],
    ['3. حسابات المهنيين', 'المهني مسؤول عن صحّة المعلومات في ملفه، وعن حيازته للتراخيص والمؤهّلات اللازمة لمهنته. المهن المنظّمة (الصحة، المحاسبة، المحامون) تتطلّب احترام قواعد المهنة وقوانين الإشهار الخاصّة بها.'],
    ['4. الاشتراكات والدفع', 'الاشتراك يُفعّل بعد تأكيد الدفع من مزوّد الدفع. الأسعار بالدينار التونسي وتتضمّن الأداءات حسب القانون. الاشتراك ما يتجدّدش آلياً إلا إذا اختار المهني ذلك صراحة.'],
    ['5. الإرجاع', 'الخدمة رقمية وتُقدَّم فوراً. لا يوجد إرجاع بعد تفعيل الاشتراك، إلا في حالة خطأ تقني من جهتنا منع الاستعمال، وفي هذه الحالة يُرجع المبلغ أو تُمدّد المدّة.'],
    ['6. السلوك المحظور', 'يُمنع نشر معلومات كاذبة، انتحال هوية، نشر أرقام أو بيانات الغير، التقييمات المزيّفة، واستعمال المنصّة لجمع بيانات الاتصال بشكل آلي. نحن نحتفظ بحق تعليق أو حذف أي حساب يخلّ بهذه القواعد.'],
    ['7. المسؤولية', 'نحن ما نضمنوش جودة الخدمة المقدّمة من المهني ولا نتائجها. مسؤوليتنا تجاه المهني محدودة بقيمة الاشتراك المدفوع لآخر 3 أشهر.'],
    ['8. القانون المنطبق', 'تخضع هذه الشروط للقانون التونسي، والمحاكم التونسية المختصّة هي صاحبة الاختصاص.'],
  ],
  fr: [
    ['1. Qui sommes-nous', `${OPERATOR.name}, ${OPERATOR.address}, matricule : ${OPERATOR.rne}. La plateforme met en relation des clients et des prestataires en Tunisie.`],
    ['2. Role de la plateforme', 'La plateforme est un simple intermediaire de mise en relation. Nous ne fournissons pas les prestations et ne sommes pas partie au contrat entre le client et le professionnel. Le prix, la qualite, la garantie et les delais relevent des deux parties.'],
    ['3. Comptes professionnels', 'Le professionnel est responsable de l exactitude de son profil et de la detention des autorisations et qualifications requises. Les professions reglementees (sante, comptabilite, avocats) doivent respecter leurs regles deontologiques, y compris en matiere de publicite.'],
    ['4. Abonnements et paiement', 'L abonnement est active apres confirmation du paiement par le prestataire de paiement. Les prix sont en dinar tunisien, taxes incluses selon la loi. L abonnement n est pas renouvele automatiquement sauf choix explicite.'],
    ['5. Remboursement', 'Le service est numerique et fourni immediatement. Aucun remboursement apres activation, sauf defaillance technique de notre part empechant l usage : remboursement ou prolongation.'],
    ['6. Comportements interdits', 'Fausses informations, usurpation d identite, publication de donnees de tiers, faux avis et collecte automatisee de coordonnees sont interdits. Nous pouvons suspendre ou supprimer tout compte en infraction.'],
    ['7. Responsabilite', 'Nous ne garantissons ni la qualite ni le resultat des prestations. Notre responsabilite envers un professionnel est limitee au montant des abonnements des 3 derniers mois.'],
    ['8. Droit applicable', 'Les presentes conditions sont soumises au droit tunisien ; les tribunaux tunisiens sont competents.'],
  ],
};

const PRIVACY = {
  ar: [
    ['1. المسؤول عن المعالجة', `${OPERATOR.name} — ${OPERATOR.email}`],
    ['2. البيانات المجمّعة', 'البريد الإلكتروني وكلمة مرور مشفّرة، الاسم المعروض، المهنة، الولاية والمعتمدية، رقم الهاتف (مخزّن منفصلاً وغير معروض في الملف العام)، الصور التي ترفعها، سجلّ الطلبات والدفوعات، وبيانات تقنية (عنوان IP، نوع المتصفّح) لأغراض الأمان ومكافحة الإساءة.'],
    ['3. أساس المعالجة والغرض', 'تنفيذ الخدمة المطلوبة (ربط الحريف بالمهني)، إدارة الاشتراكات والفواتير، الأمان ومكافحة الرسائل المزعجة، والالتزامات القانونية.'],
    ['4. رقم الهاتف', 'رقمك ما يظهرش في الملف العمومي. يتبيّن للحريف كي يطلب الاتصال بيك، وكل عملية كشف مسجّلة. المهنيّون ما ينجموش يشوفوا أرقام الحرفاء كان بعد ما يفتحوا الطلب.'],
    ['5. المدّة', 'نحتفظ بالبيانات مدّة استعمال الحساب، ثم 3 سنوات بعد آخر نشاط، مع احترام المدد القانونية للمحاسبة والفواتير.'],
    ['6. الاستضافة ونقل البيانات', 'البيانات مستضافة عند مزوّدنا التقني (Supabase) وقد تُعالَج خارج تونس. راجع هذه النقطة مع مختصّ قبل الإطلاق إذا كانت الاستضافة في الاتحاد الأوروبي.'],
    ['7. حقوقك', 'عندك حق الوصول، التصحيح، الحذف والاعتراض. اتصل بـ ' + OPERATOR.email + '. تنجم تودّع شكوى لدى الهيئة الوطنية لحماية المعطيات الشخصية (INPDP).'],
    ['8. ملفات تعريف الارتباط', 'نستعملوا تخزيناً محلياً تقنياً لجلسة الدخول وتفضيلات العرض فقط. لا إعلانات ولا تتبّع لأطراف ثالثة في هذه النسخة.'],
  ],
  fr: [
    ['1. Responsable du traitement', `${OPERATOR.name} — ${OPERATOR.email}`],
    ['2. Donnees collectees', 'E-mail et mot de passe chiffre, nom affiche, metier, gouvernorat et delegation, numero de telephone (stocke separement et non affiche sur le profil public), photos televersees, historique des demandes et paiements, donnees techniques (adresse IP, navigateur) pour la securite et la lutte contre les abus.'],
    ['3. Base et finalites', 'Execution du service demande (mise en relation), gestion des abonnements et de la facturation, securite et anti-spam, obligations legales.'],
    ['4. Numero de telephone', 'Votre numero n apparait pas sur le profil public. Il est transmis au client qui demande a vous contacter, et chaque divulgation est journalisee. Les professionnels ne voient le numero d un client qu apres avoir ouvert la demande.'],
    ['5. Duree de conservation', 'Pendant la vie du compte, puis 3 ans apres la derniere activite, sous reserve des durees legales en matiere comptable.'],
    ['6. Hebergement et transferts', 'Les donnees sont hebergees chez notre prestataire technique (Supabase) et peuvent etre traitees hors de Tunisie. Faites valider ce point par un juriste si l hebergement est dans l Union europeenne.'],
    ['7. Vos droits', 'Acces, rectification, suppression et opposition. Ecrivez a ' + OPERATOR.email + '. Vous pouvez saisir l Instance Nationale de Protection des Donnees Personnelles (INPDP).'],
    ['8. Cookies', 'Nous utilisons uniquement un stockage local technique pour la session et les preferences d affichage. Aucune publicite ni pistage tiers dans cette version.'],
  ],
};

export default function Legal() {
  const { doc } = useParams();
  const { t, locale } = useI18n();
  const isPrivacy = doc === 'privacy';
  const sections = (isPrivacy ? PRIVACY : TERMS)[locale] ?? (isPrivacy ? PRIVACY.ar : TERMS.ar);
  const title = isPrivacy ? t('footer.privacy') : t('footer.terms');

  useSeo({ title, description: title, locale });

  return (
    <main className="subpage narrow legal-page">
      <h1>{title}</h1>
      <p className="muted small">
        {locale === 'fr' ? 'Derniere mise a jour : ' : 'آخر تحديث: '}
        {new Date().toISOString().slice(0, 10)}
      </p>

      {!LEGAL_COMPLETE ? (
        <Notice tone="info" title={t('legal.pendingTitle')} icon={AlertTriangle}>
          {t('legal.pendingBody')}
        </Notice>
      ) : null}

      {sections.map(([heading, body]) => (
        <section key={heading} className="legal-section">
          <h2>{heading}</h2>
          <p>{body}</p>
        </section>
      ))}

      {OPERATOR.email || OPERATOR.phone ? (
        <section className="legal-section">
          <h2>{locale === 'fr' ? 'Contact' : 'الاتصال'}</h2>
          <p>
            {OPERATOR.email ? <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a> : null}
            {OPERATOR.email && OPERATOR.phone ? ' · ' : null}
            {OPERATOR.phone ? <span dir="ltr">{OPERATOR.phone}</span> : null}
          </p>
        </section>
      ) : null}
    </main>
  );
}
