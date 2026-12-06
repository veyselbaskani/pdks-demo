"use server";

import { redirect } from "next/navigation";
import { yetki, yetkiGerekli } from "@/lib/auth";
import { ayarYaz, kayitEkle } from "@/lib/db";
import { islem, metin, onay, sayi, sayilar, sonucaGit, zorunlu } from "@/lib/form";
import { hareketDosyasiOku, metneCevir } from "@/lib/pdks/hareketDosyasi";
import { hareketleriKaydet } from "@/lib/veri/hareket";
import { cihazKaydet, cihazlar, cihazSil, komutEkle, KOMUTLAR, type Cihaz, type Komut } from "@/lib/veri/cihaz";

/** "Bilgileri Aktar" ve Cihaz Ayarları düğmeleri: seçili cihazlar için ajana komut gönderir */
export async function komutIslem(fd: FormData) {
  const k = await yetkiGerekli("sgba");
  const komut = metin(fd, "komut") as Komut;
  const sekme = metin(fd, "sekme") ?? "aktar";
  await islem(`/bilgi-aktar?sekme=${sekme}`, () => {
    if (!KOMUTLAR[komut]) throw new Error("Bilinmeyen işlem.");
    const secili = sayilar(fd, "cihaz");
    const hedef = secili.length ? secili : komut === "aktar" ? cihazlar().map((c) => c.no) : [];
    if (!hedef.length) throw new Error("Önce listeden cihaz seçin.");
    for (const no of hedef) komutEkle(komut, no, komut === "aktar" ? { sil: onay(fd, "sil") } : null, k.id);
    kayitEkle(KOMUTLAR[komut], `Cihaz ${hedef.join(", ")}`, k.id, "aktarim");
    return `${KOMUTLAR[komut]}: ${hedef.length} cihaz için iş yerindeki ajana gönderildi. Sonuç aşağıda görünecek.`;
  });
}

export async function cihazIslem(fd: FormData) {
  await yetkiGerekli("sgba");
  const eski = sayi(fd, "eski") ?? undefined;
  await islem(`/bilgi-aktar?sekme=cihaz`, () => {
    if (metin(fd, "islem") === "sil") {
      cihazSil(eski!);
      return "Cihaz silindi.";
    }
    const baglanti = (metin(fd, "baglanti") ?? "tcp") as Cihaz["baglanti"];
    cihazKaydet(
      {
        no: sayi(fd, "no") ?? 1,
        ad: zorunlu(fd, "ad", "Cihaz adı"),
        makine_no: sayi(fd, "makine_no") ?? 1,
        baglanti,
        ip: metin(fd, "ip"),
        port: sayi(fd, "port") ?? 5005,
        parola: sayi(fd, "parola") ?? 0,
        com_port: sayi(fd, "com_port"),
        yon: (metin(fd, "yon") ?? "karisik") as Cihaz["yon"],
        aciklama: metin(fd, "aciklama"),
      },
      eski,
    );
    return "Cihaz kaydedildi.";
  });
}

export async function aktarimAyarIslem(fd: FormData) {
  const k = await yetki("yonetici");
  await islem("/bilgi-aktar?sekme=ayar", () => {
    ayarYaz("aktarimdan_sonra_sil", onay(fd, "sil") ? "1" : "0");
    const dk = sayi(fd, "otomatik_dk") ?? 0;
    ayarYaz("otomatik_aktarim_dk", String(Math.max(0, Math.min(1440, dk))));
    ayarYaz("otomatik_hesapla", onay(fd, "hesapla") ? "1" : "0");
    kayitEkle("Aktarım ayarları değiştirildi", `otomatik ${dk} dk`, k.id, "aktarim");
    return "Aktarım ayarları kaydedildi.";
  });
}

/** Terminalden gelen bilgileri aktar: Bilgi Aktar'ın yazdığı hareket dosyalarından */
export async function dosyaAktarIslem(fd: FormData) {
  const k = await yetkiGerekli("sgba");
  const dosyalar = fd.getAll("dosya").filter((f): f is File => f instanceof File && f.size > 0);
  if (!dosyalar.length) sonucaGit("/bilgi-aktar?sekme=dosya", { hata: "Hareket dosyasını seçin." });
  let son = 0;
  const ozet: string[] = [];
  for (const f of dosyalar) {
    const { hareketler, hatali } = hareketDosyasiOku(metneCevir(await f.arrayBuffer()));
    const s = hareketleriKaydet(hareketler, "dosya", f.name, k.id, hatali);
    son = s.aktarimId;
    ozet.push(`${f.name}: ${s.eklenen} eklendi, ${s.tekrar} tekrar, ${s.tanimsiz} tanımsız kart, ${s.hatali + s.gecersizTarih} hatalı`);
  }
  kayitEkle("Hareket dosyası aktarıldı", ozet.join(" | ").slice(0, 900), k.id, "aktarim");
  redirect(`/bilgi-aktar?sekme=dosya&aktarim=${son}&mesaj=${encodeURIComponent(ozet.join(" · "))}`);
}
