const BEKLENMEYEN = "İşlem tamamlanamadı (sunucu hatası). Kayıt yapılmamış olabilir; ekranı yenileyip kontrol edin ve yeniden deneyin.";

/** Hatayı kullanıcıya gösterilecek metne çevirir; kodun kendi `new Error("…")` metinleri aynen geçer, teknik hatalar yalnız sunucu günlüğüne yazılır */
export function hataMesaji(e: unknown): string {
  if (e instanceof Error) {
    if (/UNIQUE constraint failed: personel.kart_no/.test(e.message)) return "Bu kart numarası başka bir personelde kayıtlı.";
    if (/UNIQUE constraint failed: tanim/.test(e.message)) return "Bu ad zaten tanımlı.";
    if (/UNIQUE constraint failed: vardiya.kod/.test(e.message)) return "Bu vardiya kodu zaten var.";
    if (/UNIQUE constraint failed: kullanici/.test(e.message)) return "Bu kullanıcı adı alınmış.";
    if (/FOREIGN KEY constraint failed/.test(e.message)) return "Bu kayıt başka kayıtlarda kullanıldığı için silinemez.";
    // SqliteError, TypeError ve dosya sistemi (code taşıyan) hataları kullanıcıya yönelik değildir
    if (e.constructor === Error && !("code" in e)) return e.message;
  }
  console.error("Beklenmeyen hata:", e);
  return BEKLENMEYEN;
}
