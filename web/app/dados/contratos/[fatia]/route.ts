/** As fichas das entidades e das empresas de «Contratos à lupa», em partes, o índice da procura, os concursos e as alterações. */
import { dadosAlteracoes, trimestreAlteracoes } from "@/lib/alteracoes";
import { contratosAntigosDaCamara, contratosDaCamara, listasDasCamaras, primeiroAno } from "@/lib/camaras";
import { camarasDeCadaAno } from "@/lib/camarasPorAno";
import { dadosConcursos, lotesDosConcursos } from "@/lib/concursos";
import { anosDaFicha, concorrentesDa, provasDaFicha } from "@/lib/fundo";
import { camarasDaEmpresa, dadosPartidos, eleicoesCamaras, maisDaCamara } from "@/lib/mandatos";
import { dadosRede, fichasEmpresas, fichasEntidades } from "@/lib/lupa";
import { FATIAS, fatiaDe } from "@/lib/lupaTipos";
import { dadosRecentes, dosUltimosDias, recorte } from "@/lib/recentes";
import { dadosSinais, governoDasCamaras, linhasSinais } from "@/lib/sinais";
import { concelhos } from "@/lib/territorio";

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  return ["indice", "camaras-anos", "rede", "partidos", "eleicoes", "sinais", "recentes", "concursos", "concursos-lotes", ...(dadosAlteracoes()?.trimestres ?? []).map(([t]) => `alteracoes-${t}`), ...(await concelhos()).flatMap((c) => [`camara-${c.codigo}`, ...(primeiroAno() === null ? [] : [`camara-${c.codigo}-antes`])]), ...(["e", "m"] as const).flatMap((t) => Array.from({ length: FATIAS[t] }, (_, k) => [`${t}-${k}`, `mais-${t}-${k}`]).flat()), ...Array.from({ length: FATIAS.e }, (_, k) => `provas-${k}`)].map((x) => ({ fatia: `${x}.json` }));
}

function maisDaEmpresa(k: string) {
  const cam = camarasDaEmpresa(k), par = concorrentesDa(k);
  return cam || par.length ? { ...(cam ? { cam } : {}), ...(par.length ? { par } : {}) } : null;
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ fatia: string }> }) {
  const nome = (await params).fatia.replace(/\.json$/, "");
  if (nome === "recentes") {
    const d = await dadosRecentes();
    return Response.json(d ? recorte(d, dosUltimosDias(d)) : { nomes: [], contratos: [] });
  }
  if (nome === "camaras-anos") return Response.json(await camarasDeCadaAno());
  if (nome.startsWith("camara-")) return Response.json(nome.endsWith("-antes") ? await contratosAntigosDaCamara(nome.slice(7, 11)) : (await contratosDaCamara(nome.slice(7)))?.pacote ?? { nomes: [], contratos: [] });
  const listas = await listasDasCamaras();
  if (nome === "concursos") return Response.json((dadosConcursos()?.abertos ?? []).map((c) => (listas.has(c.e[0]) ? { ...c, h: listas.get(c.e[0]) } : c)));
  if (nome === "concursos-lotes") return Response.json(lotesDosConcursos());
  if (nome.startsWith("alteracoes-")) return Response.json(await trimestreAlteracoes(nome.slice(11)));
  if (nome === "partidos") return Response.json(await dadosPartidos());
  if (nome === "eleicoes") return Response.json(eleicoesCamaras());
  if (nome.startsWith("provas-")) return Response.json(Object.fromEntries(Object.keys(fichasEntidades()).filter((c) => fatiaDe(c, FATIAS.e) === Number(nome.slice(7))).flatMap((c) => { const x = provasDaFicha(c); return x ? [[c, x]] : []; })));
  if (nome.startsWith("mais-")) {
    // O que a ficha pede à parte: os mandatos da câmara, ou as câmaras e as concorrentes da empresa
    const [, lado, k] = nome.split("-") as ["mais", "e" | "m", string], r: Record<string, unknown> = {};
    for (const c of Object.keys(lado === "e" ? fichasEntidades() : fichasEmpresas())) {
      if (fatiaDe(c, FATIAS[lado]) !== Number(k)) continue;
      const x = lado === "e" ? await maisDaCamara(c) : maisDaEmpresa(c);
      if (x) r[c] = x;
    }
    return Response.json(r);
  }
  if (nome === "rede") return Response.json(dadosRede());
  if (nome === "sinais") return Response.json(linhasSinais());
  if (nome === "indice") {
    // [chave, nome, contratos]: primeiro as entidades, depois as empresas
    const lista = (o: Record<string, { n: string; t: [number, number] }>) => Object.entries(o).sort((a, b) => b[1].t[0] - a[1].t[0]).map(([k, f]) => [k, f.n, f.t[0]]);
    return Response.json({ e: lista(fichasEntidades()), m: lista(fichasEmpresas()) });
  }
  // Uma parte das fichas. As das entidades levam os sinais de cada uma; «*» são as distribuições dos grupos com que se comparam
  const [t, k] = nome.split("-") as ["e" | "m", string], sinais = dadosSinais(), governo = t === "e" ? await governoDasCamaras() : null;
  const todas: Record<string, object> = t === "e" ? fichasEntidades() : fichasEmpresas();
  const destas = Object.entries(todas).filter(([c]) => fatiaDe(c, FATIAS[t]) === Number(k));
  return Response.json({ ...(t === "e" ? { "*": sinais?.grupos ?? {} } : {}), ...Object.fromEntries(destas.map(([c, f]) => [c, { ...f, ...(t === "e" && listas.has(c) ? { h: listas.get(c) } : {}), ...(t === "e" && sinais?.e[c] ? { sn: sinais.e[c] } : {}), ...(governo?.has(c) ? { gov: governo.get(c) } : { hi: anosDaFicha(t, c) }) }])) });
}
