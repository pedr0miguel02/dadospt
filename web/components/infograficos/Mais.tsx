/**
 * Mais infográficos: saúde, território, dinheiro público, energia, água e fogo, política e dia a dia. Cada um lê os dados oficiais já
 * usados noutras páginas do site e escreve o título a partir dos números.
 */
import { MapaZoom } from "@/components/MapaZoom";
import { BandeiraPais } from "@/components/BandeiraPais";
import Link from "@/components/Ligacao";
import { Revelar } from "@/components/Revelar";
import { Rosto } from "@/components/Rosto";
import { Causas } from "@/components/saude/Causas";
import { dadosAlbufeiras } from "@/lib/albufeiras";
import { nomeCurtoBacia } from "@/lib/albufeirasTipos";
import { dadosCausas } from "@/lib/causasMorte";
import { dadosContasEstado } from "@/lib/contasEstado";
import { lerSerie } from "@/lib/dados";
import { dadosDemocracia } from "@/lib/democracia";
import { nacionais } from "@/lib/eleicoes";
import { candidaturas, participacao } from "@/lib/eleicoesCalc";
import { numero } from "@/lib/formato";
import { RioParlamentos } from "@/components/graficos/RioParlamentos";
import { cem, populacaoPorConcelho } from "@/lib/infograficos";
import { idadeDeSaida } from "@/lib/jovensCasa";
import { CAIXAS_CONCELHOS, FORMAS_CONCELHOS } from "@/lib/mapaConcelhos";
import { dadosMaquina } from "@/lib/maquina";
import { dadosMigracoes, isoDe } from "@/lib/migracoes";
import { ordemEspetro } from "@/lib/partidos";
import { vistaDe } from "@/lib/mapaTerritorio";
import { periodoLongo } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import { Cabeca } from "./Comuns";
import { Camadas, Linhas, MilBebes } from "./MaisVivos";

const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0");
const css = (o: Record<string, string | number>) => o as React.CSSProperties;
const pontos = (id: string) => (lerSerie(id)?.observacoes ?? []).filter((o) => o.valor !== null).map((o) => [o.periodo, o.valor as number] as [string, number]);
const anual = (id: string) => pontos(id).map(([p, v]) => [Number(p.slice(0, 4)), v] as [number, number]);

function Painel({ id, tema, nomeTema, titulo, frase, fonte, href, ligacao, children, classe = "" }: {
  id: string; tema: string; nomeTema: string; titulo: string; frase: React.ReactNode; fonte: string; href: string; ligacao: string; children: React.ReactNode; classe?: string;
}) {
  return (
    <Revelar como="section" className={`ig ${classe}`} aria-labelledby={`i-${id}`}>
      <div className="ig-texto">
        <Cabeca tema={tema} nomeTema={nomeTema} id={`i-${id}`} titulo={titulo} />
        <p className="ig-frase">{frase}</p>
        <p className="ig-fonte">Fonte: {fonte}. <Link href={href}>{ligacao}</Link></p>
      </div>
      <div className="ig-grafico">{children}</div>
    </Revelar>
  );
}

/* --- Saúde -------------------------------------------------------------------------------------- */

export function PainelMilBebes() {
  const s = anual("pt.saude.mortalidade-infantil");
  if (s.length < 20) return null;
  const [a0, v0] = s[0], [a1, v1] = s[s.length - 1];
  return (
    <Painel id="mil-bebes" tema="saude" nomeTema="Mortalidade infantil" titulo={`Em ${a0}, morriam ${n0(v0)} em cada mil bebés antes de fazerem um ano; em ${a1}, ${n0(v1)}`} frase="Cada ponto representa um em cada mil bebés nascidos nesse ano. Mova a barra para mudar o ano." fonte={`Eurostat, ${a1}`} href="/indicadores/mortalidade-infantil" ligacao="Ver o indicador">
      <MilBebes serie={s} fim="em cada mil" />
    </Painel>
  );
}

