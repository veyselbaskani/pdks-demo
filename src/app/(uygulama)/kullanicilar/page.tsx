import { Mesajlar } from "@/components/Mesajlar";
import { OnayliButon } from "@/components/OnayliButon";
import { TanimDuzeni } from "@/components/TanimDuzeni";
import { SifreGirdi } from "@/components/SifreGirdi";
import { Alan, BagButon, Buton, Girdi, Grup, Onay, Pencere, Secim } from "@/components/ui";
import { ROL_ADI, yetki, YETKILER, type Rol, type Yetki } from "@/lib/auth";
import { kayitEkle } from "@/lib/db";
import { islem, metin, onay, param, sayi, zorunlu, type AramaParametreleri } from "@/lib/form";
import { tarihYaz } from "@/lib/pdks/zaman";
import { kullaniciKaydet, kullanicilar, kullaniciSil, yetkiListesi } from "@/lib/veri/kullanicilar";

export const metadata = { title: "Kullanıcı Bilgileri" };

async function kaydet(fd: FormData) {
  "use server";
  const k = await yetki("yonetici");
  const id = sayi(fd, "id") ?? undefined;
  await islem(`/kullanicilar${id ? `?id=${id}` : ""}`, () => {
    if (metin(fd, "islem") === "sil") {
      if (id === k.id) throw new Error("Kendi hesabınızı silemezsiniz.");
      kullaniciSil(id!);
      kayitEkle("Kullanıcı silindi", String(id), k.id, "kullanici");
      return "Kullanıcı silindi.";
    }
    const sifre = metin(fd, "sifre");
    if (sifre && sifre !== metin(fd, "sifre2")) throw new Error("Şifreler aynı değil.");
    const rol = (["yonetici", "kullanici", "izleyici"].includes(metin(fd, "rol") ?? "") ? metin(fd, "rol") : "kullanici") as Rol;
    const yetkiler = Object.fromEntries(Object.keys(YETKILER).map((y) => [y, onay(fd, `y_${y}`)])) as Record<Yetki, boolean>;
    const yeni = kullaniciKaydet(
      { kullanici_adi: zorunlu(fd, "kullanici_adi", "Kullanıcı adı"), ad_soyad: zorunlu(fd, "ad_soyad", "Adı soyadı"), rol, yetkiler, aktif: onay(fd, "aktif"), sifre },
      id,
    );
    kayitEkle(id ? "Kullanıcı bilgileri değiştirildi" : "Yeni kullanıcı eklendi", metin(fd, "kullanici_adi"), k.id, "kullanici");
    return id ? "Kullanıcı bilgileri kaydedildi." : `Kullanıcı eklendi (no ${yeni}).`;
  });
}

export default async function Kullanicilar({ searchParams }: { searchParams: AramaParametreleri }) {
  const ben = await yetki("yonetici");
  const sp = await searchParams;
  const l = kullanicilar();
  const id = Number(param(sp, "id")) || undefined;
  const u = l.find((x) => x.id === id);
  const y = u ? yetkiListesi(u) : (Object.fromEntries(Object.keys(YETKILER).map((x) => [x, true])) as Record<Yetki, boolean>);
  return (
    <Pencere baslik="Kullanıcı Bilgileri" eylemler={<BagButon kucuk href="/kullanicilar/kayitlar">Kullanıcı İşlem Kayıtları</BagButon>}>
      <Mesajlar sp={sp} />
      <TanimDuzeni
        liste={l.map((x) => ({ anahtar: x.id, ad: `${x.kullanici_adi} — ${x.ad_soyad}`, href: `/kullanicilar?id=${x.id}`, ek: x.aktif ? ROL_ADI[x.rol] : "pasif" }))}
        secili={id}
        yeniHref="/kullanicilar"
      >
        <form action={kaydet}>
          {u && <input type="hidden" name="id" value={u.id} />}
          <Grup baslik="Kullanıcı">
            <div className="grid gap-2 md:grid-cols-2">
              <Alan etiket="Kullanıcı Adı"><Girdi name="kullanici_adi" defaultValue={u?.kullanici_adi} required autoComplete="off" /></Alan>
              <Alan etiket="Adı Soyadı"><Girdi name="ad_soyad" defaultValue={u?.ad_soyad} required /></Alan>
              <Alan etiket={u ? "Yeni Şifre (değiştirmek için)" : "Şifre"} ipucu="En az 8 karakter, harf ve rakam"><SifreGirdi name="sifre" autoComplete="new-password" required={!u} /></Alan>
              <Alan etiket="Şifre (tekrar)"><SifreGirdi name="sifre2" autoComplete="new-password" required={!u} /></Alan>
              <Alan etiket="Kullanıcı Türü">
                <Secim name="rol" defaultValue={u?.rol ?? "kullanici"} secenekler={Object.entries(ROL_ADI).map(([d, a]) => ({ deger: d, ad: a }))} />
              </Alan>
              <div className="flex items-end pb-1.5"><Onay name="aktif" defaultChecked={u ? !!u.aktif : true} etiket="Aktif (giriş yapabilir)" /></div>
            </div>
            {u && <p className="mt-2 text-xs text-slate-500">Son giriş: {u.son_giris ? `${tarihYaz(u.son_giris.slice(0, 10))} ${u.son_giris.slice(11, 16)}` : "—"} · Oluşturma: {tarihYaz(u.olusturma.slice(0, 10))}</p>}
          </Grup>
          <Grup baslik="Yetkiler (Kullanıcı türü için geçerlidir; yönetici her şeye yetkilidir)" className="mt-3">
            <div className="grid gap-1 md:grid-cols-2">
              {(Object.entries(YETKILER) as [Yetki, string][]).map(([a, ad]) => (
                <Onay key={a} name={`y_${a}`} defaultChecked={y[a]} etiket={ad} />
              ))}
            </div>
          </Grup>
          <div className="mt-3 flex gap-1.5">
            <Buton tur="ana" name="islem" value="kaydet">{u ? "Değiştir" : "Kaydet"}</Buton>
            {u && u.id !== ben.id && <OnayliButon tur="tehlike" name="islem" value="sil" formNoValidate soru="Seçili olan kullanıcıyı silmek istediğinizden emin misiniz ?">Sil</OnayliButon>}
          </div>
        </form>
      </TanimDuzeni>
    </Pencere>
  );
}
