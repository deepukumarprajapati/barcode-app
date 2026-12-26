# LabelForge

GS1 barcode, label, and product verification software for Indian manufacturers, brands, and label printers.

## Features

- **Barcode numbers:** LabelForge issues its own country codes. Each new product gets the company country letters plus a serial, such as `IN00000000001` for India. Each country has its own serial, so two countries cannot receive the same LabelForge code. These codes print as Code 128. You can still type a numeric barcode that is already printed on a pack.
- **All 10 barcode types:** EAN-13, EAN-8, UPC-A, ITF-14, Code 128, GS1-128, GS1 DataMatrix, GS1 QR, QR Code, and DataMatrix — downloadable as PNG or SVG.
- **Batches, expiry & serials:** One GTIN per product, multiple batches with manufacturing/expiry dates and unit serialisation.
- **Compliant labels & Zebra ZPL:** Print A4 sheets, thermal label sizes, or direct Zebra ZPL with MRP, net quantity, batch, and dates.
- **Bulk CSV import:** Upload up to 5,000 products at once with automatic GTIN assignment.
- **In-app camera scanner (`/app/scanner`):** Scan barcodes and QR codes with any phone or webcam to check genuineness, batch, expiry, and serial status.
- **Free barcode tools (`/tools`):** A tools page with separate free tools. `/tools/check` checks a barcode number for type and check digit. `/tools/generate` makes one barcode or many, with one type, barcode size, print size, copies, and the first label on a partly used sheet, plus product name, brand, MRP, quantity, preview, PNG, print, and one PDF. `/tools/qr` makes a QR code for a website link, WhatsApp number, UPI ID, or plain text, then downloads a PNG or PDF. No account needed.
- **Public product lookup (`/summary` & `/summary/[gtin]`):** Anyone can type a barcode number or scan a QR/barcode to view product details, MRP, batch/expiry, and manufacturer verification. They can also enter a batch number to open that batch and its expiry. If a barcode is not registered on LabelForge, the lookup checks public product catalogs and shows the catalog details.
- **Food and pack details:** Ingredients, allergens, nutrition, storage, country of origin, and veg mark on the product and public page.
- **Carton, pallet, and weight labels:** ITF-14 carton codes, SSCC pallet labels, and in-store weight barcodes.
- **Customer reports and scan cities:** Customers can report a pack, and scan analytics show the approximate city.
- **Printing shops and API keys:** Client brands for label printers, plus API keys for billing software.
- **Public page branding:** Company logo, colour, and a short note on the scan page. The app can be installed as a home-screen app.
- **Label readiness:** The dashboard and print page warn when MRP, net quantity, origin, ingredients, or FSSAI are missing.
- **Duplicate a product:** Copy a product and assign the next GTIN. Mark customer reports as reviewed, and export scan history as CSV.
- **Team & auth:** Role-based team invites, password reset via email (Resend or server log fallback), and DPDP Act data export.
- **Billing:** INR plans (Starter, Business, Enterprise) with Razorpay integration (and local test mode when keys are blank).
- **Platform admin (`/admin`):** Overview metrics, revenue, plan distribution, 30-day signups chart, companies table, and full audit log.

## Stack

Next.js 16 (App Router, Cache Components), React 19, TypeScript, PostgreSQL 17, Prisma 7, Tailwind CSS v4, bwip-js, jsPDF, ZXing (`@zxing/browser`), Lucide icons, Vitest.

## How to start the project

Requires **Node.js 24+** and **Docker Desktop** (for PostgreSQL).

### 1. First-time setup

```bash
# Install dependencies (also generates the Prisma client)
npm install

# Create .env from the example
cp .env.example .env
```

Open `.env` and set `SESSION_SECRET` to a random string (for example from `openssl rand -base64 32`).

```bash
# Start PostgreSQL in Docker (localhost:5433)
npm run db:up

# Create database tables
npm run db:migrate

# Seed the platform admin and demo company
npm run db:seed
```

### 2. Start the development server

**Default port (3000):**

```bash
npm run dev
```

Open `http://localhost:3000`.

**Custom port (for example 4004):**

PowerShell (Windows):

```powershell
$env:APP_URL="http://localhost:4004"
npx next dev -p 4004
```

Bash (macOS / Linux):

```bash
APP_URL="http://localhost:4004" npx next dev -p 4004
```

Open `http://localhost:4004`.

> **Tip:** On a product page, LabelForge automatically detects your Wi-Fi/LAN IP and shows a **Local network host path** QR code when running locally, so you can scan it from your phone on the same Wi-Fi. When `APP_URL` is set to a public domain in production, only the production URL QR code is shown.

