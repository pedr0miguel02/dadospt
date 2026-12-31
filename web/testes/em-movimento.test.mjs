/** O mapa «Em movimento»: as funções que entregam posições, horários e avisos, a hora de Lisboa e o movimento dos veículos. Os valores são fictícios. */
import assert from "node:assert/strict";
import { gunzipSync, gzipSync } from "node:zlib";
import { afterEach, test } from "node:test";

import { GET as avisos, lerAvisos } from "../api/avisos.mjs";
import { GET as horarios } from "../api/horarios.mjs";
import { GET as veiculos, codigo, lerCarris, lerHub, lerStcp } from "../api/veiculos.mjs";
import * as hora from "../components/emMovimento/relogio.js";
import { Frota } from "../components/emMovimento/vivo.js";
import { abrirPacote, dividirRuas, dividirSitios, juntarMosaicos } from "../scripts/mapa-base.mjs";

const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; });
const pedido = (c) => new Request(`https://exemplo.pt${c}`), T = Date.UTC(2026, 11, 29, 12);

test("código da viagem igual ao do construtor dos horários", () => assert.equal(codigo("abc"), 4712721)); // pipeline/tests/test_viagens.py

test("posições: a zona tem de existir e não se aceita mais nada no endereço", async () => {
  let n = 0;
  globalThis.fetch = async () => { n++; return Response.json({ data: [] }); };
  for (const q of ["", "?z=xx", "?z=lx&x=1", "?z=lx&z=po", "?z=constructor", "?x=lx"]) assert.equal((await veiculos(pedido(`/api/veiculos${q}`))).status, 404, q);
  assert.equal(n, 0);
  const r = await veiculos(pedido("/api/veiculos?z=ma"));
  assert.equal(r.status, 200);
  assert.match(r.headers.get("CDN-Cache-Control"), /s-maxage=19/);
  assert.equal(n, 1);
});

test("posições: uma fonte em baixo não apaga as outras", async () => {
  globalThis.fetch = async (u) => { if (String(u).includes("carris")) throw new Error("em baixo"); return Response.json({ data: [] }); };
  const d = await (await veiculos(pedido("/api/veiculos?z=lx"))).json();
  assert.deepEqual(d.falhas, ["Carris"]);
  globalThis.fetch = async () => { throw new Error("em baixo"); };
  const r = await veiculos(pedido("/api/veiculos?z=lx"));
  assert.equal(r.status, 502);
  assert.equal(r.headers.get("Cache-Control"), "no-store");
});

test("posições: ficam de fora as antigas, as sem coordenadas e as de empresas desconhecidas", () => {
  const v = (x) => ({ agency_id: "LA77N", vehicle_id: "[LA77N]7", route_short_name: "1001", trip_id: "abc", direction_id: "1", longitude: -9.1, latitude: 38.7, bearing: 90, created_at: T - 30_000, ...x });
  const r = lerHub({ data: [v({}), v({ created_at: T - 600_000 }), v({ latitude: null }), v({ latitude: 0, longitude: 0 }), v({ agency_id: "outra" })] }, T);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0], ["LA77N7", "CM", "1001", 4712721, 2, -910000, 3870000, 90, 30]);
  assert.equal(lerHub({ data: [v({ agency_id: "IA2N9", route_short_name: "Vm" })] }, T)[0][2], "Vermelha");
  const s = lerStcp([{ id: "urn:ngsi-ld:Vehicle:porto:stcp:bus:3555", annotations: { value: ["stcp:route:200", "stcp:sentido:0"] }, location: { value: { coordinates: [-8.61, 41.15] } }, bearing: { value: 10 }, observationDateTime: { value: new Date(T - 20_000).toISOString() } }, {}], T);
  assert.deepEqual(s, [["ST3555", "ST", "200", -1, 1, -861000, 4115000, 10, 20]]);
  assert.throws(() => lerCarris(Uint8Array.from([18, 200, 1, 2]), T));
});

