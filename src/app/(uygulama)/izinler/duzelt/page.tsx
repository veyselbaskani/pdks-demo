import Link from "next/link";
import { OnayliButon } from "@/components/OnayliButon";
import { filtreOku, OrganizasyonFiltresi } from "@/components/Filtre";
import { IzinSuresi } from "@/components/IzinSuresi";
import { Mesajlar } from "@/components/Mesajlar";
import { Alan, BagButon, Buton, Girdi, Grup, Onay, Pencere, Radyo, Secim, Tablo } from "@/components/ui";
import { sayfaYetkisi } from "@/lib/auth";
import { donusAdresi, param, type AramaParametreleri } from "@/lib/form";
import { saatDk } from "@/lib/pdks/hesap";
import { ayinGunleri, buAy, tarihYaz } from "@/lib/pdks/zaman";
import { izinGetir, izinler, MAZERETLER } from "@/lib/veri/islemler";
import { kartGoster, personelListesi } from "@/lib/veri/personel";
import { bordroAlaniKayitlari } from "@/lib/veri/tanimlar";
import { izinKaydetIslem, izinSilIslem } from "../../personel/actions";

export const metadata = { title: "İzin Düzeltme" };

export default async function IzinDuzelt({ searchParams }: { searchParams: AramaParametreleri }) {
  await sayfaYetkisi("izin");
  const sp = await searchParams;
  const gunler = ayinGunleri(buAy());
  const bas = param(sp, "bas") ?? gunler[0];
  const son = param(sp, "son") ?? gunler.at(-1)!;
  const f = filtreOku(sp);
  const idler = personelListesi(f).map((p) => p.id);
  const l = izinler({ idler, bas, son });
  const id = Number(param(sp, "id")) || undefined;
  const secili = id ? izinGetir(id) : undefined;
  const taban = Object.fromEntries(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && !["id", "mesaj", "hata", "donus"].includes(e[0])));
  const donus = param(sp, "donus") ?? donusAdresi("/izinler/duzelt", taban);
  const alanlar = bordroAlaniKayitlari().map((a) => ({ deger: a.kod, ad: a.ad }));

  return (
    <Pencere baslik="İzin Düzeltme" eylemler={<BagButon kucuk href="/izinler">Yeni İzin Girişi</BagButon>}>
      <Mesajlar sp={sp} />
      {secili && (
        <form action={izinKaydetIslem} className="mb-3">
          <input type="hidden" name="id" value={secili.id} />
          <input type="hidden" name="donus" value={donus} />
          <Grup baslik={`${kartGoster(secili.kart_no ?? "")} ${secili.ad} ${secili.soyad} — izni değiştir`}>
            <div className="flex flex-wrap items-end gap-2">
              <Alan etiket="Tarih"><Girdi type="date" name="tarih" defaultValue={secili.tarih} required /></Alan>
              <div><IzinSuresi saatlik={!!secili.saatlik} bas={secili.bas} bit={secili.bit} sure={secili.sure} /></div>
              <Alan etiket="Mazeret"><Secim name="mazeret" defaultValue={secili.mazeret ?? ""} bos="" secenekler={MAZERETLER.map((m) => ({ deger: m, ad: m }))} /></Alan>
              <Alan etiket="Bordro Alanı"><Secim name="bordro_alani" defaultValue={secili.bordro_alani ?? ""} bos="" secenekler={alanlar} /></Alan>
              <div className="flex gap-3 pb-1.5">
                <Radyo name="tip" value="ucretli" defaultChecked={!!secili.ucretli} etiket="Ücretli" />
                <Radyo name="tip" value="ucretsiz" defaultChecked={!secili.ucretli} etiket="Ücretsiz" />
                <Onay name="oto_cikis" defaultChecked={!!secili.oto_cikis} etiket="Oto. çıkış" />
              </div>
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
            <Alan etiket="Başlangıç"><Girdi type="date" name="bas" defaultValue={bas} /></Alan>
            <Alan etiket="Bitiş"><Girdi type="date" name="son" defaultValue={son} /></Alan>
            <Buton>Listele</Buton>
          </div>
        </Grup>
      </form>
      <form action={izinSilIslem}>
        <input type="hidden" name="donus" value={donus} />
        <Tablo yukseklik="max-h-[55vh]">
          <thead>
            <tr><th></th><th>Kart No</th><th>Adı Soyadı</th><th>Bölüm</th><th>Tarih</th><th>Baş.</th><th>Bit.</th><th>Süre</th><th>Tip</th><th>Mazeret</th><th>Bordro Alanı</th><th></th></tr>
          </thead>
          <tbody>
            {l.map((i) => (
              <tr key={i.id} className={i.id === id ? "bg-blue-50" : ""}>
                <td><input type="checkbox" name="id" value={i.id} className="accent-blue-600" /></td>
                <td className="rakam">{kartGoster(i.kart_no ?? "")}</td>
                <td>{i.ad} {i.soyad}</td>
                <td>{i.bolum_ad}</td>
                <td className="rakam">{tarihYaz(i.tarih)}</td>
                <td className="rakam">{i.bas !== null ? saatDk(i.bas) : ""}</td>
                <td className="rakam">{i.bit !== null ? saatDk(i.bit) : ""}</td>
                <td className="rakam">{saatDk(i.sure)}</td>
                <td>{i.ucretli ? "Ücretli" : "Ücretsiz"}</td>
                <td>{i.mazeret}</td>
                <td>{i.alan_ad}</td>
                <td><Link className="text-xs text-blue-700 hover:underline" href={`/izinler/duzelt?${new URLSearchParams({ ...taban, id: String(i.id) })}`}>Değiştir</Link></td>
              </tr>
            ))}
            {!l.length && <tr><td colSpan={12} className="text-center text-slate-500">Bu aralıkta izin kaydı yok.</td></tr>}
          </tbody>
        </Tablo>
        <div className="mt-2 flex items-center gap-2">
          <OnayliButon tur="tehlike" soru="Seçili olan izni silmek istediğinizden emin misiniz ?">Seçilenleri Sil</OnayliButon>
          <span className="text-xs text-slate-500">{l.length} kayıt</span>
        </div>
      </form>
    </Pencere>
  );
}
