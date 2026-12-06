import Link from "next/link";
import { OnayliButon } from "@/components/OnayliButon";
import { Mesajlar } from "@/components/Mesajlar";
import { OtomatikYenile } from "@/components/OtomatikYenile";
import { Alan, BagButon, Bildirim, Buton, Etiket, Girdi, Grup, Onay, Pencere, Secim, Sekmeler, Tablo } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { ayarOku } from "@/lib/db";
import { param, type AramaParametreleri } from "@/lib/form";
import { tarihYaz } from "@/lib/pdks/zaman";
import { BAGLANTI_TIPLERI, bekleyenKomutVar, cihazlar, GC_DURUMLARI, KOMUTLAR, komutlar, type AjanKomutu } from "@/lib/veri/cihaz";
import { sonAktarimlar } from "@/lib/veri/hareket";
import { kartGoster, personelKartla } from "@/lib/veri/personel";
import { aktarimAyarIslem, cihazIslem, dosyaAktarIslem, komutIslem } from "./actions";

export const metadata = { title: "Bilgi Aktar" };

const zamanYaz = (z: string | null) => (z ? `${tarihYaz(z.slice(0, 10))} ${z.slice(11, 16)}` : "");

function ajanDurumu() {
  const s = ayarOku("ajan_son_baglanti");
  const once = s ? (Date.now() - Date.parse(s)) / 1000 : Infinity;
  return { s, cevrimici: once < 120 };
}

