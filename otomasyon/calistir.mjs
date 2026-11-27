// Ana akış. GitHub Actions her gün bu dosyayı çalıştırır:
//   1) Ayarları ve konuları okur   2) Bugünün kotası dolu mu bakar   3) Sıradaki konuyu seçer
//   4) Claude'a yazdırır ve denetletir   5) Yazıyı sitenin klasörüne koyar   6) durum.json'u günceller
// Kullanım: node otomasyon/calistir.mjs            → sıradaki konuyu yazar
//           node otomasyon/calistir.mjs --deneme   → yazar ama yayınlamaz, cikti/onizleme.html üretir
//           node otomasyon/calistir.mjs --no 5     → 5 numaralı konuyu yazar (kotaya bakmaz)
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { bugun, slugYap, yaziMd, govdeAyir, jsonOku } from "./yardimci.mjs";
import { denetle } from "./denetim.mjs";

const YAZILAR = "src/content/yazilar";

export function konulariDogrula(veri) {
  const konular = veri?.konular;
  if (!Array.isArray(konular)) throw new Error('konular.json içinde "konular" listesi bulunamadı.');
  const gorulen = new Set();
  konular.forEach((k, i) => {
    if (!Number.isInteger(k?.no)) throw new Error(`konular.json: ${i + 1}. konuda "no" (sayı) eksik.`);
    if (typeof k.baslik !== "string" || !k.baslik.trim()) throw new Error(`konular.json: ${i + 1}. konuda "baslik" eksik.`);
    if (gorulen.has(k.no)) throw new Error(`konular.json: no: ${k.no} iki kez kullanılmış. Her konunun numarası farklı olmalı.`);
    gorulen.add(k.no);
  });
  return konular;
}

export function siradakiKonu(konular, durum) {
  return konular.find((k) => !durum.yazilanlar[k.no]) ?? null;
}

export function kotaDolu(durum, ayarlar, tarih) {
  return durum.gunluk.tarih === tarih && durum.gunluk.yazi >= ayarlar.gunluk_yazi;
}

// Sitede zaten olan yazılar: benzerlik denetimi ve "bunlardan farklı ol" listesi için.
function arsiviOku(kok) {
  const klasor = join(kok, YAZILAR);
  if (!existsSync(klasor)) return [];
  return readdirSync(klasor)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const md = readFileSync(join(klasor, f), "utf8");
      const satir = md.match(/^baslik: (.*)$/m);
      let baslik = f.replace(/\.md$/, "");
      try {
        if (satir) baslik = JSON.parse(satir[1]);
      } catch {}
      return { slug: f.replace(/\.md$/, ""), baslik, govde: govdeAyir(md) };
    });
}

const kac = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function onizlemeHtml(yazi, konu, tur) {
  return `<!doctype html><html lang="tr"><meta charset="utf-8"><title>Önizleme: ${kac(yazi.baslik)}</title>
<body style="font-family:system-ui;max-width:760px;margin:40px auto;padding:0 16px;line-height:1.6">
<p style="color:#666">Konu ${konu.no} · denetimden ${tur}. turda geçti · bu bir önizlemedir, yayınlanmadı</p>
<h1>${kac(yazi.baslik)}</h1><p><em>${kac(yazi.aciklama)}</em></p><p>Etiketler: ${yazi.etiketler.map(kac).join(", ")}</p>
<pre style="white-space:pre-wrap;font-family:inherit">${kac(yazi.govde_md)}</pre></body></html>`;
}

export async function calistir({ kok, arg, ortam, yaziUret }) {
  const DENEME = arg.includes("--deneme");
  const NO = arg.includes("--no") ? Number(arg[arg.indexOf("--no") + 1]) : null;
  try {
    const ayarlar = jsonOku("ayarlar.json", kok);
    const konular = konulariDogrula(jsonOku("konular.json", kok));
    const kurallar = jsonOku("kurallar.json", kok);
    const durum = jsonOku("durum.json", kok);
    const talimat = readFileSync(join(kok, "talimat.md"), "utf8");
    const tarih = bugun(ayarlar.saat_dilimi);
    if (durum.gunluk.tarih !== tarih) durum.gunluk = { tarih, yazi: 0 };

    let konu;
    if (NO) {
      konu = konular.find((k) => k.no === NO);
      if (!konu) throw new Error(`konular.json içinde ${NO} numaralı konu yok.`);
    } else {
      if (!DENEME && kotaDolu(durum, ayarlar, tarih)) {
        console.log(`Bugünün kotası dolu (${durum.gunluk.yazi}/${ayarlar.gunluk_yazi}). Yarın devam edilecek.`);
        return 0;
      }
      konu = siradakiKonu(konular, durum);
      if (!konu) {
        console.log("Tüm konular yazıldı. konular.json dosyasına yeni konu ekleyin.");
        return 0;
      }
    }
    if (!ortam.ANTHROPIC_API_KEY) throw new Error("Secret eklenmemiş: ANTHROPIC_API_KEY (Settings → Secrets and variables → Actions)");

    console.log(`Konu ${konu.no}: ${konu.baslik}`);
    const arsiv = arsiviOku(kok);
    const { yazi, tur } = await yaziUret({
      konu,
      talimat,
      kurallar,
      ayarlar,
      oncekiBasliklar: arsiv.map((a) => a.baslik),
      denetle: (y) => denetle(y, { kurallar, arsiv }),
    });
    console.log(`Denetim geçti (${tur}. tur).`);

    const slug = slugYap(yazi.baslik, new Set(arsiv.map((a) => a.slug)));
    const md = yaziMd({ ...yazi, tarih });
    if (DENEME) {
      mkdirSync(join(kok, "cikti"), { recursive: true });
      writeFileSync(join(kok, "cikti", `${slug}.md`), md);
      writeFileSync(join(kok, "cikti", "onizleme.html"), onizlemeHtml(yazi, konu, tur));
      console.log("Deneme bitti, yayınlanmadı. Önizleme: cikti/onizleme.html");
      return 0;
    }
    mkdirSync(join(kok, YAZILAR), { recursive: true });
    writeFileSync(join(kok, YAZILAR, `${slug}.md`), md);
    durum.yazilanlar[konu.no] = { slug, tarih };
    durum.gunluk.yazi++;
    writeFileSync(join(kok, "durum.json"), JSON.stringify(durum, null, 2) + "\n");
    console.log(`Yazı eklendi: ${YAZILAR}/${slug}.md`);
    return 0;
  } catch (e) {
    console.log(`::error::${e.message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { yaziUret } = await import("./claude.mjs");
  process.exit(await calistir({ kok: process.cwd(), arg: process.argv.slice(2), ortam: process.env, yaziUret }));
}
