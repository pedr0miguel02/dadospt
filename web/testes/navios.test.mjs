// Navios: leitura das posições, dos destinos e das escalas dos portos, e as três funções que as entregam.
import assert from "node:assert/strict";
import test from "node:test";

import { PORTOS as portos } from "../lib/portosMundo.mjs";
import { deVoluntario, destinoDe, familiaDe, imoValido, lerApl, lerApram, lerNavios, noMarPortugues, recetores, terminalDe, tipoLegivel } from "../lib/navios.mjs";
import { GET as navio, miniatura } from "../api/navio.mjs";
import { GET as navios } from "../api/navios.mjs";
import { GET as escalas } from "../api/portos.mjs";

const T = Date.parse("2026-12-30T04:00:00Z");
const barco = (p, c = [-9.3, 38.65]) => ({ type: "Feature", geometry: { type: "Point", coordinates: c }, properties: { mmsi: 636022640, name: "SONGA PANTHER", imo: 9947732, type: 70, length: 172, beam: 29, flag: "LR", sog: 8.24, cog: 45.5, heading: 47, nav_status: 0, destination: "PTLIS", eta: "12-30 01:00", draught: 9.7, position_at: "2026-12-30T03:59:30Z", source: "station:ed25519:abc", kind: "vessel", ...p } });
const comFetch = async (f, corpo) => { const antes = globalThis.fetch, erro = console.error; globalThis.fetch = f; console.error = () => {}; try { return await corpo(); } finally { globalThis.fetch = antes; console.error = erro; } };
const pede = (f, q = "") => f(new Request(`https://www.lusometro.pt/api/x${q}`));

test("número IMO: sete algarismos, com o de controlo certo", () => {
  assert.equal(imoValido("9839399"), "9839399"); assert.equal(imoValido(9947732), "9947732");
  for (const x of ["2223294", "9839398", "983939", "", null, "98393990"]) assert.equal(imoValido(x), null);
});

test("só as posições dos recetores de voluntários", () => {
  for (const f of ["station:ed25519:x", "udp:f7567bdb36c5", "mmsi:263", "peer:a/udp:b"]) assert.ok(deVoluntario(f));
  for (const f of ["aishub", "aisstream", "kystverket", "", null, undefined]) assert.ok(!deVoluntario(f));
  const v = lerNavios({ features: [barco({}), barco({ mmsi: 263000001, source: "aishub" }), barco({ mmsi: 263000002, source: undefined })] }, T, portos);
  assert.equal(v.length, 1);
  assert.deepEqual(v[0], ["636022640", "SONGA PANTHER", "9947732", 70, 172, 29, "LR", -930000, 3865000, 8.2, 46, 47, 0, ["Lisboa", "PT"], "12-30 01:00", 9.7, 30]);
});

test("posições velhas, fora das águas portuguesas, antenas e boias ficam de fora", () => {
  const fica = (p, c) => lerNavios({ features: [barco(p, c)] }, T, portos).length === 1;
  assert.ok(fica({ sog: 0, position_at: "2026-12-30T03:10:00Z" }) && !fica({ position_at: "2026-12-30T03:30:00Z" }) && !fica({ sog: 0, position_at: "2026-12-30T02:50:00Z" }));
  assert.ok(!fica({ kind: "base" }) && !fica({ mmsi: 992631001 }) && !fica({ mmsi: 2633139 }));
  assert.ok(!fica({}, [-8.75, 42.24]) && !fica({}, [-7.0, 37.1]) && fica({}, [-16.9, 32.6]) && fica({}, [-28.6, 38.5]) && !fica({}, [-3, 36]));
  assert.ok(noMarPortugues(-7.42, 37.1) && !noMarPortugues(-8.86, 41.88));
});

test("medidas e velocidades sem sentido não passam", () => {
  const [a] = lerNavios({ features: [barco({ length: 1022, beam: 0, sog: 102.3, flag: "??", name: "<b>X</b>@@" })] }, T, portos);
  assert.deepEqual([a[4], a[5], a[6], a[9]], [null, null, null, null]); assert.ok(!/[<>@]/.test(a[1]));
});

test("destino: código das Nações Unidas ou o texto da tripulação", () => {
  assert.deepEqual(destinoDe("PTLIS", portos), ["Lisboa", "PT"]); assert.deepEqual(destinoDe("PT LEI", portos), ["Leixões", "PT"]); assert.deepEqual(destinoDe("PTLEI>MAPTM", portos), ["Tânger Med", "MA"]);
  assert.deepEqual(destinoDe("PTFNC", portos), ["Funchal", "PT"]); assert.deepEqual(destinoDe("NLRTM", portos), ["Roterdão", "NL"]);
  assert.equal(destinoDe("cascais", portos), "CASCAIS"); assert.equal(destinoDe("PTXXX", portos), "PTXXX"); assert.equal(destinoDe("0", portos), null); assert.equal(destinoDe(null, portos), null);
});

