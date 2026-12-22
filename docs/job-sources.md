# Job sources

Tailr reads public job listings from the sites Malaysians use. Each site is a **connector**
behind one contract (`app/modules/sources/base.py`):

```python
class JobSource(Protocol):
    key: str
    label: str
    async def search(self, query: SearchQuery) -> list[JobCard]   # search results
    async def details(self, ref: JobRef) -> JobDetail              # the full description
```

## Connectors

| Site | Search | Details | Runs on |
|---|---|---|---|
| LinkedIn | Public guest search (`/jobs-guest/jobs/api/seeMoreJobPostings/search`), 10 per page | Public job page (`/jobs-guest/jobs/api/jobPosting/{id}`) | Server |
| Jooble | Official API (`POST https://my.jooble.org/api/{key}`), 100 jobs per search | None: only the start of each ad (about 300 characters) | Server, with `JOOBLE_API_KEY` |
| JobStreet (SEEK) | JSON search API (`/api/jobsearch/v5/search`, `siteKey=MY-Main`) | GraphQL `jobDetails` | **Off** (see below) |
| Indeed, Glassdoor | — | — | Tailr Desktop (planned): their sites block server addresses (tested from AWS, 2026-10-02) |

The LinkedIn connector uses the same requests the site's own logged-out pages make. No
accounts, no logins, no passwords. The parsers are pure functions tested against real
recorded responses in `backend/tests/fixtures/sources/`.

## Jooble and short ads

Jooble gathers jobs from company career pages and other job sites, and offers an official API
for showing them in other products ([guide](https://help.jooble.org/en/support/solutions/articles/60000922689-how-to-connect-to-the-jooble-rest-api),
read 2026-12-22). Its web pages are closed to automatic access, so Tailr never reads them; every
job links to its page on Jooble instead.

- **Key:** free, per country, from https://my.jooble.org/api/about. Without one Jooble is off
  and shown as "Not set up yet."
- **Limit:** 100 searches a day (reset at midnight UTC), shared by everyone. Tailr stops at
  `JOOBLE_DAILY_CAP` (90). Each job title is one search, cached for an hour.
- **Dates:** the API can't filter by date and mixes in older jobs, so Tailr asks for 100 and
  keeps those updated within the person's "Only jobs posted in the last…". The date is when the
  ad was last updated, so the job page says "Updated on Jooble".
- **Short ads:** the job is stored with `detail_status = "short"` and shown everywhere as
  **Short ad, rough match**. The AI is told it sees only the start and not to guess the rest.
- **Same job on LinkedIn:** the one with the full ad is kept.
- **The full ad:** the job's page asks for it (`POST /jobs/full-ad`). Catalog jobs are shared,
  so the pasted text becomes a job of its own that only that person's match points to; the page,
  its place on Jobs and My applications stay. Until then an application can't be prepared
  (`short_ad`), so a CV is never written from a guess.

People who had JobStreet on got Jooble in its place (migration `c3d9a1f7e024`).

## Why JobStreet is off

JobStreet answers every search with 403 (a Cloudflare block page): the last search that worked
was on 13 October 2026, and all 76 in December failed. Its `robots.txt` also rules out
automatic access to the search and job pages (checked 2026-12-22). Tailr doesn't work around a
site's block, so `jobstreet` is no longer in `SOURCES_ENABLED`:

- It isn't searched, and no screen says it is. Screens name the sites from
  `frontend/src/lib/jobSites.ts`.
- Job preferences lists it as off, with how to add one of its jobs: paste the ad.
- A JobStreet link in **Add a job** is answered at once with "Paste the ad's text instead."
- Jobs found there earlier keep their label and link.

The connector stays, for the day JobStreet offers access.

## Being a good citizen

- **Shared cache:** each search is cached for an hour (`SOURCE_SEARCH_CACHE_SECONDS`), so
  many users with similar job preferences cost one request.
- **Rate limit:** `SOURCE_REQUESTS_PER_MINUTE` per site across all workers (Redis), plus a
  short random pause before each request and at most two requests at a time per site.
- **Circuit breaker:** three failures in a row (or a 403/429/999) rest the site for ten
  minutes; the UI says it isn't answering instead of retrying hard.
- **Kill switch:** remove a key from `SOURCES_ENABLED` to switch a site off everywhere.
- **Run log:** every search and detail fetch is recorded in `source_runs` (status, results,
  duration, error), to spot a site that changed its pages. Admin › Overview turns the last
  24 hours into **job-site health** per site (Healthy, Worth a look, Failing).
- **On demand only:** besides the daily update, a site is searched only when someone asks:
  **Find new jobs now**, **Save and find jobs**, or **Check now** on Job preferences (which
  never runs just because the page opened).

## Normalised data

`JobCard`: source, external id, URL, title, company, location, posted time (absolute; relative
texts like "19h ago" are converted), salary text and parsed monthly RM range
(`salary.py`), work mode, employment type, snippet, logo.

Salary parsing understands "RM 15,000 – RM 20,000 per month", "MYR 20K-MYR 25K / month",
yearly figures (divided by 12) and ignores hourly rates and other currencies.

## Adding a source

1. `app/modules/sources/<site>.py` with `parse_search`/`parse_details` (pure) and a class with
   `key`, `label`, `search`, `details` using `http.fetch` (rate limit, breaker, jitter).
2. Record real responses into `tests/fixtures/sources/` and test the parsers.
3. Register it in `registry.py`, add the key to `SOURCES_ENABLED`, and add its name to
   `frontend/src/lib/jobSites.ts`.

## Terms of service

Reading public listings at low volume, cached and rate-limited, is how Tailr operates. Before
any public launch, get legal advice on each site's terms, and keep "paste a job link" (any
site) as the fallback that always works.
