# Gateway CW

The homepage tells how poles along the King’s Trace gave Telegraph Road its name. It links the 1850 People’s Line to local history and distinguishes the documented 1853 Meramec cable from the uncertain original crossing. Map lines are illustrative. Keep archival links beside historical claims.

Standalone Angular and Tailwind site with a Python FastAPI function and PostgreSQL. Both / and /gatewaycw serve the page. All application requests use the same origin under /api. AF0FR links and contact addresses are public page content. The map uses OpenStreetMap tiles.

## Local development

Use Node 24.15+ (24.x), Python 3.12+ and a dedicated PostgreSQL database. From the repository root run

```sh
npm ci
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
```

Set DATABASE_URL in .env to your development database connection string. Configure SMTP for signups. For a local mail catcher without TLS, set SMTP_USE_STARTTLS=false and leave SMTP_USERNAME empty. Set SMTP_FROM_EMAIL to a valid sender.

```sh
python -m app.initialize
python -m uvicorn api.index:app --reload
```

Run `npm start` in a second terminal. Open http://localhost:4200. The Angular dev server proxies /api to local port 8000. Static content, the map and Morse practice can run with just Angular.

### Local frontend with the live API

Run `npm run start:remote` and open http://localhost:4200. Only Angular runs locally. The development server forwards /api requests over HTTPS to gatewaycw.onrender.com, which connects to Neon. No local Python server or database credentials are needed. Visit http://localhost:4200/api/health to check the connection.

**This uses production data.** Submissions, emails and admin actions are real. Membership links open gatewaycw.net and sign-in sessions are separate from localhost. Use `npm start` with a local backend for isolated testing.

## Dependency and secret checks

Use `nvm use` with the repository’s .nvmrc. Angular 22 runs with TypeScript 6. The app explicitly retains zone-based change detection for HTTP callbacks and timers. The project .npmrc disables dependency lifecycle scripts. Run `npm ci`, `npm audit` and `npm run build` when updating the lockfile. CI fails on high or critical npm findings.

Run `sh scripts/scan-secrets.sh` to scan all local Git refs with redacted output. Linux x86-64 uses a checksum-verified Gitleaks release cached under the user cache directory. Other systems need Gitleaks 8.28 or newer on PATH. CI fetches full history. For a new clone with standard Git hooks and no existing pre-push hook, enable local checks with

```sh
hook=$(git rev-parse --git-path hooks/pre-push)
test ! -e "$hook" && install -m 755 scripts/scan-secrets.sh "$hook"
```

Refresh the installed copy after scanner changes. If a hook already exists, integrate the scan into it. Never commit production values, even in the tracked .env.example template.

## Community tools

Run `python -m app.initialize` against an existing local database to add the community columns and shift table. Members can share a four-character grid square and opt into public attendance rankings independently while listed. Removing the listing clears both. The map displays counts by square. Rankings include completed nets only and share ranks for ties.

Operators can assign one-hour UTC shifts on the hour. Assignments appear on Nets and do not start a net or grant operator access. For a completed net, paste the verified NetLogger call sign column, review matches and confirm the additions. Use individual check-ins for corrections. Mark Telegraph Road event nets explicitly to enable printable certificates under My check-ins. The listening log separately generates personal reception QSL images on the device.

Progressive groups on Learn adds a character at 90% accuracy. The pool resets on leaving the page.

## Deployment

Vercel serves Angular and proxies /api requests to https://gatewaycw.onrender.com/api through vercel.json. The root-level Python files and directories are excluded from the Vercel build. Render runs `uvicorn api.index:app --host 0.0.0.0 --port $PORT` with dependencies from requirements.txt.

1. Create a new Neon project for Gateway CW. Use its direct connection string with SSL in DATABASE_URL when running `python -m app.initialize` once per fresh database. This creates the activity, membership, verification, mail and announcement tables. No existing members or subscriptions are imported.
2. Push this repository to its own remote and import it as a new Vercel project at the repository root. Use the Angular preset. vercel.json builds the frontend, forwards /api requests to Render and schedules mail retries.
3. Set Render production variables from .env.example. Use the new Neon pooled URL for DATABASE_URL. Set GCW_SITE_URL=https://gatewaycw.net. Set GCW_FOUNDER_EMAIL before registration to reserve member 0001 for AF0FR. Configure a dedicated SMTP sender, host, credentials and port. Defaults use STARTTLS on 587. For implicit TLS use port 465 and SMTP_USE_SSL=true. SMTP_NOTIFICATION_EMAIL is optional for administrator notices. Set CRON_SECRET to a new random secret, for example the output of `openssl rand -hex 32`.
4. Set the same CRON_SECRET in Vercel production and Render for /api/mail. Verify scheduled delivery after deployment. The static rewrite also points preview builds at production. Before preview write tests, change the preview rewrite to a separate backend. Give previews a separate Neon branch, preview site URL, test sender and separate secrets. Keep production credentials scoped to production. Redeploy after changing settings.
5. Verify /api/gateway-cw/activity returns JSON, then test signup, the emailed link, printing and recovery with a controlled mailbox. Test scheduling and ending a net on preview. Only operators can schedule, publish, cancel or end nets. Messages are public and nets expire two hours after starting. Contact logging stays in NetLogger.

