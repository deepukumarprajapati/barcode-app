import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { buildGtin13 } from "../src/lib/barcode/gtin";
import { getConfig } from "../src/lib/config";
import { loadAppEnv } from "../scripts/load-env.mjs";

loadAppEnv("auto");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const DEMO_EMAIL = "demo@labelforge.local";
const DEMO_PASSWORD = "Demo@12345";
const DEMO_PREFIX = "2504567";
const DEMO_GTIN = buildGtin13(DEMO_PREFIX, 0);
const OLD_DEMO_PREFIX = "2501234";

function dateOnly(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

async function main() {
  const config = getConfig();
  if (!config.allowSeed) {
    throw new Error(`Seed is disabled for ${config.appEnv}. Set ALLOW_SEED=true only if you intend to load demo data.`);
  }
  const adminEmail = (process.env.ADMIN_EMAIL ?? "admin@labelforge.local").toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? "Admin@12345";
  await db.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: "Platform Admin",
      email: adminEmail,
      passwordHash: await bcrypt.hash(adminPassword, 12),
      role: "ADMIN",
      consentAt: new Date(),
    },
  });
  console.log(`Admin: ${adminEmail} / ${adminPassword}`);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const existingDemo = await db.user.findUnique({
    where: { email: DEMO_EMAIL },
    include: { company: true },
  });

  const companyData = {
    name: "Kaveri Natural Care",
    countryCode: "IN",
    brandColor: "#4f46e5",
    plan: "BUSINESS" as const,
    planUntil: dateOnly("2027-12-31"),
    gstin: null,
    fssaiNo: null,
    phone: null,
    address: null,
    city: null,
    state: null,
    pincode: null,
    email: null,
  };

  const company = existingDemo?.company
    ? await db.company.update({ where: { id: existingDemo.company.id }, data: companyData })
    : await db.company.create({ data: companyData });

  await db.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {
      name: "Aarav Sharma",
      passwordHash,
      role: "OWNER",
      companyId: company.id,
    },
    create: {
      name: "Aarav Sharma",
      email: DEMO_EMAIL,
      passwordHash,
      role: "OWNER",
      companyId: company.id,
      consentAt: new Date(),
    },
  });

  await db.labelForgeSequence.upsert({
    where: { id: 1 },
    create: { id: 1, nextSerial: 1 },
    update: {},
  });

  const prefix = await db.gs1Prefix.upsert({
    where: { companyId_prefix: { companyId: company.id, prefix: DEMO_PREFIX } },
    update: { kind: "RCN", label: "Kaveri Bakery", nextItemRef: 1 },
    create: {
      companyId: company.id,
      prefix: DEMO_PREFIX,
      kind: "RCN",
      label: "Kaveri Bakery",
      nextItemRef: 1,
    },
  });

  const productData = {
    name: "Brown Bread 400 g",
    brand: "Kaveri",
    sku: "KNC-BB-400G",
    gtin: DEMO_GTIN,
    mrp: 55,
    netQuantity: "400",
    unit: "g",
    category: "Bakery",
    countryOfOrigin: "India",
    foodMark: "VEG",
    ingredients: "Whole wheat flour, water, yeast, salt",
    allergens: "Contains wheat",
    nutrition: "Per 100 g: energy 250 kcal, protein 9 g",
    storageInstructions: "Store in a cool, dry place",
    unitsPerCase: 12,
    nameHi: null,
    status: "ACTIVE" as const,
    prefixId: prefix.id,
  };

  const product = await db.product.upsert({
    where: { companyId_gtin: { companyId: company.id, gtin: DEMO_GTIN } },
    update: productData,
    create: { ...productData, companyId: company.id },
  });

  await db.batch.upsert({
    where: { productId_batchNo: { productId: product.id, batchNo: "BB261219" } },
    update: {
      mfgDate: dateOnly("2026-12-19"),
      expiry: dateOnly("2026-12-24"),
      quantity: 200,
      recalled: false,
    },
    create: {
      productId: product.id,
      batchNo: "BB261219",
      mfgDate: dateOnly("2026-12-19"),
      expiry: dateOnly("2026-12-24"),
      quantity: 200,
    },
  });

  const oldProducts = await db.product.findMany({
    where: { companyId: company.id, gtin: { startsWith: OLD_DEMO_PREFIX } },
    select: { id: true },
  });
  if (oldProducts.length > 0) {
    await db.product.deleteMany({ where: { id: { in: oldProducts.map((item) => item.id) } } });
  }
  await db.barcode.deleteMany({ where: { companyId: company.id } });
  await db.printJob.deleteMany({ where: { companyId: company.id } });
  await db.gs1Prefix.deleteMany({
    where: { companyId: company.id, prefix: OLD_DEMO_PREFIX },
  });

  console.log(`Demo: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`Demo product: Brown Bread 400 g, GTIN ${DEMO_GTIN}, batch BB261219`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
