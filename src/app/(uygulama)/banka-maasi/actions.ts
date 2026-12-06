"use server";

import { yetkiGerekli } from "@/lib/auth";
import { kayitEkle } from "@/lib/db";
import { hataMesaji } from "@/lib/hataMesaji";
import { islem, metin } from "@/lib/form";
import { tlYaz } from "@/lib/pdks/para";
import { ayAdi } from "@/lib/pdks/zaman";
import { bankaKaydet, bankaOnizle, bankaSil, type BankaOnizleme, type KaydedilecekSatir } from "@/lib/veri/bankaOdeme";

export type OnizlemeDurumu = { hata?: string; onizleme?: BankaOnizleme; surum?: number };

/** 1. adım: dosyayı okur, satırları personelle eşleştirir (henüz bir şey kaydetmez) */
export async function bankaOnizleIslem(_onceki: OnizlemeDurumu, fd: FormData): Promise<OnizlemeDurumu> {
  await yetkiGerekli("perbilgi");
  const dosya = fd.get("dosya");
  if (!(dosya instanceof File) || !dosya.size) return { hata: "Önce mali müşavirden gelen Excel dosyasını seçin." };
  try {
    return { onizleme: await bankaOnizle(dosya), surum: Date.now() };
  } catch (e) {
    return { hata: hataMesaji(e) };
  }
}

/** 2. adım: eşleştirilen satırları kaydeder */
export async function bankaKaydetIslem(fd: FormData) {
  const k = await yetkiGerekli("perbilgi");
  const ay = metin(fd, "ay") ?? "";
  await islem(`/banka-maasi?ay=${ay}`, () => {
    let satirlar: KaydedilecekSatir[];
    try {
      satirlar = (JSON.parse(metin(fd, "satirlar") ?? "[]") as KaydedilecekSatir[]).filter((s) => Number.isInteger(s.personelId) && Number.isInteger(s.net) && typeof s.anahtar === "string");
    } catch {
      throw new Error("Gönderilen liste okunamadı; dosyayı yeniden yükleyin.");
    }
    const r = bankaKaydet(ay, satirlar);
    kayitEkle("Banka maaşı aktarıldı", `${ayAdi(ay)}: ${r.personel} personel, ${tlYaz(r.toplam)} TL (${metin(fd, "dosya_adi") ?? "Excel"})`, k.id, "personel");
    return `${ayAdi(ay)} için ${r.personel} personelin bankaya yatan maaşı (toplam ${tlYaz(r.toplam)} TL) kaydedildi ve ödenecek tutarlarından düşüldü.`;
  });
}

export async function bankaSilIslem(fd: FormData) {
  const k = await yetkiGerekli("perbilgi");
  const ay = metin(fd, "ay") ?? "";
  await islem(`/banka-maasi?ay=${ay}`, () => {
    const n = bankaSil(ay);
    kayitEkle("Banka maaşları silindi", `${ayAdi(ay)}: ${n} kayıt`, k.id, "personel");
    return `${ayAdi(ay)} banka tutarları silindi (${n} personel).`;
  });
}
