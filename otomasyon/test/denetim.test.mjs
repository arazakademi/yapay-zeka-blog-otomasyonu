import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { denetle } from "../denetim.mjs";

const kurallar = JSON.parse(readFileSync(new URL("../../kurallar.json", import.meta.url)));
const kelimeler = (n, tohum = "") => Array.from({ length: n }, (_, i) => `kelime${tohum}${i}`).join(" ");
const iyiYazi = (ek = {}) => ({
  baslik: "Evde kompost nasıl yapılır",
  aciklama: "a".repeat(130),
  etiketler: ["bahçe", "geri dönüşüm", "ev"],
  govde_md: `## Birinci bölüm\n\n${kelimeler(350)}\n\n## İkinci bölüm\n\n${kelimeler(350, "b")}`,
  ...ek,
});

test("kurallara uyan yazı geçer", () => {
  assert.deepEqual(denetle(iyiYazi(), { kurallar, arsiv: [] }), []);
});
test("kısa yazı kelime hatası verir", () => {
  const h = denetle(iyiYazi({ govde_md: `## a\n\n## b\n\n${kelimeler(296)}` }), { kurallar, arsiv: [] });
  assert.equal(h.length, 1);
  assert.match(h[0], /kelime/);
  assert.match(h[0], /\b29[68]\b/);
});
test("tek ara başlık hatası", () => {
  const h = denetle(iyiYazi({ govde_md: `## Tek\n\n${kelimeler(700)}` }), { kurallar, arsiv: [] });
  assert.match(h.join("\n"), /ara başlık/);
});
test("kısa açıklama hatası", () => {
  const h = denetle(iyiYazi({ aciklama: "kısa" }), { kurallar, arsiv: [] });
  assert.match(h.join("\n"), /açıklama/i);
});
test("etiket sayısı hatası", () => {
  const h = denetle(iyiYazi({ etiketler: ["tek"] }), { kurallar, arsiv: [] });
  assert.match(h.join("\n"), /etiket/i);
});
test("yasak kalıp büyük harfle de yakalanır", () => {
  const y = iyiYazi();
  y.govde_md = "Günümüzde herkes kompost yapıyor. " + y.govde_md;
  const h = denetle(y, { kurallar, arsiv: [] });
  assert.match(h.join("\n"), /"günümüzde"/);
});
test("arşivdeki yazıya çok benzeyen yazı reddedilir", () => {
  const y = iyiYazi();
  const h = denetle(y, { kurallar, arsiv: [{ baslik: "Eski yazı", govde: y.govde_md }] });
  assert.match(h.join("\n"), /benzer/);
  assert.match(h.join("\n"), /Eski yazı/);
});
test("birden fazla ihlal aynı listede döner", () => {
  const h = denetle(iyiYazi({ aciklama: "kısa", etiketler: [] }), { kurallar, arsiv: [] });
  assert.equal(h.length, 2);
});
