ALTER TABLE "Company" ADD COLUMN "logoUrl" TEXT;
ALTER TABLE "Company" ADD COLUMN "brandColor" TEXT;
ALTER TABLE "Company" ADD COLUMN "publicNote" TEXT;

ALTER TABLE "Product" ADD COLUMN "nameHi" TEXT;
ALTER TABLE "Product" ADD COLUMN "ingredients" TEXT;
ALTER TABLE "Product" ADD COLUMN "allergens" TEXT;
ALTER TABLE "Product" ADD COLUMN "nutrition" TEXT;
ALTER TABLE "Product" ADD COLUMN "storageInstructions" TEXT;
ALTER TABLE "Product" ADD COLUMN "unitsPerCase" INTEGER;
ALTER TABLE "Product" ADD COLUMN "clientBrandId" TEXT;

ALTER TABLE "ScanEvent" ADD COLUMN "city" TEXT;
ALTER TABLE "ScanEvent" ADD COLUMN "region" TEXT;
ALTER TABLE "ScanEvent" ADD COLUMN "country" TEXT;

CREATE TABLE "MrpChange" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "oldMrp" DECIMAL(12,2),
    "newMrp" DECIMAL(12,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MrpChange_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClientBrand" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "phone" TEXT,
    "fssaiNo" TEXT,
    "gstin" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClientBrand_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApiKey" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ApiKey_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProductReport" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "gtin" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT,
    "contact" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductReport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MrpChange_productId_createdAt_idx" ON "MrpChange"("productId", "createdAt");
CREATE INDEX "ClientBrand_companyId_name_idx" ON "ClientBrand"("companyId", "name");
CREATE UNIQUE INDEX "ApiKey_keyHash_key" ON "ApiKey"("keyHash");
CREATE INDEX "ApiKey_companyId_idx" ON "ApiKey"("companyId");
CREATE INDEX "ProductReport_companyId_createdAt_idx" ON "ProductReport"("companyId", "createdAt");
CREATE INDEX "ScanEvent_companyId_city_idx" ON "ScanEvent"("companyId", "city");

ALTER TABLE "Product" ADD CONSTRAINT "Product_clientBrandId_fkey" FOREIGN KEY ("clientBrandId") REFERENCES "ClientBrand"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MrpChange" ADD CONSTRAINT "MrpChange_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientBrand" ADD CONSTRAINT "ClientBrand_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductReport" ADD CONSTRAINT "ProductReport_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductReport" ADD CONSTRAINT "ProductReport_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
