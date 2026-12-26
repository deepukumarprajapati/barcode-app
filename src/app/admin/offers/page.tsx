import type { Metadata } from "next";
import { Badge, Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";
import { setOfferActive } from "../actions";
import { OfferForm, type OfferFormValue } from "./offer-form";

export const metadata: Metadata = { title: "Offers" };

function localInput(date: Date | null) {
  if (!date) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default async function OffersPage() {
  await requireAdmin();
  const offers = await db.offer.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <>
      <PageHeader title="Offers" description="Create checkout codes for discounts and extra plan days." />
      <Card className="mb-6">
        <h2 className="mb-4 font-semibold text-slate-900">New offer</h2>
        <OfferForm />
      </Card>

      <div className="space-y-4">
        {offers.map((offer) => {
          const value: OfferFormValue = {
            id: offer.id,
            code: offer.code,
            name: offer.name,
            publicLabel: offer.publicLabel ?? "",
            plan: offer.plan === "BUSINESS" || offer.plan === "ENTERPRISE" ? offer.plan : "ANY",
            discountKind: offer.percentOff != null ? "PERCENT" : offer.amountOffPaise != null ? "AMOUNT" : "NONE",
            percentOff: offer.percentOff != null ? String(offer.percentOff) : "",
            amountOffInr: offer.amountOffPaise != null ? String(offer.amountOffPaise / 100) : "",
            extraDays: offer.extraDays,
            startsAt: localInput(offer.startsAt),
            endsAt: localInput(offer.endsAt),
            maxRedemptions: offer.maxRedemptions != null ? String(offer.maxRedemptions) : "",
            active: offer.active,
          };
          return (
            <Card key={offer.id}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">{offer.name}</h2>
                  <p className="font-mono text-sm text-slate-500">{offer.code}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={offer.active ? "green" : "slate"}>{offer.active ? "Active" : "Paused"}</Badge>
                  <span className="text-sm text-slate-500">{offer.redemptionCount} uses</span>
                  <form action={setOfferActive}>
                    <input type="hidden" name="id" value={offer.id} />
                    <input type="hidden" name="active" value={offer.active ? "false" : "true"} />
                    <button className="text-sm font-medium text-indigo-600 hover:underline">
                      {offer.active ? "Pause" : "Activate"}
                    </button>
                  </form>
                </div>
              </div>
              <OfferForm offer={value} />
            </Card>
          );
        })}
      </div>
    </>
  );
}