test("recetores em Portugal que estão a trabalhar", () => {
  const e = (near, o = {}) => ({ station: "udp:1", source: "udp:1", near, last_age_s: 3, vessels: 4, ...o });
  assert.deepEqual(recetores([e("Madeira, Portugal"), e("Cascais, Portugal"), e("Nigrán, Spain"), e("Faro, Portugal", { last_age_s: 9000 }), e("Sines, Portugal", { source: "aishub" })]), ["Cascais", "Madeira"]);
  assert.deepEqual(recetores(null), []);
});

const APL = { navio: "SONGA PANTHER ", imo: "9947732", tipoNavioConstrucao: "Porta-Contentores", comprimento: 172, bandeira: "LR", nv_dataConstrucao: 2023, zona: "TERM CONTENT ALCANTARA /  LISCONT", portoProcedencia: "Vigo", portoDestino: "Portos Desconhecidos / Alto Mar (Ao Largo)", ata: "2026-12-30 00:32:", eta: "2026-12-30 01:00:", etd: "2026-12-31 17:00:", motivoEntrada: "Descarga / Carga", ent_email: "a@b.pt", ent_telefone: "213", ent_morada: "Rua", agente: "Agente" };
test("escalas do Porto de Lisboa: sem repetições nem contactos", () => {
  const v = lerApl([APL, APL, { ...APL, navio: "" }]);
  assert.deepEqual(v, [{ nome: "SONGA PANTHER", imo: "9947732", familia: "contentores", tipo: "Porta-contentores", comprimento: 172, bandeira: "LR", sitio: "Terminal de Contentores de Alcântara", de: "Vigo", para: null, chegou: "2026-12-30T00:32", chega: "2026-12-30T01:00", parte: "2026-12-31T17:00", motivo: "Descarga / Carga" }]);
  assert.ok(!/@|213|Rua|Agente/.test(JSON.stringify(v))); assert.deepEqual(lerApl(null), []);
});
test("tipos de navio e terminais", () => {
  for (const [a, b] of [["Navio Guerra", "Navio de guerra"], ["Tanque", "Navio-tanque"], ["Tanque / Petroleiro", "Navio-tanque, petroleiro"], ["Tanque / Químico (alto mar)", "Navio-tanque, químico"], ["RoRo", "Ro-ro"], ["Carga Geral / Contentores", "Carga geral, contentores"], ["Passageiros (não especificado)", "Navio de passageiros"], ["", null]]) assert.equal(tipoLegivel(a), b);
  for (const [t, f] of [["Cruzeiro", "cruzeiro"], ["Carga Geral / Contentores", "contentores"], ["Tanque / Químico (alto mar)", "tanque"], ["Graneleiro / Cereais", "graneleiro"], ["RoRo", "roro"], ["Veleiro Escola", "vela"], ["Navio Guerra", "militar"], ["Empurrador", "rebocador"], ["Passageiros não discriminado", "passageiros"], ["Carga Geral", "carga"], ["Pontão", "apoio"], ["", "apoio"]]) assert.equal(familiaDe(t), f, t);
  assert.equal(terminalDe("CAIS DE STª APOLONIA/TERMINAL DE PASSAGEIROS"), "Terminal de Cruzeiros de Lisboa"); assert.equal(terminalDe("TERM CONTENT STª APOLONIA/SOTAGUS"), "Terminal de Contentores de Santa Apolónia"); assert.equal(terminalDe("DOCA DO BOM SUCESSO"), "Doca do Bom Sucesso");
});

const cartao = (nome, de, para, chega, parte) => `<div><h1>\n ${nome}\n</h1><p>Porto de Escala</p><p> Funchal - Terminal Sul </p><span>Agente</span><h3>X &amp; Y</h3><p>Chegada</p><p>${chega}</p><p>Porto de Origem</p><p>${de}</p><p>Partida</p><p>${parte}</p><p>Porto de Destino</p><p>${para}</p></div>`;
const PAGINA = `<p>Todos os dados são exibidos de acordo com o fuso horário usado em Lisboa/Madeira</p><!--[if BLOCK]><![endif]-->${cartao("MEIN SCHIFF RELAX", "Santa Cruz De La Palma", "Lisboa", "30/12/2026 07:00", "30/12/2026 23:00")}${cartao("HAMBURG", "Portos Desconhecidos / Alto Mar (Ao Largo)", "Porto Santo Island", "31/12/2026 08:00", "01/01/2027 02:00")}<footer>contacto</footer>`;
test("escalas dos portos da Madeira", () => {
  assert.deepEqual(lerApram(PAGINA), [{ nome: "MEIN SCHIFF RELAX", sitio: "Terminal Sul", de: "Santa Cruz de la Palma", para: "Lisboa", chega: "2026-12-30T07:00", parte: "2026-12-30T23:00" }, { nome: "HAMBURG", sitio: "Terminal Sul", de: null, para: "Porto Santo", chega: "2026-12-31T08:00", parte: "2027-01-01T02:00" }]);
  assert.deepEqual(lerApram("<p>nada</p>"), []);
});

