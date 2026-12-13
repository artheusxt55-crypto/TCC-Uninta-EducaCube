import test from "node:test";
import assert from "node:assert/strict";
import { sanitizarUrlMarkdown } from "../src/lib/url-segura.ts";

test("aceita http, https, mailto e caminho relativo seguro", () => {
  assert.equal(sanitizarUrlMarkdown("https://educacube.online/aura"), "https://educacube.online/aura");
  assert.equal(sanitizarUrlMarkdown("http://exemplo.org/docs?a=1"), "http://exemplo.org/docs?a=1");
  assert.equal(sanitizarUrlMarkdown("mailto:contato@educacube.online"), "mailto:contato@educacube.online");
  assert.equal(sanitizarUrlMarkdown("/biblioteca.html#top"), "/biblioteca.html#top");
});

test("bloqueia esquemas perigosos, ofuscacao e protocol-relative", () => {
  assert.equal(sanitizarUrlMarkdown("javascript:alert(1)"), null);
  assert.equal(sanitizarUrlMarkdown("  JaVaScRiPt:alert(document.cookie)  "), null);
  assert.equal(sanitizarUrlMarkdown("java\nscript:alert(1)"), null);
  assert.equal(sanitizarUrlMarkdown("java\tscript:alert(1)"), null);
  assert.equal(sanitizarUrlMarkdown("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(sanitizarUrlMarkdown("vbscript:msgbox(1)"), null);
  assert.equal(sanitizarUrlMarkdown("file:///etc/passwd"), null);
  assert.equal(sanitizarUrlMarkdown("//evil.example/phish"), null);
  assert.equal(sanitizarUrlMarkdown("/\\evil.example/phish"), null);
  assert.equal(sanitizarUrlMarkdown("   "), null);
});
