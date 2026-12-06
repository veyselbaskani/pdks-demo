import { Fragment } from "react";
import { BaskiOlcegi } from "@/components/BaskiOlcegi";
import type { Kategori } from "@/lib/pdks/kategori";
import type { Rapor, Sutun } from "@/lib/raporlar/tur";

/** Kategori sütunlarının başlık ve hücre renkleri (baskıda da çıkar) */
const KATEGORI_SUTUN: Record<Kategori, { baslik: string; hucre: string }> = {
  normal: { baslik: "", hucre: "" },
  m50: { baslik: "bg-k-m50-acik text-k-m50", hucre: "text-[#8a560c]" },
  m100: { baslik: "bg-k-m100-acik text-k-m100", hucre: "text-[#8c1d30]" },
  tatil: { baslik: "bg-k-tatil-acik text-k-tatil", hucre: "text-[#0a5c57]" },
  izin: { baslik: "bg-k-izin-acik text-k-izin", hucre: "text-[#1f4a99]" },
};

/** Sıfır değerler soluk yazılır; tablo kalabalık görünmesin */
const bos = (h: unknown) => h === "0,00" || h === "00:00" || h === 0 || h === "0";
const degerYok = (h: unknown) => h === "" || h === null || h === undefined || bos(h);

/** Sütun türüne göre hücre genişliği ve yazı düzeni */
function hucreDuzeni(s: Sutun | undefined) {
  if (s?.kaydir) return "min-w-64 max-w-[26rem] text-[11.5px] leading-snug print:min-w-[52mm] print:max-w-none print:text-[7px] print:leading-[1.25]";
  if (s?.imza) return "min-w-24 print:w-[28mm] print:min-w-[28mm] print:border-l print:border-cizgi";
  return "whitespace-nowrap";
}

/** Rapor başlığı: ekranda sade, baskıda firma, rapor adı, dönem ve yazdırma zamanı */
export function RaporBasligi({ baslik, altBaslik, firma }: { baslik: string; altBaslik?: string; firma?: string }) {
  const simdi = new Date().toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  return (
    <div className="mb-3 flex items-end print:mb-2 justify-between gap-4 border-b-2 border-murekkep pb-2">
      <div>
        {firma && <div className="text-xs text-soluk print:text-[10px] print:font-semibold print:text-murekkep">{firma}</div>}
        <div className="font-dar text-[18px] leading-tight font-semibold print:text-[15px]">{baslik}</div>
        {altBaslik && <div className="text-[13px] text-slate-700 print:text-[10px]">{altBaslik}</div>}
      </div>
      <div className="text-right text-xs text-soluk print:text-[9px]">Yazdırma: {simdi}</div>
    </div>
  );
}

/** Raporu ekranda ve yazıcıda defter düzeninde gösterir */
export function RaporTablosu({ r, firma }: { r: Rapor; firma?: string }) {
  const g = r.grupSutunu;
  const gorunen = r.sutunlar.map((s, i) => ({ s, i })).filter(({ i }) => i !== g);
  const kat = (i: number) => KATEGORI_SUTUN[r.sutunlar[i]?.kategori ?? "normal"];
  const imzali = r.sutunlar.some((s) => s.imza);
  const gizli = (i: number) => (r.satirlar.length > 0 && r.sutunlar[i]?.bossaBaskidaGizle && r.satirlar.every((s) => degerYok(s[i])) ? "print:hidden" : "");
  return (
    <section className={`rounded-[6px] border border-cizgi bg-white p-4 print:rounded-none print:border-0 print:p-0 ${r.tekSayfa ? "baski-olcekli" : ""}`}>
      {r.tekSayfa && <BaskiOlcegi />}
      <RaporBasligi baslik={r.baslik} altBaslik={r.altBaslik} firma={firma} />
      {/* Ekranda tablo kendi içinde kayar, başlık satırı üstte sabit kalır; baskıda tam uzunlukta akar */}
      <div className="max-h-[78vh] overflow-auto print:max-h-none print:overflow-visible">
        <table className="w-full border-collapse text-[12.5px] print:text-[8.5px] print:leading-tight">
          <thead className="sticky top-0 z-10 print:static">
            <tr>
              {gorunen.map(({ s, i }) => (
                <th
                  key={i}
                  className={`border-b border-cizgi-koyu px-2 py-1.5 align-bottom text-[11.5px] leading-tight font-medium print:px-1 print:py-1 print:text-[7.5px] ${gizli(i)} ${
                    s.kaydir || s.imza ? "" : "whitespace-nowrap print:whitespace-normal"
                  } ${s.sag ? "text-right" : "text-left"} ${s.vurgu ? "font-semibold text-murekkep" : ""} ${kat(i).baslik || "bg-kagit text-soluk"}`}
                >
                  {s.ad}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.satirlar.map((s, ri) => {
              const yeniGrup = g !== undefined && (ri === 0 || r.satirlar[ri - 1][g] !== s[g]);
              return (
                <Fragment key={ri}>
                  {yeniGrup && (
                    <tr className="break-after-avoid">
                      <td colSpan={gorunen.length} className="border-b border-cizgi-koyu bg-slate-50 px-2 pt-3 pb-1 font-dar text-[13px] font-semibold print:px-1 print:pt-2 print:text-[9px]">
                        {s[g!]}
                      </td>
                    </tr>
                  )}
                  <tr className={`break-inside-avoid even:bg-slate-50/70 hover:bg-damga-acik/40 ${imzali ? "print:h-[8mm]" : ""}`}>
                    {gorunen.map(({ i }) => {
                      const c = r.sutunlar[i];
                      return (
                        <td
                          key={i}
                          className={`border-b border-cizgi px-2 py-[5px] align-middle print:px-1 print:py-[2px] ${gizli(i)} ${hucreDuzeni(c)} ${c?.sag ? "rakam text-right" : ""} ${
                            bos(s[i]) ? "text-slate-400" : c?.kaydir ? "text-slate-600" : kat(i).hucre
                          } ${c?.vurgu && !bos(s[i]) ? "font-semibold text-murekkep" : ""}`}
                        >
                          {s[i]}
                        </td>
                      );
                    })}
                  </tr>
                </Fragment>
              );
            })}
            {!r.satirlar.length && (
              <tr>
                <td colSpan={gorunen.length} className="px-2 py-8 text-center text-soluk">Bu seçimle kayıt bulunamadı.</td>
              </tr>
            )}
            {/* Toplam satırı tbody'nin sonunda: tfoot olsaydı tarayıcı her sayfanın altına tekrar basardı */}
            {r.toplam && (
              <tr className="break-inside-avoid font-semibold">
                {gorunen.map(({ i }) => (
                  <td
                    key={i}
                    className={`sticky bottom-0 border-t-2 border-murekkep bg-white px-2 py-1.5 print:static print:px-1 ${gizli(i)} ${r.sutunlar[i]?.sag ? "rakam text-right whitespace-nowrap" : ""} ${kat(i).hucre}`}
                  >
                    {r.toplam![i]}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-x-6 text-xs text-soluk print:text-[8px]">
        <span>Listelenen kayıt sayısı: {r.satirlar.length}</span>
        {r.dipnot && <span>{r.dipnot}</span>}
      </div>
      {r.imza && (
        <div className="mt-10 hidden grid-cols-3 gap-10 text-center text-[10px] print:mt-7 print:grid print:break-inside-avoid">
          {r.imza.map((x) => (
            <div key={x} className="border-t border-murekkep pt-1">{x}</div>
          ))}
        </div>
      )}
    </section>
  );
}
