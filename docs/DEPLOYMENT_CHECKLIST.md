# Security, SEO & Production Deployment Checklist
## Life Warriors Limited — Corporate & Investor Relations Website (`https://lifewarriorslimited.com`)

---

## 1. Vercel Production Configuration (Critical Post-Deploy Steps)
- [ ] **Canonical Domain Strategy:** In *Vercel Project → Settings → Domains*, set **`lifewarriorslimited.com`** (non-`www` apex) as the **Primary** domain and redirect `www.lifewarriorslimited.com` → `https://lifewarriorslimited.com` (308 permanent redirect).
- [ ] **Fix `APP_URL` Environment Variable:** Set `APP_URL=https://lifewarriorslimited.com` (no trailing slash, **never** `localhost`). Note: code includes a safety fallback, but Vercel env must still match.
- [ ] **Set Production Runtime Variables:**
  - `NODE_ENV=production`
  - `TRUST_PROXY=1`
  - `FORCE_SECURE_COOKIES=true`
  - `ENABLE_HSTS=true`
  - `REMINDER_CRON_ENABLED=false` (Vercel serverless — use an external scheduler if reminders are required)
  - `MONGODB_URI` (Atlas TLS connection string with least-privilege DB user and explicit DB name, e.g. `/life_warriors_corp`)
  - `SESSION_SECRET` (48+ byte CSPRNG hex — rotate immediately if previously exposed)
  - `CAPTCHA_HMAC_SECRET` (48+ byte CSPRNG hex — rotate immediately)
- [ ] **Enable Email Notifications (SMTP):** Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `IR_NOTIFICATION_EMAIL`, `COMPANY_SECRETARY_EMAIL`.
- [ ] **Enable Cloudinary Uploads:** Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` for member portraits, regulatory PDFs, and candidate resumes.
- [ ] **Enable Cloudflare Turnstile:** Set `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` (works automatically alongside the built-in honeypot + signed fill-time + MongoDB rolling anti-spam guard).
- [ ] **Meta Business Verification (Optional):** Set `META_DOMAIN_VERIFICATION_TOKEN`, `META_APP_ID`, `META_APP_SECRET`, and official `FACEBOOK_URL`, `INSTAGRAM_URL`, `LINKEDIN_URL`.

## 2. Search Engine & Analytics Integration
- [ ] **Google Search Console:** Add `https://lifewarriorslimited.com` → copy verification token into `GOOGLE_SITE_VERIFICATION` env var → redeploy → submit `https://lifewarriorslimited.com/sitemap.xml`.
- [ ] **Bing Webmaster Tools:** Import from Search Console or set `BING_SITE_VERIFICATION` env var.
- [ ] **Privacy-Respecting Analytics:** Optionally set `ANALYTICS_PROVIDER`, `ANALYTICS_DOMAIN`, `ANALYTICS_SCRIPT_URL` (e.g. Plausible / Umami / GA4 with consent).
- [ ] **Verify Live SEO:** Confirm canonical tags, `og:url`, `og:image`, `/robots.txt`, and `/sitemap.xml` all use `https://lifewarriorslimited.com` (zero `localhost`).

## 3. Security Hardening Checklist
- [ ] Confirm **Default Admin Passwords** for `founder`, `ceo`, and `manager` are rotated immediately after first login (and rotate MongoDB Atlas DB user credentials if ever shown in screenshots).
- [ ] Confirm `POST /contact`, `POST /data-deletion-request`, `POST /api/investor-enquiries`, and `POST /careers/apply` reject missing CSRF (`403`), fast bot submits (`400`), honeypot fills (dropped), known spam domains (`400`), and duplicate/high-rate IP bursts (`409` / `429`).
- [ ] Confirm `/admin/content#investor-enquiries` is strictly restricted to the **CEO** role (`Founder` and `Manager` receive `403`).
- [ ] Enable MongoDB Atlas **Point-in-Time Recovery (PITR) backups**.
- [ ] Run `npm audit --omit=dev` periodically.

## 4. Legal & Management Confirmation Before Public Claims
- [ ] Verify exact official email spelling: `lifewarriorsoffical@gmail.com` (`offical` vs `official`) or migrate to domain email `@lifewarriorslimited.com` with SPF/DKIM/DMARC.
- [ ] Update `CIN`, `GSTIN`, `ISIN` (if/when allotted) inside `/admin/site-config`.
- [ ] Upload real portraits and DINs (where applicable) for the 7 company members via `/admin/members`.
- [ ] Upload verified financial statements, policies, or investor deck PDFs via `/admin/documents` once approved by management/auditors.
- [ ] Review Privacy Policy (DPDP Act 2023), Terms of Service, Data Deletion Policy, Refund Policy, and Healthcare Platform Disclaimer with legal counsel / Company Secretary.
