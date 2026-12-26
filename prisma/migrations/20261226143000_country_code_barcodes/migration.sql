-- CreateTable
CREATE TABLE "LabelForgeCountrySequence" (
    "countryCode" TEXT NOT NULL,
    "nextSerial" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "LabelForgeCountrySequence_pkey" PRIMARY KEY ("countryCode")
);
