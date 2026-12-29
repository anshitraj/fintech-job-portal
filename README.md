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

## Company directory

Browse `/companies` by company country, sector, YC stage, reported funding round or current hiring. A startup can have a profile without a listed opening. The hiring score is the sum of the fractions of open roles posted in the past 30 days (3 points), with annual salary (3), work arrangement (2), location (1) and employment type (1). The score is rounded once. An empty board has no score. This is an original measure of listing transparency and freshness.

The reviewed catalog in `lib/startups.json` uses [YC directory](https://www.ycombinator.com/companies) records via [YC-OSS](https://github.com/yc-oss/api) and local PNG copies of company marks. Logos belong to the respective companies. YC batch and company maturity are separate from funding rounds. Only set a reported round together with an evidence URL. A reported round may be historical. Review the company's own site before adding a feed. Each feed uses a provider code and board slug. Leave it empty for profiles with no supported employer feed or a board already in `lib/sources.mjs`.

Run `npm run sync` for live jobs. YC-hosted boards are used only when the employer directs candidates there. Each posting must also have a matching job page and application link. A rate limit pauses YC lookups. Failed checks on these new feeds remove their listings until a successful refresh. No job is imported from a company profile or hiring flag alone.

## Product

- **Explore** at `/jobs`. Combine filters for title, skills, company, sector, location, work mode, job type, seniority, posting date, sponsorship and salary. Employer-provided annual salary ranges are preserved. Currency conversions use [ExchangeRate-API](https://www.exchangerate-api.com/) and are approximate.
- **Match** by entering a role, confirming your headline after providing a LinkedIn URL, or reading a text PDF or DOCX locally. Private LinkedIn data is never scraped. Match percentages measure keyword overlap. They do not predict an employer’s decision.
- **Onboarding** at `/onboarding`. New email, Google and LinkedIn signups can add a resume, choose a target role and share how they found the service. All three steps are optional. The reviewed skills and role become the profile headline. SQLite stores the headline, referral selection and completion time. Imported text stays in this tab until the applicant uses a tool that processes it.
- **Dashboard** at `/dashboard`. An account enables saved jobs, stages, a profile, keyword-based job chat and opt-in email updates. The tracker keeps dated stage changes when a posting disappears. Older records without job metadata show an identifier and last stage. Removing an application deletes its history. The same job ID or a matching employer and title triggers a repeat warning. Each employer has a profile showing open roles and hiring locations. You can create editable outreach and cover-letter drafts and open a draft in Gmail. Drafts use local browser storage. The application tracker uses manual stage changes and orders applications by their last update. Opening an employer link does not record an application.
- **Saved searches** store up to 20 sets of filters. Turn on daily alerts per search and confirm email delivery. The digest combines enabled searches, excludes tracked applications and includes up to eight new openings. With no enabled searches it uses the profile.
- **AI matches** on the dashboard shortlists up to 18 jobs by role and keywords. Clicking Rank with Gemini shares the reviewed text and job excerpts with Vertex AI. Up to five recommendations include exact excerpts from both inputs. Requests are limited to six per hour.
- **Portfolio** at `/portfolio`. Publish work samples or a portfolio under shareable links, see page views and remove pages. Anyone with a link can read published content. Counts include repeat visits and may include crawlers.
- **Studio** at `/studio`. Paste text or import a text-based PDF (up to 12 pages) or Word DOCX (main document body). Students see education and projects first. Other applicants see the optional summary and experience first. Add roles, projects, education and career breaks in the editor. Keep a master copy in this tab and select one to three similar active postings for each review. Each match cites the source role when comparing postings. The checklist estimates how many bullets give a number or concrete outcome, flags filler and asks for missing details. Applicants should confirm accuracy and spelling. Basic tailoring uses rules to tighten common phrases and rank existing skills and achievements. When configured, Gemini can propose a summary and rewrite bullets for the actual job description. Review the proposed changes section by section. A new suggestion uses one rework even if declined. Unchanged drafts, preview and PDF downloads do not use reworks.
- **Page fitting** uses Rust-based Typst to measure the actual single-column A4 output with 10–11.5 pt body type. One page is the default. If the content still overflows after tightening spacing, review suggested cuts or shorten manually. Only applicants selecting 5+ years can opt into a second page. The renderer still tries to fit one page first. The same limit applies to auto-apply. Check the rendered PDF before sharing. Imports run locally and use heuristics that may misread tables, multiple columns, icons and dates. Scanned files require OCR first. The server processes text for reworks, preview and PDF exports in memory. Edits stay in tab storage. You can explicitly save up to 30 named copies of resume text and contact details using SQLite or configured private storage. Saving and restoring require an active plan. Deletion remains available after expiry. Protect the database and backups accordingly.
- **Auto-apply** in Studio. Download the extension ZIP, extract it and load the directory through Chrome’s developer mode. Prepare a specific application, click the extension on Studio and click it again on the corresponding job page. It checks the URL and ten-minute expiry, then asks before filling empty contact fields and a supported PDF input. Complete custom questions and check attachments. Reopen extension v1.1 on the same page for final review. Submission requires an explicit click, a native HTTPS form with a same-origin POST, one clear submit button, the prepared email and the attached PDF. The extension checks for changes and blocks repeat attempts within the browser session. Check the employer confirmation before marking applied. Other forms require manual submission. Embedded forms, redirects and nonstandard controls can require manual entry. Clear loaded data from the popup when finished.

## Engineering resumes

Resume Studio offers four single-column formats. Classic uses a centered serif heading, Technical leads with skills, Projects leads with project work and Compact uses tighter spacing. Student profiles start with education by default. Changing the summary setting hides the draft from tailoring, previews and exports without deleting the local text. The PDF engine measures the typeset page before adjusting whitespace. The permitted range is 10–12 point body text and margins of at least half an inch.

The local ATS readiness checklist gives equal weight to twelve contact, structure and writing checks. Keyword overlap is calculated separately from the selected job skills. Neither predicts an employer decision. Bullet prompts ask for real results. The optional Gemini workflow proposes changes for review and checks the supplied numbers against the source.

Design references include the [Harvard tech resume](https://careerservices.fas.harvard.edu/resources/harvard-college-resume-example-tech/), [MIT bullet guidance](https://capd.mit.edu/resources/resumes-writing-about-your-skills/), [University of Florida technical resume guide](https://careerhub.ufl.edu/resources/technical-resume-guide/) and [Greenhouse parsing limitations](https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse).

## Outreach

Choose **Draft cold email** on an active job. Pick a hiring manager, recruiter, founder or employee and choose a goal. The free playbook covers email, LinkedIn messages, connection notes and X DMs. The manual editor also supports cover letters.

**Match with Gemini** sends reviewed achievement lines and posting excerpts to Vertex AI. The model ranks up to three pairs of IDs. The server resolves them against the submitted resume lines and current job description. It ignores unknown IDs, duplicate examples and all generated wording. The recipient, name fields, personal note, template, link and closing stay local. Check for identifying details inside the achievements before sharing. The original PDF or DOCX stays in the browser. Accounts can match six times a minute and 60 times an hour, independently of paid resume reworks. You can pick examples by hand or change channels without another request.

**Use my own wording** saves a channel template in this browser. The browser fills bracketed fields in a single pass. `[Proof]` inserts a single result, `[Proofs]` inserts the chosen examples in order, and `[Detail]` quotes the first matched job excerpt. The default keeps the job excerpt in the review panel. For single examples and DMs, common resume action verbs get an "I" prefix and sentence punctuation. Multi-example email lists keep the bullet text. Check all claims, especially when switching between roles. No typos are added.

Word counts are suggested ranges. A metric, link and question are all optional. LinkedIn invitations have a 199-character limit and skip the ask. Edit before copying or opening Gmail. Marking a message sent unlocks a same-thread follow-up after four days. A second follow-up needs a different update. No outreach is sent automatically.

## Gemini resume tailoring and outreach on Vertex AI

Set one authentication method in `.env.local` or in the hosting environment. Restart the server. Leave both blank to use basic tailoring and manual outreach without sending data to Google.

- For a quick test, set `VERTEX_AI_API_KEY` to a [Vertex AI express mode key](https://docs.cloud.google.com/gemini/platform/models/start/express-mode). This uses the global projectless endpoint and defaults to `gemini-3-flash-preview`. Keep the key server-side.
- For a Google Cloud project, enable the Vertex AI API and give the runtime identity permission to invoke Gemini in that project. Set `VERTEX_AI_PROJECT` to the project ID. Use [Application Default Credentials](https://docs.cloud.google.com/docs/authentication/provide-credentials-adc), such as an attached service account in production or `gcloud auth application-default login` for local development. The defaults are `global` and `gemini-3.5-flash`. Set `VERTEX_AI_LOCATION` or `VERTEX_AI_MODEL` to override as needed. A configured API key takes precedence over the project.

From an active job with a description, choose **Rework resume** and then **Tailor with AI**. Applicants can choose Gemini or basic tailoring. Only the Gemini option shares resume sections and posting text with Google. The server omits header fields and filters common inline contact details. Section text can contain identifying details. Review sensitive information before sharing. The server looks up the posting by ID and checks the model’s quotes and references against the inputs. The matching is approximate. Confirm every claim, metric and gap in the review before accepting any changes.

Only paid accounts can invoke tailoring. A reservation prevents duplicate in-flight AI reviews and expires after two minutes if the process exits. A changed draft counts as a rework. Failed or unchanged responses release the reservation, with up to six unsuccessful attempts per hour. Google may charge for processed requests even when no rework is used. The app does not store the prompt or response in the database.

## Plans

| Plan | India | USD | New job prompts per rolling 30 days | Resume reworks |
| --- | ---: | ---: | ---: | --- |
| Free | ₹0 | $0 | 5 | — |
| Pro | ₹199 monthly | $3.99 monthly | 30 | 15 per day |
| Lifetime | ₹499 once | $19 once | 100 | 40 per day |

The home page and `/pricing` use the same catalog as Stripe. New purchases use monthlyPro or lifetime. Earlier Basic, Starter and Pro memberships retain their original terms. Daily rework limits reset at midnight in India. Direct applications remain free.

Choose **Copy agent prompt** on the homepage for unlimited job search prompts. Choose **Personal agent prompt** in a listing to prepare a specific application with Muse, Claude, Grok, Codex or another assistant. The editor imports resume examples locally. Preparing a role sends the job ID to the server to check availability and record one slot. Edits and switching assistants within 30 days use the same slot. Applicants review the text before copying it into their own assistant. No third-party agent is contacted by the portal. The prompt asks for a final manual review. External tools are independent and may charge for usage.

## Storage, discovery and readiness

Run `npm run setup:check` for a secret-free configuration report. It exits nonzero when production settings are incomplete. It reads bucket metadata if enabled and makes no paid AI or mail requests.

The app uses a long-running Node server and a persistent private `.data` directory for SQLite, including Better Auth users, job feeds, alert settings and the version index. Supabase Storage is optional for new saved resume contents. Keep the SQLite database and backups even with object storage enabled.

1. Choose a dedicated Supabase project. Set server-only `SUPABASE_URL` (hosted project URL), `SUPABASE_SECRET_KEY` and `RESUME_STORAGE_KEY` (a separately generated 32-byte key in hex). Generate the latter in a secure terminal with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Keep a private backup of this key. Changing or losing it makes existing encrypted versions unreadable.
2. Run `npm run storage:setup` once. It creates the private `fintech-private-resumes` bucket if needed, rejects public buckets, then saves, reads and removes a fictional encrypted version. Keep storage policies closed to browser clients. Only the server uses the secret key. No public links are generated.
3. Restart the service. Newly saved versions use encrypted objects bound to owner and version. Existing local versions stay local. Always use the same storage project and key. When storage is unavailable, saving fails explicitly. With all three settings absent new saves use SQLite.

Set the canonical HTTPS `SITE_URL` to enable crawler access. `/robots.txt` blocks indexing on unconfigured and HTTP installations. `/sitemap.xml` lists public routes, companies and active openings up to 50,000 URLs. `/jobs/[id]` renders a public employer link and only emits job markup when the underlying posting has date, description and usable location data. Homepage FAQ markup uses the visible answers. `/llms.txt` links to public content. Private pages and APIs send a noindex header. Authenticated JSON writes check browser origin and content type. Keep HTTPS enabled at your reverse proxy.

The mark lives in `lib/brand.ts`. Run `npm run brand` after changing it and commit the app icon and email PNG. Email embeds the PNG without loading a tracking image. Daily job matches show dates and original annual pay when supplied.

## Optional services

Copy `.env.example` to `.env.local` for Next.js or set environment variables on the host. Restart after changes. Do not commit secrets.

1. Set `SITE_URL` and `BETTER_AUTH_URL` to the canonical origin without a trailing slash. Use a stable, random `BETTER_AUTH_SECRET` in production. Development creates a local secret when omitted.
2. Email/password works locally. For Google and LinkedIn supply the corresponding client IDs and secrets. Register `/api/auth/callback/google` and `/api/auth/callback/linkedin` on that origin. Enable OpenID Connect on LinkedIn. Account linking is disabled. With mail configured, new email accounts receive a verification link valid for one hour. Verification is optional. A verified social signup receives a welcome message. The sign-in form offers a 30-minute password reset link and sends a confirmation when a reset succeeds.
3. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Configure Stripe Checkout and the billing portal for subscription cancellation. Register `/api/billing/webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `customer.subscription.deleted` and `charge.refunded`. Confirm INR and USD support for your account and test checkout, renewal, cancellations and refunds in test mode before enabling real payments. The server verifies membership for every rework, PDF and extension download.
4. Set `SMTP_URL` (SMTP connection URL from your email provider), `MAIL_FROM` (verified sender), and `SITE_URL` to enable outgoing mail. Use the same HTTPS origin as Better Auth. Without a sender, browsing and local sign-up still work. Run `node scripts/email-preview.mjs` to view eight examples in `previews/Email-previews.html` with placeholder data and inactive links.

### Email delivery

- Only confirmed subscribers receive job or portfolio updates. Request a code in Dashboard → Alerts and enter it within 15 minutes. Digests use the saved profile after 8 am IST and portfolio view messages are grouped hourly. A link in each message allows unsubscribing without logging in. Link previews cannot unsubscribe people by opening the URL.
- A verified Stripe Checkout purchase queues one plan confirmation for the account. The checkout ID handles webhook and browser retries. A failed send gets up to six attempts. The payment provider handles renewal invoices. The mail worker never sends applications, cover letters or outreach.
- A running Node process handles queued mail every five minutes. `FINTECH_AUTO_SYNC=off` controls job ingestion separately. Leave SMTP settings empty to disable all outgoing mail.

## Listing integrity

`lib/sources.mjs` lists the supported employer boards on Greenhouse, Ashby, Lever, SmartRecruiters, Workday, Workable, Teamtailor, Binary, Kula and Breezy. Some providers can throttle or reject requests. Coverage depends on those boards. The catalog is neither exhaustive nor a guarantee that a posting is genuine or still accepting applicants.

Each successful board refresh replaces its snapshot in a transaction. The app checks roughly every 30 minutes and excludes expired listings and snapshots older than two hours. It filters invalid employer domains, some fee requests and duplicate URLs or identical descriptions within a board. Where a posting date is absent, the UI labels the first observation separately. The employer site has the final word on eligibility and availability.

Open `/jobs?discovery=Social` to see roles discovered through X and LinkedIn. The source filter uses `lib/discovery.mjs`, which maps public job identifiers to platforms. Each identifier must still be present in the active employer feed. A cross-post gets both labels on the same role. The CSV, personal contacts and unconfirmed posts stay out of the public repository. To add a match, compare the employer, role, location and responsibilities with an active record before associating its ID with a platform. The original social post date never substitutes for an employer posting date.

For companies without a whole-board feed, `lib/listings.mjs` holds reviewed application destinations. `lib/direct.mjs` checks current career pages, public job metadata, application forms or public job feeds for those roles. Multiple positions on a shared application page are separate choices. Closures, expired deadlines and removed form options drop out of the directory. A transient failure preserves the original timestamp for up to two hours. Public discovery labels come from the original post. A general hiring announcement may correspond to multiple openings at the same employer.

Public career-page adapters follow only configured board links and require matching organization and posting identifiers. Workable groups locations by posting code. The Paytm Payments Services feed drops empty descriptions and keeps the newest listing with the same title, location, work mode and employment type.

Review submitted reports with `npm run reports`. To hide or restore a job, run `npm run reports -- block JOB_ID` or `npm run reports -- unblock JOB_ID` on the server. These actions apply to future refreshes too.

## Checks

```sh
npm test
npm run typecheck
npm run build
```

Tests run against an in-memory SQLite database. They cover listing filters, deduplication, salary parsing, matching, posting ages, plan prices, payment validation, entitlement fallback, quotas, resume tailoring and PDF output. Live providers require separate integration testing.
