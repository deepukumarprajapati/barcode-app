-- AlterTable
ALTER TABLE "Product" ADD COLUMN "countryOfOrigin" TEXT,
ADD COLUMN "foodMark" TEXT;

-- AlterTable
ALTER TABLE "Batch" ADD COLUMN "recalled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Barcode" ADD COLUMN "recalled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "invoiceNo" TEXT;

-- CreateIndex
CREATE INDEX "Product_gtin_idx" ON "Product"("gtin");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_invoiceNo_key" ON "Payment"("invoiceNo");
