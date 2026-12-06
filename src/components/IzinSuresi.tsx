"use client";

import { useState } from "react";
import { Alan, Girdi, Radyo, SaatGirdi } from "./ui";

/**
 * DigiAccess "Personel İzin Girişi" (TIzinEkleF) süre alanları: Saatlik İzin seçiliyken başlangıç/bitiş saati açık,
 * Hakedilen Süre ve Bitiş Tarihi kapalıdır (süre saatlerden bulunur, izin tek güne girilir); Tam Günlük İzin'de tersi.
 * Kapalı alanlar gönderilmez.
 */
export function IzinSuresi({
  saatlik: ilk = true,
  bas,
  bit,
  sure = 600,
  tarihler,
}: {
  saatlik?: boolean;
  bas?: number | null;
  bit?: number | null;
  sure?: number | null;
  /** Giriş ekranında başlangıç ve bitiş tarihi; düzeltmede tek tarih ayrıca verilir */
  tarihler?: { bas: string; bit: string };
}) {
  const [saatlik, setSaatlik] = useState(ilk);
  return (
    <>
      {tarihler && (
        <div className="flex flex-wrap gap-2">
          <Alan etiket="Başlangıç Tarihi"><Girdi type="date" name="bas_tarih" defaultValue={tarihler.bas} required /></Alan>
          <Alan etiket="Bitiş Tarihi"><Girdi type="date" name="bit_tarih" defaultValue={tarihler.bit} disabled={saatlik} /></Alan>
        </div>
      )}
      <div className="mt-2 flex gap-4">
        <Radyo name="sure_turu" value="saatlik" checked={saatlik} onChange={() => setSaatlik(true)} etiket="Saatlik İzin" />
        <Radyo name="sure_turu" value="tam" checked={!saatlik} onChange={() => setSaatlik(false)} etiket="Tam Günlük İzin" />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Alan etiket="Başlangıç Saati"><SaatGirdi name="bas" deger={bas} disabled={!saatlik} required={saatlik} /></Alan>
        <Alan etiket="Bitiş Saati"><SaatGirdi name="bit" deger={bit} disabled={!saatlik} required={saatlik} /></Alan>
        <Alan etiket="Hakedilen Süre" ipucu={saatlik ? "Saatlerden hesaplanır" : "Boşsa bordroya süre eklenmez"}><SaatGirdi name="sure" deger={sure} disabled={saatlik} /></Alan>
      </div>
    </>
  );
}
