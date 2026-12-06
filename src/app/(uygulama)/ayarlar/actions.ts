"use server";

import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { redirect } from "next/navigation";
import { yetki, yetkiGerekli } from "@/lib/auth";
import { ayarYaz, kayitEkle, yedektenDon } from "@/lib/db";
import { DEMO, demodaKapali } from "@/lib/demo";
import { digiAccessAktar } from "@/lib/digiaccess/aktar";
import { islem, metin, onay, saatGirdisi, sayi, sonucaGit } from "@/lib/form";
import { hataMesaji } from "@/lib/hataMesaji";
import { tlOku } from "@/lib/veri/islemler";
import { saatYuvarlamaKaydet, saatYuvarlamaSil } from "@/lib/veri/tanimlar";
import { kapiOnbelleginiTemizle } from "@/lib/disKapi";
import { sifreKuraliHatasi, sifreOzeti } from "@/lib/sifre";

export async function genelAyarIslem(fd: FormData) {
  const k = await yetki("yonetici");
  await islem("/ayarlar", () => {
    ayarYaz("firma_adi", metin(fd, "firma_adi") ?? "");
    const t = sayi(fd, "tekrar_tolerans");
    if (t !== null) ayarYaz("tekrar_tolerans", String(Math.max(0, Math.min(60, t))));
    ayarYaz("otomatik_hesapla", onay(fd, "otomatik_hesapla") ? "1" : "0");
    kayitEkle("Genel ayarlar değiştirildi", null, k.id);
    return "Ayarlar kaydedildi.";
  });
}

/**
 * Dışarıdan erişim kapısı (internetten gelen istek önce bu e-posta + şifreyle geçer). Şifre yalnızca özet olarak
 * saklanır; her kaydetmede imza anahtarı yenilenir, böylece açık dış oturumlar kapanır. "kapat" kapıyı kaldırır.
 */
export async function disKapiIslem(fd: FormData) {
  const k = await yetki("yonetici");
  await islem("/ayarlar", () => {
    demodaKapali("dışarıdan erişim kapısı ayarı");
    if (metin(fd, "islem") === "kapat") {
      for (const a of ["dis_kapi_eposta", "dis_kapi_sifre_ozeti", "dis_kapi_anahtar"]) ayarYaz(a, "");
      kapiOnbelleginiTemizle();
      kayitEkle("Dışarıdan erişim kapatıldı", null, k.id);
      return "Dışarıdan erişim kapatıldı.";
    }
    const eposta = (metin(fd, "eposta") ?? "").toLocaleLowerCase("tr-TR");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta)) throw new Error("Geçerli bir e-posta adresi girin.");
    const sifre = metin(fd, "sifre") ?? "";
    if (sifre !== (metin(fd, "sifre2") ?? "")) throw new Error("Şifreler aynı değil.");
    const zayif = sifreKuraliHatasi(sifre);
    if (zayif) throw new Error(zayif);
    ayarYaz("dis_kapi_eposta", eposta);
    ayarYaz("dis_kapi_sifre_ozeti", sifreOzeti(sifre));
    ayarYaz("dis_kapi_anahtar", randomBytes(32).toString("base64url"));
    kapiOnbelleginiTemizle();
    kayitEkle("Dışarıdan erişim kapısı ayarlandı", eposta, k.id);
    return "Dışarıdan erişim kapısı kaydedildi.";
  });
}

/** Cihaz ajanı için yeni anahtar üretir; düz hali yalnızca bir kez gösterilir */
export async function ajanAnahtariIslem() {
  const k = await yetki("yonetici");
  if (DEMO) sonucaGit("/ayarlar", { hata: "Demo sürümünde cihaz ajanı anahtarı üretme kapalıdır." });
  const anahtar = randomBytes(24).toString("base64url");
  ayarYaz("ajan_anahtari_ozet", createHash("sha256").update(anahtar).digest("hex"));
  kayitEkle("Ajan anahtarı yenilendi", null, k.id);
  redirect(`/ayarlar?anahtar=${anahtar}`);
}

