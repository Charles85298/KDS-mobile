# KDS Mobile 23 — website template

A responsive mobile mechanic website using the original red, black and white design. Includes all 69 repair services, a customer request form, a staff portal, a video library with YouTube Shorts, and a Cloudflare D1 database migration.

## What is included

- `docs/` — plain HTML, CSS and JavaScript with no frontend build step.
- `docs/config.js` — public contact details and Turnstile site key.
- `worker/` — Cloudflare Worker API and passwordless staff administration.
- `migrations/0001_initial.sql` — D1 database schema.
- `wrangler.toml` — Worker configuration and database binding.
- `tests/` — local automated tests using SQLite and mocked Cloudflare verification.

The hero photograph is an AI-generated illustration based on the original design, not an actual photo of the mechanic or his vehicle. Replace it with an approved business photo if preferred. The business's actual phone, email, service area, and YouTube channel have not been provided; the template uses neutral contact copy until those details are entered.

## Recommended production architecture

GitHub repository → Cloudflare Workers automatic deployment → Cloudflare D1 and Access. This keeps the source in GitHub and gives the public website a working server-side form. The website and backend will have the same origin, avoiding unnecessary CORS configuration. GitHub Pages is static and has restrictions on commercial hosting; use Cloudflare to serve the live business site and GitHub for version control. See [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

### Step 1 — Put the source in GitHub

1. Create a GitHub repository named `kds-mobile-23`.
2. Extract the ZIP and upload all its contents to the repository root (not the outer ZIP folder).
3. Keep the repository private if desired; Cloudflare can connect to it after authorization.
4. Do not upload customer records, credentials, secret values, local D1 files, or `.dev.vars`.

### Step 2 — Create the Cloudflare database

Install Node.js 24 LTS and open a terminal at the repository root (where `wrangler.toml` is).

```sh
npm install
npx wrangler login
npx wrangler d1 create kds-mobile-23
```

Copy the database ID returned by Wrangler into `wrangler.toml`, replacing the placeholder UUID. Keep the binding named `DB`. Apply the database migration:

```sh
npm run db:remote
```

This creates empty tables; there are no invented customer requests or videos. The database ID is a resource identifier, not a secret. Never overwrite an existing D1 database or apply this migration to an unrelated project.

### Step 3 — Set up Cloudflare Turnstile

Create a Turnstile widget in the Cloudflare dashboard. Add the actual production hostname and, if using it for testing, your Worker hostname. Enter the public site key in `docs/config.js` under `turnstileSiteKey`. Keep the secret key out of the repository. Store it in the Worker using:

```sh
npx wrangler secret put TURNSTILE_SECRET
```

If Wrangler prompts to create the Worker first, complete Step 4, then return to this command. Do not make the site publicly available for real submissions until these settings are in place. The API rejects submissions until both server-side verification and the correct frontend key are configured.

### Step 4 — Deploy the Worker from your GitHub repository

Option A — deploy from the terminal:

```sh
npm run deploy
```

Option B — connect the repository in Cloudflare:

1. Open Cloudflare → **Workers & Pages** → **Create application** and select GitHub.
2. Authorize the repository, select `kds-mobile-23` and its `main` branch.
3. Use the repository root with `wrangler.toml`; the Worker name must match the config (`kds-mobile-23`).
4. Deploy command: `npx wrangler deploy`. No frontend build command is required.
5. Ensure the D1 migration was applied before deploying. Use a deployment secret or the Worker dashboard to set `TURNSTILE_SECRET`, not a committed variable.

Cloudflare returns a Worker URL. Under the Worker's settings, add a custom domain after the domain is registered and available in the appropriate Cloudflare account. Keep `apiBase` blank in `docs/config.js` so the public form and admin share the Worker origin.

### Step 5 — Protect the administration portal

In Cloudflare Zero Trust, create a Self-hosted Access application for the **exact production host** covering:

- `/admin` and `/admin/*`
- `/api/admin` and `/api/admin/*`

Use a single application/audience for all of those routes; create an allow policy restricted to the mechanic and your approved staff email addresses. Enable the One-time PIN login option or your preferred trusted identity provider. Do not apply Access to the public homepage, `/api/requests`, or `/api/videos`.

In `wrangler.toml`, set:

- `ACCESS_TEAM_DOMAIN`: your actual HTTPS `*.cloudflareaccess.com` team URL.
- `ACCESS_AUD`: the exact Application Audience tag (AUD) from the Access application.
- `ADMIN_EMAILS`: comma-separated approved staff email addresses, for example `you@example.com,mechanic@example.com` (replace these examples).

Deploy again. Visit `https://YOUR-DOMAIN/admin` to sign in. Every staff request independently verifies the Cloudflare Access JWT signature, expiration, issuer, audience and staff email allowlist. If the settings are missing or the identity is invalid, the backend denies access. Set Access on any alternate hostnames (or disable unused workers.dev and preview routes after finalizing your custom domain); the API still requires a valid signed JWT. Never remove these checks to expose the admin API.

### Step 6 — Fill in business details

Edit `docs/config.js`:

- `businessPhone`
- `businessEmail`
- `serviceArea`
- `youtubeChannel` (HTTPS YouTube channel URL)
- `turnstileSiteKey` (public key, not the secret)

Review all service offerings and privacy language with the business before accepting real customer data. Configure a data-retention policy and regularly remove records that are no longer needed. The admin portal supports deleting a customer request. Inquiries include name, phone/email, vehicle details and ZIP code, but deliberately do not request payment card data or a full street address.

### Step 7 — Test your live deployment

- Open the customer site. Click a service category, then a particular repair.
- Confirm the booking form selects that repair automatically.
- Submit a **test** service request after completing the Turnstile check. Verify the confirmation has a KDS reference.
- Sign in at `/admin`. Verify the request appears in Service Requests, and change its status.
- Add a real YouTube URL, select regular video or Short, choose a repair category and publish. Confirm it appears on the public Our Work section.
- Archive or delete it to verify it disappears from public view.
- Delete the test customer record; do not leave synthetic test requests in production.
- Verify an unauthenticated visitor cannot read `/api/admin/requests`, and public submissions without a valid Turnstile token are rejected.

Requests are stored in D1 for manual staff review; submission does not guarantee an appointment. Automated email/SMS notifications are not configured. No payment processing is included.

## Optional: static preview from GitHub Pages

For a design preview only, GitHub can publish the `docs/` folder from the `main` branch. Without a configured backend the form reports that submission is unavailable and does not falsely confirm receipt. For permitted separate-static deployments, set the public `apiBase` in `docs/config.js` to the Worker origin, add the exact frontend origin to `PUBLIC_ORIGINS` in `wrangler.toml`, and configure Turnstile for the frontend hostname. Use Cloudflare Workers for the production business site.

## Local testing

```sh
npm install
npm test
npm run db:local
npm run dev
```

Open the local URL printed by Wrangler. The automated tests require Node 24 and exercise the Worker against in-memory SQLite, including authentication signature verification using a test key and mocked Turnstile responses. They do not prove the production Cloudflare configuration is live. For local visual testing without a real backend, open `docs/index.html` (or use a local static file server). Do not paste real customer information into a test environment.

## Database tables

- `service_requests`: customer inquiries; status can be New, Contacted, Scheduled, Completed or Closed.
- `videos`: YouTube ID, title, description, service category, video/Short type and draft/published/archived status.
- `activity_log`: actor, action, record ID and timestamp; customer details are not copied into the log.

The public GET `/api/videos` returns published videos only. Public POST `/api/requests` validates the origin, request body and Turnstile token before saving; authenticated staff APIs return or change protected records. The service catalogue is included in `docs/catalog.js` and `worker/catalog.mjs`; keep them in sync if services change.

## Official setup references

- [Cloudflare D1 setup](https://developers.cloudflare.com/d1/get-started/)
- [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/)
- [Workers GitHub builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
- [Workers static assets](https://developers.cloudflare.com/workers/static-assets/)
- [Access one-time PIN](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/)
- [Access JWT verification](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)
- [Turnstile server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
