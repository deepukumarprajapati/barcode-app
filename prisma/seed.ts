import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { buildGtin13 } from "../src/lib/barcode/gtin";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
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

  const demoEmail = "demo@labelforge.local";
  if (await db.user.findUnique({ where: { email: demoEmail } })) {
    console.log("Demo company already exists");
    return;
  }

  const company = await db.company.create({
    data: {
      name: "Sunrise Foods Pvt Ltd",
      gstin: "27AAACS1234A1Z5",
      fssaiNo: "11521999000123",
      address: "Plot 12, MIDC Industrial Area",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411019",
      phone: "1800-123-4567",
      email: "care@sunrisefoods.example",
    },
  });
  await db.user.create({
    data: {
      name: "Demo Owner",
      email: demoEmail,
      passwordHash: await bcrypt.hash("Demo@12345", 12),
      role: "OWNER",
      companyId: company.id,
      consentAt: new Date(),
    },
  });

  const prefix = await db.gs1Prefix.create({
    data: { companyId: company.id, prefix: "2501234", kind: "RCN", label: "Demo in-store prefix" },
  });
  const items = [
    { name: "Masala Biscuits 100 g", sku: "BIS-100", mrp: 20, netQuantity: "100", unit: "g", hsnCode: "1905" },
    { name: "Masala Biscuits 250 g", sku: "BIS-250", mrp: 45, netQuantity: "250", unit: "g", hsnCode: "1905" },
    { name: "Mango Pickle 500 g", sku: "PKL-500", mrp: 120, netQuantity: "500", unit: "g", hsnCode: "2001" },
  ];
  for (const [i, item] of items.entries()) {
    const product = await db.product.create({
      data: {
        ...item,
        brand: "Sunrise",
        category: "Packaged food",
        companyId: company.id,
        prefixId: prefix.id,
        gtin: buildGtin13(prefix.prefix, i),
      },
    });
    await db.batch.create({
      data: {
        productId: product.id,
        batchNo: `B26${String(i + 1).padStart(3, "0")}`,
        mfgDate: new Date("2026-12-01"),
        expiry: new Date("2027-06-01"),
        quantity: 5000,
      },
    });
  }
  await db.gs1Prefix.update({ where: { id: prefix.id }, data: { nextItemRef: items.length } });
  console.log(`Demo: ${demoEmail} / Demo@12345`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
