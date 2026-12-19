export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <div className="rounded-xl bg-red-50 p-6 text-red-800 ring-1 ring-red-200">
        <h1 className="text-lg font-semibold">Product not found</h1>
        <p className="mt-1 text-sm">This code is not registered. The product may not be genuine.</p>
      </div>
    </div>
  );
}
