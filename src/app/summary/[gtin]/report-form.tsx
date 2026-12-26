"use client";

import { useState } from "react";

export function ReportForm({ gtin }: { gtin: string }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(formData: FormData) {
    setError(null);
    const res = await fetch("/api/public/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gtin,
        reason: formData.get("reason"),
        details: formData.get("details"),
        contact: formData.get("contact"),
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: "Could not send the report" }));
      setError(body.error ?? "Could not send the report");
      return;
    }
    setDone(true);
  }

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
      <button type="button" className="text-sm font-semibold text-indigo-700" onClick={() => setOpen((v) => !v)}>
        Report a problem
      </button>
      {done ? (
        <p className="mt-3 text-sm text-emerald-700">Thank you. The brand can see this report.</p>
      ) : open ? (
        <form action={submit} className="mt-3 space-y-3">
          <select name="reason" required className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
            <option value="fake">This pack looks fake</option>
            <option value="expired">Sold after expiry</option>
            <option value="damaged">Damaged or tampered pack</option>
            <option value="wrong">Wrong product details</option>
          </select>
          <textarea name="details" rows={3} maxLength={500} placeholder="What did you notice?" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input name="contact" maxLength={80} placeholder="Phone or email, optional" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Send report</button>
        </form>
      ) : null}
    </section>
  );
}
