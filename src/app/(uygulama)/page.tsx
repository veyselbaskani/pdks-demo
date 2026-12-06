import Link from "next/link";
import { GunCizgisi, KategoriAciklamasi, SaatCetveli } from "@/components/GunCizgisi";
import { Mesajlar } from "@/components/Mesajlar";
import { BagButon, Bildirim, Buton, Etiket, Pencere } from "@/components/ui";
import { tanimsizKartlariEkleIslem } from "./personel/actions";
import { yetki, yetkiliMi } from "@/lib/auth";
import { ayarOku } from "@/lib/db";
import type { AramaParametreleri } from "@/lib/form";
import { bugun } from "@/lib/pdks/zaman";
import { sonAktarimlar } from "@/lib/veri/hareket";
import { adSoyad, kartGoster, tanimsizKartlar, type PersonelSatiri } from "@/lib/veri/personel";
import { puantajHesapla } from "@/lib/veri/puantaj";
import { bordroAlanlari, hesapAyarlari, puantajTablolari } from "@/lib/veri/tanimlar";
import type { GunSonucu } from "@/lib/pdks/hesap";
import { izinMi } from "@/lib/pdks/kategori";

type Satir = { p: PersonelSatiri; g: GunSonucu };

export default async function AnaPencere({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const t = bugun();
  const gun: Satir[] = puantajHesapla(t, t, { calisma: "aktif" }).map((x) => ({ p: x.personel, g: x.gunler[0] })).filter((x) => x.g);
  const tablolar = new Map(puantajTablolari().map((x) => [x.kod, x]));
  const alanlar = bordroAlanlari();
  const tolerans = hesapAyarlari().tekrarTolerans;
  const gelen = gun.filter((x) => x.g.okumalar.length);
  const tatilde = gun.filter((x) => !x.g.okumalar.length && (x.g.tatilTablo || izinMi(x.g.durum)));
  const okumaYok = gun.filter((x) => !x.g.okumalar.length && !tatilde.includes(x));
  const gec = gelen.filter((x) => x.g.gec > 0);
  const eksik = gelen.filter((x) => x.g.eksikOkuma);
  const son = sonAktarimlar(1)[0];
  const tanimsiz = tanimsizKartlar().filter((x) => x.son >= `${t.slice(0, 4)}-01-01`);
  const ajanSon = ayarOku("ajan_son_baglanti");

  const ozet = [
    `${gun.length} kişiden ${gelen.length} kişi geldi`,
    okumaYok.length ? `${okumaYok.length} kişinin okuması yok` : null,
    tatilde.length ? `${tatilde.length} kişi tatilde veya izinde` : null,
    gec.length ? `${gec.length} kişi geç kaldı` : null,
  ].filter(Boolean).join(", ");

  // Özet kutuları: tıklanınca gün çizgisi o gruba süzülür (?goster=), yeniden tıklanınca hepsi görünür
  const goster = typeof sp.goster === "string" ? sp.goster : undefined;
  const kutular: { anahtar: string; ad: string; sayi: number; renk: string; aciklama: string; satirlar: Satir[] }[] = [
    { anahtar: "gelen", ad: "Geldi", sayi: gelen.length, renk: "border-l-damga", aciklama: "okuması olan", satirlar: gelen },
    { anahtar: "yok", ad: "Okuması yok", sayi: okumaYok.length, renk: "border-l-k-devamsiz", aciklama: "tatil/izin değil, kart basmamış", satirlar: okumaYok },
    { anahtar: "gec", ad: "Geç kaldı", sayi: gec.length, renk: "border-l-k-m50", aciklama: "mesai başlangıcından sonra", satirlar: gec },
    { anahtar: "eksik", ad: "Eksik okuma", sayi: eksik.length, renk: "border-l-k-uyari", aciklama: "giriş veya çıkışı yok", satirlar: eksik },
    { anahtar: "tatil", ad: "Tatil / izin", sayi: tatilde.length, renk: "border-l-k-tatil", aciklama: "hafta tatili, genel tatil, izin", satirlar: tatilde },
  ];
  const secili = kutular.find((x) => x.anahtar === goster);
  const bolumler: { baslik: string; satirlar: Satir[] }[] = (
    secili
      ? [{ baslik: `${secili.ad} (${secili.sayi})`, satirlar: secili.satirlar }]
      : [
          { baslik: `Gelenler (${gelen.length})`, satirlar: gelen },
          { baslik: `Okuması olmayanlar (${okumaYok.length})`, satirlar: okumaYok },
          { baslik: `Tatilde veya izinde (${tatilde.length})`, satirlar: tatilde },
        ]
  ).filter((b) => b.satirlar.length);

  return (
    <Pencere
      baslik="Bugün"
      aciklama={
        <>
          {ozet}. Son aktarım {son ? `${son.zaman.slice(11, 16)} (${son.eklenen} yeni okuma)` : "yok"}
          {ajanSon ? "" : " · cihaz ajanı bağlı değil"}.
        </>
      }
      eylemler={
        <>
          {yetkiliMi(k, "gircik") && <BagButon href="/giris-cikis?pencere=ekle">Giriş çıkış ekle</BagButon>}
          {yetkiliMi(k, "sgba") && <BagButon tur="ana" href="/bilgi-aktar">Bilgileri Aktar</BagButon>}
        </>
      }
    >
      <Mesajlar sp={sp} />
      {tanimsiz.length > 0 && (
        <Bildirim tur="uyari">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span>
              {tanimsiz.length} kart tanımsız: {tanimsiz.slice(0, 8).map((x) => kartGoster(x.kart_no)).join(", ")}
              {tanimsiz.length > 8 ? " …" : ""}.
            </span>
            {yetkiliMi(k, "perbilgi") && (
              // Tek tıkla geçici adla ("KART 00109") personel açılır; adlar sonra kartta düzeltilir
              <form action={tanimsizKartlariEkleIslem}>
                {tanimsiz.map((x) => <input key={x.kart_no} type="hidden" name="kart" value={x.kart_no} />)}
                <Buton kucuk tur="ana">Personel olarak ekle</Buton>
              </form>
            )}
            <Link className="text-[13px] underline" href="/personel/duzenle?yeni=1">Elle ekle</Link>
          </div>
        </Bildirim>
      )}

      <nav aria-label="Bugünün özeti" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5 print:hidden">
        {kutular.map((x) => {
          const aktif = x.anahtar === goster;
          return (
            <Link
              key={x.anahtar}
              href={aktif ? "/" : `/?goster=${x.anahtar}`}
              aria-current={aktif ? "true" : undefined}
              title={aktif ? "Süzgeci kaldır" : `Yalnız "${x.ad}" olanları göster`}
              className={`group rounded-[6px] border border-l-4 bg-white px-3.5 py-2.5 transition-colors ${x.renk} ${aktif ? "border-damga/60 bg-damga-acik/60" : "border-cizgi hover:border-cizgi-koyu hover:bg-slate-50"}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-medium text-murekkep">{x.ad}</span>
                {aktif && <span className="text-[11px] text-damga">süzülüyor ×</span>}
              </div>
              <div className="rakam text-[26px] leading-tight font-semibold text-murekkep">{x.sayi}</div>
              <div className="truncate text-xs text-soluk">{x.aciklama}</div>
            </Link>
          );
        })}
      </nav>

      <section className="overflow-x-auto rounded-[6px] border border-cizgi bg-white">
        <div className="flex min-w-[860px] items-center justify-between gap-4 border-b border-cizgi px-4 py-2.5">
          <h2 className="font-dar text-[15px] font-semibold">
            Gün çizgisi{secili && <span className="font-normal text-soluk"> — yalnız {secili.ad.toLocaleLowerCase("tr-TR")} · <Link href="/" className="text-damga underline">tümünü göster</Link></span>}
          </h2>
          <KategoriAciklamasi kategoriler={["normal", "m50", "m100"]} />
        </div>
        <div className="grid min-w-[860px] grid-cols-[64px_minmax(150px,200px)_100px_70px_1fr] items-center gap-x-3 border-b border-cizgi bg-kagit px-4 py-1.5 text-xs font-medium text-soluk">
          <span>Kart No</span>
          <span>Ad Soyad</span>
          <span>Bölüm</span>
          <span>Durum</span>
          <SaatCetveli />
        </div>
        {bolumler.map((b) => (
          <div key={b.baslik} className="min-w-[860px]">
            <div className="border-b border-cizgi bg-slate-50/70 px-4 py-1.5 text-xs font-medium text-soluk">{b.baslik}</div>
            {b.satirlar.map(({ p, g }) => (
              <div key={p.id} className="grid grid-cols-[64px_minmax(150px,200px)_100px_70px_1fr] items-center gap-x-3 border-b border-cizgi px-4 py-0.5 text-[13px] last:border-b-0 hover:bg-damga-acik/30">
                <span className="rakam text-soluk">{kartGoster(p.kart_no)}</span>
                <Link className="truncate font-medium hover:text-damga" href={`/personel?id=${p.id}`}>{adSoyad(p)}</Link>
                <span className="truncate text-soluk">{p.bolum_ad}</span>
                <span>
                  {g.eksikOkuma ? <Etiket renk="kirmizi">Eksik</Etiket> : g.gec > 0 ? <Etiket renk="sari">Geç</Etiket> : g.okumalar.length ? <Etiket renk="mor">Geldi</Etiket> : null}
                </span>
                <GunCizgisi gun={g} tablo={g.mesaiTablo ? tablolar.get(g.mesaiTablo) : null} alanlar={alanlar} tolerans={tolerans} />
              </div>
            ))}
          </div>
        ))}
        {!gun.length && <div className="px-4 py-8 text-center text-sm text-soluk">Aktif personel yok.</div>}
        {gun.length > 0 && secili && !secili.satirlar.length && <div className="px-4 py-8 text-center text-sm text-soluk">Bugün &quot;{secili.ad}&quot; olan kimse yok.</div>}
      </section>

      {eksik.length > 0 && (
        <p className="text-[13px] text-soluk">
          Eksik okuması olanlar: {eksik.map((x) => adSoyad(x.p)).join(", ")}.{" "}
          <Link className="font-medium text-damga underline" href="/giris-cikis?basma=herhangi">Giriş çıkışları düzelt</Link>
        </p>
      )}
    </Pencere>
  );
}
