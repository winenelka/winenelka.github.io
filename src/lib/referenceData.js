/**
 * Bundled reference data, generated from supabase/migrations/0007_seed.sql.
 *
 * Categories, wilayas and plans are public, slow-changing reference data.
 * Bundling them means the site is never an empty shell: before the backend
 * answers (or if it is unreachable / not yet configured) visitors still see
 * the full catalogue, search suggestions work, and pricing is transparent.
 * Live rows from Supabase replace these as soon as they load. No providers,
 * ratings or reviews are ever bundled - those only come from the database.
 */
export const FALLBACK_WILAYAS = [
 {
  "id": 1,
  "code": "TN-11",
  "name_ar": "تونس",
  "name_fr": "Tunis",
  "latitude": 36.8065,
  "longitude": 10.1815
 },
 {
  "id": 2,
  "code": "TN-12",
  "name_ar": "أريانة",
  "name_fr": "Ariana",
  "latitude": 36.8625,
  "longitude": 10.1956
 },
 {
  "id": 3,
  "code": "TN-13",
  "name_ar": "بن عروس",
  "name_fr": "Ben Arous",
  "latitude": 36.7533,
  "longitude": 10.2189
 },
 {
  "id": 4,
  "code": "TN-14",
  "name_ar": "منوبة",
  "name_fr": "Manouba",
  "latitude": 36.8081,
  "longitude": 10.0963
 },
 {
  "id": 5,
  "code": "TN-21",
  "name_ar": "نابل",
  "name_fr": "Nabeul",
  "latitude": 36.4561,
  "longitude": 10.7376
 },
 {
  "id": 6,
  "code": "TN-22",
  "name_ar": "زغوان",
  "name_fr": "Zaghouan",
  "latitude": 36.4029,
  "longitude": 10.1429
 },
 {
  "id": 7,
  "code": "TN-23",
  "name_ar": "بنزرت",
  "name_fr": "Bizerte",
  "latitude": 37.2744,
  "longitude": 9.8739
 },
 {
  "id": 8,
  "code": "TN-31",
  "name_ar": "باجة",
  "name_fr": "Béja",
  "latitude": 36.7256,
  "longitude": 9.1817
 },
 {
  "id": 9,
  "code": "TN-32",
  "name_ar": "جندوبة",
  "name_fr": "Jendouba",
  "latitude": 36.5011,
  "longitude": 8.7803
 },
 {
  "id": 10,
  "code": "TN-33",
  "name_ar": "الكاف",
  "name_fr": "Le Kef",
  "latitude": 36.1742,
  "longitude": 8.7049
 },
 {
  "id": 11,
  "code": "TN-34",
  "name_ar": "سليانة",
  "name_fr": "Siliana",
  "latitude": 36.0849,
  "longitude": 9.3708
 },
 {
  "id": 12,
  "code": "TN-41",
  "name_ar": "القيروان",
  "name_fr": "Kairouan",
  "latitude": 35.6781,
  "longitude": 10.0963
 },
 {
  "id": 13,
  "code": "TN-42",
  "name_ar": "القصرين",
  "name_fr": "Kasserine",
  "latitude": 35.1676,
  "longitude": 8.8365
 },
 {
  "id": 14,
  "code": "TN-43",
  "name_ar": "سيدي بوزيد",
  "name_fr": "Sidi Bouzid",
  "latitude": 35.0382,
  "longitude": 9.4858
 },
 {
  "id": 15,
  "code": "TN-51",
  "name_ar": "سوسة",
  "name_fr": "Sousse",
  "latitude": 35.8256,
  "longitude": 10.6411
 },
 {
  "id": 16,
  "code": "TN-52",
  "name_ar": "المنستير",
  "name_fr": "Monastir",
  "latitude": 35.778,
  "longitude": 10.8262
 },
 {
  "id": 17,
  "code": "TN-53",
  "name_ar": "المهدية",
  "name_fr": "Mahdia",
  "latitude": 35.5047,
  "longitude": 11.0622
 },
 {
  "id": 18,
  "code": "TN-61",
  "name_ar": "صفاقس",
  "name_fr": "Sfax",
  "latitude": 34.7406,
  "longitude": 10.7603
 },
 {
  "id": 19,
  "code": "TN-71",
  "name_ar": "قفصة",
  "name_fr": "Gafsa",
  "latitude": 34.425,
  "longitude": 8.7842
 },
 {
  "id": 20,
  "code": "TN-72",
  "name_ar": "توزر",
  "name_fr": "Tozeur",
  "latitude": 33.9197,
  "longitude": 8.1335
 },
 {
  "id": 21,
  "code": "TN-73",
  "name_ar": "قبلي",
  "name_fr": "Kébili",
  "latitude": 33.7044,
  "longitude": 8.969
 },
 {
  "id": 22,
  "code": "TN-81",
  "name_ar": "قابس",
  "name_fr": "Gabès",
  "latitude": 33.8815,
  "longitude": 10.0982
 },
 {
  "id": 23,
  "code": "TN-82",
  "name_ar": "مدنين",
  "name_fr": "Médenine",
  "latitude": 33.3549,
  "longitude": 10.5055
 },
 {
  "id": 24,
  "code": "TN-83",
  "name_ar": "تطاوين",
  "name_fr": "Tataouine",
  "latitude": 32.9297,
  "longitude": 10.4518
 }
];

