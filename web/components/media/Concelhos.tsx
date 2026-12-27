"use client";

/** Os registos de cada concelho: o mapa e, para o concelho escolhido, a lista das publicações, das rádios e dos serviços na internet. */
import { Fragment, useMemo, useState } from "react";

import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { chaveOrgao, conteudo, mhz, num, type Orgao, type Registos } from "@/lib/comunicacaoSocial";
import { deLugar } from "@/lib/lugares";

import { Ficha, virgula } from "./Ficha";

export type Contagem = Record<string, [imprensa: number, radio: number, internet: number, geral: number]>;
type Conta = "todos" | "imprensa" | "radio" | "geral";
const meta = (o: Orgao) => (o.t === 1 ? (mhz(o.r) ? `${virgula(mhz(o.r)!)} MHz` : "FM") : o.t === 0 ? [conteudo(o.k), o.r?.toLowerCase(), o.s === "Papel/Online" ? "papel e internet" : o.s === "Online" ? "internet" : "papel"].filter(Boolean).join(", ") : o.k === "Televisivo" ? "Televisão na internet" : "Rádio na internet");
const GRUPOS: [string, (o: Orgao) => boolean][] = [["Rádios", (o) => o.t === 1], ["Publicações", (o) => o.t === 0], ["Rádios e televisões só na internet", (o) => o.t === 3]];

/** As classes do mapa são sempre as mesmas, para se poderem comparar os vários tipos de registo. */
const LIMITES = [1, 2, 3, 5, 10], ROTULOS = ["1", "2", "3 e 4", "5 a 9", "10 ou mais"];
const conta1 = (n: number, um: string, varios: string) => `${num(n)} ${n === 1 ? um : varios}`;

export function Concelhos({ nomes, contagem, orgaos, E, lugares }: Registos & { nomes: [string, string][]; contagem: Contagem }) {
  const [onde, setOnde] = useState("PT"), [conta, setConta] = useState<Conta>("todos"), [sel, setSel] = useState<Orgao | null>(null), [linha, setLinha] = useState(""), [tudo, setTudo] = useState(false);
  const quantos = (c: string) => { const x = contagem[c] ?? [0, 0, 0, 0]; return conta === "todos" ? x[0] + x[1] + x[2] : conta === "imprensa" ? x[0] : conta === "radio" ? x[1] : x[3]; };
  const valores = useMemo(() => Object.fromEntries(nomes.map(([c]) => [c, quantos(c) || null])), [conta, contagem, nomes]); // eslint-disable-line react-hooks/exhaustive-deps
  const mudar = (c: string) => { setOnde(c); setSel(null); setTudo(false); }, sem = nomes.filter(([c]) => !quantos(c)).length, topo = nomes.map(([c, n]) => [c, n, quantos(c)] as const).sort((a, b) => b[2] - a[2]).slice(0, 14), daqui = (orgaos ?? []).filter((o) => o.c === onde && o.t !== 2);
  return (
    <section aria-labelledby="comunicacao-social-por-concelho">
      <TituloSeccao id="comunicacao-social-por-concelho" fonte="ERC, listas de registos ativos">
        {onde === "PT" ? "Comunicação social em cada concelho" : `Comunicação social no concelho ${deLugar(lugares[onde])}`}
        <Info sobre="os concelhos"><Ler>Quanto mais escuro o concelho, mais registos tem. Escolha um concelho no mapa ou na lista para ver os seus jornais e rádios, e toque num deles para abrir a ficha.</Ler>As publicações contam no concelho da redação e as rádios no concelho da licença. Os canais de televisão não têm concelho no registo. «Informação geral» conta só as rádios com licença e as publicações de informação geral. Os boletins das câmaras, das paróquias e das associações também contam, se estiverem registados. Um registo ativo não garante que o órgão esteja a publicar ou a emitir.</Info>
      </TituloSeccao>
      <div className="mds-comandos"><ListaPendente rotulo="Lugar" valor={onde} onMudar={mudar} procurar opcoes={[{ valor: "PT", rotulo: "Todo o país" }, ...nomes.map(([valor, rotulo]) => ({ valor, rotulo }))]} /><Seletor legenda="Contar" valor={conta} onMudar={(v) => setConta(v as Conta)} opcoes={[{ valor: "todos", rotulo: "Todos" }, { valor: "imprensa", rotulo: "Publicações", curto: "Imprensa" }, { valor: "radio", rotulo: "Rádios" }, { valor: "geral", rotulo: "Informação geral", curto: "Inf. geral" }]} /></div>
      <div className="mds-concelhos">
        <MapaValores valores={valores} dica={(c) => { const y = contagem[c]; return y ? `${conta1(y[0], "publicação", "publicações")}, ${conta1(y[1], "rádio com licença", "rádios com licença")}\n${conta1(y[2], "rádio ou televisão só na internet", "rádios ou televisões só na internet")}` : "Sem registos ativos"; }} rotulo="Órgãos de comunicação social por concelho" escolhido={onde} aoEscolher={(c) => mudar(c === onde ? "PT" : c)} classe={(c) => { const v = quantos(c); return v ? LIMITES.filter((l) => v >= l).length - 1 : undefined; }} legenda={<ul className="mds-escala" aria-label="Registos em cada concelho">{ROTULOS.map((t, k) => <li key={t}><i className={`mapa-${k + 1}`} />{t}</li>)}<li><i />Sem registos: {num(sem)}</li></ul>} />
        {onde === "PT" ? (
          <div><h3>Concelhos com mais registos</h3><ol className="mds-ordem">{topo.map(([c, n, v]) => <li key={c}><button type="button" onClick={() => mudar(c)}><span>{n}</span><i aria-hidden="true"><u style={{ width: `${(v / topo[0][2]) * 100}%` }} /></i><b>{num(v)}</b></button></li>)}</ol></div>
        ) : (
          <div className="mds-daqui">
            {!orgaos ? <p className="mds-nota">A carregar os registos.</p> : !daqui.length ? <p className="mds-nota">Não há publicações com redação nem rádios com licença neste concelho.</p> : GRUPOS.map(([t, f]) => { const l = daqui.filter(f).sort((a, b) => Number(b.k === "Informação Geral") - Number(a.k === "Informação Geral") || a.n.localeCompare(b.n, "pt")); return l.length > 0 && <div key={t}><h3>{t}<small>{num(l.length)}</small></h3><ul>{(tudo ? l : l.slice(0, 12)).map((o) => { const c = chaveOrgao(o), a = sel !== null && linha === c; return <Fragment key={c}><li><button type="button" aria-expanded={a} onClick={() => { setLinha(c); setSel(a ? null : o); }}><b>{o.n}</b><span>{meta(o)}</span></button>{a && <Ficha key={chaveOrgao(sel)} o={sel} E={E} orgaos={orgaos} lugares={lugares} aoEscolher={setSel} fechar={() => setSel(null)} />}</li></Fragment>; })}</ul></div>; })}
            {!tudo && GRUPOS.some(([, f]) => daqui.filter(f).length > 12) && <button type="button" className="mds-mais" data-sem-imagem="" onClick={() => setTudo(true)}>Ver os {num(daqui.length)} registos</button>}
          </div>
        )}
      </div>
    </section>
  );
}
