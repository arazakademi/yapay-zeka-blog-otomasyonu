// Yapay zekânın yazdığı yazıyı kurallar.json'daki kurallara göre kontrol eder.
// Bulunan her sorun Türkçe bir cümle olarak döner; bu cümleler Claude'a "şunları düzelt" diye gönderilir.
// Kuralları değiştirmek için bu dosyaya değil, kurallar.json dosyasına dokunun.
import { kelimeSay, araBaslikSay, shingle, benzerlik } from "./yardimci.mjs";

export function denetle(yazi, { kurallar, arsiv }) {
  const hatalar = [];
  const k = kurallar;

  const kelime = kelimeSay(yazi.govde_md);
  if (kelime < k.kelime[0] || kelime > k.kelime[1]) {
    hatalar.push(`Yazı ${kelime} kelime; ${k.kelime[0]}–${k.kelime[1]} arasında olmalı.`);
  }

  const baslik = araBaslikSay(yazi.govde_md);
  if (baslik < k.en_az_ara_baslik) {
    hatalar.push(`Yazıda ${baslik} ara başlık (##) var; en az ${k.en_az_ara_baslik} olmalı.`);
  }

  const aciklama = yazi.aciklama.length;
  if (aciklama < k.aciklama_karakter[0] || aciklama > k.aciklama_karakter[1]) {
    hatalar.push(`Açıklama ${aciklama} karakter; ${k.aciklama_karakter[0]}–${k.aciklama_karakter[1]} arasında olmalı.`);
  }

  const etiket = yazi.etiketler.length;
  if (etiket < k.etiket_sayisi[0] || etiket > k.etiket_sayisi[1]) {
    hatalar.push(`Etiket sayısı ${etiket}; ${k.etiket_sayisi[0]}–${k.etiket_sayisi[1]} arasında olmalı.`);
  }

  const tumMetin = `${yazi.baslik}\n${yazi.aciklama}\n${yazi.govde_md}`.toLocaleLowerCase("tr");
  for (const kalip of k.yasak_kaliplar) {
    if (tumMetin.includes(kalip.toLocaleLowerCase("tr"))) hatalar.push(`Yazıda yasak ifade var: "${kalip}". Bu ifadeyi kullanmadan yeniden yaz.`);
  }

  const yeni = shingle(yazi.govde_md);
  for (const eski of arsiv) {
    const oran = benzerlik(yeni, shingle(eski.govde));
    if (oran > k.benzerlik_esigi) {
      hatalar.push(`Yazı, daha önce yayınlanan "${eski.baslik}" yazısına çok benzer (%${Math.round(oran * 100)} ortak ifade). Farklı cümlelerle ve farklı bir açıdan yaz.`);
    }
  }

  return hatalar;
}
