"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Ajan komutu sürerken sayfayı birkaç saniyede bir yeniler */
export function OtomatikYenile({ aktif, saniye = 3 }: { aktif: boolean; saniye?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!aktif) return;
    const t = setInterval(() => router.refresh(), saniye * 1000);
    return () => clearInterval(t);
  }, [aktif, saniye, router]);
  return null;
}
