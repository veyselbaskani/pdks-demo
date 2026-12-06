"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Bulunulan ekranın üstünde açılan küçük pencere (DigiAccess'teki Giriş Çıkış Düzeltme, Giriş Çıkış Ekleme gibi
 * modal pencereler). Arkadaki liste yerinde kalır; Esc veya Kapat ile kapanır.
 */
export function Pencerecik({ baslik, acik, kapat, children, genislik = "max-w-xl" }: { baslik: string; acik: boolean; kapat: () => void; children: ReactNode; genislik?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (acik && !d.open) d.showModal();
    if (!acik && d.open) d.close();
  }, [acik]);
  return (
    <dialog
      ref={ref}
      onClose={kapat}
      onCancel={kapat}
      className={`m-auto w-[calc(100%-2rem)] ${genislik} rounded-[6px] border border-cizgi bg-white p-0 text-murekkep shadow-[0_24px_64px_rgba(24,32,46,.28)] backdrop:bg-murekkep/35 print:hidden`}
    >
      {acik && (
        <>
          <div className="flex items-center justify-between border-b border-cizgi bg-kagit px-4 py-2.5">
            <h2 className="font-dar text-[16px] font-semibold">{baslik}</h2>
            <button type="button" onClick={kapat} aria-label="Kapat" className="grid h-8 w-8 cursor-pointer place-items-center rounded-[4px] text-[20px] leading-none text-soluk hover:bg-slate-200 hover:text-murekkep">
              ×
            </button>
          </div>
          <div className="max-h-[80vh] overflow-auto p-4">{children}</div>
        </>
      )}
    </dialog>
  );
}
