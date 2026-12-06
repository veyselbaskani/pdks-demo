"use client";

import { useEffect, useRef, useState } from "react";
import { butonSinifi } from "./butonSinifi";

/**
 * Programın kendi onay penceresi (tarayıcının gri "confirm" kutusu yerine). Uygulama düzeninde bir kez
 * `<OnayKutusu />` bulunur; her yerden `await onayIste("… emin misiniz ?", { evet: "Sil" })` ile sorulur.
 * Odak "Vazgeç"tedir: yanlışlıkla Enter'a basmak hiçbir şeyi silmez. Esc = Vazgeç.
 */
type Istek = { soru: string; evet: string; tehlike: boolean; coz: (b: boolean) => void };

let goster: ((i: Istek) => void) | null = null;

export function onayIste(soru: string, { evet = "Evet", tehlike = true }: { evet?: string; tehlike?: boolean } = {}): Promise<boolean> {
  if (!goster) return Promise.resolve(window.confirm(soru));
  return new Promise((coz) => goster!({ soru, evet, tehlike, coz }));
}

export function OnayKutusu() {
  const [istek, setIstek] = useState<Istek | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const vazgec = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    goster = (i) => setIstek(i);
    return () => {
      goster = null;
    };
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (istek && !d.open) {
      d.showModal();
      vazgec.current?.focus();
    }
    if (!istek && d.open) d.close();
  }, [istek]);

  const bitir = (sonuc: boolean) => {
    istek?.coz(sonuc);
    setIstek(null);
  };

  // Soru metinleri DigiAccess'teki gibi tek satır; "\n" ile ayrılmış ek açıklama ikinci paragraf olur
  const [ana, ...ek] = (istek?.soru ?? "").split("\n");
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        bitir(false);
      }}
      aria-labelledby="onay-baslik"
      aria-describedby="onay-metin"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[6px] border border-cizgi bg-white p-0 text-murekkep shadow-[0_24px_64px_rgba(24,32,46,.28)] backdrop:bg-murekkep/35 print:hidden"
    >
      {istek && (
        <div className="p-5">
          <div className="flex gap-3">
            <span
              aria-hidden
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${istek.tehlike ? "bg-k-devamsiz-acik text-k-devamsiz" : "bg-damga-acik text-damga"}`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                {istek.tehlike ? <path d="M12 9v4m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /> : <path d="M12 16v-4m0-4h.01M22 12a10 10 0 11-20 0 10 10 0 0120 0z" />}
              </svg>
            </span>
            <div className="min-w-0">
              <h2 id="onay-baslik" className="font-dar text-[16px] font-semibold">
                {istek.tehlike ? "Dikkat" : "Onay"}
              </h2>
              <div id="onay-metin" className="mt-1 grid gap-1.5 text-sm text-slate-700">
                <p>{ana}</p>
                {ek.filter(Boolean).map((s) => (
                  <p key={s} className="text-[13px] text-soluk">{s}</p>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button ref={vazgec} type="button" className={butonSinifi("ikincil")} onClick={() => bitir(false)}>
              Vazgeç
            </button>
            <button type="button" className={butonSinifi(istek.tehlike ? "tehlike" : "ana")} onClick={() => bitir(true)}>
              {istek.evet}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