### 3. Everyday start (after first-time setup)

```bash
npm run db:up
npm run dev
```

### Seeded accounts

| Account | Email | Password |
| --- | --- | --- |
| Platform admin | `admin@labelforge.local` | `Admin@12345` |
| Demo company (Kaveri Natural Care) | `demo@labelforge.local` | `Demo@12345` |

Override the admin credentials with `ADMIN_EMAIL` and `ADMIN_PASSWORD` before running `npm run db:seed`. Change default passwords before going live.

## Environments

LabelForge has four `APP_ENV` values: `dev`, `qa`, `staging`, and `production`.

| Environment | How to run | Notes |
| --- | --- | --- |
| `dev` | `npm run dev` | Local `.env` still works. Demo seed is allowed. |
| `qa` | `npm run start:qa` or AWS | Production build, HTTPS `APP_URL`, demo seed allowed. |
| `staging` | `npm run start:staging` or AWS | Production-like. Seed stays off unless `ALLOW_SEED=true`. |
| `production` | `npm run start:production` or AWS | Search indexing on. Seed stays off. |

Copy the matching template from `config/environments/` to `.env.dev`, `.env.qa`, `.env.staging`, or `.env.production` when you want a local file for that environment. Values already set in the shell or in AWS override those files.

```bash
npm run env:check:dev
npm run env:check:qa
```

QA, staging, and production require an `https://` `APP_URL` that is not localhost. AWS layout, secrets, and the ECS task template are in `deploy/aws/`.

## Environment variables

See `.env.example` and `config/environments/`:

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (default: `postgresql://barcode:barcode@localhost:5433/barcode?schema=public`) |
| `SESSION_SECRET` | Yes | Secret key used to sign JWT session cookies (`openssl rand -base64 32`) |
| `APP_ENV` | Yes | `dev`, `qa`, `staging`, or `production` |
| `APP_URL` | Yes | Public base URL used in QR codes, invites, and password reset links (e.g. `https://yourdomain.in`) |
| `UPLOAD_DIR` | No | Directory for company logo uploads. Local default is `uploads`. AWS uses the EFS mount. |
| `AWS_REGION` | No | AWS region recorded for the deployment |
| `RESEND_API_KEY` | No | Resend API key for sending invite and password-reset emails (logged to console if blank) |
| `EMAIL_FROM` | No | Sender address for outgoing emails |
| `RAZORPAY_KEY_ID` | No | Razorpay key ID for live INR/UPI billing (runs in local test mode if blank) |
| `RAZORPAY_KEY_SECRET` | No | Razorpay key secret |
| `RAZORPAY_WEBHOOK_SECRET` | No | Razorpay webhook signing secret |

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start development server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Run unit tests (GTIN, GS1, scan parser, network, ZPL) |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript type check |
| `npm run db:up` | Start PostgreSQL container on port 5433 |
| `npm run db:migrate` | Create and apply a migration after editing `prisma/schema.prisma` |
| `npm run db:deploy` | Apply migrations in production |
| `npm run db:seed` | Seed admin and the Kaveri Natural Care demo company, including Brown Bread 400 g |

## Deploy with Docker

```bash
SESSION_SECRET=... APP_URL=http://localhost:3000 APP_ENV=dev docker compose --profile prod up -d --build
```

Local Docker keeps `APP_ENV=dev`. For AWS, follow `deploy/aws/README.md` and set `APP_ENV` to `qa`, `staging`, or `production`. `APP_URL` must be the public HTTPS address in those environments — it is encoded into product QR codes and verification links. Put the app behind HTTPS and back up the database and upload volume.

## Project layout

- `prisma/schema.prisma`: companies, users, invites, password resets, barcode prefixes, products, batches, barcodes, print jobs, scan events, payments, audit log
- `src/lib/barcode`: GTIN check digits, GS1 Application Identifiers, scan parser, symbology validation, rendering
- `src/lib/labels`: label layouts, PDF and Zebra ZPL generation
- `src/lib/billing`: plan tiers and Razorpay integration
- `src/lib/network.ts`: LAN IP detection and local/production host helpers
- `src/app/app`: company panel (dashboard, products, barcode generator, labels, bulk import, scanner, analytics, history, team, billing, settings)
- `src/app/admin`: platform admin overview and audit log
- `src/app/tools`: free tools hub, with separate pages for barcode check, barcode generate, and QR codes
- `src/app/summary`: public product lookup (`/summary`) and product summary page (`/summary/[gtin]`)
- `src/app/01/[gtin]`: GS1 Digital Link fallback redirect to `/summary/[gtin]`
- `src/app/api`: barcode images, label files, Razorpay webhooks, data export
