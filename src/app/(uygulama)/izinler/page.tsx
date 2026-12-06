import { CalismaDurumu, filtreOku, OrganizasyonFiltresi } from "@/components/Filtre";
import { IzinSuresi } from "@/components/IzinSuresi";
import { Mesajlar } from "@/components/Mesajlar";
import { PersonelSecici } from "@/components/PersonelSecici";
import { Alan, BagButon, Buton, Grup, Onay, Pencere, Radyo, Secim } from "@/components/ui";
import { sayfaYetkisi } from "@/lib/auth";
import { donusAdresi, param, type AramaParametreleri } from "@/lib/form";
import { bugun } from "@/lib/pdks/zaman";
import { MAZERETLER } from "@/lib/veri/islemler";
import { adSoyad, kartGoster, personelListesi } from "@/lib/veri/personel";
import { bordroAlaniKayitlari } from "@/lib/veri/tanimlar";
import { izinKaydetIslem } from "../personel/actions";

export const metadata = { title: "Personel İzin Girişi" };

export default async function Izinler({ searchParams }: { searchParams: AramaParametreleri }) {
  await sayfaYetkisi("izin");
  const sp = await searchParams;
  const f = filtreOku(sp);
  const liste = personelListesi(f);
  const on = Number(param(sp, "personel")) || undefined;
  return (
    <Pencere baslik="Personel İzin Girişi" eylemler={<BagButon kucuk href="/izinler/duzelt">İzinleri Düzelt / Sil</BagButon>}>
      <Mesajlar sp={sp} />
      <form className="mb-3">
        <Grup baslik="Seçenekler">
          <OrganizasyonFiltresi f={f} />
          <div className="mt-2 flex items-end justify-between">
            <CalismaDurumu f={f} />
            <Buton>Listele</Buton>
          </div>
        </Grup>
      </form>
      <form action={izinKaydetIslem} className="grid gap-3">
        <input type="hidden" name="donus" value={donusAdresi("/izinler", sp)} />
        <PersonelSecici personeller={liste.map((p) => ({ id: p.id, kart: kartGoster(p.kart_no), ad: adSoyad(p) }))} baslangic={on ? [on] : []} />
        <IzinAlanlari />
        <div className="flex gap-2">
          <Buton tur="ana">Kaydet</Buton>
          <BagButon href="/">Kapat</BagButon>
        </div>
      </form>
    </Pencere>
  );
}

/** İzin giriş ve düzeltme ekranlarındaki ortak alanlar */
function IzinAlanlari() {
  const alanlar = bordroAlaniKayitlari().map((a) => ({ deger: a.kod, ad: a.ad }));
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Grup baslik="İzin Tarihleri">
        <IzinSuresi tarihler={{ bas: bugun(), bit: bugun() }} />
      </Grup>
      <Grup baslik="İzin Bilgileri">
        <div className="grid gap-2">
          <Alan etiket="Mazeret"><Secim name="mazeret" defaultValue="Yıllık İzin" bos="" secenekler={MAZERETLER.map((m) => ({ deger: m, ad: m }))} /></Alan>
          <Alan etiket="Ekleneceği Bordro Alanı"><Secim name="bordro_alani" defaultValue={1} bos="" secenekler={alanlar} /></Alan>
        </div>
        <div className="mt-2 flex flex-wrap gap-4">
          <Radyo name="tip" value="ucretli" defaultChecked etiket="Ücretli" />
          <Radyo name="tip" value="ucretsiz" etiket="Ücretsiz" />
          <Onay name="oto_cikis" etiket="Otomatik çıkış" />
        </div>
      </Grup>
    </div>
  );
}
