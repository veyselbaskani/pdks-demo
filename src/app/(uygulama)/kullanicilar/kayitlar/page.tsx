import { Mesajlar } from "@/components/Mesajlar";
import { OnayliButon } from "@/components/OnayliButon";
import { Alan, Buton, Girdi, Grup, Pencere, Secim, Tablo } from "@/components/ui";
import { yetki } from "@/lib/auth";
import { kayitEkle } from "@/lib/db";
import { islem, param, zorunlu, type AramaParametreleri } from "@/lib/form";
import { ayinGunleri, buAy, tarihYaz } from "@/lib/pdks/zaman";
import { islemKayitlari, islemKayitlariniSil, islemTurleri, kullanicilar } from "@/lib/veri/kullanicilar";

export const metadata = { title: "Kullanıcı İşlem Kayıtları" };

async function sil(fd: FormData) {
  "use server";
  const k = await yetki("yonetici");
  await islem("/kullanicilar/kayitlar", () => {
    const once = zorunlu(fd, "once", "Tarih");
    const n = islemKayitlariniSil(once);
    kayitEkle("İşlem kayıtları silindi", `${once} öncesi, ${n} kayıt`, k.id, "kullanici");
    return `${n} kayıt silindi.`;
  });
}

export default async function Kayitlar({ searchParams }: { searchParams: AramaParametreleri }) {
  await yetki("yonetici");
  const sp = await searchParams;
  const g = ayinGunleri(buAy());
  const bas = param(sp, "bas") ?? g[0];
  const son = param(sp, "son") ?? g.at(-1)!;
  const kullaniciId = Number(param(sp, "kullanici")) || undefined;
  const tur = param(sp, "tur");
  const ara = param(sp, "ara");
  const l = islemKayitlari({ kullaniciId, bas, son, tur, ara });
  return (
    <Pencere baslik="Kullanıcı İşlem Kayıtları">
      <Mesajlar sp={sp} />
      <form className="mb-3">
        <Grup baslik="Filitreleme">
          <div className="flex flex-wrap items-end gap-2">
            <Alan etiket="Kullanıcı"><Secim name="kullanici" defaultValue={kullaniciId ?? ""} bos="Tümü" secenekler={kullanicilar().map((u) => ({ deger: u.id, ad: u.kullanici_adi }))} /></Alan>
            <Alan etiket="İşlem Türü"><Secim name="tur" defaultValue={tur ?? ""} bos="Tümü" secenekler={islemTurleri().map((t) => ({ deger: t, ad: t }))} /></Alan>
            <Alan etiket="Başlangıç"><Girdi type="date" name="bas" defaultValue={bas} /></Alan>
            <Alan etiket="Bitiş"><Girdi type="date" name="son" defaultValue={son} /></Alan>
            <Alan etiket="Ara"><Girdi name="ara" defaultValue={ara} /></Alan>
            <Buton>Listele</Buton>
          </div>
        </Grup>
      </form>
      <Tablo yukseklik="max-h-[60vh]">
        <thead>
          <tr><th>Tarih</th><th>Saat</th><th>Kullanıcı</th><th>Tür</th><th>İşlem</th><th>Açıklama</th></tr>
        </thead>
        <tbody>
          {l.map((x) => (
            <tr key={x.id}>
              <td className="rakam">{tarihYaz(x.zaman.slice(0, 10))}</td>
              <td className="rakam">{x.zaman.slice(11, 19)}</td>
              <td>{x.kullanici_adi ?? "—"}</td>
              <td>{x.tur}</td>
              <td>{x.islem}</td>
              <td className="max-w-[480px] truncate" title={x.detay ?? ""}>{x.detay}</td>
            </tr>
          ))}
          {!l.length && <tr><td colSpan={6} className="text-center text-slate-500">Kayıt yok.</td></tr>}
        </tbody>
      </Tablo>
      <p className="mt-1 text-xs text-slate-500">{l.length} kayıt{l.length >= 2000 ? " (ilk 2000 gösteriliyor)" : ""}</p>
      <form action={sil} className="mt-3">
        <Grup baslik="Eski Kayıtları Sil">
          <div className="flex items-end gap-2">
            <Alan etiket="Bu tarihten önceki kayıtlar"><Girdi type="date" name="once" required /></Alan>
            <OnayliButon tur="tehlike" soru="Bu tarihten önceki işlem kayıtları silinecek. Emin misiniz ?">Sil</OnayliButon>
          </div>
        </Grup>
      </form>
    </Pencere>
  );
}
