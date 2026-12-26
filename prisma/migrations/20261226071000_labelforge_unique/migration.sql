CREATE UNIQUE INDEX "Gs1Prefix_labelforge_prefix_key" ON "Gs1Prefix" ("prefix") WHERE "kind" = 'LABELFORGE';
CREATE UNIQUE INDEX "Gs1Prefix_company_labelforge_key" ON "Gs1Prefix" ("companyId") WHERE "kind" = 'LABELFORGE';
