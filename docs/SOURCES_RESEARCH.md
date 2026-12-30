# Job sources research: can the app pull real offers?

**Checked on:** 2026-11-21
**Goal:** replace the demo data with real job offers in MoroccoTechJobs, a personal single-user app
fetching only a few times a day.
**What was checked on each site:** `robots.txt`, any RSS feed or public API, the terms of use
(mentions légales / CGU), and the listing pages.

> This is a technical reading of each site's public rules, not legal advice.

---

## Summary

| Source | Can the app pull offers? | Why |
|---|---|---|
| **Alwadifa-maroc.com** | ✅ **Yes** | Public **RSS feed** (`/rss`), updated daily. `robots.txt` allows everything. No terms page restricting reuse was found. |
| **Emploi-public.ma** | 🟡 Possibly | `robots.txt` allows the offer lists. No feed, so the HTML pages would have to be read. Texts and images are protected (see below). |
| **Emploi.ma** | ❓ Unclear | `robots.txt` allows generic clients (`use=reference`), but every page refused the requests, so the terms couldn't be read. |
| **Bayt.com** | ❓ Unclear | The Morocco path isn't blocked in `robots.txt`, but pages refused the requests, so the terms couldn't be read. |
| **ANAPEC** | ❓ Unknown | The site has an HTTPS certificate error, so nothing could be checked. |
| **Indeed Morocco** | ❌ No | `robots.txt` blocks `/rss` and job pages. Status of the official API not confirmed. |
| **MarocAnnonces** | ❌ No | `robots.txt` blocks all generic clients (`Disallow: /`). |
| **ReKrute** | ❌ No | The terms forbid extracting offers, and the offers page is blocked for bots. |

