import { notFound } from "next/navigation";
import { RaporTablosu } from "@/components/RaporTablosu";
import { YazdirButonu } from "@/components/YazdirButonu";
import { Alan, BagButon, Bildirim, Buton, Girdi, Pencere } from "@/components/ui";
import { yetki } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { ayinGunleri, buAy, tarihYaz } from "@/lib/pdks/zaman";
import { kisiselBordro, kisiselEkKazanc, kisiselGirisCikis, kisiselIzinKarti } from "@/lib/raporlar/kisisel";
import { tlYaz } from "@/lib/veri/islemler";
import { kartGoster, personelGetir, type PersonelSatiri } from "@/lib/veri/personel";
import { hesaplanmamisVarMi } from "@/lib/veri/puantaj";
import { firmaAdi } from "@/lib/veri/tanimlar";

const BASLIK: Record<string, string> = {
  bordro: "Ayrıntılı Kişisel Bordro",
  "bilgi-formu": "Personel Bilgi Formu",
  "giris-cikis": "Kişisel Giriş Çıkış Raporu",
  "izin-karti": "Kişisel İzin Kartı",
  "ek-kazanc": "Kişisel Ek Kazanç ve Kesinti Kartı",
};

export async function generateMetadata({ params }: { params: Promise<{ tur: string }> }) {
  return { title: BASLIK[(await params).tur] ?? "Rapor" };
}

