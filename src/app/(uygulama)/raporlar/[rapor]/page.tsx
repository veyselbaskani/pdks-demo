import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CalismaDurumu, filtreOku, KartAraligi, OrganizasyonFiltresi, Siralama } from "@/components/Filtre";
import { Mesajlar } from "@/components/Mesajlar";
import { RaporTablosu } from "@/components/RaporTablosu";
import { YazdirButonu } from "@/components/YazdirButonu";
import { Alan, BagButon, Buton, Girdi, Grup, Onay, Pencere, Radyo, Secim, Sekmeler } from "@/components/ui";
import { yetki } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { bugun } from "@/lib/pdks/zaman";
import { RAPORLAR } from "@/lib/raporlar";
import { GRUPLAMALAR, LISTE_SECENEKLERI, LISTE_SUTUNLARI, SAYI_KRITERLERI, tarihAraligi, VARSAYILAN_LISTE_SUTUNLARI } from "@/lib/raporlar/genel";
import { MAZERETLER } from "@/lib/veri/islemler";
import { firmaAdi, kazancKesintiTurleri } from "@/lib/veri/tanimlar";

const BASLIKLAR: Record<string, string> = {
  "personel-listesi": "Personel Listesi",
  "ek-kazanc-kesinti": "Ek Kesinti ve Kazanç Raporu Ayarları",
  "izinli-personel": "İzinli Personel Rapor Ayarları",
  "izin-bakiyesi": "Yıllık İzin Bakiyesi",
  "personel-sayisi": "Personel Sayısı",
  "calisma-suresi": "Personel Çalışma Süresi Hesaplama",
  "personel-genel-bordro": "Personel Genel Bordrosu",
};

export async function generateMetadata({ params }: { params: Promise<{ rapor: string }> }) {
  return { title: BASLIKLAR[(await params).rapor] ?? "Rapor" };
}

export default async function RaporSayfasi({ params, searchParams }: { params: Promise<{ rapor: string }>; searchParams: AramaParametreleri }) {
  await yetki();
  const { rapor } = await params;
  if (!BASLIKLAR[rapor]) notFound();
  const sp = await searchParams;
  const goster = Object.keys(sp).some((k) => !["mesaj", "hata"].includes(k));
  const r = goster ? RAPORLAR[rapor](sp) : null;
  const sorgu = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) for (const x of Array.isArray(v) ? v : v ? [v] : []) if (!["mesaj", "hata"].includes(k)) sorgu.append(k, x);

  return (
    <Pencere
      genis
      baslik={BASLIKLAR[rapor]}
      eylemler={
        r && (
          <>
            <BagButon href={`/api/excel?rapor=${rapor}&${sorgu}`} prefetch={false}>Aktar (Excel)</BagButon>
            <YazdirButonu />
          </>
        )
      }
    >
      <Mesajlar sp={sp} />
      <form className="mb-3 grid gap-2 print:hidden">
        <Secenekler rapor={rapor} sp={sp} />
        <div><Buton tur="ana">Önizleme</Buton></div>
      </form>
      {r && <RaporTablosu r={r} firma={firmaAdi()} />}
    </Pencere>
  );
}