test("horários: só os ficheiros certos, e um erro não fica guardado", async () => {
  let n = 0;
  globalThis.fetch = async () => { n++; return new Response("{}"); };
  const parte = "lx-2026-12-29-0123456789.bin";
  for (const q of ["", "?x=1", "?f=", "?f=README.md", "?f=../main/x.bin", `?f=${parte}&x=1`, `?f=xx-${parte.slice(3)}`, "?f=lx-rede.bin", "?f=indice.json&f=indice.json"]) assert.equal((await horarios(pedido(`/api/horarios${q}`))).status, 404, q);
  assert.equal(n, 0);
  const i = await horarios(pedido("/api/horarios?f=indice.json"));
  assert.equal(i.status, 200);
  assert.match(i.headers.get("CDN-Cache-Control"), /s-maxage=300/);
  // uma página em vez do ficheiro não se guarda; uma parte substituída diz que já não existe
  for (const [resposta, estado] of [[new Response("<html>"), 502], [new Response("", { status: 404 }), 404], [new Response("", { status: 500 }), 502]]) {
    globalThis.fetch = async () => resposta;
    const r = await horarios(pedido(`/api/horarios?f=${parte}`));
    assert.equal(r.status, estado);
    assert.equal(r.headers.get("Cache-Control"), "no-store");
  }
  globalThis.fetch = async (u) => { assert.ok(String(u).endsWith(`/horarios/${parte}`)); return new Response(gzipSync("x")); };
  assert.match((await horarios(pedido(`/api/horarios?f=${parte}`))).headers.get("Cache-Control"), /immutable/);
});

test("avisos: linhas, datas e ordem", async () => {
  const a = (x) => ({ agency_id: "LA77N", title: "Linha 1001 :  Desvio", description: "a\r\n\r\nb", active_period_start_date: T - 1000, active_period_end_date: null, reference_type: "lines", references: [{ parent_id: "[LA77N]1001_0" }], ...x });
  const L = lerAvisos({ data: [a({ active_period_start_date: T + 9e6, title: "depois" }), a({}), a({ active_period_end_date: T - 1 }), a({ agency_id: "x" }), a({ agency_id: "IA2N9", references: [{ parent_id: "4" }] })] }, T);
  assert.deepEqual(L.map((x) => x.t), ["Linha 1001: Desvio", "Linha 1001: Desvio", "depois"]);
  assert.deepEqual(L[0], { e: "CM", t: "Linha 1001: Desvio", d: "a\nb", a: T / 1000 - 1, b: null, l: ["1001"] });
  assert.deepEqual(L[1].l, ["Vermelha"]);
  assert.throws(() => lerAvisos({ erro: 1 }, T));
  globalThis.fetch = async () => Response.json({ erro: 1 });
  assert.equal((await avisos(pedido("/api/avisos"))).status, 502);
});

test("a hora é a de Lisboa, no inverno, no verão e nos dias em que muda", () => {
  assert.equal(hora.zero("2026-12-29"), Date.UTC(2026, 11, 29) / 1000);
  assert.equal(hora.zero("2026-07-01"), Date.UTC(2026, 5, 30, 23) / 1000);
  // Nos horários, o dia começa doze horas antes do meio-dia: a 28 de março de 2027 os relógios adiantam uma hora
  assert.equal(hora.zero("2027-03-28"), Date.UTC(2027, 2, 27, 23) / 1000);
  assert.equal(hora.dia(Date.UTC(2026, 6, 1, 23, 30) / 1000), "2026-07-02");
  assert.equal(hora.hms(Date.UTC(2026, 11, 29, 20, 19, 5) / 1000), "20:19:05");
  assert.equal(hora.maisDias("2026-12-31", 1), "2027-01-01");
  assert.equal(hora.semanaDia("2027-01-01"), "sexta-feira, 1 de janeiro");
  assert.equal(hora.diaCurto("2026-12-31"), "quinta, 31/12");
});

