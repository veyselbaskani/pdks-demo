import { KATEGORI } from "@/components/GunCizgisi";
import { filtreOku, KartAraligi, OrganizasyonFiltresi, Siralama } from "@/components/Filtre";
import { YazdirButonu } from "@/components/YazdirButonu";
import { DonemSecici } from "@/components/DonemSecici";
import { Mesajlar } from "@/components/Mesajlar";
import { PuantajUyarilari } from "@/components/PuantajUyarilari";
import { Buton, Grup, Pencere } from "@/components/ui";
import { bordroDonemi } from "@/lib/raporlar";
import { yetki } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { saatDk } from "@/lib/pdks/hesap";
import { alanKategorisi, gunTuru, type GunTuru } from "@/lib/pdks/kategori";
import { gunEkle, tarihYaz } from "@/lib/pdks/zaman";
import { tlYaz } from "@/lib/veri/islemler";
import { adSoyad, kartGoster } from "@/lib/veri/personel";
import { donemBordrosu, puantajSonuclari } from "@/lib/veri/puantaj";
import { bordroAlanlari, donemler, firmaAdi, kazancKesintiTurleri } from "@/lib/veri/tanimlar";

export const metadata = { title: "Genel Maaş Pusulası" };

const SERIT: GunTuru[] = ["normal", "m50", "m100", "tatil", "izin", "devamsiz", "eksik"];

