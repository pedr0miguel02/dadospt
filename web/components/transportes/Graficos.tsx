"use client";

/** Os gráficos por baixo do mapa: comboios, metro, estradas e aeroportos. Cada linha abre no mapa. */
import { useEffect, useMemo, useState } from "react";

import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { CLASSES, NO_IMT, chaveMapa, type AeroportoMapa, type ClasseEstrada, type Estrada, type MapaEstradas, type Percurso } from "@/lib/transportesTipos";
import { useVisto } from "@/lib/useVisto";

import { pedir } from "./dadosRedes";
import { AVIAO, Placa } from "./Placa";
import { eur, n0, n1 } from "./tempo";

const verNoMapa = (q: string) => window.dispatchEvent(new CustomEvent("tr-ver", { detail: q }));
const v = (o: Record<string, string | number>) => o as React.CSSProperties;

/** Um comboio em que cada carruagem é um serviço: o comprimento é o número de comboios. */
export function Comboios({ dia, total, tipos, estacoes }: { dia: string; total: number; tipos: { t: string; nome: string; n: number }[]; estacoes: { nome: string; n: number }[] }) {
  const [ref, visto] = useVisto<HTMLDivElement>(0.15), max = estacoes[0]?.n ?? 1;
  const NOMES: Record<string, string> = { U: "Urbanos da CP", F: "Fertagus", R: "Regionais", IR: "InterRegionais", IC: "Intercidades", AP: "Alfa Pendular" };
  const ordem = ["U", "F", "R", "IR", "IC", "AP"].map((t) => tipos.find((x) => x.t === t)!).filter((x) => x?.n);
  return (
    <section className="tr-seccao tr-comboios" aria-labelledby="comboios" ref={ref} data-visto={visto || undefined}>
      <TituloSeccao id="comboios" fonte="CP e Fertagus, horários em vigor" ler={<>O comboio de cima representa todos os que circulam num dia útil: cada carruagem é um serviço e o seu comprimento corresponde ao número de comboios. Em baixo, o comprimento de cada via é o número de comboios que param na estação. Toque numa estação para a ver no mapa. Dia de referência: {dia}.</>}>Comboios num dia útil</TituloSeccao>
      <p className="tr-frase"><b>{n0(total)}</b> comboios de passageiros, com paragem em {n0(estacoes.length)} estações e apeadeiros.</p>
      <div className="tr-composicao" role="img" aria-label={ordem.map((x) => `${NOMES[x.t]}: ${n0(x.n)}`).join("; ")}>
        {ordem.map((x, i) => <span key={x.t} data-t={x.t} style={v({ "--p": x.n / total, "--i": i })} data-dica={`${NOMES[x.t]}\n${n0(x.n)} comboios (${n1((x.n / total) * 100)} %)`} />)}
        <i aria-hidden="true" />
      </div>
      <ul className="tr-composicao-chave">{ordem.map((x) => <li key={x.t}><i data-t={x.t} />{NOMES[x.t]}<b>{n0(x.n)}</b></li>)}</ul>
      <h3>Estações com mais comboios</h3>
      <ol className="tr-vias">{estacoes.slice(0, 15).map((e, i) => <li key={e.nome}><button type="button" onClick={() => verNoMapa(`estacao-${chaveMapa(e.nome)}`)}><span>{e.nome}</span><i style={v({ "--p": e.n / max, "--i": i })} /><b>{n0(e.n)}</b></button></li>)}</ol>
    </section>
  );
}

interface LinhaDireita { id: string; nome: string; cor: string; km: number; n: number; pontas: [string, string]; estacoes: [string, number][] }
export function Metro({ redes }: { redes: { chave: string; nome: string; linhas: LinhaDireita[] }[] }) {
  const [ref, visto] = useVisto<HTMLDivElement>(0.15), max = Math.max(...redes.flatMap((r) => r.linhas.map((l) => l.km)));
  return (
    <section className="tr-seccao tr-metros" aria-labelledby="metro" ref={ref} data-visto={visto || undefined}>
      <TituloSeccao id="metro" fonte="Metropolitano de Lisboa, Metro do Porto e Autoridade da Mobilidade e dos Transportes" ler={<>Cada linha está esticada: o comprimento é a extensão em quilómetros, na mesma escala nas duas cidades, e cada ponto é uma estação. Dois pontos afastados são duas estações longe uma da outra. Toque numa linha para a ver no mapa.</>}>Linhas de metro</TituloSeccao>
      {redes.map((r) => (
        <div key={r.chave} className="tr-metro"><h3>{r.nome}</h3>
          <ul>{r.linhas.map((l, i) => {
            const nome = /^linha/i.test(l.nome) ? l.nome.split(":")[0] : `Linha ${l.id}`;
            return <li key={l.id}><button type="button" onClick={() => verNoMapa(`${r.chave}-linha-${chaveMapa(l.id)}`)} style={v({ "--cor": l.cor, "--i": i })}>
              <span className="tr-metro-nome"><b>{nome}</b><small>{l.pontas[0]} – {l.pontas[1]}</small></span>
              <span className="tr-metro-linha"><span style={{ width: `${(l.km / max) * 100}%` }}>{l.estacoes.map(([n, p], k) => <i key={k} style={{ left: `${p * 100}%`, "--k": k } as React.CSSProperties} data-dica={n} />)}</span></span>
              <span className="tr-metro-km"><b>{n1(l.km)} km</b><small>{l.n} estações</small></span>
            </button></li>;
          })}</ul>
        </div>
      ))}
    </section>
  );
}