test("/fonte/navios.json: um pedido às posições, com as três caixas, e falha sem partir", async () => {
  const urls = [];
  await comFetch(async (u, o) => { urls.push(String(u)); assert.match(o.headers["User-Agent"], /^LusometroBot\/1\.0 \(\+https:/); return String(u).includes("/stations") ? Response.json([]) : Response.json({ features: [barco({ position_at: new Date().toISOString() })] }); }, async () => {
    const r = await pede(navios), d = await r.json();
    assert.equal(d.v.length, 1); assert.match(r.headers.get("CDN-Cache-Control"), /s-maxage=30/); assert.equal((await pede(navios, "?a=1")).status, 404);
  });
  const p = new URL(urls.find((u) => u.includes("/vessels"))).searchParams.getAll("bbox").map((b) => b.split(",").map(Number));
  assert.equal(p.length, 3); assert.ok(p.reduce((t, [s, o, m, e]) => t + (m - s) * (e - o), 0) < 100);
  await comFetch(async () => new Response("", { status: 429 }), async () => { const r = await pede(navios), d = await r.json(); assert.ok(d.falha && d.v.length === 0 && r.status === 200); });
});

test("/fonte/portos.json: separa quem está de quem vem e aguenta um porto calado", async () => {
  const em = (h) => new Date(Date.now() + h * 3_600_000), apl = (d) => d.toLocaleString("sv-SE", { timeZone: "Europe/Lisbon" }).slice(0, 16) + ":";
  await comFetch(async (u) => {
    if (String(u).includes("apram")) return String(u).includes("ptcnl") ? new Response("", { status: 503 }) : new Response(PAGINA.replace("30/12/2026 07:00", "01/01/2020 07:00").replace("30/12/2026 23:00", "01/01/2099 23:00").replace("31/12/2026 08:00", "31/12/2098 08:00"));
    return Response.json(String(u).includes("em-porto") ? [APL] : [{ ...APL, ata: null, eta: apl(em(-1)) }, { ...APL, navio: "IONA", ata: null, eta: apl(em(30)) }]);
  }, async () => {
    const r = await pede(escalas), d = await r.json();
    assert.deepEqual([d.lisboa.porto.map((x) => x.nome), d.lisboa.chegadas.map((x) => x.nome)], [["SONGA PANTHER"], ["IONA"]]);
    assert.deepEqual([d.funchal.porto.map((x) => x.nome), d.funchal.chegadas.map((x) => x.nome)], [["MEIN SCHIFF RELAX"], ["HAMBURG"]]);
    assert.equal(d.canical, null); assert.match(r.headers.get("CDN-Cache-Control"), /s-maxage=60,/);
  });
});

test("/fonte/navio: fotografia com autor e licença, e rasto só com posições de voluntários", async () => {
  assert.equal(miniatura("Ms queen anne southampton.JPG", 960).src, "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7f/Ms_queen_anne_southampton.JPG/960px-Ms_queen_anne_southampton.JPG");
  for (const q of ["", "?p=foto-9839398", "?p=foto-abc", "?p=rasto-12", "?p=rasto-263141000&x=1", "?p=../etc"]) assert.equal((await pede(navio, q)).status, 404, q);
  await comFetch(async (u) => { assert.match(String(u), /fotos-navios\/9\.json$/); return Response.json({ 9839399: ["Ms queen anne southampton.JPG", 960, "Ana", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0"] }); }, async () => {
    const d = await (await pede(navio, "?p=foto-9839399")).json(); assert.equal(d.autor, "Ana"); assert.match(d.link, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  });
  const rasto = (atribuicao) => comFetch(async () => Response.json({ attribution: atribuicao, geometry: { type: "LineString", coordinates: [[-9.1, 38.7], [-9.2, 38.65]] } }), async () => (await pede(navio, "?p=rasto-263141000")).json());
  assert.deepEqual(await rasto({ udp: "x", station: "y" }), { c: [[-910000, 3870000], [-920000, 3865000]] }); assert.deepEqual(await rasto({ udp: "x", aishub: "y" }), {}); assert.deepEqual(await rasto({}), {});
});
