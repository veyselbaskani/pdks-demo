import Link from "next/link";
import { OnayliButon } from "@/components/OnayliButon";
import { GcDuzeltDugmesi } from "@/components/GirisCikisIzgara";
import { EkKazancEkleDugmesi } from "@/components/EkKazancFormu";
import { GunCizgisi, KategoriAciklamasi, SaatCetveli } from "@/components/GunCizgisi";
import { DonemSecici } from "@/components/DonemSecici";
import { TopluGunEkleDugmesi } from "@/components/TopluGunEkle";
import { Mesajlar } from "@/components/Mesajlar";
import { Alan, BagButon, Bos, Buton, Damga, Girdi, Grup, Pencere, Secim, Sekmeler, Tablo, TarihGun } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { saatDk } from "@/lib/pdks/hesap";
import { izinMi } from "@/lib/pdks/kategori";
import type { GunBilgisi } from "@/lib/pdks/topluGun";
import { ayEkle, ayinGunleri, buAy, bugun, gunEkle, haftaSonuMu, sureYaz, tarihYaz } from "@/lib/pdks/zaman";
import { girisCikislar } from "@/lib/veri/girisCikis";
import { avanslar, izinler, odemeGetir, tlYaz, yillikIzinBakiyeleri } from "@/lib/veri/islemler";
import { kartGoster, personelGetir, personelListesi, type PersonelSatiri } from "@/lib/veri/personel";
import { donemBordrosu, puantajHesapla, puantajSonuclari } from "@/lib/veri/puantaj";
import { bordroAlanlari, donemler, kazancKesintiTurleri, puantajTablolari } from "@/lib/veri/tanimlar";
import { avansSilIslem, gcSilIslem, izinSilIslem, odemeKaydetIslem, personelSilIslem } from "./actions";

export const metadata = { title: "Personel Bilgileri" };

const SEKMELER = [
  ["bilgi", "Personel Bilgileri"],
  ["gc", "Giriş ve Çıkışları"],
  ["izin", "İzinler"],
  ["ekkk", "Ek Kazanç ve Kesintiler"],
  ["bilgiler", "Bilgi"],
  ["odeme", "Ödemeler"],
] as const;

function Deger({ e, d }: { e: string; d: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[150px_1fr] items-center gap-2 border-b border-slate-100 py-0.5 text-[13px]">
      <span className="text-slate-500">{e}</span>
      <span className="min-h-5 font-medium text-slate-900">{d ?? ""}</span>
    </div>
  );
}

const saat = (z: string | null) => (z ? z.slice(11, 16) : "");

