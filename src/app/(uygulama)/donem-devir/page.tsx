import { filtreOku, KartAraligi } from "@/components/Filtre";
import { OnayliButon } from "@/components/OnayliButon";
import { Mesajlar } from "@/components/Mesajlar";
import { Alan, Buton, Girdi, Grup, Pencere, Secim, Tablo } from "@/components/ui";
import { yetki, yetkiGerekli } from "@/lib/auth";
import { kayitEkle } from "@/lib/db";
import { islem, metin, param, zorunlu, type AramaParametreleri } from "@/lib/form";
import { ayAdi, ayEkle, ayinGunleri, buAy, tarihYaz } from "@/lib/pdks/zaman";
import { odemeKaydet, tlYaz } from "@/lib/veri/islemler";
import { ayKilitAc, ayKilitle, kilitliAylar } from "@/lib/veri/kilit";
import { kartGoster } from "@/lib/veri/personel";
import { donemBordrosu, hesaplanmamisVarMi } from "@/lib/veri/puantaj";

export const metadata = { title: "Dönem Devir İşlemi" };

const SECENEKLER = [
  { deger: "normal", ad: "Normal Çalışma Kalan" },
  { deger: "mesai", ad: "Fazla Mesai Kalan" },
  { deger: "toplam", ad: "Toplam Kalan" },
];

async function devret(fd: FormData) {
  "use server";
  const k = await yetkiGerekli("bordro");
  const bas = zorunlu(fd, "bas", "Dönem başlangıcı");
  const son = zorunlu(fd, "son", "Dönem bitişi");
  await islem(`/donem-devir?bas=${bas}&son=${son}`, () => {
    const hb = zorunlu(fd, "hbas", "Devredilecek dönem başlangıcı");
    const hs = zorunlu(fd, "hson", "Devredilecek dönem bitişi");
    if (hb <= son) throw new Error("Devredilecek dönem, devir bilgilerinin alındığı dönemden sonra olmalı.");
    const s = metin(fd, "secenek") ?? "toplam";
    let n = 0;
    for (const b of donemBordrosu(bas, son, { kartBas: metin(fd, "kbas") ?? undefined, kartBit: metin(fd, "kbit") ?? undefined })) {
      const kalan = s === "normal" ? b.ucret.maasKalan : s === "mesai" ? b.ucret.mesaiKalan : b.ucret.maasKalan + b.ucret.mesaiKalan;
      odemeKaydet(b.personel.id, hb, hs, { devir: kalan });
      if (kalan) n++;
    }
    kayitEkle("Dönem devri", `${bas}–${son} → ${hb}–${hs} (${s})`, k.id, "bordro");
    return `${n} personelin kalanı ${tarihYaz(hb)}–${tarihYaz(hs)} dönemine devredildi.`;
  });
}

async function kilit(fd: FormData) {
  "use server";
  const k = await yetkiGerekli("puantaj");
  await islem("/donem-devir", () => {
    const ay = zorunlu(fd, "ay", "Dönem");
    if (metin(fd, "islem") === "ac") {
      if (k.rol !== "yonetici") throw new Error("Kapatılmış dönemi yalnızca yönetici açabilir.");
      ayKilitAc(ay);
      kayitEkle("Dönem açıldı", ay, k.id, "puantaj");
      return `${ayAdi(ay)} dönemi yeniden açıldı.`;
    }
    if (hesaplanmamisVarMi(`${ay}-01`, ayinGunleri(ay).at(-1)!) && !metin(fd, "yine")) {
      throw new Error(`${ayAdi(ay)} döneminde hesaplanmamış günler var. Önce puantajı hesaplayın ya da "Yine de kapat" işaretleyin.`);
    }
    ayKilitle(ay, k.id);
    kayitEkle("Dönem kapatıldı", ay, k.id, "puantaj");
    return `${ayAdi(ay)} dönemi kapatıldı; bu ayın kayıtları artık değiştirilemez.`;
  });
}