export interface LinhaAutoestrada { n: string; t?: string[]; km: number; tmda: number | null; pago: number; soma: number | null }
export function Autoestradas({ lista, media, ano, anoPortagens, rede }: { lista: LinhaAutoestrada[]; media: number; ano: number; anoPortagens: number; rede: { ano: number; linhas: [string, number][]; total: number; autoestradas: number } }) {
  const [ref, visto] = useVisto<HTMLDivElement>(0.05), [ordem, setOrdem] = useState("trafego"), [todas, setTodas] = useState(false);
  const valor = (x: LinhaAutoestrada) => (ordem === "trafego" ? x.tmda : ordem === "km" ? x.km : x.soma), fila = lista.filter((x) => valor(x) !== null).sort((a, b) => valor(b)! - valor(a)!), max = valor(fila[0])!, vistas = todas ? fila : fila.slice(0, 14);
  const escreve = (x: LinhaAutoestrada) => (ordem === "trafego" ? n0(x.tmda!) : ordem === "km" ? `${n0(x.km)}\u00a0km` : eur(x.soma!)), pago = lista.reduce((s, x) => s + x.pago, 0), CL: ClasseEstrada[] = ["IP", "IC", "EN", "ER"];
  return (
    <section className="tr-seccao tr-largo tr-autoestradas" aria-labelledby="estradas" ref={ref} data-visto={visto || undefined}>
      <TituloSeccao id="estradas" fonte="IMT, Anuário Estatístico da Mobilidade e dos Transportes, e Infraestruturas de Portugal" ler={<>A estrada de cima é a rede rodoviária nacional: cada parte é um tipo de estrada e o comprimento corresponde aos quilómetros. Em baixo, cada faixa é uma autoestrada e o comprimento é o valor escolhido: veículos por dia, quilómetros ou preço das portagens. A linha vertical é a média das autoestradas. Toque numa autoestrada para a ver no mapa.</>}>Rede de estradas</TituloSeccao>
      <p className="tr-frase">A rede rodoviária nacional tinha <b>{n0(rede.total)} km</b> em {rede.ano}. As autoestradas somavam <b>{n0(rede.autoestradas)} km</b> e fazem parte dos itinerários principais e complementares. Em {anoPortagens}, há portagens em <b>{n0(pago)} km</b>.</p>
      <div className="tr-rede" role="img" aria-label={rede.linhas.map(([n, km]) => `${n}: ${n0(km)} km`).join("; ")}>{rede.linhas.map(([n, km], i) => <span key={n} data-c={CL[i]} style={v({ "--p": km / rede.total, "--i": i })} data-dica={`${n}\n${n0(km)} km (${n1((km / rede.total) * 100)} %)`} />)}</div>
      <ul className="tr-rede-chave">{rede.linhas.map(([n, km], i) => <li key={n} style={v({ "--p": km / rede.total })}><Placa c={CL[i]} n={CL[i]} /><span>{n}<b>{n0(km)} km</b></span></li>)}</ul>
      <div className="tr-cabeca-lista"><h3>{ordem === "trafego" ? `Veículos por dia em cada autoestrada, em ${ano}` : ordem === "km" ? "Extensão de cada autoestrada" : `Portagens de ponta a ponta em ${anoPortagens}, classe 1`}</h3>
        <Seletor legenda="Ordenar por" valor={ordem} onMudar={setOrdem} opcoes={[{ valor: "trafego", rotulo: "Tráfego" }, { valor: "km", rotulo: "Extensão" }, { valor: "soma", rotulo: "Portagens" }]} info={<>O tráfego é o médio diário do ano, nos dois sentidos, em toda a autoestrada. Com as portagens, só aparecem as autoestradas em que todos os troços pagos têm a taxa publicada pelo IMT; o valor é a soma desses troços num sentido.</>} /></div>
      <ol className="tr-faixas" key={ordem} data-ordem={ordem}>{vistas.map((x, i) => <li key={x.n}><button type="button" onClick={() => verNoMapa(`estrada-${chaveMapa(x.n)}`)}>
        {/^A\d/.test(x.n) ? <span className="tr-faixa-placas"><Placa c="A" n={x.n} />{NO_IMT[x.n] && <Placa c="IC" n={NO_IMT[x.n]} />}</span> : <span className="tr-faixa-nome">{x.n}</span>}
        <span className="tr-faixa"><i style={v({ "--p": valor(x)! / max, "--i": i, "--t": `${Math.max(1.1, 5 - (4 * (x.tmda ?? 0)) / 1e5)}s` })} /></span><b>{escreve(x)}</b></button></li>)}
        {ordem === "trafego" && <li className="tr-media" aria-hidden="true"><span style={v({ "--p": media / max })}><em>Média: {n0(media)}</em></span></li>}
      </ol>
      {fila.length > 14 && <button type="button" className="tr-mais" data-sem-imagem="" onClick={() => setTodas(!todas)} aria-expanded={todas}>{todas ? "Ver menos" : `Ver as ${fila.length} autoestradas`}</button>}
    </section>
  );
}

