// Os nomes à volta do mapa: nunca por cima dele, nem uns por cima dos outros, nem fora do desenho.
import assert from "node:assert/strict";
import { test } from "node:test";

import { anotar, silhueta } from "../lib/anotacoesMapa.ts";

const s = silhueta([[[100, 0], [200, 0], [200, 300], [100, 300]]]);
const quadro = [0, 300, 0, 300];
const pedido = (i, x, y, w = 60, h = 30) => ({ i, x, y, w, h });
const caixa = (n) => [n.lado === "e" ? n.tx - n.w : n.tx, n.ty - n.h / 2, n.lado === "e" ? n.tx : n.tx + n.w, n.ty + n.h / 2];

test("cada nome fica do lado mais perto, à altura do lugar, fora do mapa", () => {
  const [a, b] = anotar(s, [pedido(1, 110, 50), pedido(2, 190, 200)], quadro, 10, 20);
  assert.deepEqual([a.lado, a.ty, b.lado, b.ty], ["e", 50, "d", 200]);
  assert.ok(caixa(a)[2] <= 90 && caixa(b)[0] >= 210);
});

test("lugares muito juntos não se tapam e mantêm a ordem de cima para baixo", () => {
  const n = anotar(s, [pedido(1, 105, 100), pedido(2, 106, 104), pedido(3, 104, 110)], quadro, 10, 20);
  assert.equal(n.length, 3);
  for (const a of n) for (const b of n) if (a.i < b.i && a.lado === b.lado) assert.ok(Math.abs(a.ty - b.ty) >= 30 && (a.y - b.y) * (a.ty - b.ty) > 0);
  for (const a of n) { const c = caixa(a); assert.ok(c[0] >= 0 && c[1] >= 0 && c[2] <= 300 && c[3] <= 300); }
});

test("um nome que não cabe fica de fora e os botões do mapa não se tapam", () => {
  assert.equal(anotar(s, [pedido(1, 110, 50, 140)], quadro, 10, 20).length, 0);
  const [n] = anotar(s, [pedido(1, 110, 290)], quadro, 10, 20, [0, 220, 60, 300]);
  const c = caixa(n);
  assert.ok(n.lado === "d" || c[3] <= 220);
});