For Resend HTTPS delivery on Render Free, set RESEND_API_KEY and SMTP_FROM_EMAIL (a sender on your verified domain). This selects Resend for all application email. Leave SMTP_HOST, SMTP_USERNAME and SMTP_PASSWORD unset. Without RESEND_API_KEY the app uses SMTP. Provider failures never trigger a second send via SMTP.

Verification emails send immediately. Confirmation triggers welcome and optional admin mail. Failed deliveries remain queued for later confirmations and a daily authenticated Vercel cron at 12 UTC. To process due mail manually with the target database and SMTP configured, run `python -c 'from app.routes.membership import flush_mail; flush_mail()'`.

## Deployment verification

The schema initializer runs the entire schema in one transaction. Use `python -m app.initialize --sql` to print the same SQL for a dedicated Neon SQL editor session. It contains no secrets. Apply it to an empty, dedicated database first. Check the Neon restore window and rehearse restoring to an isolated branch before opening membership.

Preview builds discourage indexing and disable analytics. To enable optional production page counts, enable Vercel Web Analytics for this project, set GCW_ANALYTICS=true in Production and redeploy. Confirm that member and admin URLs are excluded.

After launch run `node scripts/smoke.mjs https://YOUR-DOMAIN` with the canonical site address. This checks static page titles and canonical links, sitemap, database readiness, public net status and community statistics. Set the GitHub Actions **variable** GCW_PUBLIC_URL to the same address to activate daily checks. Leave it unset before launch. No provider credentials are used by the smoke test. It does not send email, register anyone or change net state.

## Operator setup

Set GCW_ADMIN_EMAILS and GCW_OPERATOR_EMAILS to comma-separated email addresses in the server environment. Operators can publish and end nets and manage attendance. Administrators can also set launch dates and manage announcements and email. Each person must join and sign in at /members using their assigned address, then select Use my member account at /admin. Lock controls hides the controls. Sign out at /members to end the session. Operator actions are written to server logs with the member number.

Leave GCW_OPERATOR_KEY blank on new deployments. Either email list disables legacy key access. When removing the last email, also remove any legacy key. Redeploy after environment changes.

Dates start blank. Administrators can set a first Tuesday date for the monthly 80m roundtable and any Tuesday for the weekly 40m net in Regular net launch dates. Clear the respective field to pause it. Times stay at 7 PM and 7:30 PM Central. A one-off scheduled net takes priority in the status display. Calendar downloads cover a single occurrence.

Membership link requests retain the five-minute delay per address. GCW_REQUESTS_PER_HOUR defaults to 40 per requesting network address as seen by the API. Verify that the hosting proxy preserves distinct client addresses before launch. Check /api/health after initializing the database. It checks the application tables and initial activity row without returning credentials.

When using GCW_SITE_URL, set it for both build and runtime in the correct environment. Otherwise expose Vercel system variables. Production uses VERCEL_PROJECT_PRODUCTION_URL and Preview uses VERCEL_URL. Keep preview settings separate and leave the local http://localhost:4200 value out of Vercel. The build generates route metadata, robots.txt and sitemap.xml for that origin. Verify deep links to /nets, /events, /learn, /history, /archive, /members and /admin after deployment.

## Community features

Run `python -m app.initialize` against each dedicated database before deploying this version, including any existing Gateway CW database. It adds the new tables and columns without resetting memberships. Previously completed nets cannot be reconstructed from Phase 1.

- **Members** — At /members, use the existing email link flow to sign in. Confirming the link starts a seven-day session in that browser. Sign out on shared devices. Members can print certificates, review check-ins and change email and directory preferences separately.
- **Directory** — /directory searches only opted-in listings. Public fields are member number, name and call sign. Existing and new members start unlisted.
- **Net history** — /nets lists completed nets, including automatic two-hour closures. Canceled future nets are discarded. Historical dispatches remain public. Keep private information out of dispatches.
- **Awards** — At /admin, refresh completed nets, select the correct session and use NetLogger records to enter each verified call sign or GCW number. Repeat entries count once. Remove erroneous entries with the same identifier. Members earn dashboard badges at 1, 5 and 10 distinct nets. The public history shows aggregate member counts.
- **Announcements** — Publish from /admin to the homepage. Email is optional and requires confirmation. Publishing queues current subscribers and starts a worker with a 45-second processing budget. Refresh the queue and use Process queue for larger lists. Each email includes an unsubscribe link. The daily mail job also attempts one batch. Failed messages become eligible after 15 minutes and stop retrying after eight attempts. Unsubscribing or withdrawing a notice cancels queued deliveries. Sent messages cannot be recalled.

