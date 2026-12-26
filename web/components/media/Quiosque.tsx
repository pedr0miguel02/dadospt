"use client";

/** O mapa e o quiosque: as publicações com redação no concelho escolhido e o rádio com as estações licenciadas. */
import { useMemo, useState } from "react";

import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { num, type Orgao } from "@/lib/comunicacaoSocial";
import { deLugar } from "@/lib/lugares";

import { Capa } from "./Capa";
import { Radio } from "./Radio";

const ORDEM = ["Diária", "Diária (dias úteis)", "Bissemanal", "Trissemanal", "Semanal", "Quinzenal", "Mensal"], posto = (o: Orgao) => { const k = ORDEM.indexOf(o.r ?? ""); return k < 0 ? 9 : k; };
type Conta = "todos" | "imprensa" | "radio" | "geral";
export type Contagem = Record<string, [imprensa: number, radio: number, internet: number, geral: number]>;

export function Quiosque({ nomes, contagem, orgaos, nacionais, dono, aoEscolher }: { nomes: [string, string][]; contagem: Contagem; orgaos: Orgao[] | null; nacionais: Orgao[]; dono: (o: Orgao) => string; aoEscolher: (o: Orgao) => void }) {
  const [onde, setOnde] = useState("PT"), [conta, setConta] = useState<Conta>("todos"), [tudo, setTudo] = useState(false), nome = Object.fromEntries(nomes)[onde];
  const quantos = (c: string, q: Conta = conta) => { const x = contagem[c] ?? [0, 0, 0, 0]; return q === "todos" ? x[0] + x[1] + x[2] : q === "imprensa" ? x[0] : q === "radio" ? x[1] : x[3]; };
  const valores = useMemo(() => Object.fromEntries(nomes.map(([c]) => [c, quantos(c) || null])), [conta, contagem, nomes]); // eslint-disable-line react-hooks/exhaustive-deps
  const l = onde === "PT" ? nacionais : (orgaos ?? []).filter((o) => o.c === onde), papel = l.filter((o) => o.t === 0 || o.t === 3).sort((a, b) => (a.t === b.t ? 0 : a.t - b.t) || (a.k === "Informação Geral" ? 0 : 1) - (b.k === "Informação Geral" ? 0 : 1) || posto(a) - posto(b) || a.n.localeCompare(b.n, "pt")), radios = l.filter((o) => o.t === 1), tv = onde === "PT" ? l.filter((o) => o.t === 2) : [], cabem = 24;
  const mudar = (c: string) => { setOnde(c); setTudo(false); }, x = contagem[onde], sem = nomes.filter(([c]) => !quantos(c)).length, topo = nomes.map(([c, n]) => [c, n, quantos(c)] as const).sort((a, b) => b[2] - a[2]).slice(0, 14);
  return (
    <section className="cso-principal" aria-labelledby="cso-quiosque">
      <TituloSeccao id="cso-quiosque" fonte="ERC, listas de registos ativos">
        {onde === "PT" ? "Órgãos de comunicação social em cada concelho" : `Órgãos de comunicação social no concelho ${deLugar(nome)}`}
        <Info sobre="o mapa e o quiosque"><Ler>Quanto mais escuro o concelho, mais registos tem. Escolha um concelho para ver no quiosque as publicações com redação nesse concelho e, no rádio, as estações com licença para o concelho.</Ler>As folhas de papel são publicações impressas e as janelas são publicações só na internet. Escolha uma capa para ver quem é o proprietário. As capas são ilustrações: os nomes dos jornais estão compostos por este site e não são os seus logótipos.{" "}Um registo na ERC não garante que o órgão esteja a publicar. Os boletins das câmaras, das paróquias e das associações também contam, se estiverem registados. As televisões não têm concelho no registo. Os totais incluem todos os registos ativos, mas nem todos aparecem pelo nome neste site. A ERC publica a lista completa. «Geral» conta só as publicações de informação geral e as rádios com licença.</Info>
      </TituloSeccao>
      <div className="cso-corpo">
        <div className="cso-mapa">
          <div data-sem-imagem=""><Seletor legenda="Mostrar" valor={conta} onMudar={(v) => setConta(v as Conta)} opcoes={[{ valor: "todos", rotulo: "Todos" }, { valor: "imprensa", rotulo: "Imprensa" }, { valor: "radio", rotulo: "Rádio" }, { valor: "geral", rotulo: "Geral" }]} /></div>
          <MapaValores valores={valores} dica={(c) => { const y = contagem[c]; return y ? `${num(y[0])} publicações, ${num(y[1])} rádios\n${num(y[2])} só na internet` : "Sem registos ativos"; }} rotulo="Órgãos de comunicação social por concelho" escolhido={onde} aoEscolher={mudar} legenda={<p className="cso-legenda"><i />{num(sem)} concelhos sem registos{conta === "geral" ? " de informação geral nem rádio" : conta === "radio" ? " de rádio" : conta === "imprensa" ? " de imprensa" : ""}</p>} />
          <h3 className="cso-sub">Concelhos com mais registos</h3>
          <ol className="cso-mais-conc">{topo.map(([c, n, v]) => <li key={c}><button type="button" aria-pressed={onde === c} onClick={() => mudar(c)}><span>{n}</span><i aria-hidden="true"><u style={{ width: `${(v / topo[0][2]) * 100}%` }} /></i><b>{num(v)}</b></button></li>)}</ol>
        </div>
        <div className="cso-banca">
          <div className="cso-toldo" aria-hidden="true" />
          <div className="cso-letreiro"><ListaPendente rotulo="Lugar" valor={onde} onMudar={mudar} procurar opcoes={[{ valor: "PT", rotulo: "Todo o país" }, ...nomes.map(([valor, rotulo]) => ({ valor, rotulo }))]} /><span>{onde === "PT" ? "Imprensa nacional de informação geral, com edição em papel" : `${num((x?.[0] ?? 0) + (x?.[2] ?? 0))} publicações e serviços na internet, ${num(x?.[1] ?? 0)} ${x?.[1] === 1 ? "rádio" : "rádios"}`}</span></div>
          <div className="cso-prateleira" key={onde}>
            {papel.slice(0, tudo ? 9999 : cabem).map((o, k) => <Capa key={`${o.n}${k}`} o={o} k={k} dono={dono(o)} onClick={() => aoEscolher(o)} />)}
            {!papel.length && <p className="cso-vazia">{orgaos ? "Não há publicações com redação neste concelho." : "A carregar os registos."}</p>}
          </div>
          {papel.length > cabem && <button type="button" className="cso-mais" data-sem-imagem="" onClick={() => setTudo(!tudo)}>{tudo ? "Mostrar menos" : `Mostrar as ${num(papel.length)}`}</button>}
          {tv.length > 0 && <div className="cso-prateleira" data-tv="">{tv.map((o, k) => <Capa key={o.n} o={o} k={k} dono={dono(o)} onClick={() => aoEscolher(o)} />)}</div>}
          <Radio l={radios} dono={dono} aoEscolher={aoEscolher} onde={onde} />
        </div>
      </div>
    </section>
  );
}
