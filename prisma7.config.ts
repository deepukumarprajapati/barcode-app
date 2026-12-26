import { defineConfig } from "prisma/config";
import { loadAppEnv } from "./scripts/load-env.mjs";

loadAppEnv("auto");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