export default async function BilgiAktar({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const sekme = param(sp, "sekme") ?? "aktar";
  const yaz = yetkiliMi(k, "sgba");
  const cl = cihazlar();
  const kl = komutlar(25);
  const ajan = ajanDurumu();
  const bekleyen = bekleyenKomutVar();

  return (
    <Pencere baslik="Bilgi Aktar">
      <OtomatikYenile aktif={bekleyen} />
      <Mesajlar sp={sp} />
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <span>İş yerindeki cihaz ajanı:</span>
        {ajan.cevrimici ? <Etiket renk="yesil">Bağlı</Etiket> : <Etiket renk="kirmizi">Bağlı değil</Etiket>}
        <span className="text-xs text-slate-500">Son bağlantı: {ajan.s ? zamanYaz(new Date(ajan.s).toLocaleString("sv-SE")) : "hiç"}</span>
        {!ajan.cevrimici && <Link className="text-xs text-blue-700 underline" href="/bilgi-aktar?sekme=ayar">Ajan kurulumu</Link>}
      </div>
      <Sekmeler
        aktif={sekme}
        sekmeler={[
          { anahtar: "aktar", ad: "Hareketleri Aktar", href: "/bilgi-aktar" },
          { anahtar: "cihaz", ad: "Cihaz Ayarları", href: "/bilgi-aktar?sekme=cihaz" },
          { anahtar: "dosya", ad: "Dosyadan Aktar", href: "/bilgi-aktar?sekme=dosya" },
          { anahtar: "ayar", ad: "Ayarlar", href: "/bilgi-aktar?sekme=ayar" },
        ]}
      />

      {sekme === "aktar" && (
        <form action={komutIslem} className="grid grid-cols-[minmax(0,1fr)] gap-3">
          <input type="hidden" name="komut" value="aktar" />
          <input type="hidden" name="sekme" value="aktar" />
          <Tablo>
            <thead>
              <tr><th>Seç</th><th>Cihaz Adı</th><th>Transfer Durumu</th><th>Son Aktarım</th><th>Açıklama</th></tr>
            </thead>
            <tbody>
              {cl.map((c) => {
                const son = kl.find((x) => x.cihaz_no === c.no && x.komut === "aktar");
                return (
                  <tr key={c.no}>
                    <td><input type="checkbox" name="cihaz" value={c.no} defaultChecked aria-label={`Seç: ${c.ad}`} className="h-4 w-4 accent-blue-600" /></td>
                    <td>{c.ad}</td>
                    <td>{son ? <KomutDurumu k={son} /> : ""}</td>
                    <td className="rakam">{zamanYaz(c.son_aktarim)}</td>
                    <td className="max-w-[420px] truncate" title={son?.sonuc ?? ""}>{son?.durum === "tamam" ? ozet(son) : (son?.sonuc ?? c.aciklama)}</td>
                  </tr>
                );
              })}
              {!cl.length && <tr><td colSpan={5} className="text-center text-slate-500">Cihaz tanımlı değil. Cihaz Ayarları sekmesinden ekleyin.</td></tr>}
            </tbody>
          </Tablo>
          {yaz && (
            <div className="flex flex-wrap items-center gap-3">
              <Buton tur="ana" disabled={!cl.length}>Bilgileri Aktar</Buton>
              <Onay name="sil" defaultChecked={ayarOku("aktarimdan_sonra_sil") === "1"} etiket="Aktarımdan sonra cihazdaki kayıtlar silinsin" />
            </div>
          )}
          <SonAktarimlar />
        </form>
      )}

      {sekme === "cihaz" && <CihazAyarlari yaz={yaz} sp={sp} />}

      {sekme === "dosya" && (
        <div className="grid gap-3">
          <form action={dosyaAktarIslem}>
            <Grup baslik="Terminalden Gelen Bilgileri Aktar">
              <p className="text-sm">Bilgi Aktar&apos;ın yazdığı hareket dosyalarını (Hareketler.txt, Backup klasöründeki günlük dosyalar) seçin. Aynı okuma iki kez kaydedilmez.</p>
              <input type="file" name="dosya" multiple accept=".txt,.tnf,.err,text/plain" required aria-label="Aktarılacak hareket dosyaları" className="mt-2 block text-sm file:mr-3 file:h-[34px] file:cursor-pointer file:rounded-[4px] file:border file:border-cizgi file:bg-white file:px-3.5 file:text-sm file:font-medium file:text-murekkep hover:file:bg-slate-50" />
              {yaz && <div className="mt-3"><Buton tur="ana">Aktar</Buton></div>}
            </Grup>
          </form>
          <AktarimDetayi id={Number(param(sp, "aktarim")) || undefined} />
          <SonAktarimlar />
        </div>
      )}

      {sekme === "ayar" && (
        <div className="grid gap-3 lg:grid-cols-2">
          <form action={aktarimAyarIslem}>
            <Grup baslik="Aktarım Ayarları">
              <div className="grid gap-2">
                <Onay name="sil" defaultChecked={ayarOku("aktarimdan_sonra_sil") === "1"} etiket="Aktarımdan sonra cihazdaki kayıtlar silinsin" />
                <Alan etiket="Otomatik aktarım aralığı (dakika, 0 = kapalı)" ipucu="Ajan bu aralıkla bütün cihazlardan kayıtları kendiliğinden alır">
                  <Girdi type="number" name="otomatik_dk" min={0} max={1440} defaultValue={ayarOku("otomatik_aktarim_dk") ?? "0"} className="w-24" />
                </Alan>
                <Onay name="hesapla" defaultChecked={ayarOku("otomatik_hesapla") === "1"} etiket="Okumalar gelince o günlerin puantajını otomatik hesapla" />
              </div>
              {k.rol === "yonetici" && <div className="mt-3"><Buton tur="ana">Kaydet</Buton></div>}
            </Grup>
          </form>
          <Grup baslik="Cihaz Ajanı Kurulumu">
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li>Ayarlar sayfasından <Link className="text-blue-700 underline" href="/ayarlar">ajan anahtarı</Link> oluşturun.</li>
              <li>Programın <code>ajan</code> klasörünü cihazla aynı ağdaki iş bilgisayarına kopyalayın (DigiAccess&apos;in kurulu olduğu bilgisayar).</li>
              <li><code>cihaz-ajan.ornek.json</code> dosyasını <code>cihaz-ajan.json</code> adıyla kopyalayıp sunucu adresini ve anahtarı yazın.</li>
              <li><code>cihaz-ajan-kur.bat</code> dosyasını yönetici olarak çalıştırın. Ajan Windows açılışında kendiliğinden başlar.</li>
            </ol>
            <p className="mt-2 text-xs text-slate-500">
              Ajan, DigiAccess&apos;in kullandığı SBXPCDLL.dll ile cihaza doğrudan bağlanır; bu yüzden ayrıca Bilgi Aktar programını açmanız gerekmez. Uzaktaki bilgisayardan bu sayfadaki düğmelerle cihazdan bilgi alabilirsiniz.
            </p>
          </Grup>
        </div>
      )}

      <Grup baslik="Cihaz İşlemleri" className="mt-3">
        <Tablo yukseklik="max-h-72">
          <thead>
            <tr><th>Zaman</th><th>İşlem</th><th>Cihaz</th><th>Durum</th><th>Sonuç</th><th>Kullanıcı</th></tr>
          </thead>
          <tbody>
            {kl.map((x) => (
              <tr key={x.id}>
                <td className="rakam">{zamanYaz(x.zaman)}</td>
                <td>{KOMUTLAR[x.komut] ?? x.komut}</td>
                <td>{cl.find((c) => c.no === x.cihaz_no)?.ad ?? x.cihaz_no}</td>
                <td><KomutDurumu k={x} /></td>
                <td className="max-w-[460px] truncate" title={x.sonuc ?? ""}>
                  {x.komut === "personel_kayitlari" && x.durum === "tamam" ? <Link className="text-blue-700 underline" href={`/bilgi-aktar?sekme=cihaz&kayitlar=${x.id}`}>Kayıtları göster</Link> : x.durum === "tamam" && x.komut === "aktar" ? ozet(x) : x.sonuc}
                </td>
                <td>{x.kullanici ?? "Otomatik"}</td>
              </tr>
            ))}
            {!kl.length && <tr><td colSpan={6} className="text-center text-slate-500">Henüz işlem yok.</td></tr>}
          </tbody>
        </Tablo>
      </Grup>
    </Pencere>
  );
}

function ozet(k: AjanKomutu): string {
  try {
    const s = JSON.parse(k.sonuc ?? "{}");
    if (typeof s.okunan === "number") return `Cihazdan ${s.okunan} kayıt okundu, ${s.yedeklenen ?? 0} kayıt yedeğe yazıldı, ${s.eklenen ?? 0} yeni kayıt eklendi${s.silindi ? ", cihaz hafızası silindi" : ""}.`;
  } catch {}
  return k.sonuc ?? "";
}

function KomutDurumu({ k }: { k: AjanKomutu }) {
  if (k.durum === "bekliyor") return <Etiket renk="sari">Ajan bekleniyor</Etiket>;
  if (k.durum === "calisiyor") return <Etiket renk="mavi">Çalışıyor…</Etiket>;
  if (k.durum === "tamam") return <Etiket renk="yesil">Tamamlandı</Etiket>;
  return <Etiket renk="kirmizi">Hata</Etiket>;
}

function SonAktarimlar() {
  const l = sonAktarimlar(10);
  return (
    <Grup baslik="Son Aktarımlar">
      <Tablo>
        <thead>
          <tr><th>Zaman</th><th>Kaynak</th><th className="text-right">Okunan</th><th className="text-right">Aktarılan</th><th className="text-right">Tekrar</th><th className="text-right">Tanımsız Kart</th><th className="text-right">Hatalı</th><th></th></tr>
        </thead>
        <tbody>
          {l.map((a) => (
            <tr key={a.id}>
              <td className="rakam">{zamanYaz(a.zaman)}</td>
              <td>{a.dosya ?? a.kaynak}</td>
              <td className="rakam text-right">{a.toplam}</td>
              <td className="rakam text-right">{a.eklenen}</td>
              <td className="rakam text-right">{a.tekrar}</td>
              <td className="rakam text-right">{a.tanimsiz}</td>
              <td className="rakam text-right">{a.hatali}</td>
              <td>{(a.tanimsiz > 0 || a.hatali > 0) && <Link className="text-xs text-blue-700 underline" href={`/bilgi-aktar?sekme=dosya&aktarim=${a.id}`}>Hatalı kayıtlar</Link>}</td>
            </tr>
          ))}
          {!l.length && <tr><td colSpan={8} className="text-center text-slate-500">Aktarım yok.</td></tr>}
        </tbody>
      </Tablo>
    </Grup>
  );
}

function AktarimDetayi({ id }: { id?: number }) {
  if (!id) return null;
  const a = sonAktarimlar(200).find((x) => x.id === id);
  if (!a) return null;
  const h = JSON.parse(a.hatalar ?? "[]") as { satir: string; sebep: string }[];
  return (
    <Grup baslik={`Aktarım Sonucu · ${a.dosya ?? a.kaynak}`}>
      <div className="mb-2 flex flex-wrap gap-4 text-sm">
        <span>Aktarılan Kayıt Sayısı: <b>{a.eklenen}</b></span>
        <span>Tekrar Eden Kart: <b>{a.tekrar}</b></span>
        <span>Tanımsız Kart Sayısı: <b>{a.tanimsiz}</b></span>
        <span>Hatalı: <b>{a.hatali}</b></span>
      </div>
      {h.length > 0 && (
        <Tablo yukseklik="max-h-60">
          <thead>
            <tr><th>Hatalı Kayıt</th><th>Hatanın Sebebi</th><th>Hatalı Bilgi</th></tr>
          </thead>
          <tbody>
            {h.map((x, i) => (
              <tr key={i}>
                <td className="rakam">{x.satir}</td>
                <td>{x.sebep}</td>
                <td>{x.sebep === "Tanımsız kart" ? <Link className="text-blue-700 underline" href={`/personel/duzenle?yeni=1&kart_no=${x.satir}`}>Personel kartı aç</Link> : ""}</td>
              </tr>
            ))}
          </tbody>
        </Tablo>
      )}
    </Grup>
  );
}

function CihazAyarlari({ yaz, sp }: { yaz: boolean; sp: Awaited<AramaParametreleri> }) {
  const cl = cihazlar();
  const no = param(sp, "duzenle");
  const yeni = param(sp, "yeni");
  const c = no ? cl.find((x) => x.no === Number(no)) : undefined;
  const kayitId = Number(param(sp, "kayitlar")) || undefined;
  const kayit = kayitId ? komutlar(200).find((x) => x.id === kayitId) : undefined;
  let kullanicilar: { enroll: number; backup: number; yetki: number; aktif: number }[] = [];
  try {
    kullanicilar = kayit ? JSON.parse(kayit.sonuc ?? "[]") : [];
  } catch {}
  return (
    <div className="grid gap-3">
      <form action={komutIslem}>
        <input type="hidden" name="sekme" value="cihaz" />
        <Tablo>
          <thead>
            <tr><th>Seç</th><th>Cz.No</th><th>Cihaz Adı</th><th>Bağlantı Tipi</th><th>IP Adresi</th><th>Mk.No</th><th>Port</th><th>Gir-Çık</th><th>Durum</th><th></th></tr>
          </thead>
          <tbody>
            {cl.map((x) => (
              <tr key={x.no}>
                <td><input type="checkbox" name="cihaz" value={x.no} aria-label={`Seç: ${x.ad}`} className="h-4 w-4 accent-blue-600" /></td>
                <td className="rakam">{x.no}</td>
                <td>{x.ad}</td>
                <td>{BAGLANTI_TIPLERI[x.baglanti]}</td>
                <td className="rakam">{x.baglanti === "tcp" ? x.ip : x.com_port ? `COM${x.com_port}` : ""}</td>
                <td className="rakam">{x.makine_no}</td>
                <td className="rakam">{x.port}</td>
                <td>{GC_DURUMLARI[x.yon]}</td>
                <td className="max-w-60 truncate text-xs" title={x.durum ?? ""}>{x.durum}</td>
                <td>{yaz && <Link className="text-xs text-blue-700 underline" href={`/bilgi-aktar?sekme=cihaz&duzenle=${x.no}`}>Düzenle</Link>}</td>
              </tr>
            ))}
          </tbody>
        </Tablo>
        {yaz && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <BagButon href="/bilgi-aktar?sekme=cihaz&yeni=1">Cihaz Ekle</BagButon>
            <Buton name="komut" value="test">Bağlantı Test</Buton>
            <Buton name="komut" value="saat_ayarla">Tarih/Saat Ayarla</Buton>
            <Buton name="komut" value="personel_kayitlari">Personel Kayıtları</Buton>
            <OnayliButon tur="tehlike" name="komut" value="yetkilileri_sil" soru="Seçili cihazlardaki yönetici yetkileri silinecek. Emin misiniz ?">Yetkilileri Sil</OnayliButon>
            <OnayliButon tur="tehlike" name="komut" value="yedekleri_sil" soru="Seçili cihazlardaki parmak izi / kart kayıtları silinecek. Emin misiniz ?">Yedekleri Sil</OnayliButon>
          </div>
        )}
        <p className="mt-1 text-xs text-slate-500">Yetkilileri Sil cihazdaki yönetici yetkisini kaldırır; Yedekleri Sil cihazdaki parmak izi ve kart kayıtlarını siler.</p>
      </form>

      {(c || yeni) && yaz && (
        <form action={cihazIslem}>
          {c && <input type="hidden" name="eski" value={c.no} />}
          <Grup baslik="Cihaz Ekle / Düzenle">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Alan etiket="Cihaz No"><Girdi type="number" name="no" min={1} defaultValue={c?.no ?? (Math.max(0, ...cl.map((x) => x.no)) + 1)} required /></Alan>
              <Alan etiket="Cihaz Adı"><Girdi name="ad" defaultValue={c?.ad ?? ""} required /></Alan>
              <Alan etiket="Makine No"><Girdi type="number" name="makine_no" min={1} defaultValue={c?.makine_no ?? 1} /></Alan>
              <Alan etiket="Bağlantı Tipi"><Secim name="baglanti" defaultValue={c?.baglanti ?? "tcp"} secenekler={Object.entries(BAGLANTI_TIPLERI).map(([d, a]) => ({ deger: d, ad: a }))} /></Alan>
              <Alan etiket="IP Adresi"><Girdi name="ip" defaultValue={c?.ip ?? ""} placeholder="192.168.1.100" /></Alan>
              <Alan etiket="Port"><Girdi type="number" name="port" defaultValue={c?.port ?? 5005} /></Alan>
              <Alan etiket="Parola"><Girdi type="number" name="parola" defaultValue={c?.parola ?? 0} /></Alan>
              <Alan etiket="COM Port (seri)"><Girdi type="number" name="com_port" defaultValue={c?.com_port ?? ""} /></Alan>
              <Alan etiket="Gir-Çık Durumu"><Secim name="yon" defaultValue={c?.yon ?? "karisik"} secenekler={Object.entries(GC_DURUMLARI).map(([d, a]) => ({ deger: d, ad: a }))} /></Alan>
              <Alan etiket="Açıklama" className="lg:col-span-3"><Girdi name="aciklama" defaultValue={c?.aciklama ?? ""} /></Alan>
            </div>
            <div className="mt-3 flex gap-1.5">
              <Buton tur="ana" name="islem" value="kaydet">Kaydet ve Kapat</Buton>
              {c && <OnayliButon tur="tehlike" name="islem" value="sil" formNoValidate soru="Seçili olan cihaz tanımlamasını silmek istediğinizden emin misiniz ?">Sil</OnayliButon>}
              <BagButon href="/bilgi-aktar?sekme=cihaz">İptal</BagButon>
            </div>
          </Grup>
        </form>
      )}

      {kayit && (
        <Grup baslik={`Cihazdaki Personel Kayıtları (${kullanicilar.length}) · ${zamanYaz(kayit.bitis)}`}>
          <Tablo yukseklik="max-h-96">
            <thead>
              <tr><th>Personel No</th><th>Kart No</th><th>Adı Soyadı</th><th>Kayıt Türü</th><th>Yetki</th><th>Durum</th></tr>
            </thead>
            <tbody>
              {kullanicilar.map((u, i) => {
                const p = personelKartla(String(u.enroll));
                return (
                  <tr key={i}>
                    <td className="rakam">{u.enroll}</td>
                    <td className="rakam">{kartGoster(String(u.enroll).padStart(6, "0"))}</td>
                    <td>{p ? `${p.ad} ${p.soyad}` : <span className="text-red-700">Tanımsız</span>}</td>
                    <td>{u.backup <= 9 ? `Parmak izi ${u.backup + 1}` : u.backup === 10 ? "Şifre" : u.backup === 11 ? "Kart" : `Yedek ${u.backup}`}</td>
                    <td>{u.yetki ? <Etiket renk="sari">Yönetici</Etiket> : "Kullanıcı"}</td>
                    <td>{u.aktif ? "Aktif" : "Pasif"}</td>
                  </tr>
                );
              })}
            </tbody>
          </Tablo>
        </Grup>
      )}
      {!cl.length && <Bildirim tur="bilgi">Cihaz tanımlı değil.</Bildirim>}
    </div>
  );
}
