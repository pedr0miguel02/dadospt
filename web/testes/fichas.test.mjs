// As fichas da página do jogo online: cem euros ao todo, e o que uns perdem é o que os outros ganham.
import assert from "node:assert/strict";
import { test } from "node:test";

import { FIM, montar, PASSOS, saldos } from "../lib/fichas.ts";

const perto = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test("as fichas somam cem euros e acabam no lugar certo", () => {
  for (const [perde, estado] of [[5.2155, 1.5261], [21.9863, 0], [3.5973, 0], [10, 0], [30, 10]]) {
    const p = montar(perde, estado), fim = saldos(p, FIM + 5), apostado = saldos(p, PASSOS[1][0]);
    perto(p.reduce((a, x) => a + x.h, 0), 100);
    perto(apostado.jogadores, -100); perto(apostado.mesa, 100);
    perto(fim.jogadores, -perde); perto(fim.casas, perde - estado); perto(fim.estado, estado); perto(fim.mesa, 0);
    for (let t = 0; t < FIM; t += 0.13) { const s = saldos(p, t); perto(s.jogadores + s.casas + s.estado + s.mesa, 0); }
  }
});

test("cada passo acaba antes de o seguinte começar", () => {
  for (const x of [montar(21.9863, 0), montar(5.2155, 1.5261)]) {
    perto(saldos(x, PASSOS[0][1]).mesa, 100);
    perto(saldos(x, PASSOS[2][0]).casas, 0);
    perto(saldos(x, PASSOS[2][1]).mesa, 0);
  }
});
