"use client";

import { useEffect, useRef } from "react";

// A4 yatay, 8 mm kenar (globals.css @page): 281 × 194 mm
const SAYFA_GENISLIK = 1062;
const SAYFA_YUKSEKLIK = 725;
/** Bundan fazla küçültülünce okunmuyor; sığmıyorsa 2. sayfaya geçer */
const EN_KUCUK_OLCEK = 0.85;

/**
 * Yazdırmadan hemen önce raporun baskı yüksekliğini ölçer, taşıyorsa sınırlı küçültür.
 * shortcut: baskı düzeni tarayıcıdan okunamadığı için kopya üzerinde yaklaşık ölçülür; sapma görülürse sabitler ayarlanır.
 */
export function BaskiOlcegi() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const bolum = ref.current?.parentElement;
    if (!bolum) return;
    const olc = () => {
      const kopya = bolum.cloneNode(true) as HTMLElement;
      kopya.style.cssText = `position:absolute;left:-9999px;top:0;width:${SAYFA_GENISLIK}px;padding:0;border:0`;
      kopya.querySelectorAll<HTMLElement>("td,th").forEach((h) => {
        h.style.fontSize = "8.5px";
        h.style.lineHeight = "1.25";
        h.style.padding = h.tagName === "TH" ? "4px" : "2px 4px";
        h.style.whiteSpace = h.tagName === "TH" ? "normal" : "";
      });
      kopya.querySelectorAll<HTMLElement>('[class~="print:hidden"]').forEach((h) => (h.style.display = "none"));
      kopya.querySelectorAll<HTMLElement>('[class~="print:grid"]').forEach((h) => (h.style.display = "grid"));
      document.body.appendChild(kopya);
      const yukseklik = kopya.offsetHeight;
      kopya.remove();
      const olcek = Math.max(EN_KUCUK_OLCEK, Math.min(1, SAYFA_YUKSEKLIK / yukseklik));
      bolum.style.setProperty("--baski-olcek", String(olcek));
    };
    window.addEventListener("beforeprint", olc);
    return () => window.removeEventListener("beforeprint", olc);
  }, []);
  return <span ref={ref} hidden />;
}
