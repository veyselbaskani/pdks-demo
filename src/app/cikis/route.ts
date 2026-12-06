import { NextResponse } from "next/server";
import { oturumKapat } from "@/lib/auth";

export async function POST() {
  await oturumKapat();
  // Göreli adrese yönlendirilir: barındırma servisinde istek adresi sunucunun iç adresi (0.0.0.0) olduğu için
  // tam adres kurulursa tarayıcı ulaşamayacağı bir yere gönderilir
  return new NextResponse(null, { status: 303, headers: { Location: "/giris" } });
}
