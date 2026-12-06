import { Mesajlar } from "@/components/Mesajlar";
import { TanimDugmeleri, TanimDuzeni } from "@/components/TanimDuzeni";
import { Alan, Girdi, Grup, Pencere, SaatGirdi, Secim } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { bordroAlaniKayitlari, puantajTablolari } from "@/lib/veri/tanimlar";
import { calismaSaatiIslem } from "../actions";

export const metadata = { title: "Günlük Çalışma Saatleri" };

const th = "pr-2 pb-1 text-left text-xs font-medium text-slate-600";

export default async function CalismaSaatleri({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const l = puantajTablolari();
  const kod = Number(param(sp, "kod")) || undefined;
  const t = l.find((x) => x.kod === kod);
  const alanlar = bordroAlaniKayitlari().map((a) => ({ deger: a.kod, ad: a.ad }));
  return (
    <Pencere baslik="Günlük Çalışma Saatleri" genis>
      <Mesajlar sp={sp} />
      <TanimDuzeni
        liste={l.map((x) => ({ anahtar: x.kod, ad: x.ad, href: `/tanimlar/calisma-saatleri?kod=${x.kod}`, ek: String(x.kod) }))}
        secili={kod}
        yeniHref="/tanimlar/calisma-saatleri"
        genislik="lg:grid-cols-[260px_1fr]"
      >
        <form action={calismaSaatiIslem}>
          {t && <input type="hidden" name="kod" value={t.kod} />}
          <Grup baslik="Tablo">
            <Alan etiket="Puantaj Tablosu Adı"><Girdi name="ad" defaultValue={t?.ad} required /></Alan>
          </Grup>
          <div className="mt-3 grid gap-3 xl:grid-cols-2">
            <Grup baslik="Giriş - Çıkış Saatleri ve Toleranslar">
              <div className="grid grid-cols-3 gap-2">
                <Alan etiket="Giriş Saati"><SaatGirdi name="giris" deger={t?.giris} /></Alan>
                <Alan etiket="Geç Gelme Tol."><SaatGirdi name="gec_gelme_tol" deger={t?.gecGelmeTol} /></Alan>
                <Alan etiket="Erken Gelme Tol."><SaatGirdi name="erken_gelme_tol" deger={t?.erkenGelmeTol} /></Alan>
                <Alan etiket="Çıkış Saati"><SaatGirdi name="cikis" deger={t?.cikis} /></Alan>
                <Alan etiket="Erken Çıkma Tol."><SaatGirdi name="erken_cikma_tol" deger={t?.erkenCikmaTol} /></Alan>
                <Alan etiket="Geç Çıkma Tol."><SaatGirdi name="gec_cikma_tol" deger={t?.gecCikmaTol} /></Alan>
                <Alan etiket="Gün Dönüm Saati"><SaatGirdi name="gun_donum" deger={t?.gunDonum} /></Alan>
                <Alan etiket="Gün Bitiş Saati"><SaatGirdi name="gun_bitis" deger={t?.gunBitis} /></Alan>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Toleranslar saat olarak girilir: geç gelme toleransı 08:10 ise 08:00–08:10 arası girişler 08:00 sayılır; erken çıkma toleransı 17:50 ise 17:50–18:00 arası çıkışlar 18:00 sayılır.
              </p>
            </Grup>
            <Grup baslik="Çalışma Süresi ve Cezalar">
              <div className="grid grid-cols-2 gap-2">
                <Alan etiket="Çalışılması Gereken Süre"><SaatGirdi name="calisilmasi_gereken" deger={t?.calisilmasiGereken ?? 0} /></Alan>
                <Alan etiket="Devamsızlığa Verilecek Ceza" ipucu="Devamsızlık süresine eklenir"><SaatGirdi name="devamsizlik_ceza" deger={t?.devamsizlikCeza ?? 0} /></Alan>
                <Alan etiket="Geç Gelme Cezası %"><Girdi type="number" name="gec_ceza" defaultValue={t?.gecCeza ?? 0} className="w-20" /></Alan>
                <Alan etiket="Erken Çıkma Cezası %"><Girdi type="number" name="erken_ceza" defaultValue={t?.erkenCeza ?? 0} className="w-20" /></Alan>
                <Alan etiket="Eksik Çalışma Cezası %"><Girdi type="number" name="eksik_ceza" defaultValue={t?.eksikCeza ?? 0} className="w-20" /></Alan>
              </div>
            </Grup>
          </div>
          <Grup baslik="Bordro Alanlarına Göre Çalışma Saatleri" className="mt-3">
            <table className="text-sm">
              <thead>
                <tr><th className={th}>#</th><th className={th}>Bordro Alanı</th><th className={th}>Başlangıç</th><th className={th}>Bitiş</th><th className={th}>Min. Süre</th><th className={th}>Mak. Süre</th></tr>
              </thead>
              <tbody>
                {[1, 2, 3, 4, 5, 6].map((i) => {
                  const d = t?.dilimler[i - 1];
                  return (
                    <tr key={i}>
                      <td className="pr-2 text-xs text-slate-500">{i}</td>
                      <td className="py-0.5 pr-2"><Secim name={`d_alan_${i}`} aria-label={`${i}. dilimin bordro alanı`} defaultValue={d?.alan ?? ""} bos="" secenekler={alanlar} className="w-52" /></td>
                      <td className="pr-2"><SaatGirdi name={`d_bas_${i}`} aria-label={`${i}. dilimin başlangıcı`} deger={d?.bas} /></td>
                      <td className="pr-2"><SaatGirdi name={`d_bit_${i}`} aria-label={`${i}. dilimin bitişi`} deger={d?.bit} /></td>
                      <td className="pr-2"><SaatGirdi name={`d_min_${i}`} aria-label={`${i}. dilimin en az süresi`} deger={d?.min || null} /></td>
                      <td><SaatGirdi name={`d_mak_${i}`} aria-label={`${i}. dilimin en çok süresi`} deger={d?.mak || null} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-1 text-xs text-slate-500">Dilimdeki süre mola düşüldükten sonra hesaplanır; Min. sürenin altındaki çalışma sayılmaz, Mak. süreden fazlası kesilir. Gece için 24:00 sonrası saat yazın (ör. 31:00).</p>
          </Grup>
          <Grup baslik="Mola Saatleri" className="mt-3">
            <table className="text-sm">
              <thead>
                <tr><th className={th}>#</th><th className={th}>Mola Adı</th><th className={th}>Başlangıç</th><th className={th}>Bitiş</th></tr>
              </thead>
              <tbody>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
                  const m = t?.molalar[i - 1];
                  return (
                    <tr key={i}>
                      <td className="pr-2 text-xs text-slate-500">{i}</td>
                      <td className="py-0.5 pr-2"><Girdi name={`m_ad_${i}`} defaultValue={m?.ad ?? ""} className="w-52" /></td>
                      <td className="pr-2"><SaatGirdi name={`m_bas_${i}`} deger={m?.bas} /></td>
                      <td><SaatGirdi name={`m_bit_${i}`} deger={m?.bit} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Grup>
          <TanimDugmeleri secili={!!t} ad="günlük çalışma saati" yaz={yetkiliMi(k, "hesaplamat")} />
        </form>
      </TanimDuzeni>
    </Pencere>
  );
}
