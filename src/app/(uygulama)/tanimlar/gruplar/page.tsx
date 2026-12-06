import { Mesajlar } from "@/components/Mesajlar";
import { TanimDugmeleri, TanimDuzeni } from "@/components/TanimDuzeni";
import { Alan, Girdi, Grup, Pencere, SaatGirdi } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { calismaGruplari } from "@/lib/veri/tanimlar";
import { grupIslem } from "../actions";

export const metadata = { title: "Çalışma Grupları" };

export default async function Gruplar({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const l = calismaGruplari();
  const kod = Number(param(sp, "kod")) || (param(sp, "yeni") ? undefined : l[0]?.kod);
  const g = l.find((x) => x.kod === kod);
  return (
    <Pencere baslik="Çalışma Grupları">
      <Mesajlar sp={sp} />
      <TanimDuzeni liste={l.map((x) => ({ anahtar: x.kod, ad: x.ad, href: `/tanimlar/gruplar?kod=${x.kod}` }))} secili={kod} yeniHref="/tanimlar/gruplar?yeni=1">
        <form action={grupIslem}>
          {g && <input type="hidden" name="kod" value={g.kod} />}
          <Grup baslik="Grup">
            <div className="grid gap-2 md:grid-cols-4">
              <Alan etiket="Grup Adı" className="md:col-span-2"><Girdi name="ad" defaultValue={g?.ad} required /></Alan>
              <Alan etiket="Dönemlik Çalışma Saati" ipucu="Saat ücreti = maaş / bu süre"><SaatGirdi name="donem" deger={g?.donemSure ?? 18000} className="w-24" /></Alan>
              <Alan etiket="Günlük Çalışma Saati"><SaatGirdi name="gunluk" deger={g?.gunlukSure ?? 600} /></Alan>
              <Alan etiket="Aktarma İşleminde Kullanılacak Terminal Kodu" className="md:col-span-2"><Girdi name="terminal" defaultValue={g?.terminalKod ?? ""} /></Alan>
            </div>
          </Grup>
          <Grup baslik="Grubun Çalışma Saat Aralıkları" className="mt-3">
            <table className="text-sm">
              <thead className="text-left text-xs text-slate-600">
                <tr><th className="pr-2 font-medium">Çalışma Grubunun Adı</th><th className="pr-2 font-medium">Giriş Saati</th><th className="pr-2 font-medium">Çıkış Saati</th><th className="font-medium">Gün Dön.</th></tr>
              </thead>
              <tbody>
                {[1, 2, 3, 4, 5].map((i) => {
                  const a = g?.altGruplar[i - 1];
                  return (
                    <tr key={i}>
                      <td className="py-0.5 pr-2"><Girdi name={`alt_ad_${i}`} aria-label={`${i}. alt grubun adı`} defaultValue={a?.ad ?? ""} placeholder={`${i}. alt grup`} className="w-56" /></td>
                      <td className="pr-2"><SaatGirdi name={`alt_giris_${i}`} aria-label={`${i}. alt grubun giriş saati`} deger={a && a.giris != null && a.giris >= 0 ? a.giris : null} /></td>
                      <td className="pr-2"><SaatGirdi name={`alt_cikis_${i}`} aria-label={`${i}. alt grubun çıkış saati`} deger={a && a.cikis != null && a.cikis >= 0 ? a.cikis : null} /></td>
                      <td><SaatGirdi name={`alt_donum_${i}`} aria-label={`${i}. alt grubun gün dönümü`} deger={a && a.gunDonum != null && a.gunDonum >= 0 ? a.gunDonum : null} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Grup>
          <TanimDugmeleri secili={!!g} ad="grup" yaz={yetkiliMi(k, "grup")} />
        </form>
      </TanimDuzeni>
    </Pencere>
  );
}
