"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Form içindeki sekmeler (DigiAccess sayfa denetimi): bütün sekmelerin alanları formda kalır,
 * yalnızca görünen değişir; böylece "Göster" hepsini birlikte gönderir.
 * `katlanir` verilirse süzgeç "Süzgeci gizle" ile kapatılabilir (alanlar formda kalır, liste yukarı çıkar);
 * seçim bu tarayıcıda hatırlanır.
 */
export function SekmeliKutu({ sekmeler, sag, katlanir, ust }: { sekmeler: { ad: string; icerik: ReactNode }[]; sag?: ReactNode; katlanir?: string; ust?: ReactNode }) {
  const [aktif, setAktif] = useState(0);
  const [kapali, setKapali] = useState(false);
  const anahtar = katlanir ? `pdks-suzgec-kapali:${katlanir}` : null;

  useEffect(() => {
    if (!anahtar) return;
    try {
      // Tarayıcıda hatırlanan seçim (sunucu çizimi açık gelir, sonra uygulanır)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setKapali(localStorage.getItem(anahtar) === "1");
    } catch {}
  }, [anahtar]);

  const degistir = () => {
    setKapali((k) => {
      try {
        if (anahtar) localStorage.setItem(anahtar, k ? "0" : "1");
      } catch {}
      return !k;
    });
  };

  return (
    <section className="rounded-[6px] border border-cizgi bg-white print:hidden">
      <div className={`flex flex-wrap items-end justify-between gap-2 px-4 ${kapali ? "" : "border-b border-cizgi"}`}>
        <div role="tablist" className="flex flex-wrap gap-x-5">
          {sekmeler.map((s, i) => (
            <button
              key={s.ad}
              type="button"
              role="tab"
              aria-selected={!kapali && i === aktif}
              onClick={() => {
                setAktif(i);
                if (kapali) degistir();
              }}
              className={`-mb-px cursor-pointer border-b-2 pt-2.5 pb-2 text-sm transition-colors ${!kapali && i === aktif ? "border-damga font-semibold text-murekkep" : "border-transparent text-soluk hover:text-murekkep"}`}
            >
              {s.ad}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 py-1.5">
          {ust}
          {katlanir && (
            <button type="button" onClick={degistir} aria-expanded={!kapali} className="h-7 cursor-pointer rounded-[4px] px-2 text-[13px] text-soluk hover:bg-slate-100 hover:text-murekkep">
              {kapali ? "Süzgeci aç ▾" : "Süzgeci gizle ▴"}
            </button>
          )}
          {sag}
        </div>
      </div>
      {sekmeler.map((s, i) => (
        <div key={s.ad} role="tabpanel" hidden={kapali || i !== aktif} className="p-4">
          {s.icerik}
        </div>
      ))}
    </section>
  );
}
