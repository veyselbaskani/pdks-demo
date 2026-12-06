"use client";

import { useEffect, useRef, useState } from "react";

/**
 * İşlem sonrası başarı mesajı (`?mesaj=`): sağ altta kısa süre görünür, sonra kaybolur. Fare üstündeyken ya da
 * odaktayken beklemeye geçer; × ile kapatılır. Mesaj adres çubuğundan da silinir: sayfa yenilenince tekrar çıkmaz.
 * Hata mesajları kaybolmaz (Mesajlar → Bildirim "hata"). Mesajlar her sunucu çiziminde yeni `key` verir: aynı mesaj
 * yeniden gelse de (aynı işlem iki kez) bildirim yeniden açılır.
 */
export function BasariBildirimi({ mesaj }: { mesaj: string }) {
  const [acik, setAcik] = useState(true);
  const [bekle, setBekle] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Next adresi bu bileşenden sonra günceller; kısa bekleyip ?mesaj= silinir
    const t = setTimeout(() => {
      const u = new URL(window.location.href);
      if (!u.searchParams.has("mesaj")) return;
      u.searchParams.delete("mesaj");
      window.history.replaceState(window.history.state, "", u.pathname + (u.search || "") + u.hash);
    }, 300);
    return () => clearTimeout(t);
  }, [mesaj]);

  useEffect(() => {
    if (!acik || bekle) return;
    // Uzun mesajlara okuma süresi: en az 5 sn, her 10 karaktere 0,4 sn
    const t = setTimeout(() => setAcik(false), Math.max(5000, mesaj.length * 40));
    return () => clearTimeout(t);
  }, [acik, bekle, mesaj]);

  if (!acik) return null;
  return (
    <div
      ref={ref}
      role="status"
      aria-live="polite"
      onMouseEnter={() => setBekle(true)}
      onMouseLeave={() => setBekle(false)}
      onFocus={() => setBekle(true)}
      onBlur={() => setBekle(false)}
      className="bildirim-gir fixed right-4 bottom-4 z-40 flex max-w-[min(28rem,calc(100vw-2rem))] items-start gap-2.5 rounded-[6px] border border-k-tatil/30 bg-white py-2.5 pr-2 pl-3 text-[13px] text-murekkep shadow-[0_12px_32px_rgba(24,32,46,.18)] print:hidden"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-px h-5 w-5 shrink-0 text-k-tatil">
        <path d="M5 13l4 4L19 7" />
      </svg>
      <p className="min-w-0 flex-1 leading-snug">{mesaj}</p>
      <button type="button" onClick={() => setAcik(false)} aria-label="Bildirimi kapat" className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[4px] text-[18px] leading-none text-soluk hover:bg-slate-100 hover:text-murekkep">
        ×
      </button>
    </div>
  );
}