/** Um percurso a direito, para norte, com cerca de onze quilómetros. */
const RETA = { 5: { g: [[-9.1, 38.7], [-9.1, 38.75], [-9.1, 38.8]], est: [["A", 0], ["B", 5000], ["C", 11000]], dest: "C" } };
/** Corre a frota no tempo e devolve, por instante, a posição no percurso e se o veículo está à vista. */
function corre(posicoes, ate) {
  const f = new Frota({}), saida = [];
  for (let t = 1000; t < ate; t += .1) {
    for (const [chega, q, s] of posicoes) if (Math.abs(chega - t) < .05) f.recebe({ novos: RETA, v: [["x", "CM", "1", 5, q, s]] }, t);
    f.passo(t, .1);
    if (f.todos[0]) saida.push([f.todos[0].dist, f.todos[0].alfa, f.todos[0].espera]);
  }
  return { saida, f };
}

test("um veículo nunca anda para trás nem dá saltos, mesmo com posições irregulares", () => {
  const { saida } = corre([[1000, 970, 1000], [1015, 990, 1150], [1045, 1015, 1300], [1060, 1050, 1290], [1100, 1085, 1700], [1115, 1100, 1900], [1130, 1118, 2010]], 1200);
  for (let i = 1; i < saida.length; i++) {
    if (saida[i][1] < 1 || saida[i - 1][1] < 1) continue;
    const d = saida[i][0] - saida[i - 1][0];
    assert.ok(d >= -.01, `recuou ${d} m`);
    assert.ok(d < 6, `saltou ${d} m`);
  }
  assert.ok(Math.abs(saida.at(-1)[0] - 2010) < 1, "acaba na última posição recebida");
  assert.equal(saida.at(-1)[2], true);
});

test("um veículo que muda de sítio desaparece e reaparece, sem atravessar o mapa", () => {
  const { saida } = corre([[1000, 990, 1000], [1015, 1005, 9000]], 1060);
  const passo = saida.findIndex((x, i) => i && x[0] - saida[i - 1][0] > 1000);
  assert.ok(passo > 0 && saida[passo][1] < .5);
});

test("sem posições novas, o veículo sai do mapa", () => {
  const { f } = corre([[1000, 990, 1000]], 1300);
  assert.equal(f.todos.length, 0);
});

test("pacotes do mapa de fundo: só mosaicos com a morada certa", () => {
  const faz = (indice, dados) => { const j = Buffer.from(JSON.stringify(indice)), n = Buffer.alloc(4); n.writeUInt32LE(j.length); return Buffer.concat([n, j, dados]); };
  assert.deepEqual(abrirPacote(faz({ "4/7/6": [0, 2] }, Buffer.from("ab"))).map(([k, b]) => [k, b.toString()]), [["4/7/6", "ab"]]);
  assert.throws(() => abrirPacote(faz({ "../x": [0, 2] }, Buffer.from("ab"))));
  assert.throws(() => abrirPacote(faz({ "4/7/6": [0, 9] }, Buffer.from("ab"))));
});

test("mosaicos: juntam-se em blocos de vizinhos, sem perder nem repetir nenhum, e o que se vê ao abrir em Lisboa vem num só", () => {
  const M = new Map([["pais/8/121/98", "p"], ["reg/12/1943/1569", "a"], ["reg/12/1944/1568", "b"], ["reg/12/1942/1569", "c"], ["reg/12/2000/1600", "dd"], ["reg/12/2001/1601", "ee"], ["cid/13/4000/3200", "f"]].map(([k, v]) => [k, Buffer.from(v)]));
  const B = juntarMosaicos(M, 100), nomes = B.map(([nome]) => nome), iguais = B.flatMap(([, chaves, dados]) => {
    const n = dados.readUInt32LE(0), onde = JSON.parse(dados.subarray(4, 4 + n));
    assert.deepEqual(Object.keys(onde), chaves);
    return chaves.map((k) => [k, dados.subarray(4 + n + onde[k][0], 4 + n + onde[k][0] + onde[k][1]).toString()]);
  });
  assert.deepEqual(iguais.sort(), [...M].map(([k, v]) => [k, v.toString()]).sort());
  assert.deepEqual(B.find(([nome]) => nome === "abertura-lx")[1], ["pais/8/121/98", "reg/12/1943/1569", "reg/12/1944/1568"]);
  assert.equal(new Set(nomes).size, nomes.length);
  assert.equal(B.length, 4); // abertura, lados, o par de vizinhos e o de outra camada
  assert.equal(juntarMosaicos(M, 2).length, 5); // com um limite pequeno, os vizinhos separam-se
});

