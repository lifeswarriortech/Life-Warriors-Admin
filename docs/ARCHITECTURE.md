# Architecture Note — Life Warriors Limited Corporate & IR Website

## 1. Architectural Style
Classic **modular MVC + Domain Services** monolith built with **Node.js 20 LTS, Express 4, MongoDB/Mongoose 8, and server-rendered EJS partials**. There is no client-side SPA bundle; interactivity is strictly progressive enhancement via small vanilla JavaScript modules (`public/js/*.js`).

## 2. Layer Responsibilities
- `server.js`: Process bootstrap, database connection, optional SMTP verification, `node-cron` reminder worker startup, and graceful shutdown (`SIGINT`/`SIGTERM`).
- `src/app.js`: Ordered Express middleware pipeline (proxy trust, compression, logging, Helmet/CSP, rate limits, sessions backed by MongoDB, CSRF, flash/locals injection, routers, 404/error handler).
- `src/config/`: Environment validation (`zod`), MongoDB connection + transaction capability detection, Cloudinary streaming client, Nodemailer transport, immutable domain constants.
- `src/models/`: Mongoose schemas with strict validation, explicit indexes, and append-only invariants where required (`AuditLog`, `SlotLock`, non-deletable `Document`).
- `src/services/`: Pure business logic decoupled from HTTP (`req`/`res`), enabling reuse by controllers and cron jobs.
- `src/controllers/`: Thin HTTP adapters delegating validation, persistence, auditing, and email side effects to services.
- `src/views/`: All UI composed strictly through EJS partials (`<%- include('partials/...') %>`). Untrusted strings are always escaped with `<%= %>`.

## 3. Booking Concurrency Model (Zero Double-Booking)
Each appointment reserves **discrete 15-minute UTC buckets** covering `durationMinutes + bufferMinutes` (default `30 + 15 = 45` minutes → 3 buckets) in the `SlotLock` collection with a unique compound index `{ memberId: 1, bucketStartUtc: 1 }`.
- On **replica set / Atlas**: `SlotLock` inserts and `Appointment` creation occur in a single Mongoose transaction.
- On **standalone MongoDB**: Ordered `SlotLock.insertMany` runs first; on `E11000` duplicate key error, partial buckets for that `attemptId` are cleaned up immediately and HTTP `409 Conflict` is returned.
- On **Reschedule**: New lock buckets are acquired before releasing old ones, ensuring the visitor never loses their existing slot if the new slot races and fails.
- On **Decline**: Locks are released atomically so the time opens back up immediately.

## 4. Immutable Archive & Audit Trail
Regulatory records (`Document`) and admin activity logs (`AuditLog`) expose **no delete routes** at either the Express router or service layer. Superseding a filing creates a new version linked via `previousVersionId` and archives the prior record (`isArchived: true`), preserving public auditability under SEBI LODR Regulation 46(3).

## 5. Dual-Channel Positioning
The platform reflects **Life Warriors Limited's** actual integrated healthcare operations (Direct Booking, Reverse Bidding Marketplace, Patna & Samastipur hubs, 6 active service pillars, roadmap including MediScan AI and digital wallet, and 4 provider partner categories) within an institutional, pre-IPO-ready Investor Relations framework structured for SEBI LODR Regulation 46 disclosures.
