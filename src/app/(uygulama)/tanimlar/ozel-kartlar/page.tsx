import { Mesajlar } from "@/components/Mesajlar";
import { TanimDugmeleri, TanimDuzeni } from "@/components/TanimDuzeni";
import { Alan, Girdi, Grup, Onay, Pencere, Radyo, SaatGirdi, Secim } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { MAZERETLER } from "@/lib/veri/islemler";
import { bordroAlaniKayitlari, ozelKartlar, tanimlar } from "@/lib/veri/tanimlar";
import { ozelKartIslem } from "../actions";

export const metadata = { title: "Özel Kart Tanımlamaları" };

export default async function OzelKartlar({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const l = ozelKartlar();
  const no = param(sp, "kart");
  const o = l.find((x) => x.kart_no === no);
  return (
    <Pencere baslik="Özel Kart Tanımlamaları">
      <Mesajlar sp={sp} />
      <TanimDuzeni
        liste={l.map((x) => ({ anahtar: x.kart_no, ad: x.kart_no, href: `/tanimlar/ozel-kartlar?kart=${encodeURIComponent(x.kart_no)}`, ek: x.tur === "gecis" ? "Geçiş" : x.mazeret ?? "İzin" }))}
        secili={no}
        yeniHref="/tanimlar/ozel-kartlar"
      >
        <form action={ozelKartIslem}>
          {o && <input type="hidden" name="eski" value={o.kart_no} />}
          <Grup baslik="Kart">
            <div className="flex flex-wrap items-end gap-3">
              <Alan etiket="Kart No"><Girdi name="kart_no" defaultValue={o?.kart_no} required className="rakam w-32" /></Alan>
              <div className="flex gap-4 pb-1.5">
                <Radyo name="tur" value="izin" defaultChecked={(o?.tur ?? "izin") === "izin"} etiket="İzin Kartı" />
                <Radyo name="tur" value="gecis" defaultChecked={o?.tur === "gecis"} etiket="Geçiş Kartı" />
              </div>
            </div>
          </Grup>
          <Grup baslik="İzin Bilgileri" className="mt-3">
            <div className="grid gap-2 md:grid-cols-2">
              <Alan etiket="Mazeret">
                <Secim name="mazeret" defaultValue={o?.mazeret ?? ""} bos="" secenekler={MAZERETLER.map((m) => ({ deger: m, ad: m }))} />
              </Alan>
              <Alan etiket="Ekleneceği Bordro Alanı">
                <Secim name="bordro_alani" defaultValue={o?.bordro_alani ?? ""} bos="" secenekler={bordroAlaniKayitlari().map((a) => ({ deger: a.kod, ad: a.ad }))} />
              </Alan>
              <Alan etiket="Maksimum Süre"><SaatGirdi name="maks_sure" deger={o?.maks_sure} /></Alan>
              <Alan etiket="Tolerans"><SaatGirdi name="tolerans" deger={o?.tolerans} /></Alan>
              <Alan etiket="Bölüm">
                <Secim name="bolum" defaultValue={o?.bolum ?? ""} bos="" secenekler={tanimlar("bolum").map((t) => ({ deger: t.kod, ad: t.ad }))} />
              </Alan>
            </div>
            <div className="mt-2 flex flex-wrap gap-4">
              <Radyo name="ucretli" value="1" defaultChecked={(o?.ucretli ?? 1) === 1} etiket="Ücretli" />
              <Radyo name="ucretli" value="0" defaultChecked={o?.ucretli === 0} etiket="Ücretsiz" />
              <span className="w-4" />
              <Radyo name="tam_gun" value="1" defaultChecked={(o?.tam_gun ?? 1) === 1} etiket="Tam Gün" />
              <Radyo name="tam_gun" value="0" defaultChecked={o?.tam_gun === 0} etiket="Saatlik" />
              <span className="w-4" />
              <Onay name="oto_cikis" defaultChecked={!!o?.oto_cikis} etiket="Otomatik çıkış yap" />
            </div>
          </Grup>
          <TanimDugmeleri secili={!!o} ad="özel kart" yaz={yetkiliMi(k, "csistemi")} />
        </form>
      </TanimDuzeni>
    </Pencere>
  );
}
