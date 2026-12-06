import { redirect } from "next/navigation";

/** Eski adres: ekleme artık Giriş ve Çıkışlar listesinin üstünde açılan pencerede yapılır */
export default function GcEkle() {
  redirect("/giris-cikis?pencere=ekle");
}
