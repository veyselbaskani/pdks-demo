import { filtreOku, KartAraligi } from "@/components/Filtre";
import { Mesajlar } from "@/components/Mesajlar";
import { Alan, Buton, Girdi, Grup, Pencere, Secim, Tablo } from "@/components/ui";
import { yetkiGerekli, sayfaYetkisi } from "@/lib/auth";
import { kayitEkle } from "@/lib/db";
import { donusAdresi, islem, kurus, metin, param, zorunlu, type AramaParametreleri } from "@/lib/form";
import { ayinGunleri, buAy } from "@/lib/pdks/zaman";
import { avansEkle, tlOku, tlYaz } from "@/lib/veri/islemler";
import { kartGoster, personelListesi, type PersonelSatiri } from "@/lib/veri/personel";
import { kazancKesintiTurleri } from "@/lib/veri/tanimlar";

export const metadata = { title: "Asgari Geçim İndirimi Hesaplama" };

/** 193 s. GVK md. 32: bekâr/evli %50, çalışmayan eş %10, ilk iki çocuk %7,5, üçüncü %10, diğerleri %5 */
function agiOrani(p: PersonelSatiri): number {
  const medeni = String(p.medeni_hal ?? "").toLocaleLowerCase("tr");
  const es = String(p.es_durumu ?? "").toLocaleLowerCase("tr");
  const evli = medeni.startsWith("evli") || (!medeni && !!es);
  let o = 50;
  if (evli && es.includes("çalışmıyor")) o += 10;
  const c = Number(p.cocuk_sayisi ?? 0);
  for (let i = 1; i <= c; i++) o += i <= 2 ? 7.5 : i === 3 ? 10 : 5;
  return Math.min(o, 85);
}

function yuvarla(kurusTutar: number, adim: number, yon: string) {
  if (adim <= 1) return Math.round(kurusTutar);
  return (yon === "-" ? Math.floor(kurusTutar / adim) : Math.ceil(kurusTutar / adim)) * adim;
}

const agi = (p: PersonelSatiri, asgari: number, adim: number, yon: string) => yuvarla((asgari * agiOrani(p) * 15) / 10000, adim, yon);

async function aktar(fd: FormData) {
  "use server";
  const k = await yetkiGerekli("ekkk");
  await islem(metin(fd, "donus") ?? "/agi", () => {
    const tur = Number(metin(fd, "tur"));
    if (!tur) throw new Error("Ekleneceği alanı (kazanç türü) seçin.");
    const asgari = kurus(fd, "asgari");
    if (asgari <= 0) throw new Error("Brüt asgari ücreti girin.");
    const adim = kurus(fd, "adim") || 1;
    const yon = metin(fd, "yon") ?? "+";
    const islemTarihi = zorunlu(fd, "islem_tarihi", "İşlem tarihi");
    const l = personelListesi({ calisma: "aktif", kartBas: metin(fd, "kbas") ?? undefined, kartBit: metin(fd, "kbit") ?? undefined, bas: metin(fd, "bas") ?? undefined, son: metin(fd, "son") ?? undefined });
    let n = 0;
    for (const p of l) {
      const t = agi(p, asgari, adim, yon);
      if (t <= 0) continue;
      avansEkle(p.id, { islem_tarihi: islemTarihi, verilis_tarihi: metin(fd, "verilis_tarihi"), tur, tutar: t, aciklama: `AGİ %${agiOrani(p)}` });
      n++;
    }
    kayitEkle("AGİ aktarıldı", `${n} personel, ${islemTarihi}`, k.id, "personel");
    return `${n} personele asgari geçim indirimi aktarıldı.`;
  });
}

