// Zero-dependency static build: content/<lang>.json + src/ -> dist/
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync, readdirSync } from 'node:fs';

const cfg = JSON.parse(readFileSync('site.config.json', 'utf8'));
const OUT = 'dist';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Inline markup: {{UI term}} -> isolated LTR term chip; [[text]] -> isolated LTR run
const rich = s => esc(s)
  .replace(/\{\{(.+?)\}\}/g, '<bdi dir="ltr" class="term">$1</bdi>')
  .replace(/\[\[(.+?)\]\]/g, '<bdi dir="ltr">$1</bdi>');
const ltr = s => `<bdi dir="ltr">${esc(s)}</bdi>`;
const abs = p => cfg.baseUrl ? cfg.baseUrl.replace(/\/$/, '') + '/' + p : null;

const icons = {
  mail: '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 6h18v12H3zM3 7l9 6 9-6"/></svg>',
  moon: '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" class="i-moon"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  sun: '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" class="i-sun"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  linkedin: '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.2c0-1.3 0-2.9-1.8-2.9s-2 1.4-2 2.8V21h-4z"/></svg>'
};

// Runs before first paint: apply saved theme so there is no flash.
const themeBoot = `(function(){try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t)}catch(e){}})();`;

function page(c) {
  const other = c.ui.otherLang;
  const mailto = `mailto:${c.contact.email}?subject=${encodeURIComponent(c.contact.emailSubject)}`;
  const emailBtn = (extra = '') => `<a class="btn btn-primary" href="${esc(mailto)}" data-track="email"${extra}>${icons.mail}<span>${esc(c.ui.emailCta)}</span></a>`;
  const timeline = (list, withSummary) => list.map(r => `
          <li class="tl-item">
            <p class="tl-years">${ltr(r.years)}</p>
            <div>
              <h4 class="tl-title">${rich(r.title)}</h4>
              <p class="tl-org">${ltr(r.company)}</p>
              ${withSummary && r.summary ? `<p class="tl-summary">${rich(r.summary)}</p>` : ''}
            </div>
          </li>`).join('');
  const alternates = cfg.languages.map(l => abs(`${l}/`) ? `<link rel="alternate" hreflang="${l}" href="${abs(`${l}/`)}">` : '').join('');
  const canonical = abs(`${c.lang}/`) ? `<link rel="canonical" href="${abs(`${c.lang}/`)}"><meta property="og:url" content="${abs(`${c.lang}/`)}">` : '';

  return `<!doctype html>
<html lang="${c.lang}" dir="${c.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.meta.title)}</title>
<meta name="description" content="${esc(c.meta.description)}">
<meta name="color-scheme" content="light dark">
<meta property="og:type" content="profile">
<meta property="og:title" content="${esc(c.meta.title)}">
<meta property="og:description" content="${esc(c.meta.description)}">
<meta property="og:locale" content="${c.lang === 'he' ? 'he_IL' : 'en_US'}">
${canonical}${alternates}
<link rel="icon" href="../assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;700&display=swap">
<link rel="stylesheet" href="../assets/styles.css">
<script>${themeBoot}</script>
</head>
<body>
<a class="skip" href="#main">${esc(c.ui.skip)}</a>
<header class="site-header">
  <div class="wrap header-row">
    <a class="brand" href="#top">${esc(c.hero.name)}</a>
    <nav class="site-nav" aria-label="${esc(c.ui.navLabel)}">
      <ul>
        ${Object.entries(c.ui.nav).map(([id, label]) => `<li><a href="#${id}">${esc(label)}</a></li>`).join('')}
      </ul>
    </nav>
    <div class="controls">
      <a class="lang-switch" href="../${other.code}/" hreflang="${other.code}" lang="${other.code}" title="${esc(other.title)}" data-lang="${other.code}">${esc(other.label)}</a>
      <button class="theme-toggle" type="button" aria-pressed="false" aria-label="${esc(c.ui.themeLabel)}" title="${esc(c.ui.themeLabel)}">${icons.moon}${icons.sun}</button>
    </div>
  </div>
</header>

<main id="main" tabindex="-1">
  <section id="top" class="hero wrap" aria-labelledby="hero-name">
    <div class="portrait" style="--crop:${esc(c.portrait.position)}">
      <span class="initials" aria-hidden="true">${esc(c.portrait.initials)}</span>
      <img src="${esc(c.portrait.src)}" alt="${esc(c.portrait.alt)}" width="224" height="224" decoding="async"
        onerror="var p=this.parentNode;p.classList.add('is-missing');p.setAttribute('role','img');p.setAttribute('aria-label',this.alt);this.remove()">
    </div>
    <div class="hero-copy">
      <h1 id="hero-name">${esc(c.hero.name)}</h1>
      <p class="role">${esc(c.hero.role)}</p>
      <p class="intro">${rich(c.hero.intro)}</p>
      <div class="actions">
        ${emailBtn()}
        <a class="btn btn-secondary" href="#${c.examples.cases[0].id}">${esc(c.ui.examplesCta)}</a>
      </div>
    </div>
  </section>

  <section id="skills" class="section" aria-labelledby="skills-h">
    <div class="wrap">
      <h2 id="skills-h">${esc(c.skills.heading)}</h2>
      <p class="lede">${esc(c.skills.lede)}</p>
      <div class="skill-grid">
        ${c.skills.groups.map(g => `
        <article class="card${g.training ? ' card-training' : ''}">
          <h3>${esc(g.title)}${g.training ? ` <span class="badge">${esc(c.ui.trainingBadge)}</span>` : ''}</h3>
          ${g.note ? `<p class="note">${esc(g.note)}</p>` : ''}
          <ul>${g.items.map(i => `<li>${rich(i)}</li>`).join('')}</ul>
        </article>`).join('')}
      </div>
    </div>
  </section>

  <section id="examples" class="section section-alt" aria-labelledby="examples-h">
    <div class="wrap">
      <h2 id="examples-h">${esc(c.examples.heading)}</h2>
      <p class="lede">${esc(c.examples.lede)}</p>
      <div class="case-list">
        ${c.examples.cases.map((k, n) => `
        <article id="${k.id}" class="case" aria-labelledby="${k.id}-h" tabindex="-1">
          <p class="case-num">${ltr(String(n + 1).padStart(2, '0'))}</p>
          <div>
            <h3 id="${k.id}-h">${rich(k.title)}</h3>
            <p class="case-context">${rich(k.context)}</p>
            <dl class="case-steps">
              ${['rule', 'found', 'did', 'outcome'].map(s => `<div class="step step-${s}"><dt>${esc(c.ui.caseLabels[s])}</dt><dd>${rich(k[s])}</dd></div>`).join('')}
            </dl>
          </div>
        </article>`).join('')}
      </div>
    </div>
  </section>

  <section id="experience" class="section" aria-labelledby="experience-h">
    <div class="wrap">
      <h2 id="experience-h">${esc(c.experience.heading)}</h2>
      <div class="exp-grid">
        <div>
          <h3 class="sub-h">${esc(c.experience.rolesHeading)}</h3>
          <ol class="timeline">${timeline(c.experience.roles, true)}
          </ol>
        </div>
        <div class="exp-side">
          <h3 class="sub-h">${esc(c.experience.relatedHeading)}</h3>
          <ul class="timeline compact">${timeline(c.experience.related)}</ul>
          <h3 class="sub-h">${esc(c.experience.educationHeading)}</h3>
          <ul class="timeline compact">${timeline(c.experience.education)}</ul>
          <h3 class="sub-h">${esc(c.experience.credentialsHeading)}</h3>
          <ul class="creds">${c.experience.credentials.map(x => `<li>${ltr(x)}</li>`).join('')}</ul>
        </div>
      </div>
    </div>
  </section>

  <section id="contact" class="section section-alt" aria-labelledby="contact-h">
    <div class="wrap contact">
      <h2 id="contact-h">${esc(c.contactSection.heading)}</h2>
      <p class="lede">${esc(c.contactSection.text)}</p>
      <div class="actions">
        ${emailBtn()}
        <a class="btn btn-secondary" href="${esc(c.contact.linkedin)}" rel="me noopener" target="_blank">${icons.linkedin}<span>${esc(c.ui.linkedinCta)}</span></a>
      </div>
      <p class="email-line">${esc(c.ui.emailLabel)}: <bdi dir="ltr" class="email-text">${esc(c.contact.email)}</bdi></p>
    </div>
  </section>
</main>

<footer class="site-footer">
  <div class="wrap"><p>© <bdi dir="ltr">${new Date().getFullYear()}</bdi> ${esc(c.ui.footer)}</p></div>
</footer>
<script src="../assets/site.js" defer></script>
</body>
</html>
`;
}

