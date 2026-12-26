-- AlterTable
ALTER TABLE "Company" ADD COLUMN "countryCode" TEXT NOT NULL DEFAULT 'IN';

-- AlterTable
ALTER TABLE "LabelForgeSequence" ADD COLUMN "nextSerial" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "LabelForgeSequence" DROP COLUMN "nextCompanyCode";

INSERT INTO "LabelForgeSequence" ("id", "nextSerial")
VALUES (1, 1)
ON CONFLICT ("id") DO NOTHING;