export default async function PersonelBilgileri({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const ara = param(sp, "ara");
  const alan = (param(sp, "alan") as "ad" | "soyad" | "kart") ?? "ad";
  const sira = (param(sp, "sira") as "kart" | "ad" | "soyad" | "ise_giris") ?? "kart";
  // DigiAccess personel listesi işten ayrılanları da gösterir
  const calisma = (param(sp, "calisma") as "aktif" | "ayrilan" | "hepsi") ?? "hepsi";
  const liste = personelListesi({ ara, aramaAlani: alan, siralama: sira, calisma });
  const id = Number(param(sp, "id")) || liste[0]?.id;
  const p = id ? personelGetir(id) : undefined;
  const sekme = param(sp, "sekme") ?? "bilgi";
  const alt = param(sp, "alt") ?? "kimlik";
  // Dönem listesi personelin grubunun dönemleri (grubun dönemi yoksa hepsi); yeniden eskiye sıralı
  const tumDonemler = donemler();
  const grupDonemleri = tumDonemler.filter((d) => d.grup === p?.grup);
  const donemListesi = grupDonemleri.length ? grupDonemleri : tumDonemler;
  const ay = buAy();
  const tarihVerildi = param(sp, "bas") !== undefined || param(sp, "son") !== undefined;
  // Seçili dönem: adreste verilen; hiç seçim yoksa içinde bulunulan günün dönemi
  const icinde = (gun: string) => donemListesi.find((d) => d.baslangic <= gun && gun <= d.bitis);
  const istenen = tumDonemler.find((d) => d.kod === Number(param(sp, "donem")));
  // Başka gruptan bir personele geçildiyse aynı tarihe düşen kendi grubunun dönemi seçilir
  const donem = istenen ? (donemListesi.includes(istenen) ? istenen : (icinde(istenen.baslangic) ?? istenen)) : tarihVerildi ? undefined : icinde(bugun());
  const donemKod = donem?.kod;
  // Dönem seçiliyse tarihler dönemden gelir (kutular dönem seçilince dönemin tarihleriyle dolar)
  const bas = donem?.baslangic ?? param(sp, "bas") ?? `${ay}-01`;
  const son = donem?.bitis ?? param(sp, "son") ?? ayinGunleri(ay).at(-1)!;
  const temel = { ...(ara ? { ara } : {}), alan, sira, calisma };
  const href = (ek: Record<string, string | number | undefined>) =>
    `/personel?${new URLSearchParams(Object.entries({ ...temel, id: p?.id, sekme, alt, bas, son, donem: donemKod, ...ek }).filter((e): e is [string, string | number] => e[1] !== undefined && e[1] !== "").map(([a, b]) => [a, String(b)]))}`;
  const donus = href({});

  return (
    <Pencere
      genis
      baslik="Personel Bilgileri"
      eylemler={
        p && (
          <>
            <details className="relative">
              <summary className="flex h-8 cursor-pointer items-center rounded border border-slate-300 bg-white px-3 text-sm">Raporlar ▾</summary>
              <div className="absolute right-0 z-20 mt-1 w-72 rounded border border-slate-300 bg-white py-1 text-sm shadow-lg">
                <Link className="block px-3 py-1.5 hover:bg-damga-acik hover:text-damga" href={`/personel/rapor/bordro?id=${p.id}&bas=${bas}&son=${son}`}>Ayrıntılı Kişisel Bordro</Link>
                <Link className="block px-3 py-1.5 hover:bg-damga-acik hover:text-damga" href={`/personel/rapor/bordro?bas=${bas}&son=${son}`}>Ayrıntılı Kişisel Bordro Yazdır (Toplu)</Link>
                <div className="my-1 border-t border-slate-200" />
                <Link className="block px-3 py-1.5 hover:bg-damga-acik hover:text-damga" href={`/personel/rapor/bilgi-formu?id=${p.id}`}>Personel Bilgi Formu</Link>
                <Link className="block px-3 py-1.5 hover:bg-damga-acik hover:text-damga" href={`/personel/rapor/bilgi-formu`}>Personel Bilgi Formu (Boş)</Link>
                <div className="my-1 border-t border-slate-200" />
                <Link className="block px-3 py-1.5 hover:bg-damga-acik hover:text-damga" href={`/personel/rapor/giris-cikis?id=${p.id}&bas=${bas}&son=${son}`}>Kişisel Giriş Çıkış Raporu</Link>
                <Link className="block px-3 py-1.5 hover:bg-damga-acik hover:text-damga" href={`/personel/rapor/izin-karti?id=${p.id}`}>Kişisel İzin Kartı</Link>
                <Link className="block px-3 py-1.5 hover:bg-damga-acik hover:text-damga" href={`/personel/rapor/ek-kazanc?id=${p.id}`}>Kişisel Ek Kazanç ve Kesinti Kartı</Link>
              </div>
            </details>
            <BagButon href={`/personel/kaydirma?id=${p.id}`}>Süreli Personel Kaydırma</BagButon>
          </>
        )
      }
    >
      <Mesajlar sp={sp} />
      <div className="grid gap-3 lg:grid-cols-[330px_1fr]">
        {/* Personel listesi */}
        <div className="grid content-start gap-2">
          <form className="grid gap-2">
            <input type="hidden" name="sekme" value={sekme} />
            <div className="flex gap-1.5">
              <Secim name="alan" aria-label="Arama yapılacak alan" defaultValue={alan} className="w-24" secenekler={[{ deger: "ad", ad: "Ad" }, { deger: "soyad", ad: "Soyad" }, { deger: "kart", ad: "Kart No" }]} />
              <Girdi name="ara" type="search" aria-label="Aranacak metin" defaultValue={ara} placeholder="Ad, soyad veya kart no yazın" />
              <Buton>Ara</Buton>
            </div>
            <div className="flex gap-1.5">
              <Secim name="sira" aria-label="Sıralama" defaultValue={sira} secenekler={[{ deger: "kart", ad: "Kart No" }, { deger: "ad", ad: "Ad" }, { deger: "soyad", ad: "Soyad" }, { deger: "ise_giris", ad: "İşe Giriş Tarihi" }]} />
              <Secim name="calisma" aria-label="Çalışma durumu" defaultValue={calisma} secenekler={[{ deger: "hepsi", ad: "Tümü" }, { deger: "aktif", ad: "Çalışanlar" }, { deger: "ayrilan", ad: "Ayrılanlar" }]} />
            </div>
          </form>
          <Tablo yukseklik="max-h-[60vh]">
            <thead>
              <tr><th>Kart No</th><th>Adı</th><th>Soyadı</th><th>İş.Gir.Tar.</th></tr>
            </thead>
            <tbody>
              {liste.map((x) => (
                <tr
                  key={x.id}
                  title={x.isten_cikis ? `İşten çıkış: ${tarihYaz(x.isten_cikis)}` : undefined}
                  className={x.id === p?.id ? "!bg-damga-acik font-medium text-damga [&>td:first-child]:shadow-[inset_3px_0_0_var(--damga)]" : x.isten_cikis && x.isten_cikis <= new Date().toISOString().slice(0, 10) ? "text-slate-400" : ""}
                >
                  <td className="rakam"><Link className="block" href={href({ id: x.id })} aria-label={`${kartGoster(x.kart_no)} ${x.ad} ${x.soyad}`} aria-current={x.id === p?.id ? "true" : undefined}>{kartGoster(x.kart_no)}</Link></td>
                  <td><Link className="block min-h-5" tabIndex={-1} aria-hidden href={href({ id: x.id })}>{x.ad}</Link></td>
                  <td><Link className="block min-h-5" tabIndex={-1} aria-hidden href={href({ id: x.id })}>{x.soyad}</Link></td>
                  <td className="rakam"><Link className="block min-h-5" tabIndex={-1} aria-hidden href={href({ id: x.id })}>{tarihYaz(x.ise_giris)}</Link></td>
                </tr>
              ))}
            </tbody>
          </Tablo>
          <div className="text-xs text-slate-600">Listelenen personel sayısı: {liste.length}{calisma === "hepsi" && liste.some((x) => x.isten_cikis) ? " · soluk yazılanlar işten ayrılmış" : ""}</div>
          {yetkiliMi(k, "perbilgi") && (
            <div className="flex flex-wrap gap-1.5">
              <BagButon tur="ana" href="/personel/duzenle?yeni=1">Yeni Ekle</BagButon>
              {p && <BagButon href={`/personel/duzenle?id=${p.id}`}>Değiştir</BagButon>}
              {p && (
                <form action={personelSilIslem}>
                  <input type="hidden" name="id" value={p.id} />
                  <OnayliButon tur="tehlike" soru={`${kartGoster(p.kart_no)} ${p.ad} ${p.soyad} personelinin kartı ve bütün kayıtları (giriş-çıkış, izin, ek kazanç/kesinti) silinecek. Silmek istediğinizden emin misiniz ?`}>Sil</OnayliButon>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Seçili personel */}
        {!p ? (
          <Bos>Personel seçin veya yeni ekleyin.</Bos>
        ) : (
          <div>
            <div className="mb-3 grid gap-3 rounded border border-slate-300 bg-slate-50 p-3 md:grid-cols-[1fr_1fr_110px]">
              <div>
                <Deger e="Kart Numarası" d={kartGoster(p.kart_no)} />
                <Deger e="Sicil No" d={p.sicil_no} />
                <Deger e="Adı" d={p.ad} />
                <Deger e="Soyadı" d={p.soyad} />
                <Deger e="Maaşı" d={`${tlYaz(p.maas)} TL`} />
                <Deger e="İşe Giriş Tarihi" d={tarihYaz(p.ise_giris)} />
                <Deger e="Çıkış Tarihi" d={tarihYaz(p.isten_cikis)} />
              </div>
              <div>
                <Deger e="Grubu" d={p.grup_ad} />
                <Deger e="Bölümü" d={p.bolum_ad} />
                <Deger e="Durum" d={p.durum_ad} />
                <Deger e="Servis" d={p.servis_ad} />
                <Deger e="Görev" d={p.gorev_ad} />
                <Deger e="Firma" d={p.firma_ad} />
              </div>
              <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded border border-slate-300 bg-white text-xs text-slate-400">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/resim/${p.id}`} alt="" className="max-h-full max-w-full object-contain" />
              </div>
            </div>

            <Sekmeler aktif={sekme} sekmeler={SEKMELER.map(([a, b]) => ({ anahtar: a, ad: b, href: href({ sekme: a }) }))} />

            {sekme !== "bilgi" && (
              // key: hızlı aralık bağlantısıyla sayfa içinde geçilince tarih kutuları yeni aralığı göstersin
              <form key={`${donemKod ?? ""}|${bas}|${son}`} className="mb-3 flex flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="sekme" value={sekme} />
                <DonemSecici donemler={donemListesi} secili={donemKod} bas={bas} son={son} />
                <Buton>Seçili Tarihi Göster</Buton>
                <span className="flex gap-1 pb-0.5" aria-label="Hızlı tarih aralığı">
                  {[
                    ["Bu ay", `${ay}-01`, ayinGunleri(ay).at(-1)!],
                    ["Geçen ay", `${ayEkle(ay, -1)}-01`, ayinGunleri(ayEkle(ay, -1)).at(-1)!],
                    ["Son 7 gün", gunEkle(bugun(), -6), bugun()],
                  ].map(([ad, b, s]) => (
                    <Link
                      key={ad}
                      href={href({ bas: b, son: s, donem: undefined })}
                      aria-current={!donemKod && b === bas && s === son ? "true" : undefined}
                      className="rounded-[4px] border border-cizgi bg-white px-2 py-1 text-xs text-murekkep hover:border-damga/50 hover:text-damga aria-[current]:border-damga/40 aria-[current]:bg-damga-acik aria-[current]:text-damga"
                    >
                      {ad}
                    </Link>
                  ))}
                </span>
              </form>
            )}

            {sekme === "bilgi" && <KimlikSekmesi p={p} alt={alt} href={href} />}
            {sekme === "gc" && <GirisCikisSekmesi p={p} bas={bas} son={son} donus={donus} yaz={yetkiliMi(k, "gircik")} />}
            {sekme === "izin" && <IzinSekmesi p={p} bas={bas} son={son} donus={donus} yaz={yetkiliMi(k, "izin")} />}
            {sekme === "ekkk" && <EkkkSekmesi p={p} bas={bas} son={son} donus={donus} yaz={yetkiliMi(k, "ekkk")} />}
            {sekme === "bilgiler" && <BilgiSekmesi p={p} bas={bas} son={son} secim={param(sp, "secim") ?? "tumu"} href={href} />}
            {sekme === "odeme" && <OdemeSekmesi p={p} bas={bas} son={son} donus={donus} yaz={yetkiliMi(k, "perbilgi")} />}
          </div>
        )}
      </div>
    </Pencere>
  );
}

function KimlikSekmesi({ p, alt, href }: { p: PersonelSatiri; alt: string; href: (e: Record<string, string>) => string }) {
  return (
    <>
      <div className="mb-2 flex gap-1 text-sm">
        <Link className={`rounded-[4px] px-2.5 py-1 text-[13px] ${alt === "kimlik" ? "bg-murekkep text-white" : "text-soluk hover:bg-slate-100 hover:text-murekkep"}`} href={href({ alt: "kimlik" })}>Kimlik Bilgileri</Link>
        <Link className={`rounded-[4px] px-2.5 py-1 text-[13px] ${alt === "kisisel" ? "bg-murekkep text-white" : "text-soluk hover:bg-slate-100 hover:text-murekkep"}`} href={href({ alt: "kisisel" })}>Kişisel Bilgileri</Link>
      </div>
      {alt === "kimlik" ? (
        <div className="grid gap-x-6 md:grid-cols-2">
          <div>
            <Deger e="Ulusal Kimlik No" d={p.tc_kimlik} />
            <Deger e="Nüfusa Kayıtlı Olduğu İl" d={p.nufus_il} />
            <Deger e="Nüfusa Kayıtlı Olduğu İlçe" d={p.nufus_ilce} />
            <Deger e="Doğum Tarihi" d={tarihYaz(p.dogum_tarihi as string)} />
            <Deger e="Doğum Yeri" d={p.dogum_yeri} />
            <Deger e="Baba Adı" d={p.baba_adi} />
            <Deger e="Ana Adı" d={p.ana_adi} />
            <Deger e="Medeni Hali" d={p.medeni_hal} />
            <Deger e="Eş Durumu" d={p.es_durumu} />
            <Deger e="Uyruğu" d={p.uyruk} />
          </div>
          <div>
            <Deger e="Cinsiyeti" d={p.cinsiyet} />
            <Deger e="Kan Grubu" d={p.kan_grubu} />
            <Deger e="Cilt No" d={p.cilt_no} />
            <Deger e="Sayfa No" d={p.sayfa_no} />
            <Deger e="Kayıt No" d={p.kayit_no} />
            <Deger e="Kütük Sıra No" d={p.kutuk_sira_no} />
            <Deger e="N. C. Verildiği Yer" d={p.nc_verildigi_yer} />
            <Deger e="N. C. Verildiği Tarih" d={tarihYaz(p.nc_verilis_tarihi as string)} />
            <Deger e="N. C. Veriliş Nedeni" d={p.nc_verilis_nedeni} />
          </div>
        </div>
      ) : (
        <div className="grid gap-x-6 md:grid-cols-2">
          <div>
            <Deger e="Vergi Kimlik No" d={p.vergi_no} />
            <Deger e="SSK No" d={p.sgk_no} />
            <Deger e="Askerlik Durumu" d={p.askerlik} />
            <Deger e="Eğitim Durumu" d={p.egitim} />
            <Deger e="Yabancı Dil" d={p.yabanci_dil} />
            <Deger e="Uzmanlık Alanı" d={p.uzmanlik} />
            <Deger e="Ehliyetin Sınıfı" d={p.ehliyet_sinif} />
            <Deger e="Ehliyetin Verildiği İl/İlçe" d={p.ehliyet_il_ilce} />
            <Deger e="Ehliyet Belge Numarası" d={p.ehliyet_belge_no} />
            <Deger e="Ehliyetin Verildiği Tarih" d={tarihYaz(p.ehliyet_tarih as string)} />
            <Deger e="Kullandığı Cihaz" d={p.kullandigi_cihaz} />
            <Deger e="Adres" d={p.adres} />
          </div>
          <div>
            <Deger e="Eski Maaşı" d={tlYaz(p.eski_maas as number)} />
            <Deger e="Saat Ücreti" d={tlYaz(p.saat_ucreti)} />
            <Deger e="Fazla Mesai Ücreti" d={tlYaz(p.mesai_saat_ucreti)} />
            <Deger e="Günlük Yemek Ücreti" d={tlYaz(p.yemek_ucreti)} />
            <Deger e="Günlük Yol Ücreti" d={tlYaz(p.yol_ucreti)} />
            <Deger e="Banka Hesap No" d={p.banka_hesap} />
            <Deger e="Elbise Beden No" d={p.elbise_no} />
            <Deger e="Ayakkabı No" d={p.ayakkabi_no} />
            <Deger e="Kullandığı İzin" d={p.kullandigi_izin} />
            <Deger e="Çocuk Sayısı" d={p.cocuk_sayisi} />
            <Deger e="Ev Telefonu" d={p.ev_tel} />
            <Deger e="Cep Telefonu" d={p.cep_tel} />
            <Deger e="İşten Çıkış Sebebi" d={p.cikis_sebebi} />
          </div>
        </div>
      )}
    </>
  );
}

/** Toplu Gün Ekle düğmesi: varsayılan aralık geçen ay; gün bilgisi (okuma, tatil, izin) 3 ay öncesinden gelecek ay sonuna kadar */
function TopluGunEkle({ p, donus }: { p: PersonelSatiri; donus: string }) {
  const ay = buAy();
  const enErken = `${ayEkle(ay, -3)}-01`;
  const enGec = ayinGunleri(ayEkle(ay, 1)).at(-1)!;
  const bilgi: Record<string, GunBilgisi> = {};
  for (const g of puantajHesapla(enErken, enGec, { idler: [p.id], calisma: "hepsi" })[0]?.gunler ?? []) {
    const tatil = g.tatilTablo != null ? g.durum || "Tatil" : undefined;
    const izin = !tatil && izinMi(g.durum) ? g.durum : undefined;
    if (g.okumalar.length || tatil || izin) bilgi[g.tarih] = { okuma: g.okumalar.length > 0, tatil, izin };
  }
  const gecenAy = ayEkle(ay, -1);
  return (
    <TopluGunEkleDugmesi
      kart={p.kart_no}
      adSoyad={`${kartGoster(p.kart_no)} ${p.ad} ${p.soyad}`.trim()}
      bilgi={bilgi}
      varsayilanBas={`${gecenAy}-01`}
      varsayilanSon={ayinGunleri(gecenAy).at(-1)!}
      enErken={enErken}
      enGec={enGec}
      donus={donus}
    />
  );
}

const gcTemel = (p: PersonelSatiri) => ({ kart: p.kart_no, kartGoster: kartGoster(p.kart_no), ad: p.ad, soyad: p.soyad, grup: p.grup_ad, bolum: p.bolum_ad });

function GirisCikisSekmesi({ p, bas, son, donus, yaz }: { p: PersonelSatiri; bas: string; son: string; donus: string; yaz: boolean }) {
  const l = girisCikislar(bas, son, { idler: [p.id], calisma: "hepsi" });
  const gunler = gunEkle(bas, 62) >= son ? (puantajHesapla(bas, son, { idler: [p.id], calisma: "hepsi" })[0]?.gunler ?? []) : [];
  const tablolar = new Map(puantajTablolari().map((x) => [x.kod, x]));
  const alanlar = bordroAlanlari();
  const sure = (d?: number) => (d ? saatDk(d) : "");
  const eksikSayisi = new Set(l.filter((c) => !c.giris || !c.cikis).map((c) => c.tarih)).size;
  return (
    <div className="space-y-4">
      {gunler.length > 0 && (
        // Açılır-kapanır: kapalıyken başlıkta gün sayısı ve dönem toplamları görünür
        // contain: içerik (900 px çizelge) ızgara sütununu genişletmesin, kendi içinde kaydırılsın
        <details className="group rounded-[6px] border border-cizgi bg-white [contain:inline-size]">
          <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 select-none hover:bg-kagit focus-visible:outline-2 focus-visible:outline-damga group-open:border-b group-open:border-cizgi [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <svg viewBox="0 0 20 20" className="h-4 w-4 text-soluk transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden>
                <path d="M7 5l6 5-6 5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <h3 className="font-dar text-[15px] font-semibold">Günlük çizelge</h3>
              <span className="text-xs text-soluk">{gunler.length} gün</span>
            </span>
            <span className="flex items-center gap-4 text-xs whitespace-nowrap">
              <span className="rakam text-soluk">N.Ç. <b className="font-medium text-murekkep">{saatDk(gunler.reduce((a, g) => a + (g.alanlar[1] ?? 0), 0))}</b></span>
              <span className="rakam text-k-m50">%50 <b className="font-medium">{saatDk(gunler.reduce((a, g) => a + (g.alanlar[2] ?? 0), 0))}</b></span>
              <span className="rakam text-k-m100">%100 <b className="font-medium">{saatDk(gunler.reduce((a, g) => a + (g.alanlar[3] ?? 0), 0))}</b></span>
            </span>
          </summary>
          <div className="border-b border-cizgi px-4 py-1.5">
            <KategoriAciklamasi kategoriler={["normal", "m50", "m100"]} />
          </div>
          <div className="overflow-x-auto">
          <div className="grid min-w-[900px] grid-cols-[92px_1fr_52px_52px_52px_minmax(110px,150px)] items-center gap-x-3 border-b border-cizgi bg-kagit px-4 py-1.5 text-xs font-medium text-soluk">
            <span>Tarih</span>
            <SaatCetveli />
            <span className="text-right">N.Ç.</span>
            <span className="text-right text-k-m50">%50</span>
            <span className="text-right text-k-m100">%100</span>
            <span>Durum</span>
          </div>
          {gunler.map((g) => (
            <div key={g.tarih} className="grid min-w-[900px] grid-cols-[92px_1fr_52px_52px_52px_minmax(110px,150px)] items-center gap-x-3 border-b border-cizgi px-4 py-0.5 text-[13px] last:border-b-0">
              <span className="rakam">
                {tarihYaz(g.tarih).slice(0, 5)} <span className="text-soluk">{new Date(`${g.tarih}T12:00:00`).toLocaleDateString("tr-TR", { weekday: "short" })}</span>
              </span>
              <GunCizgisi gun={g} tablo={g.mesaiTablo ? tablolar.get(g.mesaiTablo) : null} alanlar={alanlar} />
              <span className="rakam text-right">{sure(g.alanlar[1])}</span>
              <span className="rakam text-right font-medium text-k-m50">{sure(g.alanlar[2])}</span>
              <span className="rakam text-right font-medium text-k-m100">{sure(g.alanlar[3])}</span>
              <span className="truncate text-xs text-soluk">
                {[g.durum, g.gec ? `${saatDk(g.gec)} geç` : "", g.erken ? `${saatDk(g.erken)} erken` : ""].filter(Boolean).join(" · ")}
              </span>
            </div>
          ))}
          </div>
        </details>
      )}
      {/* Silme formu tabloyu sarmaz: satırlardaki Değiştir / Yeni Ekle pencerelerinin kendi formları var (iç içe form çalışmaz) */}
      <form id="gc-kisi-sil" action={gcSilIslem}>
        <input type="hidden" name="kart" value={p.kart_no} />
        <input type="hidden" name="donus" value={donus} />
      </form>
      <div className="space-y-3">
        {l.length > 0 && (
          <p className="flex flex-wrap gap-x-4 text-xs text-soluk">
            <span>{l.length} giriş-çıkış</span>
            {eksikSayisi > 0 ? (
              <span className="font-medium text-k-uyari">{eksikSayisi} günde eksik okuma var; satırdaki Tamamla ile girin.</span>
            ) : (
              <span>Eksik okuma yok</span>
            )}
          </p>
        )}
        <Tablo yukseklik="max-h-[50vh]">
          <thead>
            <tr><th></th><th>Giriş Tarihi</th><th>Giriş</th><th>Çıkış Tarihi</th><th>Çıkış</th><th className="text-right">Süre</th><th></th></tr>
          </thead>
          <tbody>
            {l.map((c, i) => {
              const eksik = !c.giris || !c.cikis;
              const gecen = c.giris && c.cikis ? (Date.parse(c.cikis.replace(" ", "T")) - Date.parse(c.giris.replace(" ", "T"))) / 60000 : null;
              return (
                <tr key={i} className={haftaSonuMu(c.tarih) ? "bg-kagit/70" : undefined}>
                  <td>{yaz && <input type="checkbox" form="gc-kisi-sil" name="zaman" value={[c.giris, c.cikis].filter(Boolean).join("|")} aria-label={`${tarihYaz(c.tarih)} kaydını seç`} className="accent-damga" />}</td>
                  <td><TarihGun tarih={c.giris ?? c.tarih} /></td>
                  <td><Damga saat={saat(c.giris)} elle={c.girisTur === "E"} eksik={eksik} /></td>
                  <td><TarihGun tarih={c.cikis ?? c.tarih} /></td>
                  <td><Damga saat={saat(c.cikis)} elle={c.cikisTur === "E"} eksik={eksik} /></td>
                  <td className="rakam text-right text-soluk">{gecen !== null ? sureYaz(Math.round(gecen)) : ""}</td>
                  <td>
                    {yaz && <GcDuzeltDugmesi etiket={eksik ? "Tamamla" : "Değiştir"} vurgu={eksik} donus={donus} s={{ ...gcTemel(p), anahtar: String(i), giris: c.giris, girisTur: c.girisTur, cikis: c.cikis, cikisTur: c.cikisTur }} />}
                  </td>
                </tr>
              );
            })}
            {!l.length && <tr><td colSpan={7} className="text-center text-soluk">Bu aralıkta giriş-çıkış yok.</td></tr>}
          </tbody>
        </Tablo>
        {yaz && (
          <div className="flex gap-2">
            <GcDuzeltDugmesi ana etiket="Yeni Ekle" donus={donus} s={{ ...gcTemel(p), anahtar: "yeni", giris: null, girisTur: "", cikis: null, cikisTur: "" }} />
            <TopluGunEkle p={p} donus={donus} />
            <OnayliButon tur="tehlike" form="gc-kisi-sil" soru="Personelin seçili günlere ait giriş-çıkışını silmek istediğinizden emin misiniz ?">Seçilenleri Sil</OnayliButon>
          </div>
        )}
      </div>
    </div>
  );
}

function IzinSekmesi({ p, bas, son, donus, yaz }: { p: PersonelSatiri; bas: string; son: string; donus: string; yaz: boolean }) {
  const l = izinler({ personelId: p.id, bas, son });
  const b = yillikIzinBakiyeleri([p]).get(p.id);
  const gun = (g: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(g);
  return (
    <form action={izinSilIslem}>
      <input type="hidden" name="donus" value={donus} />
      {b ? (
        <div className="mb-2 flex flex-wrap items-baseline gap-x-5 gap-y-1 rounded-[4px] border border-cizgi bg-kagit px-3 py-2 text-[13px]">
          <span className="font-semibold">Yıllık izin kalan: <span className="rakam text-[16px]">{gun(b.kalan)}</span> gün</span>
          <span className="text-soluk">Kıdem <span className="rakam">{b.kidem}</span> yıl</span>
          <span className="text-soluk">Hak edilen <span className="rakam">{b.hakedilen}</span></span>
          <span className="text-soluk">Kullanılan <span className="rakam">{gun(b.kullanilan)}</span></span>
          {b.duzeltme !== 0 && <span className="text-soluk">Düzeltme <span className="rakam">{gun(b.duzeltme)}</span></span>}
          {b.sonrakiTarih && <span className="text-soluk">Sonraki hak ediş <span className="rakam">{tarihYaz(b.sonrakiTarih)}</span> (<span className="rakam">{b.sonrakiGun}</span> gün)</span>}
        </div>
      ) : (
        <div className="mb-2 rounded-[4px] border border-cizgi bg-kagit px-3 py-2 text-[13px] text-soluk">Yıllık izin bakiyesi hesaplanamadı: işe giriş tarihi girilmemiş. Personel kartından girin.</div>
      )}
      <Tablo yukseklik="max-h-[50vh]">
        <thead>
          <tr><th></th><th>Tarih</th><th>Baş. Saat</th><th>Bit. Saat</th><th>Süre</th><th>Tip</th><th>Mazeret</th><th></th></tr>
        </thead>
        <tbody>
          {l.map((i) => (
            <tr key={i.id}>
              <td>{yaz && <input type="checkbox" name="id" value={i.id} className="accent-blue-600" />}</td>
              <td className="rakam">{tarihYaz(i.tarih)}</td>
              <td className="rakam">{i.bas !== null ? saatDk(i.bas) : ""}</td>
              <td className="rakam">{i.bit !== null ? saatDk(i.bit) : ""}</td>
              <td className="rakam">{saatDk(i.sure)}</td>
              <td>{i.ucretli ? "Ücretli" : "Ücretsiz"}</td>
              <td>{i.mazeret}</td>
              <td>{yaz && <Link className="text-xs text-blue-700 hover:underline" href={`/izinler/duzelt?id=${i.id}&donus=${encodeURIComponent(donus)}`}>Değiştir</Link>}</td>
            </tr>
          ))}
          {!l.length && <tr><td colSpan={8} className="text-center text-slate-500">Bu aralıkta izin yok.</td></tr>}
        </tbody>
      </Tablo>
      {yaz && (
        <div className="mt-2 flex gap-1.5">
          <BagButon tur="ana" href={`/izinler?personel=${p.id}`}>Yeni Ekle</BagButon>
          <OnayliButon tur="tehlike" soru="Seçili olan izni silmek istediğinizden emin misiniz ?">Seçilenleri Sil</OnayliButon>
        </div>
      )}
    </form>
  );
}

function EkkkSekmesi({ p, bas, son, donus, yaz }: { p: PersonelSatiri; bas: string; son: string; donus: string; yaz: boolean }) {
  const l = avanslar({ personelId: p.id, bas, son });
  return (
    <div>
      <form id="ekkk-kisi-sil" action={avansSilIslem}>
        <input type="hidden" name="donus" value={donus} />
      </form>
      <Tablo yukseklik="max-h-[50vh]">
        <thead>
          <tr><th></th><th>İşlem Tar.</th><th>Ver. Tar.</th><th>Türü</th><th className="text-right">Miktar</th><th></th></tr>
        </thead>
        <tbody>
          {l.map((a) => (
            <tr key={a.id}>
              <td>{yaz && <input type="checkbox" form="ekkk-kisi-sil" name="id" value={a.id} className="accent-blue-600" />}</td>
              <td className="rakam">{tarihYaz(a.islem_tarihi)}</td>
              <td className="rakam">{tarihYaz(a.verilis_tarihi)}</td>
              <td>{a.tur_ad}</td>
              <td className={`rakam text-right ${a.isaret === "-" ? "text-red-700" : "text-emerald-700"}`}>{a.isaret === "-" ? "-" : ""}{tlYaz(a.tutar)}</td>
              <td>{yaz && <Link className="text-xs text-blue-700 hover:underline" href={`/avanslar/duzelt?id=${a.id}&donus=${encodeURIComponent(donus)}`}>Değiştir</Link>}</td>
            </tr>
          ))}
          {!l.length && <tr><td colSpan={6} className="text-center text-slate-500">Bu aralıkta kayıt yok.</td></tr>}
        </tbody>
      </Tablo>
      {yaz && (
        <div className="mt-2 flex gap-1.5">
          <EkKazancEkleDugmesi
            personelId={p.id}
            kisi={`${kartGoster(p.kart_no)} ${p.ad} ${p.soyad ?? ""}`.trim()}
            turler={kazancKesintiTurleri().map((t) => ({ deger: t.kod, ad: `${t.ad} (${t.isaret})` }))}
            bugun={bugun()}
            donus={donus}
          />
          <OnayliButon tur="tehlike" form="ekkk-kisi-sil" soru="Seçili olan Ek Kazanç veya Kesintiyi silmek istediğinizden emin misiniz ?">Seçilenleri Sil</OnayliButon>
        </div>
      )}
    </div>
  );
}

function BilgiSekmesi({ p, bas, son, secim, href }: { p: PersonelSatiri; bas: string; son: string; secim: string; href: (e: Record<string, string>) => string }) {
  const alanlar = [...bordroAlanlari().values()];
  const gunler = (puantajSonuclari(bas, son, { idler: [p.id], calisma: "hepsi" })[0]?.gunler ?? []).filter((g) =>
    secim === "gelmedi" ? g.devamsizlik > 0 : secim === "gec" ? g.gec > 0 : secim === "erken" ? g.erken > 0 : secim === "geldi" ? g.okumalar.length > 0 : true,
  );
  return (
    <>
      <div className="mb-2 flex flex-wrap gap-1 text-sm">
        {[["tumu", "Tümü"], ["gelmedi", "İşe Gelmediği Günler"], ["gec", "Geç Kaldığı Günler"], ["erken", "Erken Çıktığı Günler"], ["geldi", "İşe Geldiği Günler"]].map(([a, b]) => (
          <Link key={a} className={`rounded-[4px] px-2.5 py-1 text-[13px] ${secim === a ? "bg-murekkep text-white" : "text-soluk hover:bg-slate-100 hover:text-murekkep"}`} href={href({ secim: a })}>{b}</Link>
        ))}
      </div>
      <Tablo yukseklik="max-h-[50vh]">
        <thead>
          <tr>
            <th>Tarih</th><th>Giriş</th><th>Çıkış</th>
            {alanlar.map((a) => <th key={a.kod} className="text-right">{a.kisaAd}</th>)}
            <th className="text-right">Geç</th><th className="text-right">Erken</th><th className="text-right">Eksik</th><th className="text-right">Devamsız</th><th>Durum</th>
          </tr>
        </thead>
        <tbody>
          {gunler.map((g) => (
            <tr key={g.tarih}>
              <td className="rakam whitespace-nowrap">{tarihYaz(g.tarih)} <span className="text-xs text-slate-500">{new Date(`${g.tarih}T12:00:00`).toLocaleDateString("tr-TR", { weekday: "short" })}</span></td>
              <td className="rakam">{g.giris !== null ? saatDk(g.giris) : ""}</td>
              <td className="rakam">{g.cikis !== null ? saatDk(g.cikis) : ""}</td>
              {alanlar.map((a) => <td key={a.kod} className="rakam text-right">{g.alanlar[a.kod] ? saatDk(g.alanlar[a.kod]) : ""}</td>)}
              <td className="rakam text-right">{g.gec ? saatDk(g.gec) : ""}</td>
              <td className="rakam text-right">{g.erken ? saatDk(g.erken) : ""}</td>
              <td className="rakam text-right">{g.eksik ? saatDk(g.eksik) : ""}</td>
              <td className="rakam text-right">{g.devamsizlik ? saatDk(g.devamsizlik) : ""}</td>
              <td className="text-xs">{g.durum}</td>
            </tr>
          ))}
          {!gunler.length && <tr><td colSpan={9 + alanlar.length} className="text-center text-slate-500">Puantaj hesaplanmamış. Puantaj ekranından hesaplayın.</td></tr>}
        </tbody>
      </Tablo>
    </>
  );
}

function OdemeSekmesi({ p, bas, son, donus, yaz }: { p: PersonelSatiri; bas: string; son: string; donus: string; yaz: boolean }) {
  const b = donemBordrosu(bas, son, { idler: [p.id], calisma: "hepsi" })[0];
  const o = odemeGetir(p.id, bas, son);
  if (!b) return <Bos>Bu dönemde kayıt yok.</Bos>;
  const u = b.ucret;
  const t = b.toplam;
  const kesintiler = (
    [
      ["Devamsızlık", t.devamsizGun, t.devamsizlik, u.kesintiler.devamsizlik],
      ["Geç kalma", t.gecGun, t.gec, u.kesintiler.gec],
      ["Erken çıkma", t.erkenGun, t.erken, u.kesintiler.erken],
      ["Eksik süre", t.eksikGun, t.eksik, u.kesintiler.eksik],
    ] as [string, number, number, number][]
  ).filter(([, , dk]) => dk > 0);
  const satir = (a: string, saat: string, tutar: number) => (
    <tr><td>{a}</td><td className="rakam text-right">{saat}</td><td className="rakam text-right">{tlYaz(tutar)}</td></tr>
  );
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Grup baslik="Toplamlar">
        <Tablo>
          <thead><tr><th>Kalem</th><th className="text-right">Saat / Gün</th><th className="text-right">Tutar (TL)</th></tr></thead>
          <tbody>
            {satir("Normal Çalışma Toplamı", `${saatDk(u.normalSaat)} · ${b.toplam.gunler[1] ?? 0} gün`, u.normalUcret)}
            {/* Kesintiler: süre × saat ücreti; Normal Çalışma süresinden zaten düşülmüştür (DigiAccess DEVU / GECU / ERU / EKU) */}
            {kesintiler.map(([ad, gun, dk, tutar]) => (
              <tr key={ad} className="text-soluk"><td>  ↳ {ad}{gun ? ` (${gun} gün)` : ""}</td><td className="rakam text-right">{saatDk(dk)}</td><td className="rakam text-right">{tlYaz(-tutar)}</td></tr>
            ))}
            {satir("Mesai", saatDk(u.mesaiSaat), u.mesaiUcret)}
            {satir("Ek Kazanç", "", u.ekKazanc)}
            {satir(b.bankaKesinti > 0 ? "Ek Kesinti (BANKA dahil)" : "Ek Kesinti", "", -u.ekKesinti)}
            {b.bankaKesinti > 0 && satir("  ↳ Bankaya yatan (mali müşavir, BANKA)", "", -b.bankaKesinti)}
            {satir("Yol Parası", "", u.yol)}
            {satir("Yemek Parası", "", u.yemek)}
            {satir("Ödenecek (Maaş)", "", u.maasHakedis)}
            {b.bankaOdenen > 0 && satir("Bankaya Yatan (mali müşavir)", "", b.bankaOdenen)}
            {satir(b.bankaOdenen > 0 ? "Elden Ödenen Maaş" : "Ödenen Maaş", "", u.maasOdenen - b.bankaOdenen)}
            {satir("Kalan Ödeme", "", u.maasKalan)}
            {satir("Ödenen Mesai", "", u.mesaiOdenen)}
            {satir("Kalan Mesai", "", u.mesaiKalan)}
            {satir("Devir", "", u.devir)}
            <tr className="font-semibold"><td>Ödenecek Net Tutar</td><td></td><td className="rakam text-right">{tlYaz(u.odenecek)}</td></tr>
          </tbody>
        </Tablo>
        <p className="mt-1 text-xs text-slate-500">Saat ücreti {tlYaz(u.saatUcreti)} TL, mesai saat ücreti {tlYaz(u.mesaiSaatUcreti)} TL.</p>
      </Grup>
      {yaz && (
        <Grup baslik="Maaş ve Mesai Ödemesi">
          <form action={odemeKaydetIslem} className="grid gap-2">
            <input type="hidden" name="personel_id" value={p.id} />
            <input type="hidden" name="bas" value={bas} />
            <input type="hidden" name="son" value={son} />
            <input type="hidden" name="donus" value={donus} />
            <div className="text-xs text-slate-600">Dönem: {tarihYaz(bas)} – {tarihYaz(son)}</div>
            <div className="grid grid-cols-2 gap-2">
              <Alan etiket="Maaş Hakedişi"><Girdi value={tlYaz(u.maasHakedis)} disabled /></Alan>
              <Alan etiket="Mesai Hakedişi"><Girdi value={tlYaz(u.mesaiUcret)} disabled /></Alan>
              <Alan etiket={b.bankaOdenen + b.bankaKesinti > 0 ? "Elden Maaş Ödemesi" : "Maaş Ödemesi"} ipucu={b.bankaOdenen + b.bankaKesinti > 0 ? `Bankaya yatan ${tlYaz(b.bankaOdenen + b.bankaKesinti)} TL ayrıca düşülür (Banka Maaşı Aktarımı)` : undefined}><Girdi name="maas_odenen" defaultValue={tlYaz(o?.maas_odenen)} inputMode="decimal" /></Alan>
              <Alan etiket="Mesai Ödemesi"><Girdi name="mesai_odenen" defaultValue={tlYaz(o?.mesai_odenen)} inputMode="decimal" /></Alan>
              <Alan etiket="Ödeme Tarihi"><Girdi type="date" name="maas_tarihi" defaultValue={o?.maas_tarihi ?? ""} /></Alan>
              <Alan etiket="Ödeme Tarihi"><Girdi type="date" name="mesai_tarihi" defaultValue={o?.mesai_tarihi ?? ""} /></Alan>
            </div>
            <div><Buton tur="ana">Kaydet</Buton></div>
          </form>
        </Grup>
      )}
    </div>
  );
}