for (const lang of cfg.languages) {
  const c = JSON.parse(readFileSync(`content/${lang}.json`, 'utf8'));
  mkdirSync(`${OUT}/${lang}`, { recursive: true });
  writeFileSync(`${OUT}/${lang}/index.html`, page(c));
}

// Root: last explicit choice -> browser language -> default. Direct /he/ or /en/ URLs never redirect.
writeFileSync(`${OUT}/index.html`, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Aviad London | QA Engineer</title>
<script>(function(){var langs=${JSON.stringify(cfg.languages)},pick=null;
try{var s=localStorage.getItem('lang');if(langs.indexOf(s)>-1)pick=s}catch(e){}
if(!pick){var n=navigator.languages||[navigator.language||''];for(var i=0;i<n.length&&!pick;i++){var b=String(n[i]).toLowerCase().split('-')[0];if(b==='iw')b='he';if(langs.indexOf(b)>-1)pick=b}}
location.replace((pick||${JSON.stringify(cfg.defaultLanguage)})+'/'+location.hash)})();</script>
<style>body{font-family:system-ui,sans-serif;margin:2rem;background:#fff;color:#16202c}@media (prefers-color-scheme:dark){body{background:#0f1620;color:#e6edf5}a{color:#8db8ff}}</style>
</head><body><p><a href="en/">English</a> · <a href="he/" lang="he">עברית</a></p></body></html>
`);

cpSync('src', `${OUT}/assets`, { recursive: true });
if (existsSync('assets')) for (const f of readdirSync('assets')) cpSync(`assets/${f}`, `${OUT}/assets/${f}`, { recursive: true });
console.log('Built', cfg.languages.map(l => `${OUT}/${l}/index.html`).join(', '));
