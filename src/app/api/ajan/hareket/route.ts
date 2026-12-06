import { NextResponse } from "next/server";
import { ajanAnahtariGecerli } from "@/lib/ajan";
import { ayarOku, ayarYaz, kayitEkle } from "@/lib/db";
import { gunEkle } from "@/lib/pdks/zaman";
import { hareketDosyasiOku } from "@/lib/pdks/hareketDosyasi";
import { hareketleriKaydet } from "@/lib/veri/hareket";
import { puantajKaydet } from "@/lib/veri/puantaj";

/** Ajan bağlantı testi */
export async function GET(request: Request) {
  if (!ajanAnahtariGecerli(request)) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  return NextResponse.json({ tamam: true, sunucuZamani: new Date().toISOString() });
}

/** Gövde: hareket dosyası satırları (text/plain, UTF-8), Bilgi Aktar biçiminde */
export async function POST(request: Request) {
  if (!ajanAnahtariGecerli(request)) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const metin = await request.text();
  if (metin.length > 20_000_000) return NextResponse.json({ hata: "Gövde çok büyük" }, { status: 413 });
  let kaynak = "ajan";
  try {
    kaynak = decodeURIComponent(request.headers.get("x-ajan-adi") ?? "ajan");
  } catch {}
  const { hareketler, hatali } = hareketDosyasiOku(metin);
  const sonuc = hareketleriKaydet(hareketler, request.headers.get("x-cihaz") ? "cihaz" : "ajan", kaynak.slice(0, 100), null, hatali);
  ayarYaz("ajan_son_baglanti", new Date().toISOString());

  // Ayarlar → "okuma geldiğinde puantajı otomatik hesapla": yeni okumaların günlerini (ve gece vardiyası için önceki günü) hesapla
  if (sonuc.eklenen && ayarOku("otomatik_hesapla") === "1") {
    const gunler = hareketler.map((h) => h.zaman.slice(0, 10)).sort();
    let bas = gunEkle(gunler[0], -1);
    const son = gunler.at(-1)!;
    if (gunEkle(bas, 62) < son) bas = gunEkle(son, -62);
    try {
      puantajKaydet(bas, son);
    } catch (e) {
      // Okumalar kaydedildi; ekrandaki "hesap eski" uyarısı da bunu gösterir, ajana hata dönmeyiz ki aynı okumaları yeniden göndermesin
      console.error("Otomatik puantaj hesaplanamadı:", e);
      kayitEkle("Otomatik puantaj hesaplanamadı", `${bas} - ${son}`, null, "aktarim");
    }
  }
  return NextResponse.json(sonuc);
}