export function PainelCausas() {
  const d = dadosCausas();
  if (!d) return null;
  const i0 = d.idades.indexOf("15–19"), i1 = d.idades.indexOf("30–34");
  const ext = d.grupos.find((g) => g.id === "externas")!;
  const soma = (l: number[]) => l.slice(i0, i1 + 1).reduce((a, b) => a + b, 0);
  const v = (g: { M: number[]; F: number[] }, i: number) => g.M[i] + g.F[i];
  const primeira = d.idades.map((_, i) => [...d.grupos].sort((a, b) => v(b, i) - v(a, i))[0].id);
  const t0 = primeira.lastIndexOf("externas") + 1, t1 = primeira.lastIndexOf("tumores");
  const seguidos = t1 > t0 && primeira.slice(t0, t1 + 1).every((x) => x === "tumores");
  const parte = Math.round(((soma(ext.M) + soma(ext.F)) / (soma(d.total.M) + soma(d.total.F))) * 100);
  return (
    <Painel id="causas" classe="ig-cheio" tema="saude" nomeTema="Causas de morte" titulo={`Dos 15 aos 34 anos, ${parte} em cada 100 óbitos são por acidentes e outras causas externas`} frase={`${seguidos ? `Dos ${d.idades[t0].split("–")[0]} aos ${d.idades[t1].split("–")[1]} anos, os tumores são a causa mais frequente${primeira.at(-1) === "circulacao" ? "; nas idades mais altas, o coração e a circulação" : ""}. ` : ""}Cada coluna é um grupo de idades.`} fonte={`Eurostat, ${d.anos.at(-1)}`} href="/causas-de-morte" ligacao="Ver por causa">
      <Causas dados={d} resumo />
    </Painel>
  );
}

function CaixaIlha({ c }: { c: (typeof CAIXAS_CONCELHOS)[number] }) {
  const [x, y, w, h] = c.caixa;
  return <rect x={x} y={y} width={w} height={h} rx={8} className="caixa" />;
}

/* --- Território --------------------------------------------------------------------------------- */

export async function PainelMetade() {
  const p = populacaoPorConcelho();
  if (!p) return null;
  const l = (await concelhos()).map((c) => ({ c, v: p.valores[c.codigo] })).filter((x) => x.v);
  if (l.length < 300) return null;
  l.sort((a, b) => b.v - a.v);
  const total = l.reduce((s, x) => s + x.v, 0);
  let s = 0, q = 0;
  while (s < total / 2) s += l[q++].v;
  const por = new Map(l.map((x) => [x.c.codigo, x]));
  const metade = new Set(l.slice(0, q).map((x) => x.c.codigo));
  const vista = vistaDe(FORMAS_CONCELHOS).join(" ");
  return (
    <Painel id="metade" tema="populacao" nomeTema="População por concelho" titulo={`Metade da população vive em ${q} dos ${l.length} concelhos`} frase={<>A escuro, os {q} concelhos com mais população, que reúnem metade dos residentes. O maior é {l[0].c.nome}, com {n0(l[0].v)} pessoas. A outra metade vive nos restantes {l.length - q}.</>} fonte={`INE, população média de ${p.ano}`} href="/concelhos" ligacao="Ver os concelhos">
      <div className="ig-metade">
        <MapaZoom vista={vista} role="img" aria-label={`Os ${q} concelhos com metade da população`}>
          {CAIXAS_CONCELHOS.map((c) => <CaixaIlha key={c.codigo} c={c} />)}
          {FORMAS_CONCELHOS.map((f) => { const v = por.get(f.codigo); return <path key={f.codigo} d={f.d} className={metade.has(f.codigo) ? "sim" : undefined} data-dica={v ? `${v.c.nome}: ${n0(v.v)} pessoas` : undefined} />; })}
        </MapaZoom>
        <ol>{l.slice(0, 8).map((x) => <li key={x.c.codigo}><Link href={`/concelhos/${x.c.slug}`}>{x.c.nome}</Link><b>{n0(x.v)}</b></li>)}</ol>
      </div>
    </Painel>
  );
}