test("ruas: os nomes dividem-se por zona e os quadros a pé em quadrados, sem perder nenhum", () => {
  const x = [-914000, 53000, 2000], y = [3871000, 244000, 1000]; // Lisboa, Porto, Porto
  const d = { f: [["Lisboa", "Lisboa"], ["Sé", "Porto"]], n: "Rua A\nRua B\nAeroporto", t: "rra", r: "550", l: [0, 1, 1], x, y };
  const S = Object.fromEntries(dividirSitios(gzipSync(JSON.stringify(d))).map(([z, b]) => [z, JSON.parse(gunzipSync(b))]));
  assert.deepEqual(Object.keys(S).sort(), ["destaques", "lx", "po"]);
  assert.deepEqual([S.po.n, S.po.f, S.po.l, S.po.x, S.po.y], ["Rua B\nAeroporto", [["Sé", "Porto"]], [0, 0], [-861000, 2000], [4115000, 1000]]);
  assert.deepEqual([S.destaques.n, S.destaques.x, S.destaques.z], ["Aeroporto", [-859000], "1"]);
  assert.throws(() => dividirSitios(gzipSync(JSON.stringify({ ...d, x: [0, 0, 0] }))), /fora das zonas/);
  const q = [[4, 8], [7, 11], [8, 8]], cab = Buffer.from(JSON.stringify({ q })), n = Buffer.alloc(4);
  n.writeUInt32LE(cab.length);
  const quadros = q.map((_, i) => Buffer.alloc(4608, i + 1)), R = new Map(dividirRuas(gzipSync(Buffer.concat([n, cab, ...quadros]))));
  assert.deepEqual([...R.keys()], ["1/2", "2/2"]);
  const b = gunzipSync(R.get("1/2"));
  assert.deepEqual([b.length, b.readUInt16LE(0), b[2], b[2 + 4608]], [2 + 2 * 4608, 1 | (1 << 15), 1, 2]);
  assert.throws(() => dividirRuas(gzipSync(Buffer.concat([n, cab, quadros[0]]))), /cortadas/);
});

