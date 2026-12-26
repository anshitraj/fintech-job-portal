# Fintech Jobs

A public job directory for fintech, financial services and crypto. Visitors can browse every indexed role, filter by location and work arrangement, compare salary ranges, check keyword overlap and open the employer’s application without signing up.

## Local setup

Use Node.js 24 and npm. Install optional native dependencies for your platform, including the Typst compiler.

```sh
npm ci
npm run sync
npm run dev
```

Open [the local app](http://localhost:3000). To use a different port, run `npm run dev -- --port 3001`. The first sync needs internet access and may take a few minutes. It fetches employer boards and currency rates. No job listings or customer records are checked into the repository.

For a production build run `npm run build` followed by `npm start`. Use one long-running Node process with persistent writable storage for `.data/`. Back up the SQLite database and preserve your auth secret across restarts. Deploy behind HTTPS. The database, timers and email worker assume a single host. Stateless deployments require an external database and scheduler.

## Product

- **Explore** at `/jobs`. Combine filters for title, skills, company, sector, location, work mode, job type, seniority, posting date, sponsorship and salary. Employer-provided annual salary ranges are preserved. Currency conversions use [ExchangeRate-API](https://www.exchangerate-api.com/) and are approximate.
- **Match** by entering a role, confirming your headline after providing a LinkedIn URL, or reading a text PDF or DOCX locally. Private LinkedIn data is never scraped. Match percentages measure keyword overlap. They do not predict an employer’s decision.
- **Dashboard** at `/dashboard`. An account enables saved jobs, stages, a profile, keyword-based job chat and opt-in email updates. The tracker lists active postings. You can create editable outreach and cover-letter drafts and open a draft in Gmail. Supply your recipient and review before sending. Drafts use local browser storage.
- **Portfolio** at `/portfolio`. Publish work samples or a portfolio under shareable links, see page views and remove pages. Anyone with a link can read published content. Counts include repeat visits and may include crawlers.
- **Studio** at `/studio`. Paste text or import a text-based PDF (up to 12 pages) or Word DOCX (main document body). Edit each section and choose experience-first or education-first ordering. The checklist flags weak openers, missing information and keyword gaps. Tailoring uses rules to tighten common phrases and rank existing skills and achievements for the selected job. Review the proposed changes section by section. A new suggestion uses one rework even if declined. Unchanged drafts, preview and PDF downloads do not use reworks.
- **Page fitting** uses Rust-based Typst to measure the actual single-column A4 output with 10–11.5 pt body type. One page is the default. If the content still overflows after tightening spacing, review suggested cuts, shorten manually or explicitly allow two pages. The same limit applies to auto-apply. Check the rendered PDF before sharing. Imports run locally and use heuristics that may misread tables, multiple columns, icons and dates. Scanned files require OCR first. The server processes text for reworks, preview and PDF exports in memory. Edits stay in tab storage.
- **Auto-apply** in Studio. Download the extension ZIP, extract it and load the directory through Chrome’s developer mode. Prepare a specific application, click the extension on Studio and click it again on the corresponding job page. It checks the URL and ten-minute expiry, then asks before filling empty contact fields and a supported PDF input. The applicant completes custom questions, checks attachments and submits. Embedded forms, redirects and nonstandard controls can require manual entry. Clear loaded data from the popup when finished.

## Plans

| Plan | India | USD | Resume reworks |
| --- | ---: | ---: | --- |
| Basic | ₹199 once | $2 once | 2 per day, 5 per week |
| Starter | ₹499 monthly | $7 monthly | 15 per day |
| Pro | ₹1,499 monthly | $19 monthly | 40 per day |

Starter and Pro also have nonrenewing three-month passes at three times the monthly price. Daily limits reset at midnight in India. Weeks start on Monday. A prior Basic purchase remains after a higher plan expires. Only Studio and assisted form filling require payment. Prices and limits live in `lib/plans.ts` and `lib/membership.ts`.

## Optional services

Copy `.env.example` to `.env.local` for Next.js or set environment variables on the host. Restart after changes. Do not commit secrets.

1. Set `SITE_URL` and `BETTER_AUTH_URL` to the canonical origin without a trailing slash. Use a stable, random `BETTER_AUTH_SECRET` in production. Development creates a local secret when omitted.
2. Email/password works locally. For Google and LinkedIn supply the corresponding client IDs and secrets. Register `/api/auth/callback/google` and `/api/auth/callback/linkedin` on that origin. Enable OpenID Connect on LinkedIn. Account linking is disabled. Account email verification and password recovery are separate launch considerations.
3. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Configure Stripe Checkout and the billing portal for subscription cancellation. Register `/api/billing/webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `customer.subscription.deleted` and `charge.refunded`. Confirm INR and USD support for your account and test checkout, renewal, cancellations and refunds in test mode before enabling real payments. The server verifies membership for every rework, PDF and extension download.
4. For optional alerts configure `SMTP_URL` and `MAIL_FROM`. Users request and confirm an email code from Dashboard → Alerts. The background worker checks every five minutes. It sends new matches after 8 am IST and groups work-sample views into hourly updates. Set `FINTECH_AUTO_SYNC=off` to disable background sync and alerts.

## Listing integrity

`lib/sources.mjs` lists the supported employer boards on Greenhouse, Ashby, Lever, SmartRecruiters and Workday. Some providers can throttle or reject requests. Coverage depends on those boards. The catalog is neither exhaustive nor a guarantee that a posting is genuine or still accepting applicants.

Each successful board refresh replaces its snapshot in a transaction. The app checks roughly every 30 minutes and excludes expired listings and snapshots older than two hours. It filters invalid employer domains, some fee requests and duplicate URLs or identical descriptions within a board. Where a posting date is absent, the UI labels the first observation separately. The employer site has the final word on eligibility and availability.

Review submitted reports with `npm run reports`. To hide or restore a job, run `npm run reports -- block JOB_ID` or `npm run reports -- unblock JOB_ID` on the server. These actions apply to future refreshes too.

## Checks

```sh
npm test
npm run typecheck
npm run build
```

Tests run against an in-memory SQLite database. They cover listing filters, deduplication, salary parsing, matching, posting ages, plan prices, payment validation, entitlement fallback, quotas, resume tailoring and PDF output. Live providers require separate integration testing.
