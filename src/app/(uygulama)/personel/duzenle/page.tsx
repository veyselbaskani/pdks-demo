import { notFound } from "next/navigation";
import { Mesajlar } from "@/components/Mesajlar";
import { Alan, BagButon, Buton, Girdi, Grup, Onay, Pencere, Secim, girdiSinifi } from "@/components/ui";
import { yetki } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { tlYaz } from "@/lib/veri/islemler";
import { kartGoster, personelGetir, type Personel } from "@/lib/veri/personel";
import { calismaGruplari, firmalar, tanimlar } from "@/lib/veri/tanimlar";
import { personelKaydetIslem } from "../actions";

export const metadata = { title: "Personel Bilgi Girişi" };

const SECENEK = {
  cinsiyet: ["E", "K"],
  yabanci_dil: ["İngilizce", "Almanca", "Fransızca", "Diğer", "Yok"],
  egitim: ["İlkÖğretim", "Lise", "Önlisans", "Lisans", "Y. Lisans", "Okuyor", "Yok"],
  askerlik: ["Yaptı", "Tecilli", "Muaf"],
  medeni_hal: ["Evli", "Bekar", "Dul"],
  kan_grubu: ["0 Rh(+)", "0 Rh(-)", "A Rh(+)", "A Rh(-)", "B Rh(+)", "B Rh(-)", "AB Rh(+)", "AB Rh(-)"],
  uyruk: ["T.C", "K.K.T.C", "Diğer"],
  es_durumu: ["Çalışmıyor", "Çalışıyor"],
} as const;