export function Aeroportos({ lista, anos }: { lista: AeroportoMapa[]; anos: number[] }) {
  const [ref, visto] = useVisto<HTMLDivElement>(0.15), u = anos.length - 1, ord = [...lista].sort((a, b) => b.anos[u] - a.anos[u]), max = ord[0].anos[u], total = ord.reduce((s, a) => s + a.anos[u], 0), grandes = ord.slice(0, 9), resto = ord.slice(9);
  return (
    <section className="tr-seccao tr-largo tr-aeroportos" aria-labelledby="aeroportos" ref={ref} data-visto={visto || undefined}>
      <TituloSeccao id="aeroportos" fonte="Eurostat, avia_paoa" ler={<>O rasto de cada avião é o número de passageiros do aeroporto em {anos[u]}: quanto mais comprido, mais passageiros. A linha pequena à direita mostra a evolução entre {anos[0]} e {anos[u]}, com a escala de cada aeroporto. Toque num aeroporto para o ver no mapa.</>}>Passageiros nos aeroportos</TituloSeccao>
      <p className="tr-frase">Os aeroportos e aeródromos portugueses registaram <b>{n0(total)}</b> passageiros em {anos[u]}. Cada passageiro de um voo dentro do país conta duas vezes: à partida e à chegada.</p>
      <ol className="tr-rastos">{grandes.map((a, i) => { const m = Math.max(...a.anos), W = 74, H = 22, p = a.anos.map((y, k) => `${((k / u) * W).toFixed(1)} ${(H - 2 - (y / m) * (H - 4)).toFixed(1)}`); return <li key={a.icao}><button type="button" onClick={() => verNoMapa(`aeroporto-${a.iata.toLowerCase()}`)} aria-label={`${a.nome}: ${n0(a.anos[u])} passageiros em ${anos[u]}`}>
        <span className="tr-rasto-nome">{a.nome}<small>{a.iata}</small></span>
        <span className="tr-rasto"><i style={v({ "--p": a.anos[u] / max, "--i": i })}><svg viewBox="-11 -11 22 22" aria-hidden="true"><path d={AVIAO} transform="rotate(90)" /></svg></i></span>
        <b>{n0(a.anos[u])}</b>
        <svg className="tr-rasto-anos" viewBox={`-3 0 ${W + 6} ${H}`} width={W + 6} height={H} aria-hidden="true"><polyline points={p.join(" ")} pathLength={1} /><circle cx={W} cy={+p[u].split(" ")[1]} r="2.400" /></svg>
      </button></li>; })}</ol>
      <h3>Outros aeroportos e aeródromos</h3>
      <ul className="tr-aerodromos">{resto.map((a) => <li key={a.icao}><button type="button" onClick={() => verNoMapa(`aeroporto-${a.iata.toLowerCase()}`)}><span>{a.nome}</span><b>{n0(a.anos[u])}</b></button></li>)}</ul>
    </section>
  );
}

