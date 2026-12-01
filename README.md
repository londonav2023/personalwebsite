# Aviad London: QA portfolio

A bilingual (English and Hebrew) portfolio for recruiters, built as a static site with no dependencies.

## Edit content
| What | Where |
|---|---|
| All English copy, links and labels | `content/en.json` |
| All Hebrew copy, links and labels | `content/he.json` |
| Portrait photo | `assets/portrait.jpg` (square, at least 448×448). Crop: `portrait.position` in each JSON file, e.g. `"50% 30%"` |
| Public site URL (for canonical and hreflang tags) | `site.config.json` → `baseUrl` |

Inline markup inside the JSON text:
- `{{On Hold}}` shows a UI state name as an LTR chip.
- `[[Azure DevOps / TFS]]` isolates an LTR run inside Hebrew text.

If `assets/portrait.jpg` is missing, the page shows the initials "AL" in the same space.

## Build, preview and test
```bash
node build.mjs          # writes dist/
npm run serve           # http://localhost:4173
npm test                # build, then run acceptance checks AC 01–06 (needs Playwright)
```

## Deploy
Work happens on `dev`. The live site publishes when changes are pushed to `prod`: the workflow in `.github/workflows/pages.yml` builds and publishes `dist/`. GitHub **Settings → Pages → Source** must be set to **GitHub Actions**. Netlify or Cloudflare Pages also work: use build command `node build.mjs` and output folder `dist`.

## URLs
- `/en/` and `/he/` are the language pages. A direct link always opens the language it names.
- `/` redirects to the language last chosen, then to the browser's language, then to English.
- Section anchors are the same in both languages: `#skills`, `#examples`, `#case-customer-display`, `#case-on-hold`, `#experience`, `#contact`.
