"use client";

/** As publicações de âmbito nacional numa banca: os jornais sobrepostos, só com o cabeçalho à vista, em pilhas pela periodicidade. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { chaveOrgao, num, type Orgao, type Registos } from "@/lib/comunicacaoSocial";

import { Ficha, semente } from "./Ficha";

const PILHAS: [string, RegExp][] = [["Diárias", /^Diári/], ["Semanais", /semanal/i], ["Quinzenais e mensais", /^(Quinzenal|Mensal)/], ["Outras periodicidades", /./]], CABEM = 14, NO_TELEMOVEL = 6;
const CONTEUDOS = ["Informação Geral", "Informação Especializada", "Doutrinária"], NOMES = ["Informação geral", "Informação especializada", "Doutrinárias"];
const suporte = (o: Orgao) => (o.s === "Online" ? "internet" : o.s === "Papel" ? "papel" : "papel e internet");

export function Banca({ inicial, orgaos, E, lugares }: Registos & { inicial: Orgao[] }) {
  const [q, setQ] = useState(0), [s, setS] = useState("todos"), [sel, setSel] = useState<Orgao | null>(null), [onde, setOnde] = useState(-1), [tudo, setTudo] = useState<number[]>([]);
  const l = useMemo(() => (orgaos ? orgaos.filter((o) => o.t === 0 && o.a === "Nacional") : inicial).filter((o) => o.k === CONTEUDOS[q] && (s === "todos" || (s === "papel" ? o.s !== "Online" : o.s !== "Papel"))), [orgaos, inicial, q, s]);
  const pilhas = useMemo(() => { const r = PILHAS.map(([n]) => ({ n, l: [] as Orgao[] })); for (const o of l) r[PILHAS.findIndex(([, x]) => x.test(o.r ?? "") || x.source === ".")]?.l.push(o); r.forEach((p) => p.l.sort((a, b) => a.n.localeCompare(b.n, "pt"))); return r.filter((p) => p.l.length); }, [l]);
  const mudar = (f: () => void) => { f(); setSel(null); setTudo([]); }, ficha = sel && <Ficha key={chaveOrgao(sel)} o={sel} E={E} orgaos={orgaos} lugares={lugares} aoEscolher={setSel} fechar={() => setSel(null)} />;
  return (
    <section aria-labelledby="publicacoes-nacionais">
      <TituloSeccao id="publicacoes-nacionais" fonte="ERC, registos ativos">
        Jornais, revistas e publicações na internet de âmbito nacional
        <Info sobre="as publicações"><Ler>Cada cabeçalho é uma publicação com registo ativo. Estão em pilhas, pela periodicidade, por ordem alfabética. Escolha uma para ver a ficha e quem a detém.</Ler>São as publicações registadas com âmbito nacional. As regionais estão na secção seguinte, por concelho. A informação especializada inclui o desporto, a economia, a saúde e os outros temas. As publicações doutrinárias divulgam uma ideologia ou um credo religioso. Um registo ativo não garante que a publicação esteja a sair. Os cabeçalhos estão escritos por este site e não são os logótipos das publicações.</Info>
      </TituloSeccao>
      <div className="mds-comandos"><ListaPendente rotulo="Conteúdo" valor={String(q)} onMudar={(v) => mudar(() => setQ(Number(v)))} opcoes={NOMES.map((n, i) => ({ valor: String(i), rotulo: n }))} /><Seletor legenda="Suporte" valor={s} onMudar={(v) => mudar(() => setS(v))} opcoes={[{ valor: "todos", rotulo: "Todos" }, { valor: "papel", rotulo: "Papel" }, { valor: "internet", rotulo: "Internet" }]} /><p><b>{num(l.length)}</b> {l.length === 1 ? "publicação" : "publicações"}</p></div>
      <div className="mds-banca" data-n={pilhas.length} data-sem-movimento="">
        {pilhas.map((p, i) => { const aberta = tudo.includes(i), v = aberta ? p.l : p.l.slice(0, CABEM); return (
          <div key={p.n} className="mds-pilha" data-aberta={aberta ? "" : undefined}><h3>{p.n}<small>{num(p.l.length)}</small></h3>
            <ol data-mais={!aberta && p.l.length > CABEM ? `e mais ${num(p.l.length - CABEM)}` : undefined}>{v.map((o, j) => <li key={chaveOrgao(o)} data-resto={j >= NO_TELEMOVEL && sel !== o ? "" : undefined} style={{ "--k": Math.min(j, 16) } as React.CSSProperties}><button type="button" className="mds-cab" data-e={semente(o.n, 5)} data-s={o.s === "Online" ? "web" : "papel"} aria-pressed={sel === o} onClick={() => { setSel(sel === o ? null : o); setOnde(i); }}><b>{o.n}</b><small>{suporte(o)}</small></button></li>)}</ol>
            {p.l.length > NO_TELEMOVEL && <button type="button" className="mds-mais" data-estreito={p.l.length <= CABEM ? "" : undefined} data-sem-imagem="" onClick={() => setTudo(aberta ? tudo.filter((x) => x !== i) : [...tudo, i])}>{aberta ? "Ver menos" : `Ver as ${num(p.l.length)}`}</button>}
            {ficha && onde === i && <div className="mds-dentro">{ficha}</div>}
          </div>); })}
      </div>
      {ficha && <div className="mds-por-baixo">{ficha}</div>}
    </section>
  );
}