export const FALLBACK_CATEGORIES = [
 {
  "id": 1,
  "slug": "plomberie",
  "name_ar": "سباكة",
  "name_fr": "Plomberie",
  "icon": "droplets",
  "sort_order": 10,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "سباكة",
   "سباك",
   "سبّاك",
   "تسريب",
   "حنفية",
   "سخان",
   "قساطل",
   "plombier",
   "plomberie",
   "fuite",
   "tuyau",
   "chauffe-eau",
   "sanitaire",
   "sabbak",
   "plombi"
  ]
 },
 {
  "id": 2,
  "slug": "electricite",
  "name_ar": "كهرباء",
  "name_fr": "Électricité",
  "icon": "zap",
  "sort_order": 20,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "كهرباء",
   "كهربائي",
   "تيار",
   "انارة",
   "لوحة كهربائية",
   "electricien",
   "electricite",
   "panne",
   "disjoncteur",
   "cablage",
   "kahraba",
   "kahrabai"
  ]
 },
 {
  "id": 3,
  "slug": "climatisation",
  "name_ar": "تكييف وتبريد",
  "name_fr": "Climatisation et froid",
  "icon": "wind",
  "sort_order": 30,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "تكييف",
   "مكيف",
   "تبريد",
   "ثلاجة",
   "مجمد",
   "climatiseur",
   "clim",
   "climatisation",
   "froid",
   "frigo",
   "congelateur",
   "mkayef",
   "klim"
  ]
 },
 {
  "id": 4,
  "slug": "batiment",
  "name_ar": "بناء ومقاولات",
  "name_fr": "Bâtiment et maçonnerie",
  "icon": "hammer",
  "sort_order": 40,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "بناء",
   "بنّاء",
   "مقاول",
   "بلاط",
   "جبس",
   "خرسانة",
   "macon",
   "maconnerie",
   "batiment",
   "carrelage",
   "platre",
   "beton",
   "benna",
   "blata"
  ]
 },
 {
  "id": 5,
  "slug": "etancheite",
  "name_ar": "عزل وترميم",
  "name_fr": "Étanchéité et rénovation",
  "icon": "umbrella",
  "sort_order": 50,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "عزل",
   "رطوبة",
   "ترميم",
   "سطح",
   "تسرب مياه",
   "etancheite",
   "infiltration",
   "humidite",
   "renovation",
   "toiture"
  ]
 },
 {
  "id": 6,
  "slug": "peinture",
  "name_ar": "دهان",
  "name_fr": "Peinture",
  "icon": "paintbrush",
  "sort_order": 60,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "دهان",
   "دهّان",
   "صباغة",
   "طلاء",
   "peintre",
   "peinture",
   "enduit",
   "facade",
   "dahan",
   "sbagha"
  ]
 },
 {
  "id": 7,
  "slug": "menuiserie",
  "name_ar": "نجارة",
  "name_fr": "Menuiserie",
  "icon": "ruler",
  "sort_order": 70,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "نجارة",
   "نجار",
   "خشب",
   "مطبخ",
   "أبواب",
   "menuisier",
   "menuiserie",
   "bois",
   "cuisine",
   "placard",
   "najjar",
   "khchab"
  ]
 },
 {
  "id": 8,
  "slug": "metallerie",
  "name_ar": "حدادة وألمنيوم",
  "name_fr": "Métallerie et aluminium",
  "icon": "wrench",
  "sort_order": 80,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "حدادة",
   "حداد",
   "لحام",
   "ألمنيوم",
   "حديد",
   "soudure",
   "soudeur",
   "ferronnerie",
   "aluminium",
   "metallerie",
   "haddad"
  ]
 },
 {
  "id": 9,
  "slug": "vitrerie",
  "name_ar": "زجاج ومرايا",
  "name_fr": "Vitrerie",
  "icon": "square",
  "sort_order": 90,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "زجاج",
   "مرايا",
   "بلّور",
   "vitrier",
   "vitre",
   "vitrerie",
   "miroir",
   "zjaj"
  ]
 },
 {
  "id": 10,
  "slug": "serrurerie",
  "name_ar": "أقفال ومفاتيح",
  "name_fr": "Serrurerie",
  "icon": "key",
  "sort_order": 100,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "قفل",
   "مفتاح",
   "أقفال",
   "باب مسدود",
   "serrurier",
   "serrurerie",
   "cle",
   "serrure",
   "mefteh"
  ]
 },
 {
  "id": 11,
  "slug": "mecanique-auto",
  "name_ar": "ميكانيك سيارات",
  "name_fr": "Mécanique auto",
  "icon": "car",
  "sort_order": 110,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "ميكانيك",
   "ميكانيكي",
   "سيارة",
   "كرهبة",
   "تبديل الزيت",
   "فرامل",
   "mecanicien",
   "mecanique",
   "voiture",
   "vidange",
   "freins",
   "diagnostic",
   "karhba"
  ]
 },
 {
  "id": 12,
  "slug": "electromenager",
  "name_ar": "صيانة أجهزة منزلية",
  "name_fr": "Électroménager",
  "icon": "washing-machine",
  "sort_order": 120,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "غسالة",
   "آلة غسيل",
   "فرن",
   "مكنة",
   "صيانة",
   "تصليح",
   "machine a laver",
   "four",
   "electromenager",
   "reparation",
   "lave-linge",
   "ghassala"
  ]
 },
 {
  "id": 13,
  "slug": "telephone-informatique",
  "name_ar": "هواتف وإعلامية",
  "name_fr": "Téléphone et informatique",
  "icon": "smartphone",
  "sort_order": 130,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "هاتف",
   "تليفون",
   "شاشة",
   "كمبيوتر",
   "حاسوب",
   "برمجة",
   "telephone",
   "portable",
   "gsm",
   "ecran",
   "ordinateur",
   "pc",
   "informatique"
  ]
 },
 {
  "id": 14,
  "slug": "menage",
  "name_ar": "تنظيف المنازل",
  "name_fr": "Ménage et nettoyage",
  "icon": "sparkles",
  "sort_order": 140,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "تنظيف",
   "خدامة",
   "تنظيف منازل",
   "تنظيف مكاتب",
   "femme de menage",
   "menage",
   "nettoyage",
   "repassage",
   "tanzif",
   "khdema"
  ]
 },
 {
  "id": 15,
  "slug": "demenagement",
  "name_ar": "نقل الأثاث",
  "name_fr": "Déménagement",
  "icon": "truck",
  "sort_order": 150,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "نقل",
   "نقل أثاث",
   "شاحنة",
   "تحويل",
   "demenagement",
   "transport",
   "camion",
   "manutention",
   "naql"
  ]
 },
 {
  "id": 16,
  "slug": "jardinage",
  "name_ar": "فلاحة وحدائق",
  "name_fr": "Jardinage et agriculture",
  "icon": "sprout",
  "sort_order": 160,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "حديقة",
   "فلاحة",
   "تقليم",
   "عشب",
   "بئر",
   "jardinier",
   "jardinage",
   "elagage",
   "tonte",
   "agriculture",
   "arrosage"
  ]
 },
 {
  "id": 17,
  "slug": "piscine",
  "name_ar": "مسابح",
  "name_fr": "Piscines",
  "icon": "waves",
  "sort_order": 170,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "مسبح",
   "صيانة مسبح",
   "piscine",
   "entretien piscine",
   "filtration",
   "masbah"
  ]
 },
 {
  "id": 18,
  "slug": "coiffure-beaute",
  "name_ar": "حلاقة وتجميل",
  "name_fr": "Coiffure et beauté",
  "icon": "scissors",
  "sort_order": 180,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "حلاقة",
   "حلاق",
   "تجميل",
   "مكياج",
   "عناية بالشعر",
   "حنة",
   "coiffeur",
   "coiffeuse",
   "coiffure",
   "maquillage",
   "esthetique",
   "onglerie",
   "hallak"
  ]
 },
 {
  "id": 19,
  "slug": "couture",
  "name_ar": "خياطة",
  "name_fr": "Couture",
  "icon": "shirt",
  "sort_order": 190,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "خياطة",
   "خياط",
   "تعديل",
   "ثوب",
   "فستان",
   "couturiere",
   "couture",
   "retouche",
   "robe",
   "khayat"
  ]
 },
 {
  "id": 20,
  "slug": "traiteur",
  "name_ar": "طبخ وحلويات",
  "name_fr": "Traiteur et pâtisserie",
  "icon": "chef-hat",
  "sort_order": 200,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "طبخ",
   "طباخ",
   "حلويات",
   "مملحات",
   "أعراس",
   "traiteur",
   "cuisine",
   "patisserie",
   "gateau",
   "mariage",
   "halwa"
  ]
 },
 {
  "id": 21,
  "slug": "evenementiel",
  "name_ar": "تنظيم حفلات وتصوير",
  "name_fr": "Événementiel et photo",
  "icon": "camera",
  "sort_order": 210,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "تصوير",
   "مصور",
   "عرس",
   "دي جي",
   "سونو",
   "photographe",
   "photo",
   "video",
   "dj",
   "sonorisation",
   "mariage",
   "evenementiel"
  ]
 },
 {
  "id": 22,
  "slug": "cours-particuliers",
  "name_ar": "دروس خصوصية",
  "name_fr": "Cours particuliers",
  "icon": "graduation-cap",
  "sort_order": 220,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "دروس",
   "أستاذ",
   "رياضيات",
   "فيزياء",
   "فرنسية",
   "انجليزية",
   "باكالوريا",
   "cours",
   "prof",
   "soutien scolaire",
   "maths",
   "physique",
   "francais",
   "anglais",
   "bac"
  ]
 },
 {
  "id": 23,
  "slug": "soins-domicile",
  "name_ar": "رعاية صحية بالمنزل",
  "name_fr": "Soins à domicile",
  "icon": "heart-pulse",
  "sort_order": 230,
  "is_regulated": true,
  "is_active": true,
  "keywords": [
   "تمريض",
   "ممرض",
   "ممرضة",
   "رعاية",
   "حقن",
   "مرافق صحي",
   "علاج طبيعي",
   "infirmier",
   "infirmiere",
   "soins a domicile",
   "injection",
   "kinesitherapie",
   "garde malade"
  ]
 },
 {
  "id": 25,
  "slug": "formation",
  "name_ar": "مراكز تكوين",
  "name_fr": "Centres de formation",
  "icon": "graduation-cap",
  "sort_order": 225,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "تكوين",
   "مركز تكوين",
   "لغات",
   "إعلامية",
   "شهادة",
   "formation",
   "centre de formation",
   "langues",
   "informatique",
   "certification",
   "cours"
  ]
 },
 {
  "id": 26,
  "slug": "recolte-olives",
  "name_ar": "جني الزيتون",
  "name_fr": "Cueillette des olives",
  "icon": "leaf",
  "sort_order": 235,
  "is_regulated": false,
  "is_active": true,
  "keywords": [
   "جني الزيتون",
   "زيتون",
   "جني",
   "عمال فلاحة",
   "موسم الزيتون",
   "cueillette olives",
   "olives",
   "recolte",
   "ouvrier agricole"
  ]
 },
 {
  "id": 24,
  "slug": "services-pro",
  "name_ar": "خدمات إدارية ومحاسبة",
  "name_fr": "Services administratifs",
  "icon": "briefcase",
  "sort_order": 240,
  "is_regulated": true,
  "is_active": true,
  "keywords": [
   "محاسب",
   "ترجمة",
   "تصريح",
   "أوراق",
   "مساعدة إدارية",
   "comptable",
   "comptabilite",
   "traduction",
   "declaration",
   "administratif"
  ]
 }
];

