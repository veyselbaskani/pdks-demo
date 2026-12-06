import { filtreOku, KartAraligi, OrganizasyonFiltresi, Siralama } from "@/components/Filtre";
import { DonemSecici } from "@/components/DonemSecici";
import { Mesajlar } from "@/components/Mesajlar";
import { RaporTablosu } from "@/components/RaporTablosu";
import { YazdirButonu } from "@/components/YazdirButonu";
import { PuantajUyarilari } from "@/components/PuantajUyarilari";
import { Alan, BagButon, Buton, Girdi, Grup, Onay, Pencere } from "@/components/ui";
import { bordroDonemi } from "@/lib/raporlar";
import { yetki } from "@/lib/auth";
import type { AramaParametreleri } from "@/lib/form";
import { bordroRaporu, bordroSecenekleriOku, KESINTI_ALANLARI, ODEME_ALANLARI, SABIT_ALANLAR, type KesintiAlani } from "@/lib/raporlar/bordro";
import { bordroAlanlari, donemler, firmaAdi, kazancKesintiTurleri } from "@/lib/veri/tanimlar";

export const metadata = { title: "Genel Maaş Bordrosu" };

export default async function GenelBordro({ searchParams }: { searchParams: AramaParametreleri }) {
  await yetki();
  const sp = await searchParams;
  const f = filtreOku(sp);
  const dl = donemler();
  const { donem, bas, son, baslik } = bordroDonemi(sp);
  const s = bordroSecenekleriOku(sp, bas, son, baslik, { ...f, calisma: f.calisma ?? "hepsi" });
  const r = bordroRaporu(s);
  const ba = [...bordroAlanlari().values()];
  const sorgu = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && !["mesaj", "hata"].includes(e[0])));

  return (
    <Pencere
      genis
      baslik="Genel Maaş Bordrosu Ayarları"
      eylemler={
        <>
          <BagButon href={`/pusula?${sorgu}`}>Pusula</BagButon>
          <BagButon href={`/bordro/eksik-gunler?${sorgu}`}>Eksik Günler</BagButon>
          <BagButon href={`/api/excel?rapor=bordro&${sorgu}`} prefetch={false}>Aktar (Excel)</BagButon>
          <YazdirButonu />
        </>
      }
    >
      <Mesajlar sp={sp} />
      <PuantajUyarilari bas={bas} son={son} filtre={s.filtre} donus={`/bordro?${sorgu}`} />
      <form className="mb-3 grid gap-2 print:hidden">
        <input type="hidden" name="ayarli" value="1" />
        <div className="grid gap-2 xl:grid-cols-2">
          <Grup baslik="Filitreler">
            <div className="flex flex-wrap items-end gap-2">
              <DonemSecici donemler={dl} secili={donem?.kod} bas={bas} son={son} etiketler={["Dönem", "Başlangıç Tarihi", "Bitiş Tarihi"]} />
              <KartAraligi f={f} />
              <Siralama f={f} />
            </div>
            <div className="mt-2"><OrganizasyonFiltresi f={f} /></div>
            <div className="mt-2 flex flex-wrap gap-4">
              <Onay name="maliyet" value="1" defaultChecked={s.maliyet} etiket="Bölümler Arası Maliyet Raporu Göster" />
              <Alan etiket="Rapor Başlığı"><Girdi name="baslik" defaultValue={baslik} className="w-80" /></Alan>
            </div>
          </Grup>
          <Grup baslik="Rapor Seçenekleri">
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <div className="mb-1 text-xs font-semibold text-slate-600">Sabit Alanlar</div>
                {Object.entries(SABIT_ALANLAR).map(([k, a]) => (
                  <div key={k}><Onay name="sabit" value={k} defaultChecked={s.sabit.includes(k as never)} etiket={a} /></div>
                ))}
                <div className="mt-2 mb-1 text-xs font-semibold text-slate-600">Ekstra Ücretler</div>
                {kazancKesintiTurleri().map((t) => (
                  <div key={t.kod}><Onay name="ekstra" value={t.kod} defaultChecked={s.ekstra.includes(t.kod)} etiket={t.ad} /></div>
                ))}
              </div>
              <div>
                <div className="mb-1 text-xs font-semibold text-slate-600">Bordro Alanları (Gün / Saat / Ücret)</div>
                <table className="text-sm">
                  <tbody>
                    {ba.map((a) => (
                      <tr key={a.kod}>
                        <td className="pr-2">{a.ad}</td>
                        {(["G", "S", "U"] as const).map((x) => (
                          <td key={x} className="px-1">
                            <label className="inline-flex items-center gap-0.5 text-xs">
                              <input type="checkbox" name={`ba_${a.kod}_${x}`} value="1" defaultChecked={(s.alanlar[a.kod] ?? "").includes(x)} className="accent-blue-600" />
                              {x}
                            </label>
                          </td>
                        ))}
                      </tr>
                    ))}
                    {/* DigiAccess'te bordro alanlarından sonra gelen kesinti satırları (ücret = süre × saat ücreti) */}
                    {Object.entries(KESINTI_ALANLARI).map(([k, a]) => (
                      <tr key={k}>
                        <td className="pr-2">{a.ad}</td>
                        {(["G", "S", "U"] as const).map((x) => (
                          <td key={x} className="px-1">
                            {a.gsu.includes(x) && (
                              <label className="inline-flex items-center gap-0.5 text-xs">
                                <input type="checkbox" name={`ks_${k}_${x}`} value="1" defaultChecked={(s.kesintiler[k as KesintiAlani] ?? "").includes(x)} className="accent-blue-600" />
                                {x}
                              </label>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <div className="mb-1 text-xs font-semibold text-slate-600">Ödemeler</div>
                {Object.entries(ODEME_ALANLARI).map(([k, a]) => (
                  <div key={k}><Onay name="odeme" value={k} defaultChecked={s.odemeler.includes(k as never)} etiket={a} /></div>
                ))}
              </div>
            </div>
          </Grup>
        </div>
        <div><Buton tur="ana">Önizleme</Buton></div>
      </form>
      <RaporTablosu r={r} firma={firmaAdi()} />
    </Pencere>
  );
}
