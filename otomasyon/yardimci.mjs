// Küçük yardımcılar: tarih, adres (slug), kelime sayma, benzerlik ölçümü ve dosya okuma.
// Diğer otomasyon dosyaları bunları kullanır. Bu dosyayı değiştirmeniz gerekmez.
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Bugünün tarihi, verilen saat dilimine göre: "2026-11-27"
export function bugun(saatDilimi = "Europe/Istanbul") {
  return new Intl.DateTimeFormat("en-CA", { timeZone: saatDilimi }).format(new Date());
}

// Başlıktan web adresi üretir: "Çiğ Köfte" → "cig-kofte". Aynı adres varsa sonuna -2, -3 ekler.
const HARF = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
export function slugYap(baslik, mevcut = new Set()) {
  const kok =
    baslik
      .replace(/İ/g, "i")
      .toLocaleLowerCase("tr")
      .replace(/[çğıöşü]/g, (h) => HARF[h])
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/, "") || "yazi";
  let slug = kok;
  for (let n = 2; mevcut.has(slug); n++) slug = `${kok}-${n}`;
  return slug;
}

// Markdown işaretlerini temizleyip düz metin bırakır.
function duzMetin(md) {
  return md
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#*_>`~|-]/g, " ");
}

export function kelimeSay(md) {
  return duzMetin(md).split(/\s+/).filter((k) => /[\p{L}\d]/u.test(k)).length;
}

export function araBaslikSay(md) {
  return md.split("\n").filter((s) => /^## /.test(s)).length;
}

// 5'li kelime dizileri: iki metnin ne kadar ortak cümle parçası taşıdığını ölçmek için.
export function shingle(metin) {
  const k = duzMetin(metin)
    .toLocaleLowerCase("tr")
    .replace(/[^\p{L}\d\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  const set = new Set();
  for (let i = 0; i + 5 <= k.length; i++) set.add(k.slice(i, i + 5).join(" "));
  return set;
}

export function benzerlik(a, b) {
  if (!a.size || !b.size) return 0;
  let ortak = 0;
  for (const x of a) if (b.has(x)) ortak++;
  return ortak / Math.min(a.size, b.size);
}

// Sitenin okuyacağı yazı dosyası: üstte bilgiler (frontmatter), altta yazının kendisi.
export function yaziMd({ baslik, aciklama, tarih, etiketler, govde_md }) {
  return [
    "---",
    `baslik: ${JSON.stringify(baslik)}`,
    `aciklama: ${JSON.stringify(aciklama)}`,
    `tarih: ${tarih}`,
    `etiketler: ${JSON.stringify(etiketler)}`,
    "---",
    "",
    govde_md.trim(),
    "",
  ].join("\n");
}

export function govdeAyir(md) {
  return md.replace(/^---\n[\s\S]*?\n---\n/, "");
}

// JSON dosyasını okur. Bozuksa hangi dosyada ve hangi satırda olduğunu Türkçe söyler.
export function jsonOku(yol, kok) {
  const metin = readFileSync(join(kok, yol), "utf8");
  try {
    return JSON.parse(metin);
  } catch (e) {
    // Node çoğu hatada konumu verir; "son elemandan sonra fazla virgül" hatasında vermez, onu kendimiz buluruz.
    const fazlaVirgul = metin.search(/,\s*[\]}]/);
    const konum = Number((e.message.match(/position (\d+)/) || [])[1] ?? (fazlaVirgul >= 0 ? fazlaVirgul : NaN));
    const satir = Number.isFinite(konum) ? metin.slice(0, konum).split("\n").length : null;
    const yer = satir ? ` (satır ${satir})` : "";
    throw new Error(`${yol} okunamadı: JSON hatası${yer}. Virgül veya tırnak eksik ya da fazla olabilir.`);
  }
}