export default async function PersonelDuzenle({ searchParams }: { searchParams: AramaParametreleri }) {
  await yetki("kullanici");
  const sp = await searchParams;
  const id = Number(param(sp, "id")) || undefined;
  const p = id ? personelGetir(id) : undefined;
  if (id && !p) notFound();
  const v = (a: keyof Personel) => (p ? ((p[a] as string | number | null) ?? "") : "");
  const tl = (a: keyof Personel) => (p && p[a] ? tlYaz(p[a] as number) : "");
  const metin = (a: keyof Personel, etiket: string, ek: Record<string, unknown> = {}) => (
    <Alan etiket={etiket}><Girdi name={a} defaultValue={String(v(a))} {...ek} /></Alan>
  );
  const tarih = (a: keyof Personel, etiket: string) => (
    <Alan etiket={etiket}><Girdi type="date" name={a} defaultValue={String(v(a))} /></Alan>
  );
  const liste = (a: keyof typeof SECENEK, etiket: string) => (
    <Alan etiket={etiket}>
      <Secim name={a} defaultValue={String(v(a as keyof Personel))} bos="" secenekler={SECENEK[a].map((x) => ({ deger: x, ad: x }))} />
    </Alan>
  );
  const tanim = (a: "bolum" | "servis" | "durum" | "gorev", etiket: string, zorunlu = false) => (
    <Alan etiket={etiket} zorunlu={zorunlu}>
      <Secim name={a} defaultValue={String(v(a))} bos="" secenekler={tanimlar(a).map((t) => ({ deger: t.kod, ad: t.ad }))} required={zorunlu} />
    </Alan>
  );

  return (
    <Pencere baslik={p ? `Personel Bilgi Girişi – ${p.ad} ${p.soyad}` : "Personel Bilgi Girişi – Yeni Kayıt"}>
      <Mesajlar sp={sp} />
      <form action={personelKaydetIslem} className="grid gap-3">
        {p && <input type="hidden" name="id" value={p.id} />}
        <div className="grid gap-3 lg:grid-cols-[1fr_160px]">
          <Grup baslik="Kadro Bilgileri">
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <Alan etiket="Kart Numarası" zorunlu><Girdi name="kart_no" defaultValue={p ? kartGoster(p.kart_no) : ""} required inputMode="numeric" /></Alan>
              {metin("sicil_no", "Sicil No")}
              <Alan etiket="Adı" zorunlu><Girdi name="ad" defaultValue={String(v("ad"))} required /></Alan>
              {metin("soyad", "Soyadı")}
              <Alan etiket="Grubu" zorunlu>
                <Secim name="grup" defaultValue={String(v("grup"))} bos="" required secenekler={calismaGruplari().map((g) => ({ deger: g.kod, ad: g.ad }))} />
              </Alan>
              {tanim("bolum", "Bölümü", true)}
              {tanim("servis", "Servisi")}
              {tanim("durum", "Durumu")}
              {tanim("gorev", "Görevi")}
              <Alan etiket="Şirketi">
                <Secim name="firma" defaultValue={String(v("firma"))} bos="" secenekler={firmalar().map((f) => ({ deger: f.kod, ad: f.ad }))} />
              </Alan>
              {tarih("ise_giris", "İşe Giriş Tarihi")}
              {tarih("isten_cikis", "İşten Ayrılma Tarihi")}
              <Alan etiket="İşten Ayrılma Nedeni" className="col-span-2"><Girdi name="cikis_sebebi" defaultValue={String(v("cikis_sebebi"))} /></Alan>
            </div>
          </Grup>
          <Grup baslik="Resim">
            <div className="grid gap-2">
              {p && (
                <div className="flex h-28 items-center justify-center overflow-hidden rounded border border-slate-300 bg-slate-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/resim/${p.id}`} alt="" className="max-h-full max-w-full object-contain" />
                </div>
              )}
              <input type="file" name="resim" accept="image/*" className="text-xs" />
              {p && <Onay name="resim_sil" etiket="Resmi temizle" />}
            </div>
          </Grup>
        </div>

        <Grup baslik="Ücret Bilgileri">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
            <Alan etiket="Maaşı"><Girdi name="maas" defaultValue={tl("maas")} inputMode="decimal" /></Alan>
            <Alan etiket="Eski Maaşı"><Girdi name="eski_maas" defaultValue={tl("eski_maas")} inputMode="decimal" /></Alan>
            <Alan etiket="Normal Saat Ücreti" ipucu="Boşsa maaş / dönem saati"><Girdi name="saat_ucreti" defaultValue={tl("saat_ucreti")} inputMode="decimal" /></Alan>
            <Alan etiket="Mesai Saat Ücreti" ipucu="Boşsa saat ücreti"><Girdi name="mesai_saat_ucreti" defaultValue={tl("mesai_saat_ucreti")} inputMode="decimal" /></Alan>
            <Alan etiket="Günlük Yol Parası"><Girdi name="yol_ucreti" defaultValue={tl("yol_ucreti")} inputMode="decimal" /></Alan>
            <Alan etiket="Yemek Parası"><Girdi name="yemek_ucreti" defaultValue={tl("yemek_ucreti")} inputMode="decimal" /></Alan>
          </div>
        </Grup>

        <Grup baslik="Kimlik Bilgileri">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-6">
            {metin("tc_kimlik", "Ulusal Kimlik Numarası", { maxLength: 11, inputMode: "numeric" })}
            {metin("dogum_yeri", "Doğum Yeri")}
            {tarih("dogum_tarihi", "Doğum Tarihi")}
            {metin("nufus_il", "Nüfusa Kayıtlı Olduğu İl")}
            {metin("nufus_ilce", "Nüfusa Kayıtlı Olduğu İlçe")}
            {liste("cinsiyet", "Cinsiyeti")}
            {metin("cilt_no", "Cilt No")}
            {metin("kutuk_sira_no", "Kütük Sıra No")}
            {metin("sayfa_no", "Sayfa No")}
            {metin("kayit_no", "Kayıt No")}
            {tarih("nc_verilis_tarihi", "N. C. Verildiği Tarih")}
            {metin("nc_verilis_nedeni", "N. C. Veriliş Nedeni")}
            {metin("nc_verildigi_yer", "N. C. Verildiği Yer")}
            {metin("baba_adi", "Baba Adı")}
            {metin("ana_adi", "Ana Adı")}
            {liste("medeni_hal", "Medeni Hali")}
            {liste("es_durumu", "Eş Durumu")}
            {liste("kan_grubu", "Kan Grubu")}
            {liste("uyruk", "Uyruğu")}
          </div>
        </Grup>

        <Grup baslik="Kişisel Bilgiler">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-6">
            {liste("askerlik", "Askerlik Durumu")}
            {liste("egitim", "Eğitim Durumu")}
            {liste("yabanci_dil", "Yabancı Dil")}
            {metin("uzmanlik", "Uzmanlık Alanı")}
            {metin("sgk_no", "SSK No")}
            {metin("vergi_no", "Vergi Kimlik Numarası")}
            {metin("banka_hesap", "Banka Hesap No")}
            {metin("ehliyet_sinif", "Ehliyetin Sınıfı")}
            {metin("ehliyet_il_ilce", "Ehliyetin Verildiği İl / İlçe")}
            {metin("ehliyet_belge_no", "Ehliyet Belge No")}
            {tarih("ehliyet_tarih", "Ehliyetin Verildiği Tarih")}
            {metin("kullandigi_cihaz", "Varsa Kullandığı Cihaz")}
            {metin("ayakkabi_no", "Ayakkabı Numarası")}
            {metin("elbise_no", "Elbise Beden Numarası")}
            {metin("kullandigi_izin", "Kullandığı İzin", { type: "number" })}
            {metin("izin_duzeltme", "İzin Düzeltme (gün, + / −)", { type: "number", step: "0.25" })}
            {metin("cocuk_sayisi", "Çocuk Sayısı", { type: "number" })}
            {metin("ev_tel", "Ev Telefonu")}
            {metin("cep_tel", "Cep Telefonu")}
          </div>
          <Alan etiket="Adres" className="mt-2">
            <textarea name="adres" defaultValue={String(v("adres"))} rows={2} className={`${girdiSinifi} h-auto py-1`} />
          </Alan>
        </Grup>

        <div className="flex flex-wrap items-center gap-3">
          <Buton tur="ana">Kaydet</Buton>
          <BagButon href={p ? `/personel?id=${p.id}` : "/personel"}>İptal</BagButon>
          {!p && <Onay name="seri" etiket="Seri şekilde kayıt gireceğim" />}
          <span className="text-xs text-slate-500">Not: Lütfen <span className="font-semibold text-blue-700">mavi</span> ile belirtilen alanları boş bırakmayınız.</span>
        </div>
      </form>
    </Pencere>
  );
}
