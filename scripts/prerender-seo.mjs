/** Static SEO landing pages: /services/, /services/<cat>/, /services/<cat>/<wilaya-id>/
 * Real crawlable Arabic/French content so Google can index "سباك تونس",
 * "plombier Sfax", "جني الزيتون" etc. Each page links into the app search. */
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { FALLBACK_CATEGORIES, FALLBACK_WILAYAS } from '../src/lib/referenceData.js';

const SITE = 'https://winenelka.github.io';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function page({ title, desc, canonical, h1, intro, links, faq }) {
  const faqLd = faq ? `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  })}</script>` : '';
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta name="robots" content="index,follow"><link rel="canonical" href="${canonical}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/og-cover.png"><meta property="og:url" content="${canonical}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">${faqLd}
<style>body{font-family:Tahoma,Arial,sans-serif;margin:0;color:#123;background:#f7fafa}main{max-width:860px;margin:auto;padding:24px 18px 48px}h1{color:#0b7b70;font-size:1.7rem;line-height:1.4}a{color:#0b7b70}.cta{display:inline-block;background:#0b7b70;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold;margin:14px 0}ul{line-height:2.1;columns:2}header{background:#0b7b70;color:#fff;padding:14px 18px}header a{color:#fff;text-decoration:none;font-weight:bold;font-size:1.2rem}</style>
</head><body><header><a href="/">وين نلقى؟ Win Nalqa</a></header><main>
<h1>${esc(h1)}</h1><p>${esc(intro)}</p>${links}</main></body></html>`;
}

let count = 0;
async function write(path, html) {
  await mkdir(`dist${path}`, { recursive: true });
  await writeFile(`dist${path}index.html`, html);
  count++;
}

// /services/ index
await write('/services/', page({
  title: 'خدمات وحرفيون في تونس | وين نلقى؟ Win Nalqa',
  desc: 'لقى سبّاك، كهربائي، دهّان، جمّاع زيتون وأكثر في تونس الكل. بحث مجاني للحرفاء، تقييمات حقيقية، وتسجيل مجاني للمهنيين في مرحلة الانطلاق.',
  canonical: `${SITE}/services/`,
  h1: 'خدمات وحرفيون في تونس',
  intro: 'منصة «وين نلقى؟» تجمع الحرفاء بالمهنيين القريبين منهم في الولايات الأربع والعشرين. اختر الخدمة والولاية، قارن التقييمات، واتصل بالمهني مباشرة — مجاناً للحرفاء دائماً.',
  links: `<ul>${FALLBACK_CATEGORIES.map((c) => `<li><a href="/services/${c.slug}/">${esc(c.name_ar)} — ${esc(c.name_fr)}</a></li>`).join('')}</ul>`,
}));

for (const c of FALLBACK_CATEGORIES) {
  const wilayaLinks = `<h2>${esc(c.name_ar)} حسب الولاية</h2><ul>${FALLBACK_WILAYAS.map((w) => `<li><a href="/services/${c.slug}/${w.id}/">${esc(c.name_ar)} في ${esc(w.name_ar)} (${esc(w.name_fr)})</a></li>`).join('')}</ul>`;
  await write(`/services/${c.slug}/`, page({
    title: `${c.name_ar} في تونس | ${c.name_fr} en Tunisie — وين نلقى؟`,
    desc: `تلوّج على ${c.name_ar} في تونس؟ قارن المهنيين، شوف التقييمات بالنجوم واتصل مباشرة. ${c.name_fr} en Tunisie: recherche gratuite, avis vérifiés.`,
    canonical: `${SITE}/services/${c.slug}/`,
    h1: `${c.name_ar} في تونس — ${c.name_fr}`,
    intro: `في «وين نلقى؟» تلقى مهنيي ${c.name_ar} في تونس الكل: ملفات بالاختصاص والولاية والمعتمدية، أسعار واضحة، وتقييم بالنجوم لا يُفتح إلا بعد خدمة حقيقية متمّمة. البحث والاتصال مجانيان للحرفاء. وإذا كنت مهنياً في ${c.name_ar}، التسجيل مجاني في مرحلة الانطلاق وأوائل المسجّلين يظهرون في أعلى نتائج البحث.`,
    links: `<a class="cta" href="/search?c=${c.slug}">ابحث عن ${esc(c.name_ar)} الآن</a>${wilayaLinks}`,
    faq: [
      [`كيف نلقى ${c.name_ar} قريب مني في تونس؟`, `ادخل منصة وين نلقى؟، اختر خدمة ${c.name_ar} وولايتك، وقارن المهنيين حسب التقييم والقرب ثم اتصل مباشرة مجاناً.`],
      [`هل التسجيل مجاني لمهنيي ${c.name_ar}؟`, 'نعم، التسجيل مجاني 100% في مرحلة الانطلاق، دون بطاقة بنكية ودون عمولة، وأوائل المسجّلين يظهرون في أعلى نتائج البحث.'],
    ],
  }));

  for (const w of FALLBACK_WILAYAS) {
    await write(`/services/${c.slug}/${w.id}/`, page({
      title: `${c.name_ar} في ${w.name_ar} | ${c.name_fr} à ${w.name_fr} — وين نلقى؟`,
      desc: `${c.name_ar} في ${w.name_ar}: قارن المهنيين القريبين منك، شوف التقييمات واتصل مجاناً. ${c.name_fr} à ${w.name_fr}, Tunisie — avis vérifiés, contact gratuit.`,
      canonical: `${SITE}/services/${c.slug}/${w.id}/`,
      h1: `${c.name_ar} في ${w.name_ar} — ${c.name_fr} à ${w.name_fr}`,
      intro: `تلوّج على ${c.name_ar} في ولاية ${w.name_ar} (${w.name_fr})؟ في «وين نلقى؟» تقارن المهنيين حسب المعتمدية والتقييم بالنجوم بعد خدمات حقيقية، وتتصل بهم مباشرة دون وسيط ودون عمولة. وإذا كنت مهنياً في ${w.name_ar}، سجّل مجاناً في مرحلة الانطلاق واظهر في أعلى نتائج البحث في ولايتك.`,
      links: `<a class="cta" href="/search?c=${c.slug}&w=${w.id}">ابحث عن ${esc(c.name_ar)} في ${esc(w.name_ar)}</a>
<p><a href="/services/${c.slug}/">${esc(c.name_ar)} في كل الولايات</a> · <a href="/services/">كل الخدمات</a> · <a href="/pricing">تسجيل المهنيين مجاناً</a></p>`,
      faq: [
        [`كيف نلقى ${c.name_ar} في ${w.name_ar}؟`, `في منصة وين نلقى؟ اختر ${c.name_ar} وولاية ${w.name_ar}، رتّب حسب الأعلى تقييماً، واتصل بالمهني مباشرة مجاناً.`],
      ],
    }));
  }
}

// App-route stubs: copy the built index.html into dist/<route>/ so GitHub
// Pages returns HTTP 200 (not the 404.html fallback) for routes listed in
// the sitemap, each with its own title/description/canonical. The React
// app still boots from the stub and routes client-side.
const APP_ROUTES = [
  ['/search/', 'ابحث عن مهني في تونس | وين نلقى؟', 'ابحث عن سبّاك، كهربائي، دهّان أو أي مهني قريب منك في 24 ولاية، قارن التقييمات واتصل مجاناً.'],
  ['/requests/', 'طلبات الخدمة | وين نلقى؟', 'انشر طلبك وخلي المهنيين القريبين منك في تونس يتصلوا بيك مباشرة، مجاناً ودون عمولة.'],
  ['/pricing/', 'تسجيل المهنيين مجاناً | وين نلقى؟', 'مهني في تونس؟ سجّل مجاناً في مرحلة الانطلاق، بلا بطاقة بنكية وبلا عمولة، واظهر في أعلى نتائج البحث.'],
  ['/guide/', 'دليل وين نلقى؟', 'كيفاش تلقى مهني موثوق في تونس، تقارن التقييمات وتتصل مباشرة — دليل الحريف والمهني.'],
  ['/legal/terms/', 'شروط الاستعمال | وين نلقى؟', 'شروط استعمال منصة وين نلقى؟ Win Nalqa للخدمات والحرفيين في تونس.'],
  ['/legal/privacy/', 'سياسة الخصوصية | وين نلقى؟', 'سياسة خصوصية منصة وين نلقى؟ Win Nalqa: كيفاش نحميو بيانات الحرفاء والمهنيين.'],
];
try {
  const shell = await readFile('dist/index.html', 'utf8');
  for (const [path, title, desc] of APP_ROUTES) {
    const canonical = `${SITE}${path}`;
    const html = shell
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
      .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(desc)}$2`)
      .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${canonical}$2`)
      .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${canonical}$2`)
      .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
      .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(desc)}$2`);
    await write(path, html);
  }
} catch (e) { console.warn('prerender-seo: app-route stubs skipped', e.message); }

console.log(`prerender-seo: ${count} static pages written`);
