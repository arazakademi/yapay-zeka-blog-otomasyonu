import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const yml = readFileSync(new URL("../../.github/workflows/gunluk-yazi.yml", import.meta.url), "utf8");

test("workflow kendi reposuna yazabilir", () => assert.match(yml, /contents: write/));
test("her gün TR 09:10'da çalışır", () => assert.match(yml, /cron: "10 6 \* \* \*"/));
test("commit kullanıcının adıyla atılır (Vercel botu yayınlamayabilir)", () => {
  assert.match(yml, /github\.actor_id/);
  assert.doesNotMatch(yml, /github-actions\[bot\]/);
});
test("gönderim başarısızsa adım kırmızı biter", () => assert.match(yml, /exit 1/));
test("tek secret ANTHROPIC_API_KEY", () => {
  const secretler = [...yml.matchAll(/secrets\.(\w+)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(secretler)], ["ANTHROPIC_API_KEY"]);
});
test("checkout dalın en güncel halini alır (sıradaki çalışma eski durum.json görmesin)", () =>
  assert.match(yml, /actions\/checkout@v5\s*\n\s*with:\s*\n\s*ref: \$\{\{ github\.ref_name \}\}/));
