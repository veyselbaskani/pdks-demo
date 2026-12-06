import { NextResponse } from "next/server";
import { ayarOku, ayarYaz, kayitEkle } from "@/lib/db";
import { ajanAnahtariGecerli } from "@/lib/ajan";
import { cihazlar, komutEkle, komutGetir, komutSonucu, otomatikAktarimDakika, siradakiKomut } from "@/lib/veri/cihaz";

/**
 * Cihaz ajanı her birkaç saniyede bir sorar: sıradaki komut, cihaz listesi ve otomatik aktarım ayarı.
 * Otomatik aktarım zamanı geldiyse sunucu kendisi bir "aktar" komutu kuyruğa koyar.
 */
export async function GET(request: Request) {
  if (!ajanAnahtariGecerli(request)) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  ayarYaz("ajan_son_baglanti", new Date().toISOString());
  const dk = otomatikAktarimDakika();
  if (dk > 0) {
    const son = Date.parse(ayarOku("otomatik_aktarim_son") ?? "") || 0;
    if (Date.now() - son >= dk * 60_000) {
      ayarYaz("otomatik_aktarim_son", new Date().toISOString());
      for (const c of cihazlar()) komutEkle("aktar", c.no, { sil: ayarOku("aktarimdan_sonra_sil") === "1", otomatik: true }, null);
    }
  }
  const k = siradakiKomut();
  return NextResponse.json({
    komut: k && { id: k.id, komut: k.komut, cihaz: k.cihaz, parametre: k.parametre ? JSON.parse(k.parametre) : {} },
    sunucuZamani: new Date().toISOString(),
  });
}

/** Gövde: { id, basarili, sonuc } — sonuc metin ya da JSON (personel kayıtları gibi) */
export async function POST(request: Request) {
  if (!ajanAnahtariGecerli(request)) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const g = (await request.json().catch(() => null)) as { id?: number; basarili?: boolean; sonuc?: unknown } | null;
  if (!g?.id || !komutGetir(g.id)) return NextResponse.json({ hata: "Komut bulunamadı" }, { status: 404 });
  const sonuc = typeof g.sonuc === "string" ? g.sonuc : JSON.stringify(g.sonuc ?? "");
  komutSonucu(g.id, !!g.basarili, sonuc);
  const k = komutGetir(g.id)!;
  if (!k.parametre?.includes('"otomatik":true') || !g.basarili) kayitEkle(`Cihaz: ${k.komut}`, `${k.cihaz_no ?? ""} ${g.basarili ? "tamam" : "hata"}: ${sonuc.slice(0, 300)}`, null, "aktarim");
  return NextResponse.json({ tamam: true });
}
