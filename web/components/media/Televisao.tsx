"use client";

/** As empresas com canais de televisão registados, com o desenho da lista das empresas do Estado: pesquisa, conteúdo, ordem e, em cada linha, os canais e as contas. */
import { Fragment, useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { TituloSeccao } from "@/components/TituloSeccao";
import { acessoTv, canalPrincipal, type Contas, conteudo, type EmpresaMin, num, type Orgao, semAcentos, temaTv } from "@/lib/comunicacaoSocial";
import { euros } from "@/lib/euros";

import { Cabos } from "./Cabos";
import { Rendimentos } from "./Rendimentos";

const ORDENS = [["re", "Rendimentos"], ["rl", "Lucro"], ["cp", "Capital próprio"], ["nome", "Nome"]] as const, A_VISTA = 8;
type Ordem = (typeof ORDENS)[number][0];
interface Linha { i: number; n: string; l: Orgao[]; ano: string | null; re: number | null; rl: number | null; cp: number | null; pa: number | null }

/** Os canais por ordem: primeiro os generalistas e os de informação, nacionais antes dos regionais, e depois os outros. */
const peso = (o: Orgao) => (canalPrincipal(o) ? (o.a === "Regional" ? 2 : o.k === "Generalista" ? 0 : 1) : o.a === "Internacional" ? 5 : 4);
/** O nome sem a forma jurídica, como na lista das empresas do Estado; o nome completo está na ficha. */
const breve = (n: string) => n.replace(/,?\s+(Unipessoal,?\s+)?(S\.A\.|Lda\.|SGPS, S\.A\.)$/, "").replace(/,\s*(Sociedade|Unipessoal|Sociedade,? Unipessoal)$/, "");
const semQuebra = (n: string) => n.replace(/ /g, "\u00a0");

export function Televisao({ canais, E }: { canais: Orgao[]; E: EmpresaMin[] }) {
  const [q, setQ] = useState(""), [t, setT] = useState(""), [o, setO] = useState<Ordem>("re"), [todas, setTodas] = useState(false), [aberta, setAberta] = useState<number | null>(null);
  const linhas = useMemo<Linha[]>(() => [...new Set(canais.map((c) => c.o))].map((i) => {
    const c = Object.entries(E[i].c ?? {}).filter((x): x is [string, Exclude<Contas, ["c"]>] => x[1][0] !== "c").sort(([a], [b]) => a.localeCompare(b)).at(-1);
    return { i, n: E[i].n, l: canais.filter((x) => x.o === i).sort((a, b) => peso(a) - peso(b) || a.n.localeCompare(b.n, "pt", { numeric: true })), ano: c?.[0] ?? null, re: c?.[1][0] ?? null, rl: c?.[1][1] ?? null, cp: c?.[1][2] ?? null, pa: c?.[1][3] ?? null };
  }), [canais, E]);
  const temas = useMemo(() => { const m = new Map<string, number>(); canais.forEach((c) => m.set(temaTv(c), (m.get(temaTv(c)) ?? 0) + 1)); return [...m].sort((a, b) => a[0].localeCompare(b[0], "pt")); }, [canais]);
  const s = semAcentos(q.trim()), acha = (c: Orgao) => (!t || temaTv(c) === t) && (!s || semAcentos(c.n).includes(s)), filtra = !!(s || t);
  const l = linhas.filter((x) => (t ? x.l.some((c) => temaTv(c) === t) : true) && (!s || semAcentos(x.n).includes(s) || x.l.some(acha))).sort((a, b) => (o === "nome" ? a.n.localeCompare(b.n, "pt") : (b[o] ?? -Infinity) - (a[o] ?? -Infinity) || a.n.localeCompare(b.n, "pt")));
  const vis = todas || filtra ? l : l.slice(0, A_VISTA), m = Math.max(...linhas.map((x) => Math.abs(x.rl ?? 0)), 1), v = (x: number | null) => (x === null ? "s. d." : euros(x)), anos = [...new Set(linhas.flatMap((x) => x.ano ?? []))].sort(), u = anos.at(-1);
  const outros = l.slice(A_VISTA).reduce((n, x) => n + x.l.length, 0);
  return (
    <section aria-labelledby="canais-de-televisao">
      <TituloSeccao id="canais-de-televisao" fonte="ERC, registos ativos, participações e contas declaradas; ANACOM, canais da TDT">
        Empresas com canais de televisão
        <Info sobre="os canais de televisão"><Ler>Cada linha é uma empresa, com os canais que tem registados. O valor à direita é o <b>resultado líquido</b> do último ano: o que sobrou (lucro) ou o que faltou (prejuízo) depois de descontados todos os gastos, os juros e os impostos. <span className="ees-so-largo">A barra azul, para a direita, é um lucro, e a vermelha, para a esquerda, é um prejuízo. </span>Toque no nome da empresa para ver quem a detém e a lista dos canais.</Ler>Os <b>rendimentos</b> são tudo o que a empresa recebeu no ano: publicidade, assinaturas, vendas, contribuição para o audiovisual e outras receitas. O <b>capital próprio</b> é a diferença entre o que a empresa tem e o que deve, e o <b>passivo</b> é o que deve. Os valores são da empresa e não de cada canal, e são os que ela declarou à ERC. «M€» quer dizer milhões de euros. «s. d.» quer dizer que não há contas entregues. São os canais com registo ativo na ERC, menos os de uma empresa insolvente, que deixaram de emitir. As pessoas singulares não são identificadas pelo nome.</Info>
      </TituloSeccao>
      <p className="mds-frase">São <b>{num(linhas.length)} empresas</b> e <b>{num(canais.length)} canais</b>. As contas são de {u}{anos.length > 1 && <>, exceto quando a linha indica outro ano</>}.</p>
      <div className="ees-filtros" data-sem-imagem="">
        <label className="ees-procura"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4.500 4.500" /></svg><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Canal ou empresa" aria-label="Procurar um canal de televisão ou uma empresa" /></label>
        <ListaPendente rotulo="Tema" valor={t} onMudar={setT} opcoes={[{ valor: "", rotulo: "Todos" }, ...temas.map(([n, c]) => ({ valor: n, rotulo: n, detalhe: c === 1 ? "1 canal" : `${num(c)} canais` }))]} />
        <ListaPendente rotulo="Ordenar" valor={o} onMudar={(x) => setO(x as Ordem)} opcoes={ORDENS.map(([id, n]) => ({ valor: id, rotulo: n }))} />
      </div>
      <p className="sr-only" aria-live="polite">{l.length} empresas</p>
      {l.length ? <ul className="ees-tabela" data-abre=""><li className="cab" aria-hidden="true"><span>Empresa e canais</span><span>Rendimentos</span><span>Capital próprio</span><span>Passivo</span><span>Lucro ou prejuízo</span></li>{vis.map((x) => { const a = aberta === x.i, r = x.rl; return (
        <li key={x.i}>
          <button type="button" className="ees-abre" aria-expanded={a} onClick={() => setAberta(a ? null : x.i)}><b>{breve(x.n)}</b><small>{x.l.map((c, k) => <Fragment key={`${c.n}${c.a}`}>{k > 0 && ", "}{filtra && acha(c) ? <mark>{semQuebra(c.n)}</mark> : semQuebra(c.n)}</Fragment>)}</small></button>
          <span data-r="Rendimentos">{v(x.re)}</span><span data-r="Capital próprio" data-n={(x.cp ?? 0) < 0 || undefined}>{v(x.cp)}</span><span data-r="Passivo">{v(x.pa)}</span>
          <span className="ees-r2" data-n={(r ?? 0) < 0 || undefined}><i style={{ "--w": Math.min(1, Math.abs(r ?? 0) / m) } as React.CSSProperties} /><small>{r === null || r === 0 ? "Resultado" : r < 0 ? "Prejuízo" : "Lucro"}{x.ano && ` em ${x.ano}`}</small><em>{r !== null && r < 0 && <span className="ees-menos">−</span>}{r === null ? "s. d." : euros(Math.abs(r))}{x.ano && x.ano !== u && <span className="mds-ano"> ({x.ano})</span>}</em></span>
          {a && <div className="ees-dentro"><Detalhe x={x} E={E} /></div>}
        </li>); })}</ul> : <p className="mds-frase">Nenhum canal nem empresa corresponde à pesquisa.</p>}
      {!filtra && outros > 0 && <div className="ees-botoes" data-sem-imagem=""><button type="button" className="ees-mais" aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? "Ver menos canais" : `Mais canais de televisão (${num(outros)})`}</button></div>}
    </section>
  );
}

