// Claude'a yazıyı yazdırır, denetler ve gerekirse aynı konuşmada düzelttirir.
// Akış: talimat.md + konu → Claude yazar → denetim → sorun varsa "şunları düzelt" → tekrar denetim.
// Claude'un yazı tarzını değiştirmek için bu dosyaya değil, talimat.md dosyasına dokunun.
import Anthropic from "@anthropic-ai/sdk";

// Claude'dan istediğimiz cevabın kalıbı: her zaman bu dört alanı içeren bir JSON döner.
const SEMA = {
  type: "object",
  properties: {
    baslik: { type: "string", description: "Yazının başlığı, en fazla 70 karakter" },
    aciklama: { type: "string", description: "Arama sonuçlarında görünecek kısa açıklama" },
    etiketler: { type: "array", items: { type: "string" } },
    govde_md: { type: "string", description: "Yazının kendisi, Markdown, ## ara başlıklarla" },
  },
  required: ["baslik", "aciklama", "etiketler", "govde_md"],
  additionalProperties: false,
};

function ilkMesaj({ konu, kurallar: k, oncekiBasliklar }) {
  return [
    `Konu: ${konu.baslik}`,
    konu.notlar ? `Notlar: ${konu.notlar}` : "",
    "",
    "Kurallar:",
    `- Yazı ${k.kelime[0]}–${k.kelime[1]} kelime olsun.`,
    `- En az ${k.en_az_ara_baslik} ara başlık (##) kullan.`,
    `- Açıklama ${k.aciklama_karakter[0]}–${k.aciklama_karakter[1]} karakter olsun.`,
    `- ${k.etiket_sayisi[0]}–${k.etiket_sayisi[1]} etiket ver.`,
    `- Şu ifadeleri kullanma: ${k.yasak_kaliplar.map((x) => `"${x}"`).join(", ")}.`,
    oncekiBasliklar.length ? `\nDaha önce yazılan yazılar (bunları tekrar etme, farklı bir açıdan yaz):\n${oncekiBasliklar.map((b) => `- ${b}`).join("\n")}` : "",
  ]
    .filter((s) => s !== "")
    .join("\n");
}

async function cagir(client, { talimat, ayarlar, messages }) {
  const yanit = await client.beta.messages
    .stream({
      model: ayarlar.model,
      max_tokens: 32000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      thinking: { type: "adaptive" },
      output_config: { effort: ayarlar.effort, format: { type: "json_schema", schema: SEMA } },
      system: [{ type: "text", text: talimat, cache_control: { type: "ephemeral" } }],
      messages,
    })
    .finalMessage();
  if (yanit.stop_reason === "refusal") throw new Error("Claude bu konuda yazmayı reddetti. Konuyu değiştirip tekrar deneyin.");
  if (yanit.stop_reason === "max_tokens") throw new Error("Yanıt kesildi (max_tokens).");
  const u = yanit.usage;
  console.log(`  Claude: girdi ${u.input_tokens} token, önbellekten ${u.cache_read_input_tokens ?? 0}, çıktı ${u.output_tokens}`);
  const json = yanit.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return { yanit, yazi: JSON.parse(json) };
}

export async function yaziUret({ konu, talimat, kurallar, ayarlar, oncekiBasliklar, denetle, client }) {
  client ??= new Anthropic();
  const messages = [{ role: "user", content: ilkMesaj({ konu, kurallar, oncekiBasliklar }) }];
  const enFazla = 1 + kurallar.en_fazla_duzeltme_turu;
  let hatalar = [];
  for (let tur = 1; tur <= enFazla; tur++) {
    const { yanit, yazi } = await cagir(client, { talimat, ayarlar, messages });
    hatalar = denetle(yazi);
    if (!hatalar.length) return { yazi, tur };
    console.log(`  ${tur}. tur denetimden geçmedi: ${hatalar.join(" | ")}`);
    // Claude'un cevabını konuşmaya olduğu gibi ekleyip düzeltme istiyoruz.
    messages.push({ role: "assistant", content: yanit.content });
    messages.push({ role: "user", content: `Denetim şu sorunları buldu, tüm yazıyı düzelterek aynı biçimde tekrar ver:\n${hatalar.map((h) => `- ${h}`).join("\n")}` });
  }
  throw new Error(`Yazı ${enFazla} turda denetimden geçemedi: ${hatalar.join("; ")}`);
}
