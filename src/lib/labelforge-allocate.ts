import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { gtinLookupKeys } from "@/lib/barcode/gtin";
import {
  buildLabelForgeCountryCode,
  LABELFORGE_COUNTRY_CAPACITY,
} from "@/lib/barcode/labelforge-code";
import { isCountryCode } from "@/lib/countries";

type SequenceDb = Prisma.TransactionClient | PrismaClient;

async function lockCountrySequence(tx: Prisma.TransactionClient, countryCode: string) {
  await tx.labelForgeCountrySequence.upsert({
    where: { countryCode },
    create: { countryCode, nextSerial: 1 },
    update: {},
  });
  await tx.$queryRaw`SELECT "countryCode" FROM "LabelForgeCountrySequence" WHERE "countryCode" = ${countryCode} FOR UPDATE`;
}

/** Builds the next unused LabelForge country code, such as IN00000000001. Must run inside a transaction. */
export async function assignLabelForgeNumber(tx: Prisma.TransactionClient, countryCode: string): Promise<string> {
  if (!isCountryCode(countryCode)) throw new Error("Choose a country before assigning a barcode number");
  await lockCountrySequence(tx, countryCode);

  for (let attempt = 0; attempt < 1000; attempt++) {
    const sequence = await tx.labelForgeCountrySequence.update({
      where: { countryCode },
      data: { nextSerial: { increment: 1 } },
    });
    const serial = sequence.nextSerial - 1;
    if (serial < 1 || serial >= LABELFORGE_COUNTRY_CAPACITY) {
      throw new Error(`No LabelForge barcode numbers left for ${countryCode}`);
    }
    const gtin = buildLabelForgeCountryCode(countryCode, serial);
    const taken = await tx.product.findFirst({
      where: { gtin: { in: gtinLookupKeys(gtin) } },
      select: { id: true },
    });
    if (!taken) return gtin;
  }
  throw new Error("Could not find a free LabelForge barcode number");
}

export async function assignLabelForgeNumberWith(db: SequenceDb, countryCode: string): Promise<string> {
  if ("$transaction" in db) {
    return db.$transaction((tx) => assignLabelForgeNumber(tx, countryCode));
  }
  return assignLabelForgeNumber(db, countryCode);
}

export async function labelForgeUsage(db: SequenceDb, countryCode: string) {
  const sequence = await db.labelForgeCountrySequence.findUnique({ where: { countryCode } });
  const used = Math.max(0, (sequence?.nextSerial ?? 1) - 1);
  return {
    countryCode,
    used,
    remaining: Math.max(0, LABELFORGE_COUNTRY_CAPACITY - 1 - used),
    capacity: LABELFORGE_COUNTRY_CAPACITY - 1,
  };
}
