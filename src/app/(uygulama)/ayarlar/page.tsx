import Link from "next/link";
import { Mesajlar } from "@/components/Mesajlar";
import { OnayliButon } from "@/components/OnayliButon";
import { SifreGirdi } from "@/components/SifreGirdi";
import { Alan, Bildirim, Buton, Girdi, Grup, Onay, Pencere } from "@/components/ui";
import { yetki } from "@/lib/auth";
import { ayarOku } from "@/lib/db";
import { param, type AramaParametreleri } from "@/lib/form";
import { tarihYaz } from "@/lib/pdks/zaman";
import { firmaAdi } from "@/lib/veri/tanimlar";
import { ajanAnahtariIslem, disKapiIslem, genelAyarIslem } from "./actions";

export const metadata = { title: "Ayarlar" };

export default async function Ayarlar({ searchParams }: { searchParams: AramaParametreleri }) {
  await yetki("yonetici");
  const sp = await searchParams;
  const anahtar = param(sp, "anahtar");
  const ajanSon = ayarOku("ajan_son_baglanti");
  const disEposta = ayarOku("dis_kapi_sifre_ozeti") ? ayarOku("dis_kapi_eposta") : null;
  return (
    <Pencere baslik="Ayarlar">
      <Mesajlar sp={sp} />
      <div className="grid gap-3 lg:grid-cols-2">
        <form action={genelAyarIslem}>
          <Grup baslik="Genel">
            <div className="grid gap-2">
              <Alan etiket="Firma Adı (başlıklarda ve raporlarda)"><Girdi name="firma_adi" defaultValue={ayarOku("firma_adi") || firmaAdi()} placeholder="Firmanızın adı" /></Alan>
              <Alan etiket="Tekrar okuma toleransı (dakika)" ipucu="Bu süre içinde aynı karttan gelen ikinci okuma yok sayılır">
                <Girdi type="number" name="tekrar_tolerans" min={0} max={60} defaultValue={ayarOku("tekrar_tolerans") ?? "5"} className="w-24" />
              </Alan>
              <Onay name="otomatik_hesapla" defaultChecked={ayarOku("otomatik_hesapla") === "1"} etiket="Cihazdan okuma geldiğinde o günün puantajını otomatik hesapla" />
            </div>
            <div className="mt-3"><Buton tur="ana">Kaydet</Buton></div>
          </Grup>
        </form>
        <Grup baslik="Cihaz Ajanı">
          <p className="text-sm">
            İş yerindeki bilgisayarda çalışan ajan, okuma cihazından hareketleri alıp bu programa gönderir. Son bağlantı:{" "}
            <b>{ajanSon ? `${tarihYaz(ajanSon.slice(0, 10))} ${new Date(ajanSon).toLocaleTimeString("tr-TR")}` : "hiç bağlanmadı"}</b>
          </p>
          {anahtar && (
            <Bildirim tur="uyari">
              Yeni ajan anahtarı (yalnızca şimdi gösteriliyor, ajan ayar dosyasına yazın):{" "}
              <code className="rounded bg-white px-1 font-mono text-xs select-all">{anahtar}</code>
            </Bildirim>
          )}
          <form action={ajanAnahtariIslem} className="mt-2">
            <Buton>{ayarOku("ajan_anahtari_ozet") ? "Anahtarı Yenile" : "Anahtar Oluştur"}</Buton>
          </form>
          <p className="mt-2 text-xs text-slate-500">Anahtar yenilenince eski anahtarla çalışan ajan bağlanamaz. Cihaz ayarları için <Link className="text-blue-700 underline" href="/bilgi-aktar?sekme=cihaz">Bilgi Aktar → Cihaz Ayarları</Link>.</p>
        </Grup>
        <Grup baslik="Dışarıdan Erişim">
          <p className="text-sm">
            İnternetten (iş yeri dışından) bağlanan kişi, program girişinden önce bu e-posta ve şifreyle girer. İş yerindeki bilgisayarlar
            ve cihaz ajanı bu kapıya takılmaz.
          </p>
          <p className="mt-2 text-sm">
            Durum:{" "}
            {disEposta ? (
              <b className="text-k-tatil">açık · {disEposta}</b>
            ) : (
              <b className="text-soluk">kapalı (e-posta ve şifre belirlenmedi)</b>
            )}
          </p>
          <form action={disKapiIslem} className="mt-3 grid gap-2">
            <Alan etiket="E-posta"><Girdi name="eposta" type="email" defaultValue={disEposta ?? ""} autoComplete="off" required /></Alan>
            <div className="grid gap-2 sm:grid-cols-2">
              <Alan etiket={disEposta ? "Yeni şifre" : "Şifre"} ipucu="En az 8 karakter, harf ve rakam"><SifreGirdi name="sifre" autoComplete="new-password" required /></Alan>
              <Alan etiket="Şifre (tekrar)"><SifreGirdi name="sifre2" autoComplete="new-password" required /></Alan>
            </div>
            <div className="flex flex-wrap gap-2">
              <Buton tur="ana" name="islem" value="kaydet">Kaydet</Buton>
              {disEposta && (
                <OnayliButon name="islem" value="kapat" formNoValidate soru="Dışarıdan erişim kapatılacak; internetten kimse giremez. Devam edilsin mi?">
                  Dışarıdan Erişimi Kapat
                </OnayliButon>
              )}
            </div>
          </form>
          <p className="mt-2 text-xs text-slate-500">Şifre değiştirilince dışarıdan açık olan oturumlar kapanır.</p>
        </Grup>
        <Grup baslik="Diğer Ayarlar">
          <ul className="grid gap-1 text-sm">
            <li><Link className="text-blue-700 hover:underline" href="/ayarlar/yuvarlatmalar">Yuvarlatmalar</Link> — ücret, mesai ve giriş-çıkış saati yuvarlamaları</li>
            <li><Link className="text-blue-700 hover:underline" href="/ayarlar/yedek">Yedekleme</Link> — veritabanı yedeği alma ve geri yükleme</li>
            <li><Link className="text-blue-700 hover:underline" href="/ayarlar/digiaccess">DigiAccess Aktarımı</Link> — eski programın veritabanından tüm bilgileri alma</li>
            <li><Link className="text-blue-700 hover:underline" href="/transfer/logo">Bordro Transfer (Logo)</Link></li>
            <li><Link className="text-blue-700 hover:underline" href="/kullanicilar">Kullanıcı Bilgileri</Link></li>
          </ul>
        </Grup>
      </div>
    </Pencere>
  );
}
