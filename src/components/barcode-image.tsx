export function barcodeUrl(symbology: string, data: string, opts: { format?: "svg" | "png"; download?: boolean } = {}) {
  const params = new URLSearchParams({ s: symbology, d: data, f: opts.format ?? "svg" });
  if (opts.download) params.set("download", "1");
  return `/api/barcode?${params}`;
}

export function BarcodeImage({ symbology, data, className }: { symbology: string; data: string; className?: string }) {
  return (
    // Barcodes are generated SVGs from our own API; next/image optimisation does not apply.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={barcodeUrl(symbology, data)} alt={`${symbology} barcode: ${data}`} className={className} />
  );
}
