"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const HASH_ROUTES: Record<string, string> = {
  "#checker": "/tools/check",
  "#generator": "/tools/generate",
  "#qr": "/tools/qr",
  "#sheet": "/tools/sheet",
};

export function FreeToolsHashRedirect() {
  const router = useRouter();

  useEffect(() => {
    const next = HASH_ROUTES[window.location.hash];
    if (next) router.replace(next);
  }, [router]);

  return null;
}
