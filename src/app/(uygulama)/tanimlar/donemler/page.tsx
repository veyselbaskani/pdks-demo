import { Mesajlar } from "@/components/Mesajlar";
import { TanimDugmeleri, TanimDuzeni } from "@/components/TanimDuzeni";
import { Alan, Buton, Girdi, Grup, Pencere, SaatGirdi, Secim } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { tarihYaz } from "@/lib/pdks/zaman";
import { bordroAlaniKayitlari, calismaGruplari, donemler } from "@/lib/veri/tanimlar";
import { donemIslem, yilOlusturIslem } from "../actions";

export const metadata = { title: "Dönem Tanımlamaları" };

export default async function Donemler({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const fb = param(sp, "fbas");
  const fs = param(sp, "fson");
  const l = donemler(fb, fs);
  const kod = Number(param(sp, "kod")) || undefined;
  const d = l.find((x) => x.kod === kod);
  const gun = d ? Math.round((Date.parse(d.bitis) - Date.parse(d.baslangic)) / 86400000) + 1 : null;
  const alanlar = bordroAlaniKayitlari().map((a) => ({ deger: a.kod, ad: a.ad }));
  const q = (k2?: number) => `/tanimlar/donemler?${new URLSearchParams({ ...(fb ? { fbas: fb } : {}), ...(fs ? { fson: fs } : {}), ...(k2 ? { kod: String(k2) } : {}) })}`;
  return (
    <Pencere baslik="Dönem Tanımlamaları">
      <Mesajlar sp={sp} />
      <form className="mb-3">
        <Grup baslik="Filitreleme Bilgileri">
          <div className="flex flex-wrap items-end gap-2">
            <Girdi type="date" name="fbas" aria-label="Başlangıç tarihi" defaultValue={fb} className="w-40" />
            <span className="pb-1.5 text-sm">ile</span>
            <Girdi type="date" name="fson" aria-label="Bitiş tarihi" defaultValue={fs} className="w-40" />
            <Buton>Arasındaki Dönemler</Buton>
            <a className="pb-1.5 text-sm text-blue-700 underline" href="/tanimlar/donemler">Tüm Dönemleri Listele</a>
          </div>
        </Grup>
      </form>
      {yetkiliMi(k, "grup") && (
        <form action={yilOlusturIslem} className="mb-3">
          <Grup baslik="Dönem Oluşturma">
            <div className="flex flex-wrap items-end gap-2">
              <Alan etiket="Yıl"><Girdi type="number" name="yil" defaultValue={new Date().getFullYear() + 1} min={2000} max={2100} className="w-24" /></Alan>
              <Buton tur="ana">Dönem Oluştur</Buton>
              <span className="pb-1.5 text-xs text-slate-500">Her grup için 12 aylık dönem açılır; yıllık plan önceki yılın haftalık düzeninden kopyalanır. Mevcut dönem ve planlar değişmez. İçinde bulunulan yıl kendiliğinden hazırlanır.</span>
            </div>
          </Grup>
        </form>
      )}
      <TanimDuzeni liste={l.map((x) => ({ anahtar: x.kod, ad: x.ad, href: q(x.kod) }))} secili={kod} yeniHref="/tanimlar/donemler">
        <form action={donemIslem}>
          {d && <input type="hidden" name="kod" value={d.kod} />}
          <Grup baslik="Dönem">
            <div className="grid gap-2 md:grid-cols-4">
              <Alan etiket="Dönem Adı" className="md:col-span-2"><Girdi name="ad" defaultValue={d?.ad} required /></Alan>
              <Alan etiket="Grubu" className="md:col-span-2">
                <Secim name="grup" defaultValue={d?.grup ?? ""} bos="" secenekler={calismaGruplari().map((g) => ({ deger: g.kod, ad: g.ad }))} />
              </Alan>
              <Alan etiket="Başlangıç"><Girdi type="date" name="baslangic" defaultValue={d?.baslangic} required /></Alan>
              <Alan etiket="Bitiş Tarihi"><Girdi type="date" name="bitis" defaultValue={d?.bitis} required /></Alan>
              <Alan etiket="Toplam Gün Sayısı"><Girdi value={gun ?? ""} disabled /></Alan>
            </div>
          </Grup>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <Grup baslik="Dönemlik Çalışma Eksiği">
              <div className="grid gap-2">
                <div className="flex gap-2">
                  <Alan etiket="Bordro süresi"><SaatGirdi name="eksik_sure" deger={d?.eksik_sure} /></Alan>
                  <Alan etiket="SSK (gün)"><Girdi type="number" name="eksik_ssk" defaultValue={d?.eksik_ssk ?? ""} className="w-20" /></Alan>
                </div>
                <Alan etiket="Ekleneceği Alan"><Secim name="eksik_alan" defaultValue={d?.eksik_alan ?? ""} bos="" secenekler={alanlar} /></Alan>
              </div>
            </Grup>
            <Grup baslik="Dönemlik Çalışma Fazlası">
              <div className="grid gap-2">
                <div className="flex gap-2">
                  <Alan etiket="Bordro süresi"><SaatGirdi name="fazla_sure" deger={d?.fazla_sure} /></Alan>
                  <Alan etiket="SSK (gün)"><Girdi type="number" name="fazla_ssk" defaultValue={d?.fazla_ssk ?? ""} className="w-20" /></Alan>
                </div>
                <Alan etiket="Çıkarılacağı Alan"><Secim name="fazla_alan" defaultValue={d?.fazla_alan ?? ""} bos="" secenekler={alanlar} /></Alan>
              </div>
            </Grup>
          </div>
          <TanimDugmeleri secili={!!d} ad="dönem" yaz={yetkiliMi(k, "grup")} />
          {d && <p className="mt-2 text-xs text-slate-500">{tarihYaz(d.baslangic)} – {tarihYaz(d.bitis)}</p>}
        </form>
      </TanimDuzeni>
    </Pencere>
  );
}
