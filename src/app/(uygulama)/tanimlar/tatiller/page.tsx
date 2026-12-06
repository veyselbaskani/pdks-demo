import { Mesajlar } from "@/components/Mesajlar";
import { TanimDugmeleri, TanimDuzeni } from "@/components/TanimDuzeni";
import { Alan, Girdi, Grup, Pencere, Radyo, SaatGirdi, Secim } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { bordroAlaniKayitlari, TATIL_HESAP_TURLERI, tatilTablolari } from "@/lib/veri/tanimlar";
import { tatilIslem } from "../actions";

export const metadata = { title: "Tatil Tanımlamaları" };

export default async function Tatiller({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const l = tatilTablolari();
  const kod = Number(param(sp, "kod")) || undefined;
  const t = l.find((x) => x.kod === kod);
  return (
    <Pencere baslik="Tatil Tanımlamaları">
      <Mesajlar sp={sp} />
      <TanimDuzeni liste={l.map((x) => ({ anahtar: x.kod, ad: x.ad, href: `/tanimlar/tatiller?kod=${x.kod}` }))} secili={kod} yeniHref="/tanimlar/tatiller">
        <form action={tatilIslem}>
          {t && <input type="hidden" name="kod" value={t.kod} />}
          <Grup baslik="Tatil ve İzin">
            <Alan etiket="Adı"><Girdi name="ad" defaultValue={t?.ad} required /></Alan>
          </Grup>
          <Grup baslik="Bordro Alanları" className="mt-3">
            <div className="flex flex-wrap items-end gap-3">
              <Alan etiket="Hakedilen Süre"><SaatGirdi name="hakedilen" deger={t?.hakedilen ?? 600} /></Alan>
              <Alan etiket="Ekleneceği Bordro Alanı">
                <Secim name="bordro_alani" defaultValue={t?.bordroAlani ?? 1} secenekler={bordroAlaniKayitlari().map((a) => ({ deger: a.kod, ad: a.ad }))} className="w-56" />
              </Alan>
              <Alan etiket="Normal Çalışma Alanına Tam Gün Ekle"><Girdi type="number" name="ssk_gun" defaultValue={t?.sskGun ?? 1} className="w-20" /></Alan>
            </div>
          </Grup>
          <Grup baslik="Çalışmanın Hesaplama Türü" className="mt-3">
            <div className="grid gap-1">
              {Object.entries(TATIL_HESAP_TURLERI).map(([d, a]) => (
                <Radyo key={d} name="hesap_turu" value={d} defaultChecked={(t?.hesapTuru ?? 2) === Number(d)} etiket={a} />
              ))}
            </div>
          </Grup>
          <TanimDugmeleri secili={!!t} ad="tatil" yaz={yetkiliMi(k, "hesaplamat")} />
        </form>
      </TanimDuzeni>
    </Pencere>
  );
}