/** Horários de brincar, no formato de pipeline/pipeline/viagens.py: o metro A–B na base e, na zona de Lisboa, a 736 da Carris de A para C, a pé de B. */
function horariosDeBrincar(dia, edicao = "0", desenho = false) {
  const n4 = (x) => { const b = Buffer.alloc(4); b.writeUInt32LE(x); return b; };
  const faz = (cab, escreve, resto = []) => {
    const o = [], u = (v) => { while (v > 127) { o.push((v & 127) | 128); v = Math.floor(v / 128); } o.push(v); };
    escreve(u, (v) => u(v >= 0 ? v * 2 : -v * 2 - 1));
    const j = Buffer.from(JSON.stringify({ v: 3, ...cab }));
    return gzipSync(Buffer.concat([n4(j.length), j, n4(o.length), Buffer.from(o), Buffer.from(resto)]));
  };
  const nome = (x) => `${x}-${edicao.repeat(10)}.bin`, F = {}, c = codigo("abc"), bytes = [c & 255, (c >> 8) & 255, c >> 16];
  F[nome("base-rede")] = faz({ nb: 0, ns: 2, np: 1, ng: 0, nomes: ["A", "B"], linhas: [[0, "Azul"]] }, (u, z) => { u(0); z(-915000); z(3870000); u(1); z(0); z(2000); u(0); u(1); u(1); u(2); z(0); z(1); });
  F[nome("base-pe")] = faz({ rede: nome("base-rede") }, (u) => u(0));
  F[nome(`base-${dia}`)] = faz({ rede: nome("base-rede"), codigo: [] }, (u, z) => { u(1); u(1); u(300); u(0); z(36000); u(0); });
  F[nome("lx-rede")] = faz({ nb: 2, ns: 1, np: 2, ng: desenho ? 2 : 0, nomes: ["C"], linhas: [[4, "736"], [4, "28E"]], rotas: { 199: "736", 75: "28E" } }, (u, z) => {
    u(0); z(-915000); z(3874000); // C, dois quilómetros a norte de B
    if (desenho) { u(0); u(0); u(1); u(3); z(0); z(1); z(1); } // 736: A → B → C, com o desenho das ruas
    else { u(0); u(0); u(1); u(2); z(0); z(2); } // 736: A → C
    u(1); u(0); u(1); u(2); z(2); z(-2); // 28E: C → A
    if (!desenho) return;
    u(0); z(1); u(6); for (const y of [0, 1000, 1000]) { z(0); z(y); } // de A a B, com um ponto a meio
    u(1); z(1); u(4); for (const y of [0, 2000]) { z(0); z(y); } // de B a C: começa no ponto onde o troço anterior acabou
  });
  F[nome("lx-pe")] = faz({ rede: nome("lx-rede") }, (u, z) => { u(1); u(1); u(1); z(1); u(400); });
  // as duas viagens têm o mesmo código: só a linha diz qual é
  F[nome(`lx-${dia}`)] = faz({ rede: nome("lx-rede"), codigo: [4] }, (u, z) => { for (let k = 0; k < 2; k++) { u(1); u(1); if (desenho && !k) { u(300); u(0); u(300); } else u(600); u(0); z(36000); u(0); } }, [...bytes, ...bytes]);
  const parte = (z, area, linhas) => ({ rede: nome(`${z}-rede`), pe: nome(`${z}-pe`), dias: { [dia]: nome(`${z}-${dia}`) }, area, linhas });
  F["indice.json"] = JSON.stringify({ v: 3, gerado: "", de: dia, dias: 1, emp: ["ML", "MP", "CP", "FT", "CA"], conta: { ML: [1] }, partes: { base: parte("base", [-9.2, 38.6, -9.1, 38.8], [[0, "Azul"]]), lx: parte("lx", [-9.2, 38.6, -9.1, 38.8], [[4, "736"], [4, "28E"]]) } });
  return F;
}