## Education and history

- **Practice** — /learn uses Web Audio for International Morse. Set character speed, effective Farnsworth speed and pitch. The copy drills score normalized letters, digits and word spaces using edit distance. Generated call signs and net exchanges are for listening practice only. Focus the straight key and hold Space, or hold the key on a touchscreen. The decoder uses character speed to distinguish dots, dashes and pauses.
- **Daily dispatch** — The homepage links to a rotating set of 14 history-inspired practice messages. The first graded attempt each UTC day counts toward statistics. Replays are available. By default scores use local storage. Members can opt in to sync future results in /members. Only aggregate progress and the latest daily result are saved to the account. Turning sync off preserves the previous account totals. Practice does not affect attendance awards.
- **History and archive** — /history connects eleven milestones to the original accounts and related Morse exercises. /archive includes zoom controls, Library of Congress links and a searchable research catalog. Source data lives in src/app/collection.ts.
- **Special event** — /events includes a check-in simulation and a printable listening log. Enter UTC date and time manually. The log persists only in the current browser on this origin. Print it before clearing browser data. Official check-ins remain in NetLogger.

## Verification

Run `npm run build` and `node --experimental-strip-types --test tests/*.test.mjs`. Install test dependencies with `python -m pip install -r tests/requirements.txt`. In the activated Python environment run the following with a disposable direct PostgreSQL URL. Integration tests create and remove isolated schemas and mock email delivery. Without GCW_TEST_URL only validation and operator tests run.

```sh
GCW_TEST_URL='postgresql://user:password@localhost/gcw_test' python -m unittest discover -s tests -v
```


## Release checks

GitHub Actions builds the frontend and tests the scheduler, Morse timing and FastAPI routes using an isolated PostgreSQL instance. Before promoting a database change, snapshot the target database, rehearse initialization on a separate branch and verify the API and member sign-in there. If a rollback is needed, restore the snapshot to a separate branch, check memberships and attendance, and switch the deployment database URL only after validation.

## Telegraph Road research

The history chapter links use /history#construction, #meramec, #route, #oakville, #instrument and #questions. Keep comparisons at the correct scale. The two Oakville maps pan independently. The historic plate is a collection of insets with different scales and cannot be treated as a surveyed overlay. Its original full-resolution image loads when the comparison comes into view. The working model uses International Morse, a simulated register and synthesized clicks.

- [Tal P. Shaffner, The Telegraph Manual, 1859, pp. 663–664](https://www.e-rara.ch/download/pdf/15681374.pdf#page=8) names the builders and describes major river crossings.
- [Oakville plat, 1909, p. 45](https://commons.wikimedia.org/wiki/File%3APlat_book_of_St._Louis_County%2C_Missouri_%28Page_45%29_%28McDermott_%26_Hayden%27s_Hanover_Heights_Add.%2C_on_Brannon_Tract_survey_1953%2C_in_Carondelet_Township%2C_44-6%3B_Oakville%2C_Carondelet_Twp._4_-_DPLA_-_f915609616ce0ce1af52dc10322ec2ff.jpg) by Northwest Publishing Company, Missouri Historical Society via DPLA and Wikimedia Commons. No copyright in the United States according to the catalog. Stored as oakville-1909.jpg.
- [Barclay instruments, 1908](https://www.loc.gov/pictures/item/2013647215/), Library of Congress, LC-USZ62-37570. No known restrictions on publication. Stored as barclay-1908.jpg.
- [Telegraph switchboard, Chicago Union Station, 1943](https://www.loc.gov/item/2017843914/), Jack Delano photograph, Library of Congress, LC-DIG-fsa-8d24981. The record states no known restrictions and the FSA/OWI collection is in the public domain. Stored as switchboard-1943.jpg.
- [1961 photo job index](https://images.mohistory.org/files/derivatives/P0403/P0403_Series%206%20Job%20Index.pdf#page=45) is a research lead only. The 12 negatives have not been examined.

Run `python -m app.initialize` before deploying to add gcw_leads. Signed-in members can submit notes and an optional JPEG, PNG or PDF up to 2 MiB at /archive#archive, limited to five submissions per 24 hours. Files are stored in the dedicated database. Only administrators can list or download leads in /admin. The API checks size and file signature only. Treat downloads as untrusted and scan them before opening. Marking a lead reviewed keeps it private. Verify provenance, permission and requested credit before adding any record to the curated collection.
