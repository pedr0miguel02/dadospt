// As páginas da comunicação social: a página de anúncios (lib/publicidade.ts) tem áreas proporcionais aos valores, as
// presenças nos noticiários somam o que a ERC publica e as sondagens usam a margem de erro das fichas técnicas.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { somar } from "../lib/partidosTv.ts";
import { arrumar } from "../lib/publicidade.ts";
import { margem } from "../lib/sondagens.ts";

const ler = (f) => JSON.parse(readFileSync(new URL(`../../data/temas/${f}.json`, import.meta.url), "utf-8"));

test("cada anúncio tem a área que lhe cabe e nenhum tapa outro", () => {
  const p = ler("publicidade-estado"), m = new Map();
  for (const c of p.campanhas) for (const [k, v] of c.l) m.set(k, (m.get(k) ?? 0) + v);
  const l = [...m].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 64).map(([k, v]) => ({ k, v })), soma = l.reduce((s, x) => s + x.v, 0);
  for (const [w, h] of [[320, 420], [390, 600], [900, 560], [1160, 700]]) {
    const r = arrumar(l, w, h);
    assert.equal(r.length, l.length);
    for (const c of r) {
      assert.ok(Math.abs((c.w * c.h) / (w * h) - c.v / soma) < 1e-9, `${w}: área de ${c.k}`);
      assert.ok(c.x >= -1e-6 && c.y >= -1e-6 && c.x + c.w <= w + 1e-6 && c.y + c.h <= h + 1e-6, `${w}: ${c.k} sai da página`);
    }
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
      const a = r[i], b = r[j], sx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), sy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      assert.ok(sx < 1e-6 || sy < 1e-6, `${w}: ${a.k} e ${b.k} tapam-se`);
    }
  }
});

test("as presenças somadas por grupo são as do canal", () => {
  const d = ler("partidos-tv");
  for (const [ano, canais] of Object.entries(d.anos)) for (const [canal, l] of Object.entries(canais)) {
    const s = somar([l]);
    assert.equal(s.n, l.reduce((x, y) => x + y[2], 0), `${ano} ${canal}`);
    assert.equal(Object.values(s.g).reduce((x, y) => x + y.n, 0), s.n, `${ano} ${canal}`);
  }
  for (const c of d.campanhas) for (const [canal, [, v]] of Object.entries(c.canais)) {
    assert.equal(v.length, c.linhas.length, `${c.id} ${canal}`);
    assert.ok(Math.abs(v.reduce((x, y) => x + y, 0) - 100) < 12, `${c.id} ${canal}: soma ${v.reduce((x, y) => x + y, 0)}`);
  }
});

test("a margem de erro máxima é a das fichas técnicas", () => {
  for (const s of ler("sondagens").sondagens) assert.ok(Math.abs(margem(50, s.pessoas) - s.erro) < 0.16, `${s.n}: ${margem(50, s.pessoas)} em vez de ${s.erro}`);
});

test("os logótipos das empresas do Estado e os símbolos dos partidos existem em PNG, e não há logótipos de canais", () => {
  assert.ok(!existsSync(new URL("../public/canais", import.meta.url)));
  for (const [f, pasta] of [["logotiposEmpresas", "empresas-estado"], ["simbolosPartidos", "partidos"]]) {
    const t = JSON.parse(readFileSync(new URL(`../lib/${f}.json`, import.meta.url), "utf-8"));
    for (const [k, [w, h]] of Object.entries(t)) {
      const u = new URL(`../public/${pasta}/${k}.png`, import.meta.url);
      assert.ok(existsSync(u), k);
      const b = readFileSync(u);
      assert.ok(Math.abs(b.readUInt32BE(16) / b.readUInt32BE(20) - w / h) < 0.05, `${k}: proporção`);
    }
  }
});