/** A empresa por dentro: quem a detém, os rendimentos de cada ano e os canais, um a um. */
function Detalhe({ x, E }: { x: Linha; E: EmpresaMin[] }) {
  const e = E[x.i];
  return (
    <div className="mds-empresa">
      <div><h4>Quem detém a empresa</h4><p className="mds-dono"><u aria-hidden="true" /><b>{x.n}</b></p>{(e.d ?? []).some((d) => d[1] > 0) ? <Cabos E={E} raiz={x.i} /> : <p className="mds-nota mds-recuo">{e.p ? "Não declarou participações no capital à ERC. É o caso das associações, fundações, cooperativas, paróquias e entidades públicas." : "Não entregou à ERC a declaração de quem a detém."}</p>}</div>
      {x.ano && <div className="mds-ganhos"><Rendimentos e={e} titulo="Rendimentos de cada ano" /></div>}
      <div className="mds-lista-canais"><h4>{x.l.length === 1 ? "Canal" : `${num(x.l.length)} canais`}</h4><ul>{x.l.map((c) => <li key={`${c.n}${c.a}`}><b>{c.n}</b><span>{[temaTv(c) === "Sem tema indicado" ? "Temático" : conteudo(c.k), c.a === "Nacional" ? "" : `âmbito ${c.a?.toLowerCase()}`, acessoTv(c).toLowerCase().replace("tdt", "TDT")].filter(Boolean).join(", ")}</span></li>)}</ul></div>
    </div>
  );
}
