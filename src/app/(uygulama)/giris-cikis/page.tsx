import Link from "next/link";
import { CalismaDurumu, filtreOku, KartAraligi, OrganizasyonFiltresi } from "@/components/Filtre";
import { GirisCikisIzgara, type EklePersoneli, type GcSatiri } from "@/components/GirisCikisIzgara";
import { Mesajlar } from "@/components/Mesajlar";
import { RaporBasligi } from "@/components/RaporTablosu";
import { SekmeliKutu } from "@/components/SekmeliKutu";
import { Alan, Buton, Durum, Girdi, Pencere, Secim } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { ayEkle, ayinGunleri, buAy, bugun, gunEkle, tarihYaz } from "@/lib/pdks/zaman";
import { girisCikisFiltrele, girisCikislar } from "@/lib/veri/girisCikis";
import { kartGoster, personelListesi } from "@/lib/veri/personel";
import { calismaGruplari, firmaAdi, firmalar, tanimlar } from "@/lib/veri/tanimlar";

export const metadata = { title: "Giriş ve Çıkışlar" };

export default async function GirisCikislar({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const f = filtreOku(sp);
  const bas = param(sp, "bas") ?? gunEkle(bugun(), -6);
  const son = param(sp, "son") ?? bugun();
  const ad = param(sp, "ad");
  const liste = girisCikisFiltrele(girisCikislar(bas, son, { ...f, calisma: f.calisma ?? "hepsi", ara: ad }), sp);
  const yaz = yetkiliMi(k, "gircik");
  const sorgu = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && !["mesaj", "hata", "pencere"].includes(e[0])));
  const donus = `/giris-cikis?${sorgu}`;

  const satirlar: GcSatiri[] = liste.map((c, i) => ({
    anahtar: `${c.personel.kart_no}|${c.giris ?? ""}|${c.cikis ?? ""}|${i}`,
    kart: c.personel.kart_no,
    kartGoster: kartGoster(c.personel.kart_no),
    ad: c.personel.ad,
    soyad: c.personel.soyad,
    giris: c.giris,
    girisTur: c.girisTur,
    cikis: c.cikis,
    cikisTur: c.cikisTur,
    gun: c.tarih,
    grup: c.personel.grup_ad,
    bolum: c.personel.bolum_ad,
  }));
  const personeller: EklePersoneli[] = yaz
    ? personelListesi({ calisma: "aktif" }).map((p) => ({
        id: p.id,
        kart: kartGoster(p.kart_no),
        ad: `${p.ad} ${p.soyad}`.trim(),
        org: { grup: p.grup, bolum: p.bolum as number | null, servis: p.servis as number | null, durum: p.durum as number | null, gorev: p.gorev as number | null, firma: p.firma as number | null },
      }))
    : [];
  const sec = (t: "bolum" | "servis" | "durum" | "gorev") => tanimlar(t).map((x) => ({ deger: x.kod, ad: x.ad }));
  const secenekler = {
    grup: calismaGruplari().map((g) => ({ deger: g.kod, ad: g.ad })),
    bolum: sec("bolum"),
    servis: sec("servis"),
    durum: sec("durum"),
    gorev: sec("gorev"),
    firma: firmalar().map((x) => ({ deger: x.kod, ad: x.ad })),
  };

  // Hızlı tarih aralıkları: diğer süzgeçler korunur, yalnız tarih değişir
  const ay = buAy();
  const aralik = (b: string, s2: string) => {
    const q = new URLSearchParams(sorgu);
    q.set("bas", b);
    q.set("son", s2);
    return `/giris-cikis?${q}`;
  };
  const hizli = [
    ["Bugün", bugun(), bugun()],
    ["Dün", gunEkle(bugun(), -1), gunEkle(bugun(), -1)],
    ["Son 7 gün", gunEkle(bugun(), -6), bugun()],
    ["Bu ay", `${ay}-01`, ayinGunleri(ay).at(-1)!],
    ["Geçen ay", `${ayEkle(ay, -1)}-01`, ayinGunleri(ayEkle(ay, -1)).at(-1)!],
  ] as const;

  return (
    <Pencere genis baslik="Giriş ve Çıkışlar" aciklama="Satırı seçip çift tıklayın ya da sağ tıklayın: değiştir, sil, yeni ekle.">
      <Mesajlar sp={sp} />
      <form>
        <SekmeliKutu
          katlanir="giris-cikis"
          ust={
            <span className="flex flex-wrap gap-1" aria-label="Hızlı tarih aralığı">
              {hizli.map(([a, b, s2]) => (
                <Link
                  key={a}
                  href={aralik(b, s2)}
                  aria-current={b === bas && s2 === son ? "true" : undefined}
                  className="rounded-[4px] border border-cizgi bg-white px-2 py-1 text-xs text-murekkep hover:border-damga/50 hover:text-damga aria-[current]:border-damga/40 aria-[current]:bg-damga-acik aria-[current]:text-damga"
                >
                  {a}
                </Link>
              ))}
            </span>
          }
          sag={<Buton tur="ana">Göster</Buton>}
          sekmeler={[
            {
              ad: "Giriş Çıkış Parametreleri",
              icerik: (
                <div className="flex flex-wrap items-end gap-3">
                  <KartAraligi f={f} />
                  <Alan etiket="Adı"><Girdi name="ad" defaultValue={ad} className="w-40" /></Alan>
                  <Alan etiket="Kart Basma">
                    <Secim
                      name="basma"
                      defaultValue={param(sp, "basma") ?? "tumu"}
                      secenekler={[
                        { deger: "tumu", ad: "Tümü" },
                        { deger: "giris", ad: "Girişte Kart Basmayanlar" },
                        { deger: "cikis", ad: "Çıkışta Kart Basmayanlar" },
                        { deger: "herhangi", ad: "Girişte veya Çıkışta Kart Basmayanlar" },
                      ]}
                    />
                  </Alan>
                  <Alan etiket="Tarih Başlangıç"><Girdi type="date" name="bas" defaultValue={bas} /></Alan>
                  <Alan etiket="Tarih Bitiş"><Girdi type="date" name="son" defaultValue={son} /></Alan>
                  <Alan etiket="Giriş Saati">
                    <div className="flex gap-1">
                      <Girdi name="gsaat" defaultValue={param(sp, "gsaat")} placeholder="SS:DD" className="w-20" />
                      <Secim name="gyon" defaultValue={param(sp, "gyon") ?? "sonra"} className="w-24" secenekler={[{ deger: "sonra", ad: "Sonra" }, { deger: "once", ad: "Önce" }]} />
                    </div>
                  </Alan>
                  <Alan etiket="Çıkış Saati">
                    <div className="flex gap-1">
                      <Girdi name="csaat" defaultValue={param(sp, "csaat")} placeholder="SS:DD" className="w-20" />
                      <Secim name="cyon" defaultValue={param(sp, "cyon") ?? "once"} className="w-24" secenekler={[{ deger: "once", ad: "Önce" }, { deger: "sonra", ad: "Sonra" }]} />
                    </div>
                  </Alan>
                </div>
              ),
            },
            {
              ad: "Filitreleme",
              icerik: (
                <div className="space-y-3">
                  <OrganizasyonFiltresi f={f} />
                  <CalismaDurumu f={{ ...f, calisma: f.calisma ?? "hepsi" }} />
                </div>
              ),
            },
            {
              ad: "Sıralama",
              icerik: (
                <Alan etiket="Sıralama" className="max-w-xs">
                  <Secim
                    name="gcsira"
                    defaultValue={param(sp, "gcsira") ?? "tarih"}
                    secenekler={[
                      { deger: "tarih", ad: "Tarih, Saat, Kart No" },
                      { deger: "kart", ad: "Kart No, Tarih, Saat" },
                      { deger: "ad", ad: "Ad Soyad, Tarih, Saat" },
                      { deger: "bolum", ad: "Bölüm, Tarih, Saat" },
                    ]}
                  />
                </Alan>
              ),
            },
          ]}
        />
      </form>

      <div className="hidden print:block">
        <RaporBasligi baslik="Giriş ve Çıkışlar" altBaslik={`${tarihYaz(bas)} – ${tarihYaz(son)}`} firma={firmaAdi()} />
      </div>
      <GirisCikisIzgara
        satirlar={satirlar}
        yaz={yaz}
        donus={donus}
        excelHref={`/api/excel?rapor=giris-cikis&${sorgu}`}
        personeller={personeller}
        secenekler={secenekler}
        ilkPencere={param(sp, "pencere") === "ekle" && yaz ? "ekle" : undefined}
      />
      <Durum>
        <span>Listelenen kayıt sayısı: {liste.length}</span>
        <span>{tarihYaz(bas)} – {tarihYaz(son)}</span>
        <span>Saatin yanındaki E: elle girilmiş kayıt</span>
      </Durum>
    </Pencere>
  );
}