**Recommendation:** start with **Alwadifa's RSS feed**, then add **email job alerts** for the big
private-sector boards (ReKrute, Emploi.ma, Indeed). See [Next steps](#next-steps).

---

## ReKrute (rekrute.com)

### robots.txt
- There is no `User-agent: *` group.
- `Googlebot` is allowed everywhere (`Allow: /`).
- Named search and AI bots (Bingbot, GPTBot, ChatGPT-User, ClaudeBot, Claude-User, Claude-SearchBot,
  PerplexityBot, MistralAI-User and others) are allowed **except** on the offers pages:
  `Disallow: /offres.html` and `Disallow: /fr/offres.html`.
- Many other bots are blocked entirely (`Disallow: /`): AhrefsBot, SemrushBot, YandexBot, JobBot/2.0,
  Jooblebot/2.0, Bytespider and others.
- No Crawl-delay.

### Feed or API
- `https://www.rekrute.com/rss` → **404**. No feed.
- No public API found.
- `https://www.rekrute.com/offres.html` → **403 Forbidden**, so the page structure couldn't be read.

### Terms (https://www.rekrute.com/mentions-legales.html)
- Viewing is allowed only *"à titre personnel et privé"*.
- Forbidden: *"d'utiliser ou d'extraire en tout ou en partie les bases de données utilisées par le site web"*.
- Forbidden: deep links. Links are allowed only to the homepage, *"sans frame"*.
- Anything else *"nécessite l'accord exprès écrit et préalable de ReKrute"*.

### Useful URLs found (not fetched)
- IT sector: `https://www.rekrute.com/offres-emploi-informatique-24.html`
- IT / electronics function: `https://www.rekrute.com/offres-emploi-informatique-electronique-fonction-13.html`
- IT jobs: `https://www.rekrute.com/offres-emploi-metiers-de-l-it.html`
- Filters seen on the homepage: `studyLevelId`, `workExperienceId[0]` (2 = Débutant, 3 = Junior,
  4 = Intermédiaire, 5 = Confirmé), `gNetwork` (1 = Maroc), `countryId`.

### Conclusion
Pulling ReKrute's offers automatically counts as "extraire", which the terms forbid without written
permission. Getting past the 403 by disguising requests would be dodging their block, so that's not an option.

### What's possible instead
1. **"Search on ReKrute" button** that opens ReKrute in the browser. The offers stay on their site.
   The fully safe version links to their homepage (deep links are forbidden by the terms).
2. **Ask ReKrute for written permission**, or for a partner feed, by email (in French).
3. **Email job alerts** (see below).

---

## Alwadifa-maroc.com ✅

- **robots.txt:** `User-agent: *` → `Allow: /`. No Disallow, no Crawl-delay.
  Sitemaps: `https://alwadifa-maroc.com/sitemap.xml` and `https://alwadifa-maroc.com/sitemaps/google-news.xml`.
- **Feed:** **`https://www.alwadifa-maroc.com/rss`** → 200, RSS 2.0, language `ar`.
  Dozens of `<item>` entries with `title`, `link`, `guid`, `pubDate`, `description`.
  Links look like `https://alwadifa-maroc.com/offre/show/id/NNNNN`.
  Latest item when checked: 21 Nov 2026, 00:53.
  (`/feed` and `/feed/` → 404.)
- **Terms:** no conditions d'utilisation or mentions légales link found. The footer only says
  "جميع الحقوق محفوظة" (all rights reserved). No clause about scraping, automated access or linking was found.
- **Content:** mostly **public-sector contests** (ministries, agencies), in Arabic. Private offers
  exist (`https://www.alwadifa-maroc.com/offre/prive`, e.g. Orange Maroc with Data Analyst, DevOps and
  Scrum Master posts), but **there's no IT category**, so the app would need to filter by keyword.

---

## Emploi-public.ma 🟡

- **robots.txt:** `User-agent: *` with only `/download/` paths disallowed (contests, posts, experts,
  senior positions, in French and Arabic). Listing and announcement pages are allowed. No Crawl-delay.
- **Feed or API:** `/feed` and `/rss` → 404. None found. The site isn't WordPress.
- **Terms** ("قوانين وضعية", linked from the footer as "الخصوصية والحقوق القانونية"): the portal's
  information and images are protected by copyright, and copying or modifying texts or images
  without prior written consent is illegal. No clause about scraping, automated access or linking.
- **Listing:** the "جميع المباريات" list (`/ar/قائمة-المباريات`) → 200. It showed 1,069 results with
  about 119 pages. Filters exist for organization type, body, region and stage, but **no IT category
  and no confirmed keyword search**. IT posts do appear, for example "تقني من الدرجة الثالثة … تخصص Informatique".
- **Cautious approach:** store only the title, date and link, and send the user to their page
  instead of copying the announcement text.

---

## Emploi.ma ❓

- **robots.txt:** `User-agent: *` → `Allow: /`, with `Content-Signal: search=yes,ai-train=no,use=reference`.
  AI training bots (GPTBot, ClaudeBot, CCBot, Google-Extended…) are blocked everywhere. No Crawl-delay.
- **Feed:** homepage, `/rss`, `/feed` and `/rss.xml` all → **403**. No feed found.
- **Terms:** couldn't be read (homepage → 403). Unknown, not confirmed absent.

---

## Bayt.com ❓

- **robots.txt:** `User-agent: *` disallows `/en/jobs/?`, `/en/jobs/*-jobs/`, `/fr/jobs/*-jobs/`,
  `/ar/jobs/*-jobs/`, `*filters[` and `/*/login/?`. The Morocco path `/en/morocco/jobs/` doesn't match
  these. `IndeedBot`, `LinkedInBot` and `008` are blocked entirely. No Crawl-delay.
- **Feed:** none found. `https://www.bayt.com/en/morocco/jobs/` → **403**.
- **Terms:** couldn't be read (pages → 403).

---

## Indeed Morocco (ma.indeed.com) ❌

- **robots.txt:** `User-agent: *` → `Allow: /`, but disallows `/rss`, `/*?rss`, `/job/`, `/viewjob`,
  `/*&start=` and `/ita/v1/publisher`. Scrapy and several other tools are blocked entirely.
- **Feed:** the RSS paths are disallowed, so they weren't fetched.
- **Official API:** **not confirmed.** `https://docs.indeed.com/` → 403.
- **Terms:** couldn't be read (homepage → 403).

---

## MarocAnnonces ❌

- **robots.txt:** `User-agent: *` → **`Disallow: /`** (all paths blocked for generic clients). Named
  bots (Googlebot, bingbot, ClaudeBot, GPTBot…) get `Allow: /` with a few exceptions.
- Feeds, terms and listings weren't fetched, because the rules block them.

---

## ANAPEC (anapec.org) ❓

- `https://www.anapec.org/robots.txt` and the homepage both failed with an HTTPS error:
  *"unable to verify the first certificate"*. Nothing could be checked. A normal browser may work.

---

## Email job alerts: a legitimate way to get the big boards

You subscribe to the IT job alerts of ReKrute, Emploi.ma, Indeed and others with your own
account. They email the offers to you, and the app reads those emails, for example from a
dedicated Outlook folder. This is clearly personal use, because the sites send the offers to you.

- **Upside:** covers the private-sector boards that can't be pulled directly.
- **Cost:** needs mail access, plus a reader for each site's email format.

---

## Scraping: which sites, and how (proposed 2026-11-21, not yet approved)

### Sites that will get a scraper
| Site | How | What is kept |
|---|---|---|
| **Alwadifa-maroc.com** | Read the RSS feed (`/rss`). The feed is meant to be read by programs. | Title, link, publication date, short description |
| **Emploi-public.ma** | Read the HTML offer lists (allowed by `robots.txt`) | Title, organisation, deadline, link. The full text stays on their site. |
| **Emploi.ma** (maybe) | To decide after reading its terms. `robots.txt` lets generic clients in. The terms can be read through a real browser (Chrome), since automated fetches were refused. | — |

### Sites that won't get a scraper
| Site | Why |
|---|---|
| **ReKrute** | The terms forbid extracting offers, and the offers page is blocked for bots. |
| **MarocAnnonces** | `robots.txt` blocks everyone (`Disallow: /`). |
| **Indeed** | `robots.txt` blocks job pages and RSS. |

Scraping these would mean getting around blocks they put up on purpose. They would also likely ban the
IP, and a scraper would break every time they change their pages.
**Use [email job alerts](#email-job-alerts-a-legitimate-way-to-get-the-big-boards) for their offers instead.**

### Proposed design
1. **Database:** Laravel tables `sources`, `companies`, `jobs`, `job_sources`, `collection_runs` (blueprint §7).
2. **One connector per site**, all following the same `JobSourceConnector` contract (blueprint §5):
   - `AlwadifaConnector` (RSS)
   - `EmploiPublicConnector` (HTML)
3. **Polite fetching:**
   - An honest user-agent naming the app.
   - About 1 request every few seconds, never in parallel against the same site.
   - Runs a few times a day via Laravel's scheduler, plus a "Collect now" button on the Sources page.
   - Each run is recorded in `collection_runs`. A failing source doesn't stop the others.
4. **IT filter:** keep only offers matching IT keywords, in French, English and Arabic (for example
   informatique, développeur, réseau, data, DevOps, معلوميات). The keyword list is editable in Settings.
5. **Merge duplicates** across sites (blueprint §8).
6. **Switch off demo data** (`useMockApi: false`) so the app shows the real offers.

### Still to decide
- **Public-sector IT posts too, or private companies only?** Both scraped sources are mostly public
  sector. This decides the IT filter and how useful these first sources are.

---

## Next steps

1. **First real source: Alwadifa RSS.** The simplest and cleanest. It also builds the real pipeline once:
   database tables, the connector contract (blueprint §5), fetching, IT keyword filtering, and turning
   off `useMockApi`. Every later source plugs into this pipeline.
2. **Email job alerts** for ReKrute, Emploi.ma and Indeed.
3. **Emploi-public.ma** (title, date and link only), if public-sector posts are wanted.
4. **"Search on" buttons** for sources that can't be pulled.
5. Optionally, **ask ReKrute** for written permission.

### Open question
**What kind of jobs are you looking for?** If public-sector IT posts are welcome (technicien or
ingénieur informatique in a ministry or university), Alwadifa is a great first source. If only
private tech companies matter, Alwadifa catches few offers, and email alerts should come first.
