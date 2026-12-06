import Link from "next/link";
import { OnayliButon } from "@/components/OnayliButon";
import { filtreOku, OrganizasyonFiltresi } from "@/components/Filtre";
import { Mesajlar } from "@/components/Mesajlar";
import { Alan, BagButon, Buton, Girdi, Grup, Pencere, Secim, Tablo } from "@/components/ui";
import { sayfaYetkisi } from "@/lib/auth";
import { donusAdresi, param, type AramaParametreleri } from "@/lib/form";
import { ayinGunleri, buAy, tarihYaz } from "@/lib/pdks/zaman";
import { avansGetir, avanslar, tlYaz } from "@/lib/veri/islemler";
import { kartGoster, personelListesi } from "@/lib/veri/personel";
import { kazancKesintiTurleri } from "@/lib/veri/tanimlar";
import { avansKaydetIslem, avansSilIslem } from "../../personel/actions";

export const metadata = { title: "Ek Kazanç ve Kesinti Düzeltme" };

export default async function AvansDuzelt({ searchParams }: { searchParams: AramaParametreleri }) {
  await sayfaYetkisi("ekkk");
  const sp = await searchParams;
  const gunler = ayinGunleri(buAy());
  const bas = param(sp, "bas") ?? gunler[0];
  const son = param(sp, "son") ?? gunler.at(-1)!;
  const tur = Number(param(sp, "tur")) || undefined;
  const f = filtreOku(sp);
  const l = avanslar({ idler: personelListesi(f).map((p) => p.id), bas, son, tur });
  const turler = kazancKesintiTurleri().map((t) => ({ deger: t.kod, ad: `${t.ad} (${t.isaret})` }));
  const id = Number(param(sp, "id")) || undefined;
  const secili = id ? avansGetir(id) : undefined;
  const taban = Object.fromEntries(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && !["id", "mesaj", "hata", "donus"].includes(e[0])));
  const donus = param(sp, "donus") ?? donusAdresi("/avanslar/duzelt", taban);
  let kazanc = 0;
  let kesinti = 0;
  for (const a of l) {
    if (a.isaret === "-") kesinti += a.tutar;
    else kazanc += a.tutar;
  }

  return (
    <Pencere baslik="Ek Kazanç ve Kesinti Düzeltme" eylemler={<BagButon kucuk href="/avanslar">Yeni Giriş</BagButon>}>
      <Mesajlar sp={sp} />
      {secili && (
        <form action={avansKaydetIslem} className="mb-3">
          <input type="hidden" name="id" value={secili.id} />
          <input type="hidden" name="donus" value={donus} />
          <Grup baslik={`${kartGoster(secili.kart_no ?? "")} ${secili.ad} ${secili.soyad} — kaydı değiştir`}>
            <div className="flex flex-wrap items-end gap-2">
              <Alan etiket="Türü"><Secim name="tur" defaultValue={secili.tur} secenekler={turler} className="w-56" /></Alan>
              <Alan etiket="İşlem Tarihi"><Girdi type="date" name="islem_tarihi" defaultValue={secili.islem_tarihi} required /></Alan>
              <Alan etiket="Veriliş Tarihi"><Girdi type="date" name="verilis_tarihi" defaultValue={secili.verilis_tarihi ?? ""} /></Alan>
              <Alan etiket="Miktar (TL)"><Girdi name="tutar" defaultValue={tlYaz(secili.tutar)} className="rakam w-32" /></Alan>
              <Alan etiket="Açıklama" className="min-w-60 flex-1"><Girdi name="aciklama" defaultValue={secili.aciklama ?? ""} /></Alan>
            </div>
            <div className="mt-2 flex gap-1.5">
              <Buton tur="ana">Değiştir</Buton>
              <BagButon href={donus}>Vazgeç</BagButon>
            </div>
          </Grup>
        </form>
      )}
      <form className="mb-3">
        <Grup baslik="Filitreleme">
          <OrganizasyonFiltresi f={f} />
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <Alan etiket="Türü"><Secim name="tur" defaultValue={tur ?? ""} bos="Tümü" secenekler={turler} className="w-56" /></Alan>
            <Alan etiket="Başlangıç"><Girdi type="date" name="bas" defaultValue={bas} /></Alan>
            <Alan etiket="Bitiş"><Girdi type="date" name="son" defaultValue={son} /></Alan>
            <Buton>Listele</Buton>
          </div>
        </Grup>
      </form>
      <form action={avansSilIslem}>
        <input type="hidden" name="donus" value={donus} />
        <Tablo yukseklik="max-h-[55vh]">
          <thead>
            <tr><th></th><th>Kart No</th><th>Adı Soyadı</th><th>Bölüm</th><th>İşlem Tar.</th><th>Ver. Tar.</th><th>Türü</th><th className="text-right">Miktar</th><th>Açıklama</th><th></th></tr>
          </thead>
          <tbody>
            {l.map((a) => (
              <tr key={a.id} className={a.id === id ? "bg-blue-50" : ""}>
                <td><input type="checkbox" name="id" value={a.id} className="accent-blue-600" /></td>
                <td className="rakam">{kartGoster(a.kart_no ?? "")}</td>
                <td>{a.ad} {a.soyad}</td>
                <td>{a.bolum_ad}</td>
                <td className="rakam">{tarihYaz(a.islem_tarihi)}</td>
                <td className="rakam">{tarihYaz(a.verilis_tarihi)}</td>
                <td>{a.tur_ad}</td>
                <td className={`rakam text-right ${a.isaret === "-" ? "text-red-700" : "text-emerald-700"}`}>{a.isaret === "-" ? "-" : ""}{tlYaz(a.tutar)}</td>
                <td>{a.aciklama}</td>
                <td><Link className="text-xs text-blue-700 hover:underline" href={`/avanslar/duzelt?${new URLSearchParams({ ...taban, id: String(a.id) })}`}>Değiştir</Link></td>
              </tr>
            ))}
            {!l.length && <tr><td colSpan={10} className="text-center text-slate-500">Bu aralıkta kayıt yok.</td></tr>}
          </tbody>
        </Tablo>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
          <OnayliButon tur="tehlike" soru="Seçili olan Ek Kazanç veya Kesintiyi silmek istediğinizden emin misiniz ?">Seçilenleri Sil</OnayliButon>
          <span>{l.length} kayıt</span>
          <span className="rakam text-emerald-700">Kazanç: {tlYaz(kazanc)}</span>
          <span className="rakam text-red-700">Kesinti: {tlYaz(kesinti)}</span>
        </div>
      </form>
    </Pencere>
  );
}
