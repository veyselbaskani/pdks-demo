"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { butonSinifi, type ButonTuru } from "./butonSinifi";

/**
 * Düğme. Sunucu işlemi (Server Action) gönderen bir formun içindeyse, işlem sürerken formun bütün gönderme
 * düğmeleri kilitlenir (çift tıklamayla iki kez kaydetme olmaz) ve basılan düğmede dönen işaret görünür.
 * `type="button"` düğmeler ve adres çubuğuna giden (GET) süzgeç formları etkilenmez.
 */
export function Buton({ tur = "ikincil", kucuk, className = "", children, disabled, ...p }: ComponentProps<"button"> & { tur?: ButonTuru; kucuk?: boolean }) {
  const { pending, data } = useFormStatus();
  const gonderir = (p.type ?? "submit") === "submit" && !p.form;
  const bekliyor = gonderir && pending;
  // Basılan düğme: adı/değeri gönderilen veride olan; adsız düğmelerde formdaki gönderme düğmesi
  const basilan = bekliyor && (p.name ? data?.get(p.name) === String(p.value ?? "") : true);
  return (
    <button {...p} disabled={disabled || bekliyor} aria-busy={basilan || undefined} className={`${butonSinifi(tur, kucuk)} ${className}`}>
      {basilan && (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden className="h-4 w-4 shrink-0 animate-spin">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".3" strokeWidth="3" />
          <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      )}
      {children}
    </button>
  );
}