export default async function KisiselRapor({ params, searchParams }: { params: Promise<{ tur: string }>; searchParams: AramaParametreleri }) {
  await yetki();
  const { tur } = await params;
  if (!BASLIK[tur]) notFound();
  const sp = await searchParams;
  const id = Number(param(sp, "id")) || undefined;
  const p = id ? personelGetir(id) : undefined;
  const g = ayinGunleri(buAy());
  const tarihli = tur === "bordro" || tur === "giris-cikis";
  const bas = param(sp, "bas") ?? (tarihli ? g[0] : undefined);
  const son = param(sp, "son") ?? (tarihli ? g.at(-1) : undefined);
  const firma = firmaAdi();

  return (
    <Pencere
      genis
      baslik={BASLIK[tur]}
      eylemler={
        <>
          {p && <BagButon href={`/personel?id=${p.id}`}>Personel Kartı</BagButon>}
          <YazdirButonu />
        </>
      }
    >
      {tur !== "bilgi-formu" && (
        <form className="mb-3 flex flex-wrap items-end gap-2 print:hidden">
          {id && <input type="hidden" name="id" value={id} />}
          <Alan etiket="Başlangıç Tarihi"><Girdi type="date" name="bas" defaultValue={bas} /></Alan>
          <Alan etiket="Bitiş Tarihi"><Girdi type="date" name="son" defaultValue={son} /></Alan>
          <Buton tur="ana">Önizleme</Buton>
        </form>
      )}
      {tur === "bordro" && hesaplanmamisVarMi(bas!, son!) && <Bildirim tur="uyari">Bu tarih aralığı için puantaj hesaplanmamış. Önce Puantaj ekranından Hesapla&apos;yı çalıştırın.</Bildirim>}
      {tur === "bordro" &&
        kisiselBordro(bas!, son!, id ? [id] : undefined).map(({ rapor, ozet }, i) => (
          <section key={i} className="mb-6 break-after-page">
            <div className="mb-1 text-sm font-semibold">{rapor.baslik}</div>
            <div className="mb-1 text-xs text-slate-600">{rapor.altBaslik}</div>
            <RaporTablosu r={{ ...rapor, baslik: `${BASLIK.bordro} - ${rapor.baslik}` }} firma={firma} />
            <dl className="mt-2 grid max-w-3xl grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-[12px]">
              {ozet.map((o) => (
                <div key={o.ad} className="contents">
                  <dt className="text-slate-600">{o.ad}</dt>
                  <dd className="rakam font-medium">{o.deger}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      {tur === "giris-cikis" && (p ? <RaporTablosu r={kisiselGirisCikis(p, bas!, son!)} firma={firma} /> : <PersonelYok />)}
      {tur === "izin-karti" && (p ? <RaporTablosu r={kisiselIzinKarti(p, bas, son)} firma={firma} /> : <PersonelYok />)}
      {tur === "ek-kazanc" && (p ? <RaporTablosu r={kisiselEkKazanc(p, bas, son)} firma={firma} /> : <PersonelYok />)}
      {tur === "bilgi-formu" && <BilgiFormu p={p} firma={firma} />}
    </Pencere>
  );
}

function PersonelYok() {
  return <p className="text-sm text-slate-600">Personel kartından bir personel seçerek açın.</p>;
}

const FORM: [string, (p: PersonelSatiri) => unknown][][] = [
  [
    ["Kart No", (p) => kartGoster(p.kart_no)], ["Sicil No", (p) => p.sicil_no], ["Adı", (p) => p.ad], ["Soyadı", (p) => p.soyad],
    ["Grubu", (p) => p.grup_ad], ["Bölümü", (p) => p.bolum_ad], ["Servisi", (p) => p.servis_ad], ["Görevi", (p) => p.gorev_ad],
    ["Durumu", (p) => p.durum_ad], ["Firma", (p) => p.firma_ad], ["İşe Giriş Tarihi", (p) => tarihYaz(p.ise_giris)], ["İşten Çıkış Tarihi", (p) => tarihYaz(p.isten_cikis)],
    ["İşten Çıkış Sebebi", (p) => p.cikis_sebebi], ["Maaşı", (p) => tlYaz(p.maas)], ["Saat Ücreti", (p) => tlYaz(p.saat_ucreti)], ["Mesai Saat Ücreti", (p) => tlYaz(p.mesai_saat_ucreti)],
  ],
  [
    ["T.C. Kimlik No", (p) => p.tc_kimlik], ["Uyruğu", (p) => p.uyruk], ["Nüfusa Kayıtlı İl", (p) => p.nufus_il], ["İlçe", (p) => p.nufus_ilce],
    ["Cilt No", (p) => p.cilt_no], ["Sayfa No", (p) => p.sayfa_no], ["Kayıt No", (p) => p.kayit_no], ["Kütük Sıra No", (p) => p.kutuk_sira_no],
    ["Baba Adı", (p) => p.baba_adi], ["Ana Adı", (p) => p.ana_adi], ["Doğum Yeri", (p) => p.dogum_yeri], ["Doğum Tarihi", (p) => tarihYaz(p.dogum_tarihi as string | null)],
    ["Cinsiyeti", (p) => p.cinsiyet], ["Medeni Hali", (p) => p.medeni_hal], ["Eş Durumu", (p) => p.es_durumu], ["Çocuk Sayısı", (p) => p.cocuk_sayisi],
    ["Kan Grubu", (p) => p.kan_grubu], ["Askerlik", (p) => p.askerlik], ["Nüf. Cüz. Verildiği Yer", (p) => p.nc_verildigi_yer], ["Veriliş Tarihi / Nedeni", (p) => [tarihYaz(p.nc_verilis_tarihi as string | null), p.nc_verilis_nedeni].filter(Boolean).join(" / ")],
  ],
  [
    ["Eğitim Durumu", (p) => p.egitim], ["Yabancı Dil", (p) => p.yabanci_dil], ["Uzmanlık Alanı", (p) => p.uzmanlik], ["Kullandığı Cihaz", (p) => p.kullandigi_cihaz],
    ["Ehliyet Sınıfı", (p) => p.ehliyet_sinif], ["Ehliyet Verildiği Yer", (p) => p.ehliyet_il_ilce], ["Ehliyet Belge No", (p) => p.ehliyet_belge_no], ["Ehliyet Tarihi", (p) => tarihYaz(p.ehliyet_tarih as string | null)],
    ["SSK No", (p) => p.sgk_no], ["Vergi No", (p) => p.vergi_no], ["Banka Hesap No", (p) => p.banka_hesap], ["Elbise / Ayakkabı No", (p) => [p.elbise_no, p.ayakkabi_no].filter(Boolean).join(" / ")],
    ["Ev Telefonu", (p) => p.ev_tel], ["Cep Telefonu", (p) => p.cep_tel], ["Adres", (p) => p.adres],
  ],
];

function BilgiFormu({ p, firma }: { p?: PersonelSatiri; firma: string }) {
  return (
    <div className="mx-auto max-w-4xl rounded border border-slate-300 bg-white p-4 text-[12px] print:border-0 print:p-0">
      <div className="mb-3 flex items-start justify-between border-b border-slate-400 pb-2">
        <div>
          <div className="text-xs">{firma}</div>
          <div className="text-base font-bold">PERSONEL BİLGİ FORMU</div>
        </div>
        <div className="flex h-28 w-24 items-center justify-center border border-slate-400 text-[10px] text-slate-500">
          {/* eslint-disable-next-line @next/next/no-img-element -- yetki gerektiren API görüntüsü */}
          {p ? <img src={`/api/resim/${p.id}`} alt="" className="h-full w-full object-cover" /> : "Fotoğraf"}
        </div>
      </div>
      {["Kişisel Bilgiler", "Kimlik Bilgileri", "Diğer Bilgiler"].map((b, i) => (
        <div key={b} className="mb-3">
          <div className="mb-1 bg-slate-100 px-1 font-semibold print:bg-white print:underline">{b}</div>
          <div className="grid grid-cols-2 gap-x-6">
            {FORM[i].map(([ad, f]) => (
              <div key={ad} className="flex border-b border-dotted border-slate-300 py-1">
                <span className="w-44 shrink-0 text-slate-600">{ad}</span>
                <span className="font-medium">{p ? String(f(p) ?? "") : ""}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="mt-8 grid grid-cols-2 gap-6 text-center">
        <div className="border-t border-slate-400 pt-1">Personel İmzası</div>
        <div className="border-t border-slate-400 pt-1">Yetkili İmzası</div>
      </div>
    </div>
  );
}