test("horários por partes: só se descarrega o que faz falta, e tudo se junta numa rede", async () => {
  const respostas = new Map(), pedidos = [];
  let F = horariosDeBrincar("2026-12-29"), base = 0;
  globalThis.self = globalThis;
  globalThis.postMessage = ({ id, r, erro }) => respostas.set(id, erro ? { erro } : r);
  globalThis.fetch = async (u) => { const f = String(u).split("/").pop(); pedidos.push(f); return f in F ? new Response(F[f]) : new Response("", { status: 404 }); };
  await import("../components/emMovimento/motor.js");
  let n = 0;
  const pede = async (d) => { await globalThis.onmessage({ data: { id: ++n, ...d } }); return respostas.get(n); };
  assert.deepEqual(await pede({ f: "carrega", dia: "2026-12-29", pasta: "/x/", ruas: [] }), { de: "2026-12-29", dias: 1, gerado: "", conta: { ML: [1] }, greves: [] });
  assert.deepEqual(pedidos.map((f) => f.slice(0, 9)), ["indice.js", "base-rede", "base-2026"], "ao abrir vem só a base");
  assert.deepEqual(await pede({ f: "linhas" }), [["ML", "Azul"], ["CA", "736"], ["CA", "28E"]]);

  // a zona ainda não abriu: os autocarros esperam por ela, para nunca aparecerem com o número errado
  const v = (id, rota, cod) => [id, "CA", rota, cod, 1, -915000, 3871000, null, 20], V = [v("com a viagem", "199", codigo("abc")), v("sem a viagem", "199", 1), v("elétrico", "75", codigo("abc")), v("desconhecida", "555", 1)];
  assert.deepEqual((await pede({ f: "situa", t: T, v: V, soBase: true })).v, []);
  assert.equal(await pede({ f: "abre", zonas: ["lx"] }), true);
  assert.equal(pedidos.length, 5, "a rede da zona e o dia; os transbordos ficam para os itinerários");
  const r = await pede({ f: "situa", t: T, v: V });
  assert.deepEqual(r.v.map((x) => [x[0], x[2], x[3]]), [["com a viagem", "736", 1], ["sem a viagem", "736", 1], ["elétrico", "28E", 2], ["desconhecida", "", null]]);
  assert.ok(Math.abs(r.v[0][5] - 1112) < 3, "a um quilómetro da partida");
  assert.equal(r.novos[1].dest, "C");

  // Horas de chegada: a 736 sai às 10h00 e leva 600 s até C. Visto a um quilómetro (300 s de caminho) às 10h07, vai com dois minutos de atraso
  const s0 = r.v[0][5], meia = { f: "horas", veiculo: "com a viagem", p: 1, base: 0 };
  const chega = await pede({ ...meia, q: 36000 + (600 * s0) / 4448 + 120, s: s0 });
  assert.ok(Math.abs(chega[1] - 36720) < 3, String(chega));
  // antes da hora de partida, espera por ela; pelo horário, é a hora publicada
  assert.equal((await pede({ ...meia, q: 35400, s: 0 }))[1], 36600);
  assert.equal((await pede({ ...meia, veiculo: "outro", q: 36500, s: 900, partida: 36000 }))[1], 36600);
  assert.equal(await pede({ ...meia, p: 99, q: 1, s: 0 }), null);

  // uma zona que não existe no índice não é erro
  assert.equal(await pede({ f: "abre", zonas: ["at"] }), true);
  assert.equal((await pede({ f: "tracado", emp: "CA", linha: "736" })).length, 1);

  // para um itinerário vêm também os transbordos a pé
  const o = await pede({ f: "planeia", dia: "2026-12-29", de: [-9.15, 38.7], para: [-9.15, 38.72], t: 35000, chegar: false, sem: [] });
  assert.equal(pedidos.filter((f) => /-pe-/.test(f)).length, 2);
  assert.equal(o.opcoes[0].pernas.find((p) => p.m === "metro").linha, "Azul");
  assert.equal((await pede({ f: "planeia", dia: "2027-03-01", de: [-9.15, 38.7], para: [-9.15, 38.74], t: 35000, chegar: false, sem: [] })).erro, "semdia");

  // «chegar até» às 20h: o único metro do dia é o das 10h, muito mais cedo, e tem de aparecer
  assert.equal((await pede({ f: "planeia", dia: "2026-12-29", de: [-9.15, 38.7], para: [-9.15, 38.72], t: 72000, chegar: true, sem: [] })).opcoes[0].fim < 37500, true);

  // o nome de um metro do horário leva a hora de partida absoluta: à meia-noite, quem vai a meio da viagem continua a ser o mesmo
  assert.deepEqual((await pede({ f: "horario", emps: ["ML"], t: 36100, base: 1000 })).v.map((x) => x[0]), ["hML0-37000"]);

  // publicaram-se horários novos e os ficheiros mudaram de nome: recomeça com o índice novo e os percursos mudam de número
  base = pedidos.length;
  F = horariosDeBrincar("2026-12-30", "1");
  assert.equal((await pede({ f: "carrega", dia: "2026-12-30" })).de, "2026-12-30");
  assert.ok(pedidos.slice(base).includes("indice.json"));
  await pede({ f: "abre", zonas: ["lx"] });
  const s = await pede({ f: "situa", t: T + 60_000, v: V });
  assert.ok(s.v[0][3] > 1e6 && s.novos[s.v[0][3]].dest === "C");

  // Onde fica cada paragem ao longo do percurso: B está a meio, mesmo quando o troço que sai dela começa no ponto onde o anterior acabou
  F = { ...horariosDeBrincar("2026-12-31", "2", true) };
  await pede({ f: "carrega", dia: "2026-12-31" });
  await pede({ f: "abre", zonas: ["lx"] });
  const w = await pede({ f: "situa", t: T + 120_000, v: V }), est = w.novos[w.v[0][3]].est;
  assert.deepEqual(est.map(([n, d]) => [n, Math.round(d / 10)]), [["A", 0], ["B", 222], ["C", 445]]);
});

