-- AlterEnum
ALTER TYPE "PrefixKind" ADD VALUE 'LABELFORGE';

-- CreateTable
CREATE TABLE "LabelForgeSequence" (
    "id" INTEGER NOT NULL,
    "nextCompanyCode" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "LabelForgeSequence_pkey" PRIMARY KEY ("id")
);

INSERT INTO "LabelForgeSequence" ("id", "nextCompanyCode") VALUES (1, 1);