export default async function Pusula({ searchParams }: { searchParams: AramaParametreleri }) {
  await yetki();
  const sp = await searchParams;
  const f = filtreOku(sp);
  const dl = donemler();
  // Bordro ile aynı dönem kuralı (tarih verilmediyse son biten dönem)
  const { donem, bas, son } = bordroDonemi(sp);
  const sorgu = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && !["mesaj", "hata"].includes(e[0])));
  const filtre = { ...f, calisma: f.calisma ?? ("hepsi" as const), idler: param(sp, "id") ? [Number(param(sp, "id"))] : undefined };
  const liste = donemBordrosu(bas, son, filtre);
  const gunluk = new Map(puantajSonuclari(bas, son, filtre).map((h) => [h.personel.id, new Map(h.gunler.map((g) => [g.tarih, g]))]));
  const alanMap = bordroAlanlari();
  const ba = [...alanMap.values()];
  const turler = new Map(kazancKesintiTurleri().map((t) => [t.kod, t]));
  const firma = firmaAdi();
  const tarihler: string[] = [];
  for (let t = bas; t <= son && tarihler.length < 62; t = gunEkle(t, 1)) tarihler.push(t);

  return (
    <Pencere genis baslik="Genel Maaş Pusulası" aciklama={`${tarihYaz(bas)} – ${tarihYaz(son)} · ${liste.length} personel`} eylemler={<YazdirButonu />}>
      <form className="print:hidden">
        <Grup baslik="Filitreler">
          <div className="flex flex-wrap items-end gap-3">
            <DonemSecici donemler={dl} secili={donem?.kod} bas={bas} son={son} etiketler={["Dönem", "Başlangıç Tarihi", "Bitiş Tarihi"]} />
            <KartAraligi f={f} />
            <Siralama f={f} />
            <Buton tur="ana">Önizleme</Buton>
          </div>
          <div className="mt-3"><OrganizasyonFiltresi f={f} /></div>
        </Grup>
      </form>
      <Mesajlar sp={sp} />
      <PuantajUyarilari bas={bas} son={son} filtre={filtre} donus={`/pusula?${sorgu}`} />
      <p className="text-xs text-soluk print:hidden">Yazdırınca her A4 sayfaya iki pusula sığar; kesik çizgiden ikiye bölünür.</p>

      <div className="grid gap-4 xl:grid-cols-2 print:block">
        {liste.map(({ personel: p, toplam: t, ucret: u, bankaOdenen, avansTurleri }, i) => {
          const gunler = gunluk.get(p.id);
          const satirlar = ba.filter((a) => t.alanlar[a.kod]);
          // Kesinti tutarı = süre × saat ücreti (bilgi; Normal Çalışma süresinden zaten düşülmüştür)
          const kesinti = (k: number) => (k ? `−${tlYaz(k)}` : "");
          return (
            <article
              key={p.id}
              className={`pusula flex flex-col rounded-[6px] border border-cizgi bg-white p-5 text-[13px] print:h-[134mm] print:rounded-none print:border-0 print:p-0 print:text-[9.5px] ${
                i % 2 === 0 ? "print:border-b print:border-dashed print:border-cizgi-koyu print:pb-[6mm]" : "print:pt-[6mm] print:break-after-page"
              }`}
            >
              {/* Başlık */}
              <header className="flex items-start justify-between gap-4 border-b-2 border-murekkep pb-2">
                <div>
                  <div className="text-xs text-soluk print:text-[8.5px]">{firma || "Personel Devam Kontrol Sistemi"}</div>
                  <div className="font-dar text-[17px] leading-tight font-semibold print:text-[13px]">Maaş Pusulası</div>
                  <div className="text-xs text-slate-700 print:text-[8.5px]">{tarihYaz(bas)} – {tarihYaz(son)}</div>
                </div>
                <div className="text-right">
                  <div className="font-dar text-[16px] leading-tight font-semibold print:text-[12px]">{adSoyad(p)}</div>
                  <div className="text-xs text-slate-700 print:text-[8.5px]">
                    Kart {kartGoster(p.kart_no)}{p.sicil_no ? ` · Sicil ${p.sicil_no}` : ""}{p.bolum_ad ? ` · ${p.bolum_ad}` : ""}{p.gorev_ad ? ` · ${p.gorev_ad}` : ""}
                  </div>
                </div>
              </header>

              {/* Ay şeridi */}
              {gunler && (
                <div className="mt-3">
                  <div className="grid gap-px" style={{ gridTemplateColumns: `repeat(${tarihler.length}, minmax(0, 1fr))` }}>
                    {tarihler.map((d) => {
                      const g = gunler.get(d);
                      const tur = g ? gunTuru(g, alanMap) : "bos";
                      const hafta = new Date(`${d}T12:00:00`).getDay();
                      return (
                        <div key={d} className="text-center" title={`${tarihYaz(d)} ${g?.durum ?? ""}`}>
                          <div className={`h-3.5 rounded-[2px] print:h-2.5 ${tur === "bos" ? "bg-slate-100" : KATEGORI[tur].dolgu} ${tur === "normal" ? "opacity-80" : ""}`} />
                          <div className={`mt-0.5 font-dar text-[10px] leading-none tabular-nums print:text-[7px] ${hafta === 0 || hafta === 6 ? "font-semibold text-murekkep" : "text-soluk"}`}>{d.slice(8)}</div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-soluk print:text-[7.5px]">
                    {SERIT.map((k) => (
                      <span key={k} className="inline-flex items-center gap-1">
                        <span className={`h-2 w-2.5 rounded-[1px] ${KATEGORI[k].dolgu}`} />
                        {KATEGORI[k].ad}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Çalışma ve ücret */}
              <div className="mt-3 grid flex-1 grid-cols-[1.25fr_1fr] gap-5 print:gap-[6mm]">
                <table className="w-full self-start border-collapse">
                  <thead>
                    <tr className="text-[11px] text-soluk print:text-[8px]">
                      <th className="border-b border-cizgi-koyu py-1 text-left font-medium">Çalışma</th>
                      <th className="border-b border-cizgi-koyu py-1 text-right font-medium">Gün</th>
                      <th className="border-b border-cizgi-koyu py-1 text-right font-medium">Süre</th>
                      <th className="border-b border-cizgi-koyu py-1 text-right font-medium">Tutar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {satirlar.map((a) => {
                      const k = alanKategorisi(a);
                      return (
                        <tr key={a.kod}>
                          <td className="border-b border-cizgi py-[3px]">
                            <span className="inline-flex items-center gap-1.5">
                              <span className={`h-2 w-2 rounded-[1px] ${KATEGORI[k].dolgu}`} />
                              {a.ad}
                            </span>
                          </td>
                          <td className="rakam border-b border-cizgi py-[3px] text-right">{t.gunler[a.kod] || ""}</td>
                          <td className="rakam border-b border-cizgi py-[3px] text-right">{saatDk(t.alanlar[a.kod])}</td>
                          <td className="rakam border-b border-cizgi py-[3px] text-right">{a.tur === "B" ? "" : tlYaz(u.alanUcret[a.kod])}</td>
                        </tr>
                      );
                    })}
                    {t.devamsizGun > 0 && (
                      <tr className="text-k-devamsiz"><td className="border-b border-cizgi py-[3px]">Devamsızlık</td><td className="rakam border-b border-cizgi text-right">{t.devamsizGun}</td><td className="rakam border-b border-cizgi text-right">{saatDk(t.devamsizlik)}</td><td className="rakam border-b border-cizgi text-right">{kesinti(u.kesintiler.devamsizlik)}</td></tr>
                    )}
                    {t.gec > 0 && (
                      <tr><td className="border-b border-cizgi py-[3px]">Geç kalma</td><td className="rakam border-b border-cizgi text-right">{t.gecGun}</td><td className="rakam border-b border-cizgi text-right">{saatDk(t.gec)}</td><td className="rakam border-b border-cizgi text-right">{kesinti(u.kesintiler.gec)}</td></tr>
                    )}
                    {t.erken > 0 && (
                      <tr><td className="border-b border-cizgi py-[3px]">Erken çıkma</td><td className="rakam border-b border-cizgi text-right">{t.erkenGun}</td><td className="rakam border-b border-cizgi text-right">{saatDk(t.erken)}</td><td className="rakam border-b border-cizgi text-right">{kesinti(u.kesintiler.erken)}</td></tr>
                    )}
                    {t.eksik > 0 && (
                      <tr><td className="border-b border-cizgi py-[3px]">Eksik süre</td><td className="rakam border-b border-cizgi text-right">{t.eksikGun}</td><td className="rakam border-b border-cizgi text-right">{saatDk(t.eksik)}</td><td className="rakam border-b border-cizgi text-right">{kesinti(u.kesintiler.eksik)}</td></tr>
                    )}
                    {!satirlar.length && <tr><td colSpan={4} className="py-3 text-soluk">Bu dönemde hesaplanmış çalışma yok.</td></tr>}
                  </tbody>
                </table>

                <div className="flex flex-col">
                  <table className="w-full border-collapse">
                    <tbody className="[&_td]:border-b [&_td]:border-cizgi [&_td]:py-[3px]">
                      <tr><td>Maaşı</td><td className="rakam text-right">{tlYaz(p.maas)}</td></tr>
                      <tr><td>Saat ücreti</td><td className="rakam text-right">{tlYaz(u.saatUcreti)}</td></tr>
                      <tr><td>Mesai saat ücreti</td><td className="rakam text-right">{tlYaz(u.mesaiSaatUcreti)}</td></tr>
                      <tr><td>Normal çalışma</td><td className="rakam text-right">{tlYaz(u.normalUcret)}</td></tr>
                      <tr><td>Fazla mesai</td><td className="rakam text-right">{tlYaz(u.mesaiUcret)}</td></tr>
                      {Object.entries(avansTurleri).map(([k, v]) => (
                        <tr key={k}><td>{turler.get(+k)?.ad}</td><td className="rakam text-right">{turler.get(+k)?.isaret === "-" ? "−" : ""}{tlYaz(v)}</td></tr>
                      ))}
                      {u.yol > 0 && <tr><td>Yol parası</td><td className="rakam text-right">{tlYaz(u.yol)}</td></tr>}
                      {u.yemek > 0 && <tr><td>Yemek parası</td><td className="rakam text-right">{tlYaz(u.yemek)}</td></tr>}
                      {bankaOdenen > 0 && <tr><td>Bankaya yatan</td><td className="rakam text-right">−{tlYaz(bankaOdenen)}</td></tr>}
                      {u.maasOdenen - bankaOdenen > 0 && <tr><td>{bankaOdenen > 0 ? "Elden ödenen maaş" : "Ödenen maaş"}</td><td className="rakam text-right">−{tlYaz(u.maasOdenen - bankaOdenen)}</td></tr>}
                      {u.mesaiOdenen > 0 && <tr><td>Ödenen mesai</td><td className="rakam text-right">−{tlYaz(u.mesaiOdenen)}</td></tr>}
                      {u.devir !== 0 && <tr><td>Devir</td><td className="rakam text-right">{tlYaz(u.devir)}</td></tr>}
                    </tbody>
                  </table>
                  <div className="mt-2 flex items-baseline justify-between rounded-[4px] bg-murekkep px-3 py-2 text-white print:mt-[2mm]">
                    <span className="text-[13px] font-medium print:text-[9.5px]">Ödenecek</span>
                    <span className="rakam text-[20px] font-semibold print:text-[14px]">{tlYaz(u.odenecek)} TL</span>
                  </div>
                </div>
              </div>

              <footer className="mt-auto grid grid-cols-[1fr_auto_auto] items-end gap-8 pt-6 text-[11px] text-slate-700 print:pt-[6mm] print:text-[8px]">
                <span>Yukarıdaki hesaplamayı kabul ediyorum.</span>
                <span className="w-40 border-t border-murekkep pt-1 text-center">Personel imzası</span>
                <span className="w-40 border-t border-murekkep pt-1 text-center">Yetkili imzası</span>
              </footer>
            </article>
          );
        })}
      </div>
    </Pencere>
  );
}
