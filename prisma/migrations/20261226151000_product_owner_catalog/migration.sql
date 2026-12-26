-- CreateTable
CREATE TABLE "PlanCatalog" (
    "id" "PlanTier" NOT NULL,
    "name" TEXT NOT NULL,
    "priceInr" INTEGER NOT NULL,
    "tagline" TEXT NOT NULL,
    "maxProducts" INTEGER,
    "zplExport" BOOLEAN NOT NULL,
    "bulkImport" BOOLEAN NOT NULL,
    "serialization" BOOLEAN NOT NULL,
    "features" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanCatalog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Offer" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "publicLabel" TEXT,
    "plan" "PlanTier",
    "percentOff" INTEGER,
    "amountOffPaise" INTEGER,
    "extraDays" INTEGER NOT NULL DEFAULT 0,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "maxRedemptions" INTEGER,
    "redemptionCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Offer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Offer_code_key" ON "Offer"("code");

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "listAmountPaise" INTEGER,
ADD COLUMN "offerId" TEXT;

-- CreateIndex
CREATE INDEX "Payment_offerId_idx" ON "Payment"("offerId");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Seed current plan prices so the product owner can edit them.
INSERT INTO "PlanCatalog" ("id", "name", "priceInr", "tagline", "maxProducts", "zplExport", "bulkImport", "serialization", "features", "updatedAt")
VALUES
  (
    'STARTER',
    'Starter',
    0,
    'For small brands getting started',
    25,
    false,
    false,
    false,
    ARRAY[
      'Up to 25 products',
      'All 10 barcode types (EAN-13, GS1-128, QR, DataMatrix)',
      'PNG, SVG & PDF label sheets',
      'LabelForge country codes assigned automatically'
    ],
    CURRENT_TIMESTAMP
  ),
  (
    'BUSINESS',
    'Business',
    499,
    'For growing manufacturers & printing shops',
    NULL,
    true,
    true,
    false,
    ARRAY[
      'Unlimited products & batches',
      'Direct Zebra thermal printing (ZPL)',
      'Bulk CSV import (up to 5,000 rows)',
      'Labels with MRP, FSSAI, manufacturer and dates'
    ],
    CURRENT_TIMESTAMP
  ),
  (
    'ENTERPRISE',
    'Enterprise',
    1999,
    'For pharma, FMCG & anti-counterfeit protection',
    NULL,
    true,
    true,
    true,
    ARRAY[
      'Everything in Business',
      'Unique unit serialisation (GS1 Digital Link & DataMatrix)',
      'Anti-counterfeit consumer verification & scan analytics',
      'Priority WhatsApp & email support'
    ],
    CURRENT_TIMESTAMP
  );