interface Linha { p: Percurso; vs: Estrada[]; feita: boolean; obra: boolean; d: string[] }
/** Todas as estradas, com pesquisa e filtro. A lista vem do ficheiro que o mapa já carregou. */
export function TodasAsEstradas() {
  const [ref, visto] = useVisto<HTMLDivElement>(0.02), [estradas, setEstradas] = useState<Linha[] | null>(null), [classe, setClasse] = useState<"todas" | ClasseEstrada>("todas"), [texto, setTexto] = useState(""), [n, setN] = useState(24);
  useEffect(() => { if (visto && !estradas) pedir<MapaEstradas>("estradas").then((e) => setEstradas(e.percursos.map((p) => { const vs = p.m.map((i) => e.estradas[i]); return { p, vs, feita: vs.some((v) => v.km >= 0.05), obra: vs.some((v) => v.obra), d: [...new Set(vs.flatMap((v) => v.d))] }; }))).catch(() => undefined); }, [visto, estradas]);
  const limpo = (s: string) => chaveMapa(s).replace(/-/g, ""), filtradas = useMemo(() => {
    const q = limpo(texto);
    return (estradas ?? []).filter((e) => (classe === "todas" || e.vs.some((v) => v.c === classe)) && (!q || e.vs.some((v) => limpo(v.n).startsWith(q) || (/\d/.test(q) && limpo(v.n).replace(/^[a-z]+/, "") === q.replace(/^[nr](?=\d)/, "")) || v.t?.some((t) => limpo(t) === q) || (v.nome && limpo(v.nome).includes(q))) || (q.length > 3 && [...e.d, e.p.de ?? "", e.p.ate ?? ""].some((d) => limpo(d).startsWith(q)))));
  }, [estradas, classe, texto]);
  return (
    <section className="tr-seccao tr-largo tr-todas" aria-labelledby="todas-as-estradas" ref={ref}>
      <TituloSeccao id="todas-as-estradas" fonte="Infraestruturas de Portugal, rede rodoviária (dados.gov.pt)" ler={<>Cada linha é uma estrada, com o número, os concelhos onde começa e acaba e a extensão de ponta a ponta, em quilómetros. Os troços nacionais e regionais com o mesmo número contam como uma só estrada: a EN125 inclui a ER125. «Não contínua» indica que há partes sem este número; nesses casos, a extensão total não é indicada. Toque numa estrada para a ver no mapa.</>}>Todas as estradas</TituloSeccao>
      <div className="tr-filtros" data-sem-imagem="">
        <input type="search" value={texto} onChange={(e) => { setTexto(e.target.value); setN(24); }} placeholder="Número, distrito ou concelho" aria-label="Procurar uma estrada pelo número, pelo distrito ou pelo concelho onde começa ou acaba" />
        <Seletor legenda="Tipo de estrada" valor={classe} onMudar={(x) => { setClasse(x as ClasseEstrada); setN(24); }} opcoes={[{ valor: "todas", rotulo: "Todas" }, ...CLASSES.map((c) => ({ valor: c.c, rotulo: c.plural.replace(/ \(.*/, "").replace("Itinerários principais", "IP").replace("Itinerários complementares", "IC").replace("Estradas ", "").replace(/^n/, "N").replace(/^r/, "R") }))]}
          info={<>Nos itinerários principais (IP) e complementares (IC), conta só o que está construído como tal. As estradas nacionais por onde um itinerário há de passar aparecem com o número delas. As estradas dos Açores e da Madeira não têm número no ficheiro usado e não entram nesta lista.</>} />
      </div>
      <p className="tr-conta" aria-live="polite">{estradas ? <>{n0(filtradas.length)} {filtradas.length === 1 ? "estrada" : "estradas"}</> : "A carregar a lista…"}</p>
      <ul className="tr-estradas" data-espera={estradas ? undefined : ""}>{filtradas.slice(0, n).map(({ p, vs, feita, obra, d }) => <li key={p.n}><button type="button" onClick={() => verNoMapa(`estrada-${chaveMapa(p.n)}`)}>{/^(A|IP|IC|EN|ER)\d/.test(p.n) ? <Placa c={vs[0].c} n={p.n} /> : <b className="tr-faixa-nome">{p.n}</b>}<span>{vs[0].nome ?? (p.de && p.ate ? (p.de !== p.ate ? `${p.de} – ${p.ate}` : p.de) : d.join(", "))}</span>{!feita ? <small>{obra ? "em construção" : "em projeto"}</small> : p.km === null ? <small>não contínua</small> : <b>{p.km < 1 ? n1(p.km) : n0(p.km)} km</b>}</button></li>)}</ul>
      {filtradas.length > n && <button type="button" className="tr-mais" data-sem-imagem="" onClick={() => setN(n + 48)}>Ver mais estradas</button>}
      {estradas && !filtradas.length && <p className="tr-conta">Nenhuma estrada com esse número, distrito ou concelho.</p>}
    </section>
  );
}
