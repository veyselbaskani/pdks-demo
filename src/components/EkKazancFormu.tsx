"use client";

import { useState } from "react";
import { avansKaydetIslem } from "@/app/(uygulama)/personel/actions";
import { Pencerecik } from "./Pencerecik";
import { Alan, Buton, Girdi, Radyo, Secim } from "./ui";

type Tur = { deger: number; ad: string };

/**
 * Ek Kazanç / Kesinti bilgileri (Türü, tarihler, miktar ya da maaşın yüzdesi, açıklama).
 * Toplu giriş ekranında ve personel kartındaki "Yeni Ekle" penceresinde aynı alanlar kullanılır.
 */
export function EkKazancAlanlari({ turler, bugun }: { turler: Tur[]; bugun: string }) {
  const [hesap, setHesap] = useState<"tutar" | "oran">("tutar");
  return (
    <div className="grid gap-x-3 gap-y-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <Alan etiket="Türü" zorunlu>
        <Secim name="tur" required bos="Seçin" secenekler={turler} />
      </Alan>
      <Alan etiket="İşlem Tarihi" zorunlu ipucu="Hangi dönemin bordrosuna gireceği">
        <Girdi type="date" name="islem_tarihi" defaultValue={bugun} required />
      </Alan>
      <Alan etiket="Veriliş Tarihi">
        <Girdi type="date" name="verilis_tarihi" defaultValue={bugun} />
      </Alan>

      <fieldset className="grid content-start gap-1 text-[13px]">
        <legend className="mb-1 font-medium text-slate-700">Hesaplama</legend>
        <div className="flex h-[34px] items-center gap-4">
          <Radyo name="hesap" value="tutar" checked={hesap === "tutar"} onChange={() => setHesap("tutar")} etiket="Miktar" />
          <Radyo name="hesap" value="oran" checked={hesap === "oran"} onChange={() => setHesap("oran")} etiket="Maaşın yüzdesi" />
        </div>
      </fieldset>
      {hesap === "tutar" ? (
        <Alan key="tutar" etiket="Miktar (TL)" zorunlu>
          <Girdi name="tutar" inputMode="decimal" placeholder="0,00" className="rakam text-right" />
        </Alan>
      ) : (
        <Alan key="oran" etiket="Oran %" zorunlu ipucu="Her personelin kendi maaşından hesaplanır">
          <Girdi name="oran" inputMode="decimal" placeholder="0" className="rakam text-right" />
        </Alan>
      )}
      <div className="hidden sm:block" />

      <Alan etiket="Açıklama" className="sm:col-span-3">
        <Girdi name="aciklama" />
      </Alan>
    </div>
  );
}

/** Personel kartı → Ek Kazanç Kesinti sekmesi: "Yeni Ekle" düğmesi ve yalnız o kişiye ekleyen küçük pencere */
export function EkKazancEkleDugmesi({ personelId, kisi, turler, bugun, donus }: { personelId: number; kisi: string; turler: Tur[]; bugun: string; donus: string }) {
  const [acik, setAcik] = useState(false);
  return (
    <>
      <Buton type="button" tur="ana" onClick={() => setAcik(true)}>Yeni Ekle</Buton>
      <Pencerecik baslik="Ek Kazanç ve Kesinti Girişi" acik={acik} kapat={() => setAcik(false)} genislik="max-w-2xl">
        <form action={avansKaydetIslem} className="grid gap-4">
          <input type="hidden" name="donus" value={donus} />
          <input type="hidden" name="personel" value={personelId} />
          <p className="text-sm text-soluk">
            Personel: <span className="font-semibold text-murekkep">{kisi}</span>
          </p>
          <EkKazancAlanlari turler={turler} bugun={bugun} />
          <div className="flex justify-end gap-2 border-t border-cizgi pt-3">
            <Buton type="button" onClick={() => setAcik(false)}>Kapat</Buton>
            <Buton tur="ana">Kaydet</Buton>
          </div>
        </form>
      </Pencerecik>
    </>
  );
}