test("o número da linha pode chegar depois da posição, sem o veículo sair do mapa", () => {
  const f = new Frota({}), t = T / 1000, g = [[-9.15, 38.7], [-9.15, 38.72]];
  f.recebe({ novos: {}, v: [["a", "CA", "", null, t - 20, -9.15, 38.71, 0], ["b", "CA", "", null, t - 20, -9.15, 38.71, 0]] }, t);
  const [a, b] = f.todos;
  f.recebe({ novos: { 5: { g, est: [], dest: "A" } }, v: [["a", "CA", "736", 5, t - 5, 1300], ["b", "CA", "28E", 5, t - 5, 1300]] }, t + 1);
  assert.equal(f.porId.get("a"), a);
  assert.equal(a.l, "736");
  // um elétrico tem outra cor e outra forma: esse troca-se
  assert.notEqual(f.porId.get("b"), b);
  assert.equal(f.porId.get("b").grupo, "eletrico");
});

test("horas nas paragens: a que já passou, a prevista e a do horário", () => {
  const f = new Frota({}), t = 1000, g = [[-9.15, 38.7], [-9.15, 38.74]], est = [["A", 0], ["B", 1000], ["C", 3000]];
  f.recebe({ novos: { 5: { g, est, dest: "C" } }, v: [["a", "CA", "736", 5, t - 60, 500]] }, t);
  const v = f.porId.get("a");
  v.agora = t;
  assert.equal(v.horaEm(2), null, "sem horário não se inventa uma hora");
  v.recebe(t - 10, 1500, t);
  assert.ok(Math.abs(v.horaEm(1) - (t - 35)) < 2, "a meio entre duas posições");
  v.chega = [900, 980, 1200];
  assert.equal(v.horaEm(2), 1200);
  v.agora = 1300;
  assert.equal(v.horaEm(2), 1300, "nunca antes de agora");
  assert.deepEqual(v.proximas(9).map((x) => x[2]), [0, 1, 2].filter((i) => est[i][1] >= v.dist - 22));
});

test("um tipo de transporte de cada vez", () => {
  const f = new Frota({}), t = T / 1000;
  f.recebe({ novos: {}, v: [["a", "CA", "736", null, t - 20, -9.15, 38.71, 0], ["b", "CA", "28E", null, t - 20, -9.15, 38.71, 0], ["c", "TT", "Cacilhas", null, t - 20, -9.15, 38.69, 0]] }, t);
  const vistos = () => f.todos.filter((v) => f.mostra(v)).map((v) => v.id).sort().join("");
  assert.equal(vistos(), "abc");
  for (const [m, q] of [["bus", "a"], ["eletrico", "b"], ["barco", "c"], ["metro", ""]]) { f.modo = m; assert.equal(vistos(), q, m); }
  f.modo = null;
  f.fora.add("CA");
  assert.equal(vistos(), "bc");
});

test("uma greve só conta para os itinerários das horas em que não há serviço", () => {
  const z = hora.zero("2026-12-30"),
    metro = { e: "ML", a: z, b: z + 2 * 86400, ini: z + 86400, fora: [[z + 23 * 3600, z + 28 * 3600]] },
    parcial = { e: "CA", a: z, b: z + 2 * 86400, ini: z + 86400, fora: [] },
    em = (h1, h2) => hora.grevesEntre([metro, parcial], z + h1 * 3600, z + h2 * 3600).map((g) => g.e);
  // Na véspera, às 18h30, o metro ainda anda: o aviso não pode dizer que os itinerários não o usam
  assert.deepEqual(em(18.5, 19.5), []);
  assert.deepEqual(em(22.8, 23.4), ["ML"]);
  assert.deepEqual(em(25, 26), ["ML", "CA"]);
  assert.deepEqual(em(30, 31), ["CA"]);
});
