# Gateway CW

Standalone Angular and Tailwind site with a Python FastAPI function and PostgreSQL. Both / and /gatewaycw serve the page. All application requests use the same origin under /api. AF0FR links and contact addresses are public page content. The map uses OpenStreetMap tiles.

## Local development

Use Node 22.14+ (22.x), Python 3.12+ and a dedicated PostgreSQL database. From the repository root run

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

## Independent deployment

1. Create a new Neon project for Gateway CW. Use its direct connection string with SSL in DATABASE_URL when running `python -m app.initialize` once per fresh database. This creates the activity, membership, verification, mail and announcement tables. No existing members or subscriptions are imported.
2. Push this repository to its own remote and import it as a new Vercel project at the repository root. Use the Angular preset. vercel.json builds the frontend, routes /api requests to api/index.py and schedules mail retries.
3. Set Vercel production variables from .env.example. Use the new Neon pooled URL for DATABASE_URL. Set GCW_SITE_URL to the full HTTPS origin of this deployment. Set GCW_FOUNDER_EMAIL before registration to reserve member 0001 for AF0FR. Configure a dedicated SMTP sender, host, credentials and port. Defaults use STARTTLS on 587. For implicit TLS use port 465 and SMTP_USE_SSL=true. SMTP_NOTIFICATION_EMAIL is optional for administrator notices. Set CRON_SECRET to a new random secret, for example the output of `openssl rand -hex 32`.
4. Give previews a separate Neon branch, preview site URL, test sender and separate secrets. Keep production credentials scoped to production. Redeploy after changing settings.
5. Verify /api/gateway-cw/activity returns JSON, then test signup, the emailed link, printing and recovery with a controlled mailbox. Test scheduling and ending a net on preview. Anyone can publish or end a net, as on the original site. Messages are public and nets expire two hours after starting. Contact logging stays in NetLogger.

Verification emails send immediately. Confirmation triggers welcome and optional admin mail. Failed deliveries remain queued for later confirmations and a daily authenticated Vercel cron at 12 UTC. To process due mail manually with the target database and SMTP configured, run `python -c 'from app.routes.membership import flush_mail; flush_mail()'`.

## Verification

Run `npm run build`. In the activated Python environment run the following with a disposable direct PostgreSQL URL. Integration tests create and remove isolated schemas and mock email delivery. Without GCW_TEST_URL only validation runs.

```sh
GCW_TEST_URL='postgresql://user:password@localhost/gcw_test' python -m unittest discover -s tests -v
```