export async function yuvarlamaIslem(fd: FormData) {
  await yetkiGerekli("hesaplamat");
  const id = sayi(fd, "id") ?? undefined;
  await islem("/ayarlar/yuvarlatmalar?sekme=saat", () => {
    const e = metin(fd, "islem");
    if (e === "tumunu_sil") return (saatYuvarlamaSil(), "Tüm yuvarlamalar silindi.");
    if (e === "sil") return (saatYuvarlamaSil(id), "Yuvarlama silindi.");
    const bas = saatGirdisi(fd, "bas");
    const bit = saatGirdisi(fd, "bit");
    const yeni = saatGirdisi(fd, "yeni");
    if (bas === null || bit === null || yeni === null) throw new Error("Saat aralığını ve yuvarlanacak saati girin.");
    saatYuvarlamaKaydet({ bas, bit, yeni, tur: metin(fd, "tur") === "cikis" ? "cikis" : "giris" }, id);
    return "Yuvarlama kaydedildi. Etkilenen günlerin puantajını yeniden hesaplayın.";
  });
}

export async function ucretYuvarlamaIslem(fd: FormData) {
  await yetkiGerekli("hesaplamat");
  await islem("/ayarlar/yuvarlatmalar", () => {
    ayarYaz("ucret_yuvarlama", String(tlOku(metin(fd, "ucret")) || 1));
    ayarYaz("ucret_yuvarlama_yon", metin(fd, "ucret_yon") === "-" ? "-" : "+");
    const s = sayi(fd, "saat");
    ayarYaz("mesai_yuvarlama", String(s && s > 0 ? s : 1));
    return "Yuvarlama ayarları kaydedildi.";
  });
}

export async function yedektenDonIslem(fd: FormData) {
  const k = await yetki("yonetici");
  const f = fd.get("dosya");
  if (!(f instanceof File) || !f.size) sonucaGit("/ayarlar/yedek", { hata: "Yedek dosyasını seçin." });
  const gecici = path.join(os.tmpdir(), `pdks-geri-${Date.now()}.db`);
  try {
    fs.writeFileSync(gecici, Buffer.from(await f.arrayBuffer()));
    await yedektenDon(gecici);
  } catch (e) {
    sonucaGit("/ayarlar/yedek", { hata: hataMesaji(e) });
  } finally {
    fs.rmSync(gecici, { force: true });
  }
  kayitEkle("Yedekten geri dönüldü", f.name, k.id);
  sonucaGit("/ayarlar/yedek", { mesaj: "Yedek geri yüklendi. Önceki veri sunucuda ayrıca saklandı." });
}

export async function digiAccessIslem(fd: FormData) {
  const k = await yetki("yonetici");
  const f = fd.get("dosya");
  if (!(f instanceof File) || !f.size) sonucaGit("/ayarlar/digiaccess", { hata: "DigiAccess veritabanı dosyasını (.GDB) seçin." });
  let ozet = "";
  try {
    const s = digiAccessAktar(Buffer.from(await f.arrayBuffer()));
    ozet = `${Object.entries(s.tablolar).map(([t, n]) => `${t}: ${n}`).join(", ")} · ${s.hareketEklenen} yeni okuma, ${s.hareketElle} elle kayıt, ${s.hareketDuzeltilen} düzeltme${s.uyarilar.length ? ` · Uyarılar: ${s.uyarilar.slice(0, 5).join("; ")}` : ""}`;
  } catch (e) {
    sonucaGit("/ayarlar/digiaccess", { hata: `Aktarılamadı: ${hataMesaji(e)}` });
  }
  kayitEkle("DigiAccess verileri aktarıldı", ozet.slice(0, 900), k.id);
  sonucaGit("/ayarlar/digiaccess", { mesaj: `Aktarım tamamlandı. ${ozet}` });
}

export async function logoAyarIslem(fd: FormData) {
  await yetkiGerekli("bordro");
  await islem("/transfer/logo", () => {
    const e: Record<string, string> = {};
    for (const [a, v] of fd.entries()) {
      const m = /^kod_(\d+)$/.exec(a);
      if (m && typeof v === "string" && v.trim()) e[m[1]] = v.trim();
    }
    ayarYaz("logo_eslesme", JSON.stringify(e));
    ayarYaz("logo_saat_bicimi", metin(fd, "bicim") === "ondalik" ? "ondalik" : "klasik");
    return "Logo aktarım ayarları kaydedildi.";
  });
}
