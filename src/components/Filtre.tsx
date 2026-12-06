import { Alan, Girdi, Radyo, Secim } from "./ui";
import type { PersonelFiltresi } from "@/lib/veri/personel";
import { calismaGruplari, firmalar, tanimlar } from "@/lib/veri/tanimlar";

type Sp = Record<string, string | string[] | undefined>;

const tek = (sp: Sp, k: string) => {
  const v = sp[k];
  return (Array.isArray(v) ? v[0] : v) || undefined;
};
const sayi = (sp: Sp, k: string) => Number(tek(sp, k)) || undefined;

/** Adres çubuğundaki filtre parametrelerini okur */
export function filtreOku(sp: Sp): PersonelFiltresi {
  return {
    grup: sayi(sp, "grup"),
    bolum: sayi(sp, "bolum"),
    servis: sayi(sp, "servis"),
    durum: sayi(sp, "durum"),
    gorev: sayi(sp, "gorev"),
    firma: sayi(sp, "firma"),
    kartBas: tek(sp, "kbas"),
    kartBit: tek(sp, "kbit"),
    // Boşsa ekran kendi varsayılanını kullanır (giriş-çıkış, puantaj, bordro: tümü; giriş formları: aktif)
    calisma: tek(sp, "calisma") as PersonelFiltresi["calisma"],
    ara: tek(sp, "ara"),
    siralama: tek(sp, "sira") as PersonelFiltresi["siralama"],
  };
}

/** Grup / Bölüm / Servis / Durum / Görev / Firma seçimleri (DigiAccess "Filitreler" sekmesi) */
export function OrganizasyonFiltresi({ f, onEk = "" }: { f: PersonelFiltresi; onEk?: string }) {
  const sec = (t: "bolum" | "servis" | "durum" | "gorev") => tanimlar(t).map((x) => ({ deger: x.kod, ad: x.ad }));
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
      <Alan etiket="Grup">
        <Secim name={`${onEk}grup`} defaultValue={f.grup ?? ""} bos="Tümü" secenekler={calismaGruplari().map((g) => ({ deger: g.kod, ad: g.ad }))} />
      </Alan>
      <Alan etiket="Bölüm"><Secim name={`${onEk}bolum`} defaultValue={f.bolum ?? ""} bos="Tümü" secenekler={sec("bolum")} /></Alan>
      <Alan etiket="Servis"><Secim name={`${onEk}servis`} defaultValue={f.servis ?? ""} bos="Tümü" secenekler={sec("servis")} /></Alan>
      <Alan etiket="Durum"><Secim name={`${onEk}durum`} defaultValue={f.durum ?? ""} bos="Tümü" secenekler={sec("durum")} /></Alan>
      <Alan etiket="Görev"><Secim name={`${onEk}gorev`} defaultValue={f.gorev ?? ""} bos="Tümü" secenekler={sec("gorev")} /></Alan>
      <Alan etiket="Firma">
        <Secim name={`${onEk}firma`} defaultValue={f.firma ?? ""} bos="Tümü" secenekler={firmalar().map((x) => ({ deger: x.kod, ad: x.ad }))} />
      </Alan>
    </div>
  );
}

export function KartAraligi({ f }: { f: PersonelFiltresi }) {
  return (
    <div className="flex gap-2">
      <Alan etiket="Kart No Başlangıç"><Girdi name="kbas" defaultValue={f.kartBas} className="w-24" inputMode="numeric" /></Alan>
      <Alan etiket="Kart No Bitiş"><Girdi name="kbit" defaultValue={f.kartBit} className="w-24" inputMode="numeric" /></Alan>
    </div>
  );
}

export function CalismaDurumu({ f }: { f: PersonelFiltresi }) {
  return (
    <div className="flex flex-wrap items-end gap-3 pb-1">
      <Radyo name="calisma" value="hepsi" defaultChecked={f.calisma === "hepsi"} etiket="Tümü" />
      <Radyo name="calisma" value="aktif" defaultChecked={(f.calisma ?? "aktif") === "aktif"} etiket="Aktif Çalışanlar" />
      <Radyo name="calisma" value="ayrilan" defaultChecked={f.calisma === "ayrilan"} etiket="İşten Ayrılanlar" />
    </div>
  );
}

export function Siralama({ f, secenekler }: { f: PersonelFiltresi; secenekler?: { deger: string; ad: string }[] }) {
  return (
    <Alan etiket="Sıralama Şekli">
      <Secim
        name="sira"
        defaultValue={f.siralama ?? "kart"}
        secenekler={secenekler ?? [{ deger: "kart", ad: "Kart No" }, { deger: "ad", ad: "Ad - Soyad" }, { deger: "soyad", ad: "Soyad - Ad" }, { deger: "ise_giris", ad: "İşe Giriş Tarihi" }, { deger: "sicil", ad: "Sicil No" }]}
      />
    </Alan>
  );
}

/** Filtre parametrelerini adres çubuğunda korumak için gizli alanlar */
export function filtreSorgusu(f: PersonelFiltresi): Record<string, string> {
  const o: Record<string, string> = {};
  for (const [k, v] of Object.entries({ grup: f.grup, bolum: f.bolum, servis: f.servis, durum: f.durum, gorev: f.gorev, firma: f.firma, kbas: f.kartBas, kbit: f.kartBit, calisma: f.calisma, sira: f.siralama })) {
    if (v !== undefined && v !== "") o[k] = String(v);
  }
  return o;
}
