import { BagButon, Grup, Pencere } from "@/components/ui";
import { yetki } from "@/lib/auth";
import { db } from "@/lib/db";
import { firmaAdi } from "@/lib/veri/tanimlar";

export const metadata = { title: "Hakkında" };

export default async function Hakkinda() {
  await yetki();
  const say = (t: string) => (db().prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n;
  return (
    <Pencere baslik="Hakkında">
      <Grup baslik="Personel Devam Kontrol Sistemi" className="max-w-lg">
        <div className="grid gap-1 text-sm">
          <div>Firma: <b>{firmaAdi()}</b></div>
          <div>Versiyon: 1.0.0 (DigiAccess 3.1.0 uyumlu)</div>
          <div>Veritabanı sürümü: {db().pragma("user_version", { simple: true }) as number}</div>
          <div className="mt-2 text-xs text-slate-600">
            Kayıtlar: {say("personel")} personel · {say("hareket")} okuma · {say("puantaj")} puantaj günü · {say("kullanici")} kullanıcı
          </div>
        </div>
        <div className="mt-3"><BagButon href="/">Kapat</BagButon></div>
      </Grup>
    </Pencere>
  );
}
