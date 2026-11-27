import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bugun, slugYap, kelimeSay, araBaslikSay, shingle, benzerlik, yaziMd, govdeAyir, jsonOku } from "../yardimci.mjs";

test("slugYap Türkçe karakterleri çevirir", () => {
  assert.equal(slugYap("Çiğ Köfte İçin Ölçü: Şişe mi, Üç mü?"), "cig-kofte-icin-olcu-sise-mi-uc-mu");
});
test("slugYap çakışmada -2, -3 ekler", () => {
  assert.equal(slugYap("Deneme", new Set(["deneme"])), "deneme-2");
  assert.equal(slugYap("Deneme", new Set(["deneme", "deneme-2"])), "deneme-3");
});
test("kelimeSay markdown işaretlerini saymaz", () => {
  assert.equal(kelimeSay("## Başlık\n\nBir **iki** [üç](https://x.com) dört."), 5);
});
test("araBaslikSay yalnızca ## satırlarını sayar", () => {
  assert.equal(araBaslikSay("## a\nmetin\n### b\n## c"), 2);
});
test("benzerlik aynı metinde 1, boş kümede 0", () => {
  const s = shingle("bir iki üç dört beş altı yedi");
  assert.equal(benzerlik(s, s), 1);
  assert.equal(benzerlik(new Set(), s), 0);
});
test("yaziMd ve govdeAyir gidiş-dönüş", () => {
  const md = yaziMd({ baslik: 'A "B"', aciklama: "C", tarih: "2026-11-27", etiketler: ["x"], govde_md: "Gövde" });
  assert.match(md, /^---\nbaslik: "A \\"B\\""/);
  assert.equal(govdeAyir(md).trim(), "Gövde");
});
test("bugun YYYY-AA-GG döner", () => {
  assert.match(bugun(), /^\d{4}-\d{2}-\d{2}$/);
});
test("jsonOku bozuk dosyada anlaşılır hata verir", () => {
  const k = mkdtempSync(join(tmpdir(), "yrd-"));
  writeFileSync(join(k, "bozuk.json"), '{\n  "a": 1,\n}');
  assert.throws(() => jsonOku("bozuk.json", k), /bozuk\.json okunamadı: JSON hatası/);
});
test("jsonOku son elemandan sonraki fazla virgülün satırını söyler", () => {
  const k = mkdtempSync(join(tmpdir(), "yrd-"));
  writeFileSync(join(k, "konular.json"), '{\n  "konular": [\n    { "no": 1 },\n    { "no": 2 },\n  ]\n}');
  assert.throws(() => jsonOku("konular.json", k), /konular\.json okunamadı: JSON hatası \(satır 4\)/);
});