export default async function DonemDevir({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const onceki = ayinGunleri(ayEkle(buAy(), -1));
  const bu = ayinGunleri(buAy());
  const bas = param(sp, "bas") ?? onceki[0];
  const son = param(sp, "son") ?? onceki.at(-1)!;
  const f = filtreOku(sp);
  const goster = !!param(sp, "bas");
  const l = goster ? donemBordrosu(bas, son, { kartBas: f.kartBas, kartBit: f.kartBit }) : [];
  const kilitli = kilitliAylar();
  return (
    <Pencere baslik="Dönem Devir İşlemi" genis>
      <Mesajlar sp={sp} />
      <form className="mb-3">
        <Grup baslik="Devir Bilgilerinin Alınacağı Dönem">
          <div className="flex flex-wrap items-end gap-2">
            <Alan etiket="Dönem Başlangıcı"><Girdi type="date" name="bas" defaultValue={bas} required /></Alan>
            <Alan etiket="Dönem Bitişi"><Girdi type="date" name="son" defaultValue={son} required /></Alan>
            <KartAraligi f={f} />
            <Buton>Göster</Buton>
          </div>
        </Grup>
      </form>
      {goster && (
        <>
          <Tablo yukseklik="max-h-[45vh]">
            <thead>
              <tr>
                <th>Kart No</th><th>Adı</th><th>Soyadı</th>
                <th className="text-right">N. Çalışma</th><th className="text-right">N.Ç. Ödenen</th><th className="text-right">N.Ç. Kalan</th>
                <th className="text-right">Fazla Mesai</th><th className="text-right">F.M. Ödenen</th><th className="text-right">F.M. Kalan</th><th className="text-right">Toplam Kalan</th>
              </tr>
            </thead>
            <tbody>
              {l.map((b) => (
                <tr key={b.personel.id}>
                  <td className="rakam">{kartGoster(b.personel.kart_no)}</td>
                  <td>{b.personel.ad}</td>
                  <td>{b.personel.soyad}</td>
                  <td className="rakam text-right">{tlYaz(b.ucret.maasHakedis)}</td>
                  <td className="rakam text-right">{tlYaz(b.ucret.maasOdenen)}</td>
                  <td className="rakam text-right">{tlYaz(b.ucret.maasKalan)}</td>
                  <td className="rakam text-right">{tlYaz(b.ucret.mesaiUcret)}</td>
                  <td className="rakam text-right">{tlYaz(b.ucret.mesaiOdenen)}</td>
                  <td className="rakam text-right">{tlYaz(b.ucret.mesaiKalan)}</td>
                  <td className="rakam text-right font-medium">{tlYaz(b.ucret.maasKalan + b.ucret.mesaiKalan)}</td>
                </tr>
              ))}
              {!l.length && <tr><td colSpan={10} className="text-center text-slate-500">Bu dönemde personel yok.</td></tr>}
            </tbody>
          </Tablo>
          <form action={devret} className="mt-3">
            <input type="hidden" name="bas" value={bas} />
            <input type="hidden" name="son" value={son} />
            {f.kartBas && <input type="hidden" name="kbas" value={f.kartBas} />}
            {f.kartBit && <input type="hidden" name="kbit" value={f.kartBit} />}
            <Grup baslik="Devredilecek Dönem">
              <div className="flex flex-wrap items-end gap-2">
                <Alan etiket="Dönem Başlangıcı"><Girdi type="date" name="hbas" defaultValue={bu[0]} required /></Alan>
                <Alan etiket="Dönem Bitişi"><Girdi type="date" name="hson" defaultValue={bu.at(-1)} required /></Alan>
                <Alan etiket="Aktarılacak Alan"><Secim name="secenek" defaultValue="toplam" secenekler={SECENEKLER} /></Alan>
                <OnayliButon tur="ana" soru="Listelenen personelin kalanları seçilen döneme devredilecek. Devam edilsin mi?">Devret</OnayliButon>
              </div>
              <p className="mt-2 text-xs text-slate-500">Kalan tutar devredilecek dönemin bordrosunda &quot;Devir&quot; olarak ödenecek tutara eklenir.</p>
            </Grup>
          </form>
        </>
      )}

      <Grup baslik="Dönemi Kapat (kayıtları kilitle)" className="mt-4">
        <form action={kilit} className="flex flex-wrap items-end gap-2">
          <Alan etiket="Dönem (ay)"><Girdi type="month" name="ay" defaultValue={ayEkle(buAy(), -1)} required /></Alan>
          <label className="flex items-center gap-1 pb-1.5 text-sm"><input type="checkbox" name="yine" className="accent-blue-600" /> Yine de kapat</label>
          <OnayliButon name="islem" value="kapat" soru="Seçilen ayın bütün kayıtları kilitlenecek; kapalı dönemde giriş-çıkış, izin, ek kazanç/kesinti değiştirilemez. Dönem kapatılsın mı?">Dönemi Kapat</OnayliButon>
        </form>
        {!!kilitli.length && (
          <div className="mt-2 flex flex-wrap gap-2 text-sm">
            {kilitli.map((x) => (
              <form key={x.ay} action={kilit} className="flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2 py-0.5">
                <input type="hidden" name="ay" value={x.ay} />
                <span>{ayAdi(x.ay)}</span>
                {k.rol === "yonetici" && <button name="islem" value="ac" className="text-xs text-blue-700 hover:underline">aç</button>}
              </form>
            ))}
          </div>
        )}
      </Grup>
    </Pencere>
  );
}
