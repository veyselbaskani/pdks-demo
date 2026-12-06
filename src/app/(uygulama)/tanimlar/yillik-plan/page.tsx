import { Mesajlar } from "@/components/Mesajlar";
import { OnayliButon } from "@/components/OnayliButon";
import { Alan, Buton, Girdi, Grup, Pencere, Secim, Sekmeler } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { mesaiPlani, tatilPlani } from "@/lib/veri/plan";
import { alanKategorisi, type Kategori } from "@/lib/pdks/kategori";
import { bordroAlanlari, calismaGruplari, puantajTablolari, tatilTablolari } from "@/lib/veri/tanimlar";
import { yillikPlanIslem } from "../actions";

export const metadata = { title: "Yıllık Çalışma Planı" };

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const GUNLER = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const KATEGORI_RENGI: Record<Kategori, string> = {
  normal: "bg-k-normal-acik",
  m50: "bg-k-m50-acik",
  m100: "bg-k-m100-acik",
  tatil: "bg-k-tatil-acik",
  izin: "bg-k-izin-acik",
};

const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export default async function YillikPlan({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const gruplar = calismaGruplari();
  const grup = Number(param(sp, "grup")) || gruplar[0]?.kod || 0;
  const g = gruplar.find((x) => x.kod === grup);
  const altGrup = Number(param(sp, "alt_grup")) || 1;
  const yil = Number(param(sp, "yil")) || new Date().getFullYear();
  const sekme = param(sp, "sekme") === "tatil" ? "tatil" : "mesai";
  const tablolar = sekme === "mesai" ? puantajTablolari() : tatilTablolari();
  const alanMap = bordroAlanlari();
  // Mesai tablosunun rengi: normal çalışma dilimi varsa normal, yoksa en yüksek mesai kategorisi; tatil planı yeşil
  const renkler = new Map<number, string>(
    tablolar.map((t) => {
      if (sekme === "tatil") return [t.kod, KATEGORI_RENGI.tatil];
      const k = ("dilimler" in t ? t.dilimler : []).map((d) => alanKategorisi(alanMap.get(d.alan)));
      const kat: Kategori = k.includes("normal") ? "normal" : k.includes("m100") ? "m100" : k.includes("m50") ? "m50" : "normal";
      return [t.kod, KATEGORI_RENGI[kat]];
    }),
  );
  const plan = new Map(
    (sekme === "mesai" ? mesaiPlani(grup, altGrup, `${yil}-01-01`, `${yil}-12-31`) : tatilPlani(grup, `${yil}-01-01`, `${yil}-12-31`)).map((p) => [p.tarih, p]),
  );
  const yaz = yetkiliMi(k, "yplan");
  const temel = { grup: String(grup), alt_grup: String(altGrup), yil: String(yil) };
  const secenekler = [{ deger: "0", ad: "(Boş — plan yok)" }, ...tablolar.map((t) => ({ deger: t.kod, ad: `${t.kod} - ${t.ad}` }))];

  return (
    <Pencere baslik="Yıllık Çalışma Planı" genis>
      <Mesajlar sp={sp} />
      <form className="mb-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="sekme" value={sekme} />
        <Alan etiket="Çalışma Grubu"><Secim name="grup" defaultValue={grup} secenekler={gruplar.map((x) => ({ deger: x.kod, ad: x.ad }))} className="w-56" /></Alan>
        {sekme === "mesai" && (
          <Alan etiket="Alt Grup">
            <Secim name="alt_grup" defaultValue={altGrup} secenekler={(g?.altGruplar.length ? g.altGruplar : [{ ad: "1. alt grup" }]).map((a, i) => ({ deger: i + 1, ad: a.ad || `${i + 1}. alt grup` }))} className="w-48" />
          </Alan>
        )}
        <Alan etiket="Yıl"><Girdi type="number" name="yil" defaultValue={yil} className="w-24" /></Alan>
        <Buton>Göster</Buton>
      </form>
      <Sekmeler
        aktif={sekme}
        sekmeler={[
          { anahtar: "mesai", ad: "Mesai Planı", href: `/tanimlar/yillik-plan?${new URLSearchParams({ ...temel, sekme: "mesai" })}` },
          { anahtar: "tatil", ad: "Tatil Planı", href: `/tanimlar/yillik-plan?${new URLSearchParams({ ...temel, sekme: "tatil" })}` },
        ]}
      />

      {yaz && (
        <form action={yillikPlanIslem} className="mb-3">
          <input type="hidden" name="grup" value={grup} />
          <input type="hidden" name="alt_grup" value={altGrup} />
          <input type="hidden" name="tur" value={sekme} />
          <Grup baslik="Plana Aktar (seçilen tarih aralığındaki günlere haftanın gününe göre tablo ata)">
            <div className="flex flex-wrap items-end gap-2">
              <Alan etiket="Başlangıç"><Girdi type="date" name="bas" defaultValue={`${yil}-01-01`} required className="w-40" /></Alan>
              <Alan etiket="Bitiş"><Girdi type="date" name="son" defaultValue={`${yil}-12-31`} required className="w-40" /></Alan>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
              {GUNLER.map((ad, i) => (
                <Alan key={ad} etiket={ad}>
                  <Secim name={`g${i + 1}`} defaultValue="" bos="(Değiştirme)" secenekler={secenekler} />
                </Alan>
              ))}
            </div>
            <div className="mt-2 flex gap-1.5">
              <Buton tur="ana">Plana Aktar</Buton>
              <OnayliButon tur="tehlike" name="sil" value="hepsi" formNoValidate soru="Grubun bu yıldaki bütün planı silinecek. Emin misiniz ?">Grubun Tüm {sekme === "mesai" ? "Mesai" : "Tatil"} Planını Sil</OnayliButon>
            </div>
          </Grup>
        </form>
      )}

      <form action={yillikPlanIslem}>
        <input type="hidden" name="grup" value={grup} />
        <input type="hidden" name="alt_grup" value={altGrup} />
        <input type="hidden" name="tur" value={sekme} />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {AYLAR.map((ay, m) => {
            const ilk = (new Date(yil, m, 1).getDay() + 6) % 7;
            const gunSayisi = new Date(yil, m + 1, 0).getDate();
            return (
              <div key={ay} className="rounded border border-slate-300 bg-white p-1.5">
                <div className="mb-1 text-center text-xs font-semibold">{ay} {yil}</div>
                <div className="grid grid-cols-7 gap-px text-center text-[10px] text-slate-500">
                  {["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"].map((x) => <div key={x}>{x}</div>)}
                  {Array.from({ length: ilk }, (_, i) => <div key={`b${i}`} />)}
                  {Array.from({ length: gunSayisi }, (_, i) => {
                    const t = iso(yil, m, i + 1);
                    const p = plan.get(t);
                    const renk = p ? (renkler.get(p.tablo) ?? "") : "";
                    return (
                      <label key={t} title={p ? `${p.tablo} - ${p.ad ?? "?"}` : "Plan yok"} className={`cursor-pointer rounded-sm border border-slate-100 py-0.5 text-[11px] text-slate-800 has-[:checked]:ring-2 has-[:checked]:ring-red-500 ${renk}`}>
                        {yaz && <input type="checkbox" name="tarih" value={t} className="hidden" />}
                        <div>{i + 1}</div>
                        <div className="text-[9px] text-slate-600">{p?.tablo ?? "·"}</div>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
          {tablolar.filter((t) => [...plan.values()].some((p) => p.tablo === t.kod)).map((t) => (
            <span key={t.kod} className="flex items-center gap-1">
              <span className={`inline-block h-3 w-3 rounded-sm border border-slate-300 ${renkler.get(t.kod) ?? ""}`} />
              {t.kod} - {t.ad}
            </span>
          ))}
          <span className="text-slate-500">· Plan yok · {plan.size} gün planlı</span>
        </div>
        {yaz && (
          <div className="mt-2 flex items-center gap-2">
            <OnayliButon tur="tehlike" name="sil" value="secili" soru="Seçili günlerin planını silmek istediğinizden emin misiniz ?">Seçili Günlerin Planını Sil</OnayliButon>
            <span className="text-xs text-slate-500">Günlerin üzerine tıklayarak seçin.</span>
          </div>
        )}
      </form>
    </Pencere>
  );
}
