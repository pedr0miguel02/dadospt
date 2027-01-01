/** Nas páginas dos contratos tem de se saber sempre de quem são os números: o nível no topo de cada página e por baixo do título de cada secção. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const ler = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf-8");
const conta = (t, x) => t.split(x).length - 1;
const PAGINAS = {
  pais: ["components/contratos/PaginaContratos.tsx", "app/contratos/lupa/page.tsx", "app/contratos/recentes/page.tsx", "app/contratos/concursos/page.tsx", "app/contratos/alteracoes/page.tsx", "app/contratos/natal/page.tsx"],
  camaras: ["app/contratos/camaras/page.tsx"],
  uma: ["app/contratos/entidades/page.tsx"],
};
const PARTES = ["components/contratos/CamarasPorAno.tsx", "components/contratos/ContratosCamara.tsx", "components/contratos/recentes/RecentesConcelho.tsx", "components/contratos/natal/Natal.tsx", "components/contratos/natal/Fachada.tsx", "components/contratos/natal/Dias.tsx"];

test("cada página dos contratos diz o nível em que está", () => {
  for (const [nivel, paginas] of Object.entries(PAGINAS)) for (const p of paginas) assert.match(ler(p), new RegExp(`<NiveisContratos ativo="${nivel}">`), p);
});

test("cada secção diz de quem são os contratos", () => {
  // Nos recentes, a secção da lista tem o título dentro da própria lista, que muda com a escolha
  for (const p of [...Object.values(PAGINAS).flat(), ...PARTES]) assert.equal(conta(ler(p), "<Ambito "), conta(ler(p), "<TituloSeccao ") - (p.includes("recentes/page") ? 1 : 0), p);
  assert.match(ler("components/contratos/recentes/Recentes.tsx"), /className="crc-ambito"/);
});

test("o resultado de uma escolha no mapa fica sempre por baixo dele", () => {
  assert.doesNotMatch(ler("app/contratos/recentes/recentes.css"), /\.crc-mapa[^{]*\{[^}]*order:/);
  const t = ler("components/contratos/recentes/Recentes.tsx");
  assert.ok(t.indexOf('className="crc-mapa"') < t.indexOf('className="crc-ambito"') && t.indexOf('className="crc-ambito"') < t.indexOf("<Linhas"));
  const areas = ler("app/contratos/natal/natal.css").match(/@media \(max-width: 860px\) \{[\s\S]*?grid-template-areas: ([^;]*);/)[1];
  assert.ok(areas.indexOf('"mapa"') < areas.indexOf('"num"') && areas.indexOf('"num"') < areas.indexOf('"centro"'));
});
