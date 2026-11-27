import { test } from "node:test";
import assert from "node:assert/strict";
import { yaziUret } from "../claude.mjs";

const yazi = { baslik: "B", aciklama: "A", etiketler: ["x"], govde_md: "G" };
const yanit = (ek = {}) => ({
  stop_reason: "end_turn",
  content: [{ type: "text", text: JSON.stringify(yazi) }],
  usage: { input_tokens: 10, output_tokens: 20, cache_read_input_tokens: 0 },
  ...ek,
});
function sahteClient(yanitlar) {
  const gonderilen = [];
  return {
    gonderilen,
    beta: {
      messages: {
        stream(params) {
          gonderilen.push(structuredClone(params));
          const y = yanitlar.shift();
          return { finalMessage: async () => y };
        },
      },
    },
  };
}
const temel = (client, hataSirasi) => ({
  konu: { no: 1, baslik: "Kompost", notlar: "koku" },
  talimat: "TALİMAT",
  kurallar: { kelime: [600, 1200], en_az_ara_baslik: 2, aciklama_karakter: [110, 160], etiket_sayisi: [2, 5], yasak_kaliplar: ["eşsiz"], en_fazla_duzeltme_turu: 2 },
  ayarlar: { model: "claude-opus-5-5", effort: "low" },
  oncekiBasliklar: ["Eski başlık"],
  denetle: () => hataSirasi.shift() ?? [],
  client,
});

test("ilk yanıt geçerse tek çağrı, doğru parametreler", async () => {
  const c = sahteClient([yanit()]);
  const s = await yaziUret(temel(c, [[]]));
  assert.equal(s.tur, 1);
  assert.deepEqual(s.yazi, yazi);
  assert.equal(c.gonderilen.length, 1);
  const p = c.gonderilen[0];
  assert.equal(p.model, "claude-opus-5-5");
  assert.equal(p.thinking.type, "adaptive");
  assert.equal(p.output_config.effort, "low");
  assert.equal(p.output_config.format.type, "json_schema");
  assert.equal(p.system[0].text, "TALİMAT");
  assert.match(p.messages[0].content, /Kompost/);
  assert.match(p.messages[0].content, /600/);
  assert.match(p.messages[0].content, /Eski başlık/);
});
test("ilk yanıt hatalıysa düzeltme turu, hata metni gönderilir", async () => {
  const c = sahteClient([yanit(), yanit()]);
  const s = await yaziUret(temel(c, [["Yazı 300 kelime"], []]));
  assert.equal(s.tur, 2);
  const m = c.gonderilen[1].messages;
  assert.equal(m.length, 3);
  assert.equal(m[1].role, "assistant");
  assert.match(m[2].content, /Yazı 300 kelime/);
});
test("hiç geçmezse 1 + en_fazla_duzeltme_turu çağrıdan sonra hata", async () => {
  const c = sahteClient([yanit(), yanit(), yanit()]);
  await assert.rejects(yaziUret(temel(c, [["h1"], ["h2"], ["h3"]])), /3 turda denetimden geçemedi: h3/);
  assert.equal(c.gonderilen.length, 3);
});
test("reddedilirse anlaşılır hata", async () => {
  const c = sahteClient([yanit({ stop_reason: "refusal" })]);
  await assert.rejects(yaziUret(temel(c, [[]])), /reddetti/);
});
test("max_tokens'ta kesilirse anlaşılır hata", async () => {
  const c = sahteClient([yanit({ stop_reason: "max_tokens" })]);
  await assert.rejects(yaziUret(temel(c, [[]])), /kesildi/);
});
