# Security, SEO & Production Deployment Checklist
## Life Warriors Limited — Corporate & Investor Relations Website

Use this checklist before promoting the application from staging to production.

---

## 1. Setup & Quick Start (Local / Staging)
```bash
cp .env.example .env
# Edit .env with your MongoDB URI, strong secrets, Cloudinary, SMTP, and Turnstile keys
npm install
npm run check:syntax
npm run seed
npm start
```

## 2. Security Hardening
- [ ] **Environment Secrets:** Replace `SESSION_SECRET` and `CAPTCHA_HMAC_SECRET` with 48+ byte CSPRNG hex values. Confirm `.env` is never committed.
- [ ] **Default Admin Passwords:** Rotate seeded passwords for `super_admin`, `ir_manager`, and `company_secretary` immediately after first sign-in. Create individual named accounts (never share logins).
- [ ] **HTTPS & HSTS:** Terminate TLS at Nginx / Cloudflare / load balancer, set `TRUST_PROXY=1`, `FORCE_SECURE_COOKIES=true`, and `ENABLE_HSTS=true`.
- [ ] **Database Isolation:** Use MongoDB Atlas (or replica-set MongoDB) with TLS, IP allowlisting, least-privilege DB user, and **enabled Point-in-Time Recovery (PITR) backups**.
- [ ] **Rate Limiting & Bot Protection:** Configure `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` (Cloudflare Turnstile) for live booking protection. Confirm `/admin/login` and `/book-a-meeting/confirm` rate limits work behind `TRUST_PROXY`.
- [ ] **CSRF & Sanitisation:** Verify form submissions without `_csrf` return `403`. Confirm MongoDB operator keys (`$ne`, `$gt`) are stripped by `sanitizeInput`.
- [ ] **File Uploads:** Confirm `CLOUDINARY_*` keys use a dedicated folder with **backup/versioning enabled** and no auto-deletion policies (SEBI Reg 46(3) archival).
- [ ] **Audit Log Export:** Schedule periodic immutable exports of the `auditlogs` collection to cold/write-once object storage (e.g., S3 Object Lock / GCS Retention Policy).
- [ ] **Dependency Audit:** Run `npm audit --production` in CI prior to every release.

## 3. Email, `.ics` & Reminders
- [ ] Configure SPF, DKIM, and DMARC DNS records for `lifeswarrior.in` / `lifeswarrior.com`.
- [ ] Verify SMTP delivery (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) for confirmation emails, `.ics` attachments, host/IR alerts, and decline cancellations.
- [ ] Test the `node-cron` reminder worker (`REMINDER_CRON_ENABLED=true`) with a test booking 24h and 1h out.

## 4. SEO & Performance (< 2.5s Target)
- [ ] Set `APP_URL=https://www.lifeswarrior.in` (no trailing slash) so canonical URLs, `sitemap.xml`, `robots.txt`, and JSON-LD point to production.
- [ ] Submit `/sitemap.xml` in Google Search Console & Bing Webmaster Tools.
- [ ] Confirm `/admin`, `/book-a-meeting/confirmation/*`, and error pages emit `noindex, nofollow`.
- [ ] Run Lighthouse on `/` and `/investors/financials` (mobile 4G profile) — confirm LCP `< 2.5s`, WCAG AA contrast, and zero layout shift.
- [ ] Optionally set `ANALYTICS_PROVIDER`, `ANALYTICS_DOMAIN`, and `ANALYTICS_SCRIPT_URL` for cookie-free analytics (Plausible / Umami).

## 5. Legal & Company Secretary Pre-Launch Sign-Off
- [ ] Replace all `[placeholder]` values across `SiteConfig`, `Member`, `Metric`, `Shareholding`, and `Document` records.
- [ ] Confirm exact legal entity suffix (`Private Limited` vs `Limited`), CIN, ISIN, registered office, RTA details, and AGM notice data.
- [ ] Legal review of Privacy Policy (DPDP Act 2023), Terms of Use, Forward-Looking Statements, Healthcare Platform Disclaimer (including MediScan AI preview notice), and UPSI wording.
- [ ] Confirm BRSR applicability and archive retention durations (minimum 5 years under SEBI LODR Reg 46(3); 8 years for statutory financial records under Companies Act, 2013).
