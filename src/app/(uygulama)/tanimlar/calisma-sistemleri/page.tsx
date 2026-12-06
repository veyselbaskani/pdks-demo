import { Mesajlar } from "@/components/Mesajlar";
import { TanimDugmeleri, TanimDuzeni } from "@/components/TanimDuzeni";
import { Alan, Girdi, Grup, Onay, Pencere, Secim, Sekmeler } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { BORDRO_TURLERI, bordroAlaniKayitlari, firmalar, TANIM_TURLERI, tanimlar, type TanimTuru } from "@/lib/veri/tanimlar";
import { bordroAlaniIslem, firmaIslem, tanimIslem } from "../actions";

export const metadata = { title: "Çalışma Sistemleri" };

const SEKMELER: [string, string][] = [...Object.entries(TANIM_TURLERI), ["firma", "Firma"], ["bordro", "Bordro"]];

export default async function CalismaSistemleri({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const sekme = param(sp, "sekme") ?? "bolum";
  const kod = Number(param(sp, "kod")) || undefined;
  const href = (k2?: number) => `/tanimlar/calisma-sistemleri?sekme=${sekme}${k2 ? `&kod=${k2}` : ""}`;

  let icerik;
  if (sekme === "firma") {
    const l = firmalar();
    const f = l.find((x) => x.kod === kod);
    icerik = (
      <TanimDuzeni liste={l.map((x) => ({ anahtar: x.kod, ad: x.ad, href: href(x.kod), ek: x.varsayilan ? "varsayılan" : "" }))} secili={kod} yeniHref={href()}>
        <form action={firmaIslem}>
          {f && <input type="hidden" name="kod" value={f.kod} />}
          <Grup baslik="Firma Bilgileri">
            <div className="grid gap-2 md:grid-cols-2">
              <Alan etiket="Firma Adı" className="md:col-span-2"><Girdi name="ad" defaultValue={f?.ad} required /></Alan>
              <Alan etiket="Adres" className="md:col-span-2"><Girdi name="adres" defaultValue={f?.adres ?? ""} /></Alan>
              <Alan etiket="Telefon-1"><Girdi name="tel1" defaultValue={f?.tel1 ?? ""} /></Alan>
              <Alan etiket="Telefon-2"><Girdi name="tel2" defaultValue={f?.tel2 ?? ""} /></Alan>
              <Alan etiket="Fax"><Girdi name="fax" defaultValue={f?.fax ?? ""} /></Alan>
              <Alan etiket="SSK Numarası"><Girdi name="ssk_no" defaultValue={f?.ssk_no ?? ""} /></Alan>
              <Alan etiket="Bulunduğu İl"><Girdi name="il" defaultValue={f?.il ?? ""} /></Alan>
              <Alan etiket="İlçe"><Girdi name="ilce" defaultValue={f?.ilce ?? ""} /></Alan>
            </div>
            <div className="mt-2"><Onay name="varsayilan" defaultChecked={!!f?.varsayilan} etiket="İşlemlerde Bu Firmayı Varsayılan Olarak Göster" /></div>
          </Grup>
          <TanimDugmeleri secili={!!f} ad="firma" yaz={yetkiliMi(k, "csistemi")} />
        </form>
      </TanimDuzeni>
    );
  } else if (sekme === "bordro") {
    const l = bordroAlaniKayitlari();
    const b = l.find((x) => x.kod === kod);
    icerik = (
      <TanimDuzeni liste={l.map((x) => ({ anahtar: x.kod, ad: x.ad, href: href(x.kod), ek: x.kisa_ad }))} secili={kod} yeniHref={href()}>
        <form action={bordroAlaniIslem}>
          {b && <input type="hidden" name="kod" value={b.kod} />}
          <Grup baslik="Bordro Alanı">
            <div className="grid gap-2 md:grid-cols-2">
              <Alan etiket="Alan Adı"><Girdi name="ad" defaultValue={b?.ad} required /></Alan>
              <Alan etiket="Kısa Adı"><Girdi name="kisa_ad" defaultValue={b?.kisa_ad} required /></Alan>
              <Alan etiket="Alan Türü">
                <Secim name="tur" defaultValue={b?.tur ?? "N"} secenekler={Object.entries(BORDRO_TURLERI).map(([d, a]) => ({ deger: d, ad: a }))} />
              </Alan>
              <Alan etiket="Alan Kodu"><Girdi value={b ? String(b.kod) : "(yeni)"} disabled /></Alan>
              <Alan etiket="Katsayı %" ipucu="%50 mesai için 50; ücret saat ücreti × (1 + katsayı/100)"><Girdi type="number" name="katsayi" defaultValue={b?.katsayi ?? 0} /></Alan>
              <Alan etiket="Alan">
                <Secim name="calisma_alani" defaultValue={b?.calisma_alani ?? 1} secenekler={[{ deger: 1, ad: "Normal Çalışma" }, { deger: 2, ad: "Fazla Mesai" }]} />
              </Alan>
            </div>
          </Grup>
          <TanimDugmeleri secili={!!b} ad="bordro alanı" tumunuSil={false} yaz={yetkiliMi(k, "bordro")} />
        </form>
      </TanimDuzeni>
    );
  } else {
    const tur = sekme as TanimTuru;
    const l = tanimlar(tur);
    const t = l.find((x) => x.kod === kod);
    const ad = TANIM_TURLERI[tur].replace(/ler$|lar$/, "");
    icerik = (
      <TanimDuzeni liste={l.map((x) => ({ anahtar: x.kod, ad: x.ad, href: href(x.kod), ek: String(x.kod) }))} secili={kod} yeniHref={href()}>
        <form action={tanimIslem}>
          <input type="hidden" name="tur" value={tur} />
          {t && <input type="hidden" name="kod" value={t.kod} />}
          <Grup baslik={`${ad} Bilgisi`}>
            <Alan etiket={`${ad} Adı`}><Girdi name="ad" defaultValue={t?.ad} required /></Alan>
          </Grup>
          <TanimDugmeleri secili={!!t} ad={ad.toLocaleLowerCase("tr-TR")} yaz={yetkiliMi(k, "csistemi")} />
        </form>
      </TanimDuzeni>
    );
  }

  return (
    <Pencere baslik="Çalışma Sistemleri">
      <Mesajlar sp={sp} />
      <Sekmeler aktif={sekme} sekmeler={SEKMELER.map(([a, b]) => ({ anahtar: a, ad: b, href: `/tanimlar/calisma-sistemleri?sekme=${a}` }))} />
      {icerik}
    </Pencere>
  );
}