export function PainelNacionalidades() {
  const d = dadosMigracoes();
  if (!d) return null;
  const nomes = new Intl.DisplayNames(["pt-PT"], { type: "region" });
  const l = Object.entries(d.autorizacoes.paises).filter(([c]) => /^[A-Z]{2}$/.test(c)).map(([c, v]) => ({ c: isoDe(c), v: v.TOTAL })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const topo = l.slice(0, 14), max = topo[0].v;
  const p = Math.round((topo[0].v / d.autorizacoes.total) * 100);
  return (
    <Painel id="nacionalidades" tema="populacao" nomeTema="Autorizações de residência" titulo={`De cada 100 autorizações de residência, ${p} são de brasileiros`} frase={<>São {n0(d.autorizacoes.total)} autorizações válidas no fim de {d.autorizacoes.ano}, de cidadãos de fora da União Europeia. A área de cada bandeira é o número de pessoas.</>} fonte={`Eurostat, com dados da AIMA, ${d.autorizacoes.ano}`} href="/migracoes" ligacao="Ver as migrações">
      <ul className="ig-bandeiras">
        {topo.map((x, i) => (
          <li key={x.c} style={css({ "--d": `${Math.max(Math.sqrt(x.v / max) * 100, 13)}`, "--i": i })} data-dica={`${nomes.of(x.c)}: ${n0(x.v)}`}>
            <span><BandeiraPais pais={x.c} largura={200} redonda /></span><b>{nomes.of(x.c)}</b><small>{n0(x.v)}</small>
          </li>
        ))}
      </ul>
    </Painel>
  );
}

/* --- Dinheiro ----------------------------------------------------------------------------------- */

const COR_FUNCAO: Record<string, string> = { GF10: "var(--cat-2)", GF07: "var(--cat-3)", GF01: "var(--cat-0)", GF09: "var(--cat-1)", GF04: "var(--cat-5)", GF03: "var(--cat-4)", GF02: "var(--s-oliva)", GF08: "var(--cat-6)", GF05: "#5b9a46", GF06: "var(--s-castanho)" };

export function PainelCemEuros() {
  const d = dadosContasEstado();
  if (!d) return null;
  const k = d.anos.length - 1;
  const f = [...d.funcoes].sort((a, b) => b.e[k] - a.e[k]);
  const partes = cem(f.map((x) => x.e[k]));
  const moedas = partes.flatMap((q, i) => Array.from({ length: q }, () => i));
  return (
    <Painel id="cem-euros" tema="financas-publicas" nomeTema="Contas do Estado" titulo={`De cada 100 € que o Estado gasta, ${partes[0]} são para pensões e outra proteção social`} frase={<>A saúde representa {partes[f.findIndex((x) => x.id === "GF07")]} € e a educação {partes[f.findIndex((x) => x.id === "GF09")]} €. Os juros da dívida estão incluídos nos serviços gerais. Cada moeda representa um euro.</>} fonte={`Eurostat, ${d.anos[k]}`} href="/contas-do-estado" ligacao="Ver as contas do Estado">
      <div className="ig-cem-euros">
        <ol aria-hidden="true">{moedas.map((i, q) => <li key={q} style={css({ "--c": COR_FUNCAO[f[i].id], "--i": q })} data-dica={`${f[i].nome}: ${partes[i]} €`}><span>1</span></li>)}</ol>
        <ul>{f.map((x, i) => <li key={x.id}><i style={{ background: COR_FUNCAO[x.id] }} aria-hidden="true" />{x.nome}<b>{partes[i]} €</b></li>)}</ul>
      </div>
    </Painel>
  );
}

export function PainelLitro() {
  const g = [["Gasolina 95", "pt.energia.gasolina", "pt.energia.gasolina-sem-impostos"], ["Gasóleo", "pt.energia.gasoleo", "pt.energia.gasoleo-sem-impostos"]].map(([nome, a, b]) => {
    const c = pontos(a), s = new Map(pontos(b)), u = [...c].reverse().find(([p]) => s.has(p));
    return u ? { nome, p: u[0], v: u[1], s: s.get(u[0])! } : null;
  }).filter((x) => x !== null);
  if (g.length < 2) return null;
  const e = (v: number, c = 2) => `${numero(v, c)} €`;
  const max = Math.max(...g.map((x) => x.v));
  return (
    <Painel id="litro" tema="custo-carro" nomeTema="Combustíveis" titulo={`Num litro de gasolina a ${e(g[0].v)}, ${e(g[0].v - g[0].s)} são impostos`} frase={<>É a diferença entre o preço médio de venda e o preço sem impostos, publicados todas as semanas. No gasóleo, são {e(g[1].v - g[1].s)} em {e(g[1].v)}.</>} fonte={`Comissão Europeia, ${periodoLongo(g[0].p, "semanal")}`} href="/combustiveis" ligacao="Ver os preços em cada posto">
      <div className="ig-litros">
        {g.map((x, i) => (
          <figure key={x.nome} style={css({ "--h": (x.v / max) * 100, "--i": i })}>
            <div className="deposito">
              <span className="imposto" style={{ height: `${((x.v - x.s) / x.v) * 100}%` }} data-dica={`Impostos: ${e(x.v - x.s, 3)}`}><b>{e(x.v - x.s)}</b>impostos</span>
              <span className="produto" style={{ height: `${(x.s / x.v) * 100}%` }} data-dica={`Combustível, transporte e venda: ${e(x.s, 3)}`}><b>{e(x.s)}</b>combustível, transporte e venda</span>
            </div>
            <figcaption><b>{e(x.v, 3)}</b>{x.nome}</figcaption>
          </figure>
        ))}
      </div>
    </Painel>
  );
}

/* --- Energia, água e fogo ----------------------------------------------------------------------- */

export function PainelLuz() {
  const F = [["solar", "Sol", "var(--cat-5)"], ["eolica", "Vento", "var(--cat-4)"], ["hidrica", "Água", "var(--cat-1)"], ["biomassa", "Biomassa e outras", "var(--cat-2)"], ["gas-natural", "Gás natural", "var(--cat-0)"], ["petroleo", "Petróleo", "var(--s-castanho)"], ["carvao", "Carvão", "var(--tinta-2)"]] as const;
  const s = F.map(([id, nome, cor]) => ({ id, nome, cor, m: new Map(pontos(`pt.energia.eletricidade-fontes.${id}`)) }));
  const meses = [...s[4].m.keys()].filter((p) => p >= "2017-01").sort();
  if (meses.length < 60) return null;
  // Os meses de cada ano, um a um; a leitura é a do mês
  const camadas = [...s].reverse().map((x, i) => ({ chave: x.id, nome: x.nome, cor: ((i % 6) + 1), fundo: x.cor, valores: meses.map((p) => x.m.get(p) ?? 0) }));
  const carvao = s[6].m, max = [...carvao].sort((a, b) => b[1] - a[1])[0];
  const ult = meses.at(-1)!;
  const sol = s[0].m, sol0 = sol.get(`2017-${ult.slice(5)}`) ?? 0;
  const ML = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
  return (
    <Painel id="luz" classe="ig-cheio" tema="energia-e-ambiente" nomeTema="Eletricidade" titulo={`O carvão chegou a representar ${n0(max[1])} % da eletricidade num mês; em ${periodoLongo(ult, "mensal")}, ${(carvao.get(ult) ?? 0) < 0.05 ? "não teve produção" : `representou ${numero(carvao.get(ult)!, 1)} %`} e a energia solar representou ${n0(sol.get(ult) ?? 0)} %`} frase={<>Em {periodoLongo(`2017-${ult.slice(5)}`, "mensal")}, a energia solar representava {numero(sol0, 1)} %. A produção hídrica varia com a precipitação. Escolha uma fonte para a ver isolada.</>} fonte={`Eurostat, ${periodoLongo(ult, "mensal")}`} href="/indicadores/eletricidade-renovavel" ligacao="Ver o indicador">
      <Camadas periodos={meses.map((p) => `${ML[Number(p.slice(5)) - 1]} ${p.slice(0, 4)}`)} camadas={camadas} rotulo="Eletricidade por fonte" sufixo=" %" casas={1} eixo={meses.map((p) => (p.endsWith("-01") && Number(p.slice(0, 4)) % 2 ? p.slice(0, 4) : null))} altura={360} peso />
    </Painel>
  );
}

export function PainelBarragens() {
  const d = dadosAlbufeiras();
  const b = d?.boletins.at(-1);
  if (!d || !b) return null;
  const l = d.bacias.map((x) => ({ ...x, ...b.bacias[x.id] })).filter((x) => x.atual !== null && x.atual !== undefined);
  const acima = l.filter((x) => x.atual! >= x.media).length;
  const cheia = [...l].sort((a, c) => c.atual! - a.atual!)[0];
  const [ano, mes, dia] = b.data.split("-").map(Number);
  return (
    <Painel id="barragens" classe="ig-cheio" tema="albufeira" nomeTema="Água" titulo={`As barragens estão a ${n0(b.percentagem)} % da capacidade`} frase={<>{acima} das {l.length} bacias têm mais água do que a média deste mês desde 1990 (o traço). A mais cheia é a do {cheia.nome}, a {n0(cheia.atual!)} %.</>} fonte={`Agência Portuguesa do Ambiente, ${dia}/${mes}/${ano}`} href="/albufeiras" ligacao="Ver as albufeiras">
      <ol className="ig-barragens">
        {l.map((x, i) => (
          <li key={x.id} style={css({ "--n": x.atual!, "--m": x.media, "--i": i })} data-dica={`${x.nome}: ${numero(x.atual!, 1)} %\nMédia do mês: ${numero(x.media, 1)} %`}>
            <span className="tanque"><i className="agua"><svg viewBox="0 0 120 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6q15-6 30 0t30 0 30 0 30 0V10H0z" /></svg></i><i className="media" /><b>{n0(x.atual!)}</b></span><small>{nomeCurtoBacia(x)}</small>
          </li>
        ))}
      </ol>
    </Painel>
  );
}

export function PainelArdida() {
  const s = anual("pt.ambiente.area-ardida");
  if (s.length < 15) return null;
  const pior = [...s].sort((a, b) => b[1] - a[1])[0], ult = s[s.length - 1];
  const max = pior[1];
  return (
    <Painel id="ardida" classe="ig-cheio" tema="incendio" nomeTema="Fogo" titulo={`Em ${pior[0]} arderam ${n0(pior[1])} mil hectares, o pior ano desde ${s[0][0]}`} frase={<>A altura de cada chama é a área ardida nesse ano, em milhares de hectares. Em {ult[0]}, arderam {n0(ult[1])} mil hectares.</>} fonte={`INE, com dados do ICNF, ${ult[0]}`} href="/incendios" ligacao="Ver os incêndios">
      <ol className="ig-fogo">
        {s.map(([a, v], i) => (
          <li key={a} style={css({ "--h": v / max, "--i": i })} data-forte={v > max * 0.4 || undefined} data-passo={(ult[0] - a) % 4 === 0 || undefined} data-dica={`${a}: ${numero(v, 1)} mil hectares`}>
            <b>{n0(v)}</b><svg viewBox="0 0 40 100" preserveAspectRatio="none" aria-hidden="true"><path d="M21 0C25 24 40 36 40 66 40 88 31 100 20 100S0 88 0 66C0 50 8 45 11 29 14 35 15 40 16 46 21 34 23 18 21 0z" /><path className="ig-fogo-dentro" d="M21 46C23 58 31 64 31 79 31 92 26 100 20 100S9 92 9 79C9 70 13 67 14 59 16 62 17 65 17.5 68 20 62 21.500 55 21 46z" /></svg><small>{a}</small>
          </li>
        ))}
      </ol>
    </Painel>
  );
}

/* --- Política ----------------------------------------------------------------------------------- */

/** O partido que dá nome a cada corrente do rio: as coligações correm com o seu maior partido. */
const canalDe = (partidos: { id: string }[], sigla: string): string => {
  if (/^PPD\/PSD$|^AD$|PPD\/PSD/.test(sigla)) return "psd";
  if (/^FRS$/.test(sigla)) return "ps";
  return partidos[0]?.id ?? sigla.toLowerCase();
};

export function PainelParlamentos() {
  const es = nacionais("legislativas").eleicoes;
  if (es.length < 10) return null;
  const l = es.map((e) => {
    const cs = candidaturas(e.total).filter((c) => c.mandatos > 0).sort((a, b) => ordemEspetro(a.id) - ordemEspetro(b.id));
    // As listas da mesma coligação (a AD com e sem o PPM, por exemplo) juntam-se numa corrente
    const partes = new Map<string, { canal: string; sigla: string; n: number; cor: string; ordem: number }>();
    for (const c of [...cs].sort((a, b) => b.mandatos - a.mandatos)) {
      const canal = canalDe(c.partidos, c.sigla), ja = partes.get(canal);
      if (ja) ja.n += c.mandatos;
      else partes.set(canal, { canal, sigla: c.sigla.replace("PPD/PSD", "PSD").replace(/PSD\./, "PSD/").replace("B.E.", "BE"), n: c.mandatos, cor: c.cores[0], ordem: canal === "psd" ? ordemEspetro("psd") : ordemEspetro(c.id) });
    }
    return { ano: e.data.slice(0, 4), total: cs.reduce((s, c) => s + c.mandatos, 0), partes: [...partes.values()].sort((a, b) => a.ordem - b.ordem) };
  });
  // Uma corrente por partido, da esquerda para a direita, com a cor mais recente
  const canais = new Map<string, { cor: string; ordem: number }>();
  for (const e of l) for (const p of e.partes) canais.set(p.canal, { cor: p.cor, ordem: Math.min(canais.get(p.canal)?.ordem ?? 99, p.ordem) });
  const maiorias = l.filter((e) => e.partes.some((p) => p.n * 2 > e.total)).length;
  const ult = l[l.length - 1];
  return (
    <Painel id="parlamentos" classe="ig-cheio" tema="parlamento" nomeTema="Parlamento" titulo={`De ${l[0].ano} a ${ult.ano}, ${l.length} eleições: composição do Parlamento`} frase={<>Cada faixa é um partido e a largura corresponde ao número de deputados, dos mais à esquerda, em baixo, aos mais à direita, em cima. Só em {maiorias} das {l.length} eleições um partido ou uma coligação teve mais de metade dos lugares. Até 2005, os dados não incluem os quatro deputados da emigração.</>} fonte="Ministério da Administração Interna" href="/eleicoes/legislativas" ligacao="Ver as legislativas">
      <RioParlamentos eleicoes={l.map(({ ano, total, partes }) => ({ ano, total, partes: partes.map(({ canal, sigla, n, cor }) => ({ canal, sigla, n, cor })) }))} canais={[...canais].sort((a, b) => a[1].ordem - b[1].ordem).map(([id, c]) => ({ id, cor: c.cor }))} />
    </Painel>
  );
}

export function PainelVotar() {
  const l = nacionais("legislativas").eleicoes.map((e) => ({ ano: e.data.slice(0, 4), id: e.id, p: participacao(e.total) })).filter((x): x is { ano: string; id: string; p: number } => x.p !== null);
  if (l.length < 10) return null;
  const pri = l[0], ult = l[l.length - 1], min = [...l].sort((a, b) => a.p - b.p)[0];
  return (
    <Painel id="votar" tema="legislativas" nomeTema="Participação" titulo={`Em ${pri.ano} votaram ${n0(pri.p)} em cada 100 eleitores; em ${ult.ano}, ${n0(ult.p)}`} frase={<>A participação mais baixa numas legislativas foi a de {min.ano}: {numero(min.p, 1)} %. A parte escura corresponde aos votantes e a clara à abstenção.</>} fonte="Ministério da Administração Interna" href="/eleicoes/legislativas" ligacao="Ver as legislativas">
      <ol className="ig-votar">{l.map((x, i) => <li key={x.id} style={css({ "--v": x.p, "--i": i })} data-dica={`${x.ano}: votaram ${numero(x.p, 1)} %`}><span><i /></span><b>{n0(x.p)}</b><small>{x.ano.slice(2)}</small></li>)}</ol>
    </Painel>
  );
}

export function PainelGovernar() {
  const d = dadosDemocracia();
  const dias = new Map<string, number>();
  for (const g of d.governos) if (g.tipo === "constitucional") dias.set(g.pm, (dias.get(g.pm) ?? 0) + Math.round((Date.parse(g.fim ?? d.hoje) - Date.parse(g.inicio)) / 864e5));
  const l = [...dias].sort((a, b) => b[1] - a[1]).slice(0, 10), max = l[0][1];
  const anos = (v: number) => { const t = Math.floor(v / 30.4375), a = Math.floor(t / 12), m = t % 12; return `${a ? `${a} ${a === 1 ? "ano" : "anos"}` : ""}${a && m ? " e " : ""}${m ? `${m} ${m === 1 ? "mês" : "meses"}` : ""}`; };
  return (
    <Painel id="governar" tema="cravo" nomeTema="Governo" titulo={`${l[0][0]} foi o primeiro-ministro com mais tempo no cargo: ${anos(l[0][1])}`} frase="Número de dias de cada primeiro-ministro nos governos constitucionais, desde 1976, entre a posse e a posse seguinte." fonte="Portal do Governo" href="/eleicoes/democracia" ligacao="Ver a democracia desde 1974">
      <ol className="ig-governar">{l.map(([pm, v], i) => <li key={pm} style={css({ "--w": (v / max) * 100, "--i": i })} data-dica={`${pm}: ${n0(v)} dias`}><Rosto nome={pm} tamanho={38} /><span><b>{pm}</b><i /></span><small>{anos(v)}</small></li>)}</ol>
    </Painel>
  );
}

/* --- Dia a dia ---------------------------------------------------------------------------------- */

export function PainelLigados() {
  const d = dadosMaquina();
  if (!d) return null;
  const s = (id: string) => d.series.find((x) => x.id === id);
  const l = [["IT.CEL.SETS.P2", "Telemóveis", "var(--cat-1)"], ["IT.NET.USER.ZS", "Utilizadores da internet", "var(--cat-3)"], ["IT.MLT.MAIN.P2", "Telefones fixos", "var(--cat-0)"]].map(([id, nome, cor]) => ({ s: s(id), nome, cor })).filter((x) => x.s);
  if (l.length < 3) return null;
  const anos = Array.from({ length: d.ultimo - 1979 }, (_, i) => 1980 + i);
  const v = (x: (typeof l)[number], a: number) => x.s!.v[a - x.s!.de] ?? null;
  const cruz = anos.find((a) => (v(l[0], a) ?? 0) > (v(l[2], a) ?? 1e9));
  return (
    <Painel id="ligados" tema="ciencia-e-digital" nomeTema="Telefones e internet" titulo={`Desde ${cruz}, há mais telemóveis do que telefones fixos`} frase="Por cada cem habitantes. O número de telemóveis é superior ao de habitantes porque uma pessoa pode ter mais do que um cartão." fonte="Banco Mundial" href="/temas/ciencia-e-digital" ligacao="Ver ciência e digital">
      <Linhas anos={anos.map(String)} linhas={l.map((x) => ({ nome: x.nome, valores: anos.map((a) => v(x, a)), cor: x.cor }))} rotulo="Telefones e internet por cem habitantes" altura={340} />
    </Painel>
  );
}

export function PainelSetores() {
  const d = dadosMaquina();
  if (!d) return null;
  const s = ["SL.AGR.EMPL.ZS", "SL.IND.EMPL.ZS", "SL.SRV.EMPL.ZS"].map((id) => d.series.find((x) => x.id === id));
  if (s.some((x) => !x)) return null;
  const de = Math.max(...s.map((x) => x!.de)), ate = Math.min(...s.map((x) => x!.de + x!.v.length - 1));
  const anos = Array.from({ length: ate - de + 1 }, (_, i) => de + i);
  const v = (i: number, a: number) => s[i]!.v[a - s[i]!.de] ?? 0;
  return (
    <Painel id="setores" tema="emprego-e-rendimentos" nomeTema="Trabalho" titulo={`Em ${ate}, ${n0(v(2, ate))} em cada 100 pessoas trabalhavam nos serviços; em ${de}, ${n0(v(2, de))}`} frase={<>A agricultura passou de {n0(v(0, de))} para {n0(v(0, ate))} em cada 100 empregos e a indústria, com a construção, de {n0(v(1, de))} para {n0(v(1, ate))}.</>} fonte={`Banco Mundial, ${ate}`} href="/trabalho" ligacao="Ver o mercado de trabalho">
      <Camadas periodos={anos.map(String)} camadas={[["agr", "Agricultura e pesca", "var(--cat-2)"], ["ind", "Indústria e construção", "var(--cat-5)"], ["srv", "Serviços", "var(--cat-1)"]].map(([chave, nome, fundo], i) => ({ chave, nome, fundo, cor: i + 1, valores: anos.map((a) => v(i, a)) }))} rotulo="Emprego por setor" sufixo=" %" casas={1} altura={320} peso />
    </Painel>
  );
}

export function PainelSairDeCasa() {
  const d = idadeDeSaida();
  const pt = d?.paises.find((p) => p.codigo === "PT");
  if (!d || !pt) return null;
  const l = [...d.paises].sort((a, b) => a.valor - b.valor), min = Math.floor(l[0].valor) - 1, max = Math.ceil(l[l.length - 1].valor) + 1;
  const postos: { x: number; a: number }[] = [];
  const m = l.map((p) => { const x = ((p.valor - min) / (max - min)) * 100; let a = 0; while (postos.some((q) => q.a === a && Math.abs(q.x - x) < 7)) a++; postos.push({ x, a }); return { ...p, x, a }; });
  const h = Math.max(...postos.map((p) => p.a)) + 1;
  return (
    <Painel id="sair-de-casa" tema="habitacao" nomeTema="Jovens e habitação" titulo={`Os jovens portugueses saem de casa dos pais aos ${numero(pt.valor, 1)} anos, em média`} frase={<>Na {l[0].nome}, saem aos {numero(l[0].valor, 1)}; na {l[l.length - 1].nome}, aos {numero(l[l.length - 1].valor, 1)}.{d.referencia ? ` A média da União Europeia é ${numero(d.referencia.valor, 1)}.` : ""}</>} fonte={`Eurostat, ${d.periodo}`} href="/habitacao/jovens" ligacao="Ver jovens e habitação">
      <div className="ig-saida" style={{ height: h * 38 + 34 }}>
        {m.map((p, i) => <span key={p.codigo} className={p.codigo === "PT" ? "pt" : undefined} style={css({ left: `${p.x}%`, bottom: `${p.a * 38 + 30}px`, "--i": i })} data-dica={`${p.nome}: ${numero(p.valor, 1)} anos`}><BandeiraPais pais={p.codigo} largura={32} redonda /></span>)}
        {Array.from({ length: Math.floor((max - min) / 2) + 1 }, (_, i) => min + i * 2).map((a) => <small key={a} style={{ left: `${((a - min) / (max - min)) * 100}%` }}>{a}</small>)}
      </div>
    </Painel>
  );
}

export function PainelCarros() {
  const F = [["gasoleo", "Gasóleo", "var(--tinta-3)"], ["gasolina", "Gasolina", "var(--cat-3)"], ["hibridos", "Híbridos", "var(--cat-4)"], ["hibridos-plug-in", "Híbridos plug-in", "var(--cat-1)"], ["eletricos", "Elétricos", "var(--cat-2)"], ["gpl", "GPL", "var(--cat-5)"]] as const;
  const s = F.map(([id, nome, cor]) => ({ nome, cor, m: new Map(anual(`pt.transportes.parque-combustivel.${id}`)) }));
  const anos = [...s[0].m.keys()].sort();
  const ult = anos.at(-1), pri = anos[0];
  if (!ult || anos.length < 5) return null;
  const partes = cem(s.map((x) => x.m.get(ult) ?? 0));
  const carros = partes.flatMap((q, i) => Array.from({ length: q }, () => i));
  const e0 = s[4].m.get(pri) ?? 0, e1 = s[4].m.get(ult) ?? 0;
  return (
    <Painel id="carros" tema="custo-carro" nomeTema="Automóveis" titulo={`De cada 100 carros, ${partes[0]} são a gasóleo e ${partes[4]} são elétricos`} frase={<>Em {pri} havia {n0(e0)} carros elétricos em Portugal; em {ult}, {n0(e1)}.</>} fonte={`Eurostat, ${ult}`} href="/temas/transportes" ligacao="Ver os transportes">
      <div className="ig-carros">
        <ol aria-hidden="true">{carros.map((i, q) => <li key={q} style={css({ color: s[i].cor, "--i": q })} data-dica={`${s[i].nome}: ${partes[i]} em cada 100`}><svg viewBox="0 0 40 22"><path d="M5 9.5 9.6 3A4 4 0 0 1 12.900 1.300h11.200a4 4 0 0 1 3 1.400L32.500 9l4.300 1.300A3 3 0 0 1 39 13.200V16a2 2 0 0 1-2 2h-2.200a4.200 4.200 0 0 1-8.300 0H13.500a4.200 4.200 0 0 1-8.300 0H3a2 2 0 0 1-2-2v-3.300a3 3 0 0 1 2.400-2.900z" /></svg></li>)}</ol>
        <ul>{s.map((x, i) => partes[i] > 0 && <li key={x.nome}><i style={{ background: x.cor }} aria-hidden="true" />{x.nome}<b>{partes[i]}</b></li>)}</ul>
      </div>
    </Painel>
  );
}