export default async function Agi({ searchParams }: { searchParams: AramaParametreleri }) {
  await sayfaYetkisi("ekkk");
  const sp = await searchParams;
  const g = ayinGunleri(buAy());
  const f = filtreOku(sp);
  const bas = param(sp, "bas") ?? g[0];
  const son = param(sp, "son") ?? g.at(-1)!;
  const asgariMetin = param(sp, "asgari") ?? "";
  // Süzgeçteki yazım okunamazsa sayfa çökmesin (kaydetme işlemi ayrıca denetler)
  const oku = (m: string) => {
    try {
      return tlOku(m);
    } catch {
      return 0;
    }
  };
  const asgari = oku(asgariMetin);
  const adimMetin = param(sp, "adim") ?? "0,01";
  const adim = oku(adimMetin) || 1;
  const yon = param(sp, "yon") ?? "+";
  const l = personelListesi({ calisma: "aktif", kartBas: f.kartBas, kartBit: f.kartBit, bas, son });
  const kazanclar = kazancKesintiTurleri().filter((t) => t.isaret === "+");
  return (
    <Pencere baslik="Asgari Geçim İndirimi Hesaplama">
      <Mesajlar sp={sp} />
      <form className="grid gap-3">
        <div className="grid gap-3 md:grid-cols-2">
          <Grup baslik="Aktarılacak Dönem Tarihleri">
            <div className="flex flex-wrap gap-2">
              <Alan etiket="Başlangıç Tarihi"><Girdi type="date" name="bas" defaultValue={bas} /></Alan>
              <Alan etiket="Bitiş Tarihi"><Girdi type="date" name="son" defaultValue={son} /></Alan>
            </div>
          </Grup>
          <Grup baslik="Kart Aralığı"><KartAraligi f={f} /></Grup>
          <Grup baslik="Ücret Bilgileri">
            <div className="flex flex-wrap gap-2">
              <Alan etiket="Brüt Asgari Ücret"><Girdi name="asgari" defaultValue={asgariMetin} inputMode="decimal" className="rakam w-32" /></Alan>
              <Alan etiket="Ücret Yuvarlaması"><Girdi name="adim" defaultValue={adimMetin} inputMode="decimal" className="rakam w-20" /></Alan>
              <Alan etiket="Yön"><Secim name="yon" defaultValue={yon} secenekler={[{ deger: "+", ad: "+" }, { deger: "-", ad: "-" }]} /></Alan>
            </div>
          </Grup>
        </div>
        <div><Buton>Filitre</Buton></div>
      </form>
      <Tablo yukseklik="max-h-[40vh]" className="mt-3">
        <thead>
          <tr><th>Kart No</th><th>Adı Soyadı</th><th>Medeni Hal</th><th>Eş Durumu</th><th className="text-right">Çocuk</th><th className="text-right">Oran %</th><th className="text-right">AGİ</th></tr>
        </thead>
        <tbody>
          {l.map((p) => (
            <tr key={p.id}>
              <td className="rakam">{kartGoster(p.kart_no)}</td>
              <td>{p.ad} {p.soyad}</td>
              <td>{p.medeni_hal}</td>
              <td>{p.es_durumu}</td>
              <td className="rakam text-right">{p.cocuk_sayisi ?? 0}</td>
              <td className="rakam text-right">{agiOrani(p)}</td>
              <td className="rakam text-right">{asgari ? tlYaz(agi(p, asgari, adim, yon)) : ""}</td>
            </tr>
          ))}
        </tbody>
      </Tablo>
      <form action={aktar} className="mt-3">
        <input type="hidden" name="donus" value={donusAdresi("/agi", sp)} />
        {["bas", "son", "kbas", "kbit", "asgari", "adim", "yon"].map((a) => param(sp, a) && <input key={a} type="hidden" name={a} value={param(sp, a)} />)}
        <div className="grid gap-3 md:grid-cols-2">
          <Grup baslik="İşlem Tarihleri">
            <div className="flex flex-wrap gap-2">
              <Alan etiket="İşlem Tarihi"><Girdi type="date" name="islem_tarihi" defaultValue={son} required /></Alan>
              <Alan etiket="Veriliş Tarihi"><Girdi type="date" name="verilis_tarihi" defaultValue={son} /></Alan>
            </div>
          </Grup>
          <Grup baslik="Ekleneceği Alan">
            <Alan etiket="Ekleneceği Alan"><Secim name="tur" required bos="" secenekler={kazanclar.map((t) => ({ deger: t.kod, ad: t.ad }))} /></Alan>
          </Grup>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Buton tur="ana" disabled={!asgari}>Aktar</Buton>
          {!asgari && <span className="text-xs text-slate-500">Önce brüt asgari ücreti girip Filitre&apos;ye basın.</span>}
        </div>
      </form>
    </Pencere>
  );
}