export const FALLBACK_PLANS = [
 {
  "code": "free",
  "name_ar": "مجاني",
  "name_fr": "Gratuit",
  "tagline_ar": "ابدأ بلا مصاريف",
  "tagline_fr": "Démarrez sans frais",
  "price_tnd": 0,
  "duration_days": 30,
  "lead_quota": 3,
  "is_addon": false,
  "sort_order": 10,
  "features_ar": [
   "ملف مهني عمومي",
   "ظهور في نتائج البحث",
   "3 أرقام حرفاء في الشهر"
  ],
  "features_fr": [
   "Profil public",
   "Visible dans les résultats",
   "3 contacts clients par mois"
  ]
 },
 {
  "code": "essential",
  "name_ar": "أساسي",
  "name_fr": "Essentiel",
  "tagline_ar": "للحرفي اللي يخدم بانتظام",
  "tagline_fr": "Pour l’artisan régulier",
  "price_tnd": 19,
  "duration_days": 30,
  "lead_quota": 20,
  "is_addon": false,
  "sort_order": 20,
  "features_ar": [
   "20 رقم حريف في الشهر",
   "شارة موثّق",
   "ترتيب أعلى في النتائج",
   "5 خدمات و8 صور",
   "إحصائيات الملف"
  ],
  "features_fr": [
   "20 contacts clients par mois",
   "Badge vérifié",
   "Meilleur classement",
   "5 services et 8 photos",
   "Statistiques du profil"
  ]
 },
 {
  "code": "pro",
  "name_ar": "محترف",
  "name_fr": "Pro",
  "tagline_ar": "أرقام حرفاء بلا حدود",
  "tagline_fr": "Contacts clients illimités",
  "price_tnd": 39,
  "duration_days": 30,
  "lead_quota": null,
  "is_addon": false,
  "sort_order": 30,
  "features_ar": [
   "أرقام حرفاء بلا حدود",
   "شارة موثّق",
   "أولوية في الترتيب",
   "ترويج 7 أيام كل شهر",
   "15 خدمة و20 صورة",
   "دعم عبر واتساب"
  ],
  "features_fr": [
   "Contacts clients illimités",
   "Badge vérifié",
   "Priorité de classement",
   "1 boost de 7 jours par mois",
   "15 services et 20 photos",
   "Support WhatsApp"
  ]
 },
 {
  "code": "pro_quarter",
  "name_ar": "محترف 3 أشهر",
  "name_fr": "Pro 3 mois",
  "tagline_ar": "وفّر شهر",
  "tagline_fr": "Un mois offert",
  "price_tnd": 99,
  "duration_days": 90,
  "lead_quota": null,
  "is_addon": false,
  "sort_order": 40,
  "features_ar": [
   "كل مزايا محترف",
   "3 أشهر بسعر شهرين ونصف",
   "3 ترويجات"
  ],
  "features_fr": [
   "Tous les avantages Pro",
   "3 mois au prix de 2,5",
   "3 boosts inclus"
  ]
 },
 {
  "code": "pro_year",
  "name_ar": "محترف سنوي",
  "name_fr": "Pro annuel",
  "tagline_ar": "وفّر شهرين",
  "tagline_fr": "Deux mois offerts",
  "price_tnd": 390,
  "duration_days": 365,
  "lead_quota": null,
  "is_addon": false,
  "sort_order": 50,
  "features_ar": [
   "كل مزايا محترف",
   "سنة كاملة بسعر 10 أشهر",
   "12 ترويجاً",
   "أولوية الدعم"
  ],
  "features_fr": [
   "Tous les avantages Pro",
   "12 mois au prix de 10",
   "12 boosts inclus",
   "Support prioritaire"
  ]
 },
 {
  "code": "boost_7d",
  "name_ar": "ترويج 7 أيام",
  "name_fr": "Boost 7 jours",
  "tagline_ar": "في أعلى النتائج",
  "tagline_fr": "En tête des résultats",
  "price_tnd": 15,
  "duration_days": 0,
  "lead_quota": null,
  "is_addon": true,
  "sort_order": 60,
  "features_ar": [
   "أعلى نتائج البحث في ولايتك ومجالك",
   "لمدة 7 أيام"
  ],
  "features_fr": [
   "En tête des résultats dans votre gouvernorat",
   "Pendant 7 jours"
  ]
 }
];
