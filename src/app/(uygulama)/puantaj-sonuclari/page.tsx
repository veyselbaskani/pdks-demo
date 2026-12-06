import { CalismaDurumu, filtreOku, KartAraligi, OrganizasyonFiltresi } from "@/components/Filtre";
import { Mesajlar } from "@/components/Mesajlar";
import { RaporTablosu } from "@/components/RaporTablosu";
import { YazdirButonu } from "@/components/YazdirButonu";
import { PuantajUyarilari } from "@/components/PuantajUyarilari";
import { Alan, BagButon, Buton, Girdi, Grup, Pencere, Secim } from "@/components/ui";
import { yetki } from "@/lib/auth";
import type { AramaParametreleri } from "@/lib/form";
import { PUANTAJ_DURUMLARI, puantajRaporu, puantajSecenekleri } from "@/lib/raporlar/puantajSonuclari";
import { firmaAdi } from "@/lib/veri/tanimlar";

export const metadata = { title: "Puantaj Sonuçları" };

export default async function PuantajSonuclari({ searchParams }: { searchParams: AramaParametreleri }) {
  await yetki();
  const sp = await searchParams;
  const f = filtreOku(sp);
  const s = puantajSecenekleri(sp, { ...f, calisma: f.calisma ?? "hepsi" });
  const r = puantajRaporu(s);
  const sorgu = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && !["mesaj", "hata"].includes(e[0])));

  return (
    <Pencere
      genis
      baslik="Puantaj Bilgileri"
      eylemler={
        <>
          <BagButon href="/puantaj">Hesapla</BagButon>
          <BagButon href={`/api/excel?rapor=puantaj&${sorgu}`} prefetch={false}>Aktar (Excel)</BagButon>
          <YazdirButonu etiket="Rapor" />
        </>
      }
    >
      <Mesajlar sp={sp} />
      <PuantajUyarilari bas={s.bas} son={s.son} filtre={s.filtre} donus={`/puantaj-sonuclari?${sorgu}`} />
      <form className="mb-3 grid gap-2 print:hidden">
        <div className="grid gap-2 lg:grid-cols-[1fr_auto]">
          <Grup baslik="Seçenekler">
            <div className="flex flex-wrap items-end gap-2">
              <KartAraligi f={f} />
              <Alan etiket="Adı"><Girdi name="ad" defaultValue={s.ad} className="w-32" /></Alan>
              <Alan etiket="Soyadı"><Girdi name="soyad" defaultValue={s.soyad} className="w-32" /></Alan>
              <Alan etiket="Başlangıç Tarihi"><Girdi type="date" name="bas" defaultValue={s.bas} /></Alan>
              <Alan etiket="Bitiş Tarihi"><Girdi type="date" name="son" defaultValue={s.son} /></Alan>
              <Alan etiket="Durum">
                <Secim name="pdurum" defaultValue={s.durum} secenekler={Object.entries(PUANTAJ_DURUMLARI).map(([d, a]) => ({ deger: d, ad: a }))} />
              </Alan>
            </div>
          </Grup>
          <Grup baslik="Sıralama">
            <Secim
              name="psira"
              aria-label="Sıralama"
              defaultValue={s.siralama}
              secenekler={[
                { deger: "tarih", ad: "Tarih, Saat, Kart No" },
                { deger: "kart", ad: "Kart No, Tarih, Saat" },
                { deger: "ad", ad: "Ad Soyad, Tarih, Saat" },
                { deger: "bolum", ad: "Bölüm, Tarih, Saat" },
              ]}
            />
          </Grup>
        </div>
        <Grup baslik="Filitreler">
          <OrganizasyonFiltresi f={f} />
          <div className="mt-2 flex items-end justify-between">
            <CalismaDurumu f={{ ...f, calisma: f.calisma ?? "hepsi" }} />
            <Buton tur="ana">Rapor</Buton>
          </div>
        </Grup>
      </form>
      <RaporTablosu r={r} firma={firmaAdi()} />
    </Pencere>
  );
}
