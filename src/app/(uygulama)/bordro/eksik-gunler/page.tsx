import Link from "next/link";
import { filtreOku, KartAraligi, OrganizasyonFiltresi, Siralama } from "@/components/Filtre";
import { DonemSecici } from "@/components/DonemSecici";
import { Mesajlar } from "@/components/Mesajlar";
import { PuantajUyarilari } from "@/components/PuantajUyarilari";
import { RaporTablosu } from "@/components/RaporTablosu";
import { YazdirButonu } from "@/components/YazdirButonu";
import { BagButon, Buton, Grup, Pencere, Sekmeler } from "@/components/ui";
import { yetki } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { bordroDonemi } from "@/lib/raporlar";
import { eksikGunlerRaporu, mesaiRaporu } from "@/lib/raporlar/bordro";
import { donemler, firmaAdi } from "@/lib/veri/tanimlar";

export const metadata = { title: "Eksik Günler" };

/** Bordrodan ayrılan eksik gün listesi ve mesai dökümü: bordro ile aynı dönem ve süzgeçlerle açılır */
export default async function EksikGunler({ searchParams }: { searchParams: AramaParametreleri }) {
  await yetki();
  const sp = await searchParams;
  const f = filtreOku(sp);
  const dl = donemler();
  const { donem, bas, son } = bordroDonemi(sp);
  const filtre = { ...f, calisma: f.calisma ?? ("hepsi" as const) };
  const mesai = param(sp, "gorunum") === "mesai";
  // Mesai dökümü: varsayılan özet (kişi başına bir satır, baskıda az sayfa), "gun" ile her gün ayrı satır
  const gunGun = mesai && param(sp, "dokum") === "gun";
  const r = mesai ? mesaiRaporu(bas, son, filtre, gunGun) : eksikGunlerRaporu(bas, son, filtre);
  const taban = Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && !["mesaj", "hata", "gorunum", "dokum"].includes(e[0]));
  const sorgu = new URLSearchParams(taban);
  const adres = (g?: string, dokum?: string) => new URLSearchParams([...taban, ...(g ? [["gorunum", g]] : []), ...(dokum ? [["dokum", dokum]] : [])]);
  const buSorgu = adres(mesai ? "mesai" : undefined, gunGun ? "gun" : undefined);

  return (
    <Pencere
      genis
      baslik={mesai ? "Mesai Raporu" : "Eksik Günler"}
      eylemler={
        <>
          <BagButon href={`/bordro?${sorgu}`}>Genel Maaş Bordrosu</BagButon>
          <BagButon href={`/api/excel?rapor=${mesai ? "mesai" : "eksik-gunler"}&${buSorgu}`} prefetch={false}>Aktar (Excel)</BagButon>
          <YazdirButonu />
        </>
      }
    >
      <Mesajlar sp={sp} />
      <PuantajUyarilari bas={bas} son={son} filtre={filtre} donus={`/bordro/eksik-gunler?${buSorgu}`} />
      <form className="mb-3 print:hidden">
        {mesai && <input type="hidden" name="gorunum" value="mesai" />}
        {gunGun && <input type="hidden" name="dokum" value="gun" />}
        <Grup baslik="Filitreler">
          <div className="flex flex-wrap items-end gap-2">
            <DonemSecici donemler={dl} secili={donem?.kod} bas={bas} son={son} etiketler={["Dönem", "Başlangıç Tarihi", "Bitiş Tarihi"]} />
            <KartAraligi f={f} />
            <Siralama f={f} />
          </div>
          <div className="mt-2"><OrganizasyonFiltresi f={f} /></div>
          <div className="mt-3"><Buton tur="ana">Önizleme</Buton></div>
        </Grup>
      </form>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2 print:hidden">
        <div className="min-w-0 flex-1">
          <Sekmeler
            aktif={mesai ? "mesai" : "eksik"}
            sekmeler={[
              { anahtar: "eksik", ad: "Eksik Günler", href: `/bordro/eksik-gunler?${adres()}` },
              { anahtar: "mesai", ad: "Mesai", href: `/bordro/eksik-gunler?${adres("mesai")}` },
            ]}
          />
        </div>
        {mesai && (
          <nav aria-label="Döküm" className="mb-1.5 flex rounded-[4px] border border-cizgi bg-white p-0.5 text-[13px]">
            {[
              { gun: false, ad: "Özet — kişi başına bir satır" },
              { gun: true, ad: "Gün gün" },
            ].map((d) => (
              <Link
                key={d.ad}
                href={`/bordro/eksik-gunler?${adres("mesai", d.gun ? "gun" : undefined)}`}
                aria-current={d.gun === gunGun ? "page" : undefined}
                className={`rounded-[3px] px-2.5 py-1 ${d.gun === gunGun ? "bg-murekkep text-white" : "text-soluk hover:bg-slate-100 hover:text-murekkep"}`}
              >
                {d.ad}
              </Link>
            ))}
          </nav>
        )}
      </div>
      <RaporTablosu r={r} firma={firmaAdi()} />
    </Pencere>
  );
}