function Secenekler({ rapor, sp }: { rapor: string; sp: Awaited<AramaParametreleri> }): ReactNode {
  const f = filtreOku(sp);
  const { bas, son } = tarihAraligi(sp);
  const tarihler = (
    <div className="flex flex-wrap gap-2">
      <Alan etiket="Başlangıç Tarihi"><Girdi type="date" name="bas" defaultValue={bas} /></Alan>
      <Alan etiket="Bitiş Tarihi"><Girdi type="date" name="son" defaultValue={son} /></Alan>
    </div>
  );
  const organizasyon = (
    <Grup baslik="Filitreler">
      <OrganizasyonFiltresi f={f} />
    </Grup>
  );

  switch (rapor) {
    case "izin-bakiyesi":
      return (
        <>
          {organizasyon}
          <CalismaDurumu f={{ ...f, calisma: f.calisma ?? "aktif" }} />
        </>
      );
    case "personel-listesi": {
      const sekme = param(sp, "sekme") ?? "secenek";
      const secili = new Set(sp.ayarli === "1" ? [sp.sutun ?? []].flat() : VARSAYILAN_LISTE_SUTUNLARI);
      const yil = Number(bugun().slice(0, 4));
      const q = new URLSearchParams();
      for (const [k, v] of Object.entries(sp)) for (const x of Array.isArray(v) ? v : v ? [v] : []) if (!["mesaj", "hata", "sekme"].includes(k)) q.append(k, x);
      const sekmeHref = (a: string) => `?${q}${q.size ? "&" : ""}sekme=${a}`;
      return (
        <>
          <Sekmeler
            aktif={sekme}
            sekmeler={[
              { anahtar: "secenek", ad: "Seçenekler", href: sekmeHref("secenek") },
              { anahtar: "filtre", ad: "Filitreler", href: sekmeHref("filtre") },
              { anahtar: "ayar", ad: "Ayarlar", href: sekmeHref("ayar") },
            ]}
          />
          <input type="hidden" name="sekme" value={sekme} />
          <div className={sekme === "secenek" ? "" : "hidden"}>
            <Grup baslik="Seçenekler">
              <div className="flex flex-wrap items-end gap-2">
                <Alan etiket="Adı"><Girdi name="pad" defaultValue={param(sp, "pad")} className="w-32" /></Alan>
                <Alan etiket="Soyadı"><Girdi name="psoyad" defaultValue={param(sp, "psoyad")} className="w-32" /></Alan>
                <Alan etiket="Kart No"><Girdi name="kart" defaultValue={param(sp, "kart")} className="w-24" /></Alan>
                <Alan etiket="Sicil No"><Girdi name="sicil" defaultValue={param(sp, "sicil")} className="w-24" /></Alan>
                <Alan etiket="Yaş"><Girdi type="number" name="yas" defaultValue={param(sp, "yas")} className="w-20" /></Alan>
                {Object.entries(LISTE_SECENEKLERI).map(([k, s]) => (
                  <Alan key={k} etiket={s.ad}><Secim name={k} defaultValue={param(sp, k) ?? ""} bos="Tümü" secenekler={s.degerler.map((d) => ({ deger: d, ad: d }))} /></Alan>
                ))}
                <Alan etiket="Ehliyet"><Secim name="ehliyet" defaultValue={param(sp, "ehliyet") ?? ""} bos="Tümü" secenekler={[{ deger: "var", ad: "Olanlar" }, { deger: "yok", ad: "Olmayanlar" }]} /></Alan>
                <Alan etiket="İşe Giriş (ay)"><Girdi type="month" name="giris_ay" defaultValue={param(sp, "giris_ay")} min="1990-01" max={`${yil}-12`} /></Alan>
                <Alan etiket="İşten Çıkış (ay)"><Girdi type="month" name="cikis_ay" defaultValue={param(sp, "cikis_ay")} /></Alan>
                <Siralama f={f} secenekler={[{ deger: "kart", ad: "Kart No" }, { deger: "ad", ad: "Adı" }, { deger: "ise_giris", ad: "İşe Giriş Tarihi" }, { deger: "sicil", ad: "Sicil Numarası" }]} />
              </div>
              <div className="mt-2"><CalismaDurumu f={f} /></div>
            </Grup>
          </div>
          <div className={sekme === "filtre" ? "" : "hidden"}>
            <Grup baslik="Filitreler">
              <OrganizasyonFiltresi f={f} />
              <div className="mt-2 flex gap-2">
                <KartAraligi f={f} />
                <Alan etiket="Gruplama"><Secim name="grupla" defaultValue={param(sp, "grupla") ?? ""} secenekler={Object.entries(GRUPLAMALAR).map(([d, a]) => ({ deger: d, ad: a }))} /></Alan>
              </div>
            </Grup>
          </div>
          <div className={sekme === "ayar" ? "" : "hidden"}>
            <Grup baslik="Rapor Ayarları">
              <input type="hidden" name="ayarli" value="1" />
              <Alan etiket="Rapor Başlığı"><Girdi name="baslik" defaultValue={param(sp, "baslik") ?? "Personel Listesi"} className="w-80" /></Alan>
              <div className="mt-2 text-xs text-slate-600">Kart No ve Adı Soyadı her zaman gösterilir. Gösterilecek diğer sütunlar:</div>
              <div className="mt-1 grid gap-0.5 sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(LISTE_SUTUNLARI).map(([k, s]) => (
                  <Onay key={k} name="sutun" value={k} defaultChecked={secili.has(k)} etiket={s.ad} />
                ))}
              </div>
            </Grup>
          </div>
        </>
      );
    }
    case "ek-kazanc-kesinti":
      return (
        <>
          <Grup baslik="Seçenekler">
            <div className="flex flex-wrap items-end gap-2">
              {tarihler}
              <Alan etiket="Türü"><Secim name="tur" defaultValue={param(sp, "tur") ?? ""} bos="Tümü" secenekler={kazancKesintiTurleri().map((t) => ({ deger: t.kod, ad: t.ad }))} /></Alan>
              <KartAraligi f={f} />
            </div>
          </Grup>
          {organizasyon}
        </>
      );
    case "izinli-personel":
      return (
        <>
          <div className="grid gap-2 md:grid-cols-3">
            <Grup baslik="Tarihler">{tarihler}</Grup>
            <Grup baslik="Rapor Türü">
              <div className="grid gap-1">
                <Radyo name="tip" value="kisi" defaultChecked={param(sp, "tip") !== "gun"} etiket="Kişi bazında detaylı izin raporu" />
                <Radyo name="tip" value="gun" defaultChecked={param(sp, "tip") === "gun"} etiket="Gün bazında detaylı izin raporu" />
              </div>
            </Grup>
            <Grup baslik="Kart Aralığı"><KartAraligi f={f} /></Grup>
          </div>
          <Grup baslik="İzin Bilgileri">
            <div className="flex flex-wrap gap-2">
              <Alan etiket="Süre"><Secim name="isure" defaultValue={param(sp, "isure") ?? ""} bos="Tümü" secenekler={[{ deger: "tam", ad: "Tam Günlük İzinler" }, { deger: "saatlik", ad: "Saatlik İzinler" }]} /></Alan>
              <Alan etiket="Türü"><Secim name="itur" defaultValue={param(sp, "itur") ?? ""} bos="Tümü" secenekler={[{ deger: "ucretli", ad: "Ücretli İzinler" }, { deger: "ucretsiz", ad: "Ücretsiz İzinler" }]} /></Alan>
              <Alan etiket="Mazeret"><Secim name="imazeret" defaultValue={param(sp, "imazeret") ?? ""} bos="Tümü" secenekler={MAZERETLER.map((m) => ({ deger: m, ad: m }))} /></Alan>
            </div>
          </Grup>
          {organizasyon}
        </>
      );
    case "personel-sayisi":
      return (
        <div className="grid gap-2 md:grid-cols-2">
          <Grup baslik="Filitrelenecek Kriteri Belirtiniz">
            <div className="grid gap-1">
              {Object.entries(SAYI_KRITERLERI).map(([k, a]) => (
                <Radyo key={k} name="kriter" value={k} defaultChecked={(param(sp, "kriter") ?? "bolum") === k} etiket={a} />
              ))}
            </div>
          </Grup>
          <Grup baslik="Çalışma Durumu"><CalismaDurumu f={f} /></Grup>
        </div>
      );
    case "calisma-suresi":
      return (
        <>
          <Grup baslik="Hesaplama">
            <div className="flex flex-wrap items-end gap-2">
              <Alan etiket="Hesaplama Tarihi"><Girdi type="date" name="tarih" defaultValue={param(sp, "tarih") ?? bugun()} /></Alan>
              <KartAraligi f={f} />
              <CalismaDurumu f={f} />
            </div>
          </Grup>
          {organizasyon}
        </>
      );
    case "personel-genel-bordro":
      return (
        <Grup baslik="Filitreleme Tarihleri">
          <div className="flex flex-wrap items-end gap-3">
            <KartAraligi f={f} />
            <div className="grid gap-1 pb-1">
              <Radyo name="kapsam" value="tumu" defaultChecked={param(sp, "kapsam") !== "secili"} etiket="Tümünü Göster" />
              <Radyo name="kapsam" value="secili" defaultChecked={param(sp, "kapsam") === "secili"} etiket="Seçili Tarihler Arasını Göster" />
            </div>
            {tarihler}
          </div>
        </Grup>
      );
  }
  return null;
}
