import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, cpSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { calistir, siradakiKonu, kotaDolu, konulariDogrula } from "../calistir.mjs";
import { bugun } from "../yardimci.mjs";

const KOK = new URL("../../", import.meta.url).pathname;
const ORTAM = { ANTHROPIC_API_KEY: "test-anahtari" };
const sahteYazi = (konu) => ({
  baslik: konu.baslik,
  aciklama: "a".repeat(130),
  etiketler: ["x", "y"],
  govde_md: "## Bir\n\nmetin\n\n## İki\n\nmetin",
});

function geciciProje() {
  const k = mkdtempSync(join(tmpdir(), "proje-"));
  for (const d of ["ayarlar.json", "konular.json", "kurallar.json", "talimat.md"]) cpSync(join(KOK, d), join(k, d));
  // durum.json repodakinden kopyalanmaz: ilk yazıdan sonra o dosya "bugün kota dolu" der ve testler bozulur.
  writeFileSync(join(k, "durum.json"), JSON.stringify({ gunluk: { tarih: null, yazi: 0 }, yazilanlar: {} }));
  mkdirSync(join(k, "src/content/yazilar"), { recursive: true });
  return k;
}
function sayac() {
  const f = async ({ konu }) => {
    f.cagri++;
    return { yazi: sahteYazi(konu), tur: 1 };
  };
  f.cagri = 0;
  return f;
}
const durumOku = (k) => JSON.parse(readFileSync(join(k, "durum.json"), "utf8"));

test("siradakiKonu yazılanları atlar, hepsi yazıldıysa null", () => {
  const konular = [{ no: 1, baslik: "a" }, { no: 2, baslik: "b" }];
  assert.equal(siradakiKonu(konular, { yazilanlar: { 1: {} } }).no, 2);
  assert.equal(siradakiKonu(konular, { yazilanlar: { 1: {}, 2: {} } }), null);
});
test("kotaDolu aynı gün dolu, başka gün boş", () => {
  const ayarlar = { gunluk_yazi: 1 };
  assert.equal(kotaDolu({ gunluk: { tarih: "2026-11-27", yazi: 1 } }, ayarlar, "2026-11-27"), true);
  assert.equal(kotaDolu({ gunluk: { tarih: "2026-11-26", yazi: 1 } }, ayarlar, "2026-11-27"), false);
});
test("konulariDogrula eksik başlığı ve tekrar eden no'yu söyler", () => {
  assert.throws(() => konulariDogrula({ konular: [{ no: 1, baslik: "a" }, { no: 2 }] }), /konular\.json.*2\. konu.*baslik/);
  assert.throws(() => konulariDogrula({ konular: [{ no: 3, baslik: "a" }, { no: 3, baslik: "b" }] }), /no: 3.*iki kez/);
});
test("calistir yazıyı ekler ve durumu kaydeder", async () => {
  const k = geciciProje();
  const uret = sayac();
  assert.equal(await calistir({ kok: k, arg: [], ortam: ORTAM, yaziUret: uret }), 0);
  const d = durumOku(k);
  const slug = d.yazilanlar["1"].slug;
  assert.equal(slug, "evde-kompost-nasil-yapilir");
  assert.ok(existsSync(join(k, "src/content/yazilar", `${slug}.md`)));
  assert.deepEqual(d.gunluk, { tarih: bugun(), yazi: 1 });
});
test("aynı gün ikinci çalışma kota dolu der, Claude çağrılmaz", async () => {
  const k = geciciProje();
  const uret = sayac();
  await calistir({ kok: k, arg: [], ortam: ORTAM, yaziUret: uret });
  assert.equal(await calistir({ kok: k, arg: [], ortam: ORTAM, yaziUret: uret }), 0);
  assert.equal(uret.cagri, 1);
  assert.equal(readdirSync(join(k, "src/content/yazilar")).length, 1);
});
test("--no kotayı yok sayar ve o konuyu yazar", async () => {
  const k = geciciProje();
  const uret = sayac();
  await calistir({ kok: k, arg: [], ortam: ORTAM, yaziUret: uret });
  assert.equal(await calistir({ kok: k, arg: ["--no", "5"], ortam: ORTAM, yaziUret: uret }), 0);
  assert.ok(durumOku(k).yazilanlar["5"]);
});
test("deneme modu önizleme yazar, durumu değiştirmez", async () => {
  const k = geciciProje();
  const once = readFileSync(join(k, "durum.json"));
  assert.equal(await calistir({ kok: k, arg: ["--deneme"], ortam: ORTAM, yaziUret: sayac() }), 0);
  assert.ok(existsSync(join(k, "cikti/onizleme.html")));
  assert.deepEqual(readFileSync(join(k, "durum.json")), once);
  assert.equal(readdirSync(join(k, "src/content/yazilar")).length, 0);
});
test("konular bitince Claude çağrılmaz, çalışma başarılı biter", async () => {
  const k = geciciProje();
  const d = durumOku(k);
  for (let i = 1; i <= 10; i++) d.yazilanlar[i] = { slug: `s${i}`, tarih: "2026-01-01" };
  writeFileSync(join(k, "durum.json"), JSON.stringify(d));
  const uret = sayac();
  assert.equal(await calistir({ kok: k, arg: [], ortam: ORTAM, yaziUret: uret }), 0);
  assert.equal(uret.cagri, 0);
});
test("API anahtarı yoksa kırmızı biter, Claude çağrılmaz", async () => {
  const k = geciciProje();
  const uret = sayac();
  assert.equal(await calistir({ kok: k, arg: [], ortam: {}, yaziUret: uret }), 1);
  assert.equal(uret.cagri, 0);
});
test("bozuk konular.json kırmızı biter, Claude çağrılmaz", async () => {
  const k = geciciProje();
  writeFileSync(join(k, "konular.json"), '{ "konular": [ { "no": 1, } ] }');
  const uret = sayac();
  assert.equal(await calistir({ kok: k, arg: [], ortam: ORTAM, yaziUret: uret }), 1);
  assert.equal(uret.cagri, 0);
});
test("Claude hata verirse kırmızı biter, durum değişmez", async () => {
  const k = geciciProje();
  const once = readFileSync(join(k, "durum.json"));
  const uret = async () => {
    throw new Error("Yazı 3 turda denetimden geçemedi");
  };
  assert.equal(await calistir({ kok: k, arg: [], ortam: ORTAM, yaziUret: uret }), 1);
  assert.deepEqual(readFileSync(join(k, "durum.json")), once);
});
test("arşivdeki yazı denetime ve önceki başlıklara verilir", async () => {
  const k = geciciProje();
  writeFileSync(join(k, "src/content/yazilar/eski.md"), '---\nbaslik: "Eski"\naciklama: "x"\ntarih: 2026-01-01\netiketler: []\n---\n\nEski gövde metni burada yazıyor bir iki üç dört.\n');
  let alinan;
  const uret = async (p) => {
    alinan = p;
    return { yazi: sahteYazi(p.konu), tur: 1 };
  };
  await calistir({ kok: k, arg: [], ortam: ORTAM, yaziUret: uret });
  assert.deepEqual(alinan.oncekiBasliklar, ["Eski"]);
  const benzer = { ...sahteYazi(alinan.konu), govde_md: "## a\n\n## b\n\nEski gövde metni burada yazıyor bir iki üç dört." };
  assert.match(alinan.denetle(benzer).join("\n"), /Eski/);
});
