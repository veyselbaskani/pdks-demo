"use client";

import { useRef } from "react";
import { Alan, Girdi, girdiSinifi } from "./ui";

interface DonemSecenegi {
  kod: number;
  ad: string;
  baslangic: string;
  bitis: string;
}

/**
 * Dönem + başlangıç / bitiş tarihi (DigiAccess): dönem seçilince tarih kutuları o dönemin tarihleriyle dolar;
 * `gonder` açıksa form hemen gönderilir (süzgeç formları). Hesaplama gibi işlem formlarında `gonder={false}`:
 * yalnızca kutular dolar. Tarih elle değiştirilirse dönem boş seçeneğe döner. Liste yeniden eskiye sıralı gelir;
 * açılınca seçili dönem görünür, gelecek dönemler yukarıda kalır.
 */
export function DonemSecici({
  donemler,
  secili,
  bas,
  son,
  gonder = true,
  etiketler = ["Dönem Adı", "Tarih Aralığı", "İle"],
  bos = "Tarih aralığı",
  tarihliAd = false,
  className = "w-64",
}: {
  donemler: DonemSecenegi[];
  secili?: number;
  bas?: string;
  son?: string;
  gonder?: boolean;
  etiketler?: [string, string, string];
  bos?: string;
  /** Seçenek adının yanında dönemin tarihleri: "2026 KASIM (01.11.2026 – 30.11.2026)" */
  tarihliAd?: boolean;
  className?: string;
}) {
  const basRef = useRef<HTMLInputElement>(null);
  const sonRef = useRef<HTMLInputElement>(null);
  const secimRef = useRef<HTMLSelectElement>(null);
  const tarih = (t: string) => `${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(0, 4)}`;

  function donemDegisti(e: React.ChangeEvent<HTMLSelectElement>) {
    const d = donemler.find((x) => String(x.kod) === e.target.value);
    if (!d) return;
    if (basRef.current) basRef.current.value = d.baslangic;
    if (sonRef.current) sonRef.current.value = d.bitis;
    if (gonder) e.target.form?.requestSubmit();
  }

  function tarihDegisti() {
    if (secimRef.current) secimRef.current.value = "";
  }

  return (
    <>
      <Alan etiket={etiketler[0]}>
        <select ref={secimRef} name="donem" defaultValue={secili ?? ""} onChange={donemDegisti} className={`${girdiSinifi} pr-7 ${className}`}>
          <option value="">{bos}</option>
          {donemler.map((d) => (
            <option key={d.kod} value={d.kod}>
              {tarihliAd ? `${d.ad} (${tarih(d.baslangic)} – ${tarih(d.bitis)})` : d.ad}
            </option>
          ))}
        </select>
      </Alan>
      <Alan etiket={etiketler[1]}><Girdi ref={basRef} type="date" name="bas" defaultValue={bas} onChange={tarihDegisti} /></Alan>
      <Alan etiket={etiketler[2]}><Girdi ref={sonRef} type="date" name="son" defaultValue={son} onChange={tarihDegisti} /></Alan>
    </>
  );
}
