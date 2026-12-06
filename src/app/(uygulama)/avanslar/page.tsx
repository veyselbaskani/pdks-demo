import { CalismaDurumu, filtreOku, OrganizasyonFiltresi } from "@/components/Filtre";
import { Mesajlar } from "@/components/Mesajlar";
import { PersonelSecici } from "@/components/PersonelSecici";
import { EkKazancAlanlari } from "@/components/EkKazancFormu";
import { BagButon, Buton, Grup, Pencere } from "@/components/ui";
import { sayfaYetkisi } from "@/lib/auth";
import { donusAdresi, param, type AramaParametreleri } from "@/lib/form";
import { bugun } from "@/lib/pdks/zaman";
import { adSoyad, kartGoster, personelListesi } from "@/lib/veri/personel";
import { kazancKesintiTurleri } from "@/lib/veri/tanimlar";
import { avansKaydetIslem } from "../personel/actions";

export const metadata = { title: "Ek Kazanç ve Kesinti Girişi" };

export default async function Avanslar({ searchParams }: { searchParams: AramaParametreleri }) {
  await sayfaYetkisi("ekkk");
  const sp = await searchParams;
  const f = filtreOku(sp);
  const liste = personelListesi(f);
  const on = Number(param(sp, "personel")) || undefined;
  return (
    <Pencere baslik="Ek Kazanç ve Kesinti Girişi" eylemler={<BagButon kucuk href="/avanslar/duzelt">Kayıtları Düzelt / Sil</BagButon>}>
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
      <form action={avansKaydetIslem} className="grid gap-3">
        <input type="hidden" name="donus" value={donusAdresi("/avanslar", sp)} />
        <PersonelSecici personeller={liste.map((p) => ({ id: p.id, kart: kartGoster(p.kart_no), ad: adSoyad(p) }))} baslangic={on ? [on] : []} />
        <Grup baslik="Kazanç / Kesinti Bilgileri">
          <EkKazancAlanlari turler={kazancKesintiTurleri().map((t) => ({ deger: t.kod, ad: `${t.ad} (${t.isaret})` }))} bugun={bugun()} />
        </Grup>
        <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t border-cizgi bg-white/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6 print:hidden">
          <span className="mr-auto text-xs text-soluk">Sağdaki listede seçilen her personele ayrı kayıt eklenir.</span>
          <BagButon href="/">Kapat</BagButon>
          <Buton tur="ana">Kaydet</Buton>
        </div>
      </form>
    </Pencere>
  );
}
