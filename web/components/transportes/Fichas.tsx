"use client";

/** O que se vê ao tocar em cada coisa do mapa: estrada, linha, estação, comboio, metro ou aeroporto. */
import { useMemo, useState } from "react";

import Link from "@/components/Ligacao";
import { CLASSES, NO_IMT, SERVICOS, trafegoDe, type AeroportoMapa, type ClasseEstrada, type Estrada, type Trafego } from "@/lib/transportesTipos";

import { horas, inteira, posicao, type Dados, type Rede, type Viagem } from "./dadosRedes";
import type { Escolha } from "./MapaRedes";
import { Aviao, Placa } from "./Placa";
import { diaLongo, duracao, eur, hora, n0, n1 } from "./tempo";

export type PorAbrir = Record<string, { ate: string; km: number }>;
export interface InfoPortagens { ano: number; url: string }
interface Base { dados: Dados; aoEscolher: (e: Escolha) => void }

/** As isenções para quem vive ou tem empresa na região, desde 8 de abril de 2026 (Orçamento do Estado para 2026). */
const ISENCOES: Record<string, string> = {
  A2: "Entre o nó da A6 e da A13 e Almodôvar, os residentes e as empresas do Alentejo podem pedir isenção.",
  A6: "Nos troços entre a Marateca e Estremoz e na ligação ao Caia, os residentes e as empresas do Alentejo podem pedir isenção.",
};

function Numeros({ itens }: { itens: [string, React.ReactNode, string?][] }) {
  return itens.length ? <dl className="tr-numeros">{itens.map(([t, v, nota]) => <div key={t}><dt>{t}</dt><dd>{v}{nota && <small>{nota}</small>}</dd></div>)}</dl> : null;
}

export function FichaRadar({ dados, i, aoEscolher }: Base & { i: number }) {
  const [, , limite, media, k] = dados.radares[i], e = dados.vias[k].e, semNumero = !/^(A|IP|IC|EN|ER)\d/.test(e.n);
  return (
    <>
      <header className="tr-ficha-cabeca">{!semNumero && <Placa c={e.c} n={e.n} grande />}<h3>Radar fixo{semNumero ? `, ${e.nome ?? e.n}` : <span className="sr-only">, {e.n}</span>}</h3><p>{media ? "Controla a velocidade média entre dois pontos da estrada." : "Controla a velocidade no momento em que o veículo passa."}</p></header>
      <Numeros itens={limite ? [["Limite de velocidade", `${limite}\u00a0km/h`]] : []} />
      <div className="tr-etiquetas"><button type="button" onClick={() => aoEscolher({ tipo: "estrada", i: k })}>Ver {semNumero ? "a estrada" : `${/^I/.test(e.n) ? "o" : "a"} ${e.n}`}</button></div>
      <p className="tr-aparte">Posição e limite do OpenStreetMap, um mapa feito por voluntários: podem faltar radares ou haver limites que já mudaram. A lista oficial dos radares da rede nacional está em <a href="https://radaresavista.pt/" rel="noopener">Radares à Vista</a>, da ANSR.</p>
    </>
  );
}

export function FichaEstrada({ dados, i, troco, aoEscolher, trafego, portagens }: Base & { i: number; troco?: number; trafego: Trafego; portagens: InfoPortagens }) {
  const { p: r } = inteira(dados, i), membros = r.m.map((k) => dados.vias[k].e), e = membros[0], [classe, setClasse] = useState(0), tmda = trafegoDe(trafego, e.n), k = trafego.anos.length - 1, media = trafego.media[k];
  const ps = useMemo(() => dados.portagens.filter((p) => p.estrada === e.n), [dados, e.n]), doMapa = ps.filter((p) => p.traco && !p.nome.startsWith("Ponte 25")), comTaxa = doMapa.filter((p) => p.taxas), soma = comTaxa.reduce((s, p) => s + p.taxas![classe], 0), kmPortagem = doMapa.reduce((s, p) => s + p.km, 0);
  const soma1 = (f: (x: Estrada) => number | undefined) => membros.reduce((s, x) => s + (f(x) ?? 0), 0), obra = soma1((x) => x.obra), projeto = soma1((x) => x.projeto), distritos = [...new Set(membros.flatMap((x) => x.d))].sort((a, b) => a.localeCompare(b, "pt"));
  const juntaGestao = new Map<string, number>(); for (const x of membros) for (const [q, v] of Object.entries(x.g)) juntaGestao.set(q, (juntaGestao.get(q) ?? 0) + v);
  const total = [...juntaGestao.values()].reduce((s, v) => s + v, 0), gestao = [...juntaGestao].filter(([, v]) => v / total >= 0.01).sort((a, b) => b[1] - a[1]), tipo = CLASSES.find((c) => c.c === e.c)!.nome, semNumero = !/^(A|IP|IC|EN|ER)\d/.test(e.n), max = tmda ? Math.max(...tmda.map((v) => v ?? 0), media) : 1;
  // «2+3» são duas vias num sentido e três no outro. Só nas autoestradas: nas outras, o ficheiro mistura as duas contas
  const nv = e.c === "A" ? e.v.filter((v) => v.includes("+")).flatMap((v) => v.split("+").map(Number)) : [], vias = nv.length ? (Math.min(...nv) === Math.max(...nv) ? `${nv[0]}` : `${Math.min(...nv)} a ${Math.max(...nv)}`) : null;
  const anoAgora = new Date().getFullYear(), escolhido = ps.find((p) => p.i === troco), pontas = r.de && r.ate ? (r.de !== r.ate ? `${r.de} – ${r.ate}` : r.de) : null, feita = soma1((x) => x.km) >= 0.05;
  return (
    <>
      <header className="tr-ficha-cabeca">{semNumero ? <h3>{e.nome ?? e.n}</h3> : <><Placa c={e.c} n={e.n} grande /><h3><span className="sr-only">{e.n}, </span>{e.nome ?? tipo}</h3></>}{(pontas || e.t) && <p>{[pontas, e.t && (/^IC/.test(e.t[0]) && NO_IMT[e.n] ? `É o ${e.t.join(" e o ")}` : `Faz parte do ${e.t.join(" e do ")}`)].filter(Boolean).join(". ")}</p>}</header>
      <Numeros itens={[...(r.km !== null ? [["Extensão", `${r.km < 1 ? n1(r.km) : n0(r.km)}\u00a0km`, e.c === "A" ? undefined : (e.c === "IP" || e.c === "IC") && projeto > 0 ? "construídos" : "de ponta a ponta"] as [string, string, string | undefined]] : []), ...(vias ? [["Vias", vias, "em cada sentido"] as [string, string, string]] : []), ...(tmda?.[k] ? [["Tráfego", `${n0(tmda[k]!)}`, `veículos por dia em ${trafego.ano}`] as [string, string, string]] : [])]} />
      {r.km === null && feita && <p className="tr-aparte">{e.c === "IP" || e.c === "IC" ? "Este itinerário não é contínuo: faltam partes por construir ou o percurso segue por outras estradas." : "Esta estrada já não é contínua: há partes que foram substituídas por outras estradas ou que deixaram de ter este número."} Por isso, a extensão total não é indicada.</p>}
      {r.partes && r.partes.length > 1 && e.c !== "A" && <section><h4>Números que tem ao longo do percurso</h4><div className="tr-partes">{r.partes.map(([n, v]) => <i key={n} data-c={/^[A-Z]+/.exec(n)?.[0]} style={{ flexGrow: v }} data-dica={`${n}\n${v} % do percurso`} />)}</div><ul className="tr-partes-chave">{r.partes.map(([n, v]) => <li key={n}><Placa c={(/^(A|IP|IC|EN|ER)(?=\d)/.exec(n)?.[0] ?? "EN") as ClasseEstrada} n={n} />{v}{"\u00a0"}%</li>)}</ul></section>}
      {r.km !== null && e.c !== "A" && <p className="tr-aparte">{r.oficial ? <>Extensão publicada pelo <a href={r.oficial[1]} rel="noopener">{r.oficial[0]}</a>.</> : "Extensão medida no traçado atual, publicado pela Infraestruturas de Portugal. Pode diferir da quilometragem dos marcos da estrada."}</p>}
      {tmda?.[k] && <div className="tr-trafego" role="img" aria-label={trafego.anos.map((a, j) => `${a}: ${tmda[j] ? n0(tmda[j]!) : "sem dados"}`).join("; ")}>
        {trafego.anos.map((a, j) => <span key={a} data-dica={tmda[j] ? `${a}\n${n0(tmda[j]!)} veículos por dia` : undefined}><i style={{ height: `${((tmda[j] ?? 0) / max) * 100}%`, "--i": j } as React.CSSProperties} />{a}</span>)}
        <b style={{ bottom: `calc(20px + ${(media / max) * 100}% - ${(media / max) * 20}px)` }} />
      </div>}
      {tmda?.[k] && <p className="tr-aparte tr-legenda-media">Média das autoestradas em {trafego.ano}: {n0(media)} veículos por dia</p>}
      {e.c === "A" && <section className="tr-portagem"><h4>Portagens</h4>
        {!doMapa.length ? <p>{ps.length ? "Só na Ponte 25 de Abril." : "Esta autoestrada não tem portagens."}</p> : <>
          <p>{kmPortagem >= e.km * 0.94 ? "Com portagem em toda a extensão" : <>Com portagem em <b>{n1(kmPortagem)} km</b></>}{comTaxa.length === doMapa.length ? <>. {comTaxa.length > 1 ? "Todos os troços pagos, na" : "Na"} classe <select value={classe} onChange={(x) => setClasse(+x.target.value)} aria-label="Classe do veículo">{[1, 2, 3, 4].map((c) => <option key={c} value={c - 1}>{c}</option>)}</select>: <b className="tr-preco">{eur(soma)}</b></> : "."}</p>
          <ul className="tr-trocos">{ps.filter((p) => p.traco).map((p) => <li key={p.i}><button type="button" aria-pressed={p.i === troco} onClick={() => aoEscolher({ tipo: "estrada", i, troco: p.i === troco ? undefined : p.i })}><span>{p.nome}<small>{n1(p.km)} km</small></span><b>{p.taxas ? eur(p.taxas[classe]) : ""}</b></button></li>)}</ul>
          {ISENCOES[e.n] && <p className="tr-aparte">{ISENCOES[e.n]} <a href="https://portugal.gov.pt/gc25/comunicacao/noticias/isencao-de-portagens-na-a2-e-a6-arranca-a-8-de-abril-no-alentejo" rel="noopener">Ver condições</a></p>}
          <p className="tr-aparte">{comTaxa.length ? <>Taxas de {portagens.ano}{anoAgora > portagens.ano ? `. As de ${anoAgora} estão em vigor desde 1 de janeiro e serão acrescentadas quando o IMT as publicar` : ""}, da <a href={portagens.url} rel="noopener">tabela do IMT</a>. {comTaxa.length < doMapa.length ? "Nos troços sem valor, a taxa é publicada pela " : ""}</> : "As taxas destes troços são publicadas pela "}{comTaxa.length < doMapa.length && <><a href="https://www.infraestruturasdeportugal.pt/" rel="noopener">Infraestruturas de Portugal</a>.</>}</p>
          {escolhido && <span className="sr-only" aria-live="polite">{escolhido.nome}, {n1(escolhido.km)} km{escolhido.taxas ? `, ${eur(escolhido.taxas[classe])}` : ""}</span>}
        </>}
      </section>}
      {gestao.length > 0 && <section><h4>Quem gere a estrada</h4><div className="tr-gestao">{gestao.map(([q, v]) => <i key={q} data-q={q} style={{ flexGrow: v / total }} data-dica={`${NOME_GESTAO[q] ?? q}\n${n0((v / total) * 100)} %`} />)}</div><ul className="tr-gestao-chave">{gestao.map(([q, v]) => <li key={q}><i data-q={q} />{NOME_GESTAO[q] ?? q}<b>{n0((v / total) * 100)}{"\u00a0"}%</b></li>)}</ul></section>}
      {(obra > 0 || projeto > 0) && <p className="tr-aparte">{[obra > 0 && `${n1(obra)} km em construção`, projeto > 0 && `${n1(projeto)} km em projeto`].filter(Boolean).join(" e ")}. No mapa, a tracejado.</p>}
      {distritos.length > 0 && <p className="tr-aparte">{distritos.length === 1 ? "Distrito" : "Distritos"}: {distritos.join(", ")}.</p>}
    </>
  );
}
const NOME_GESTAO: Record<string, string> = { IP: "Infraestruturas de Portugal", Concessão: "Concessionárias", Subconcessão: "Subconcessionárias", Municípios: "Municípios", Outra: "Outras entidades", "Sem indicação": "Sem indicação" };

/** As viagens de um dia que passam por uma estação, pela hora de partida. */
function partidas(redes: Rede[], viagens: Viagem[], chave: string, estacao: number) {
  const saida: { v: Viagem; t: number; destino: number; r: Rede }[] = [];
  for (const v of viagens) {
    const r = redes[v.rede];
    if (r.chave !== chave) continue;
    const { seq } = r.percursos[v.p], i = seq.indexOf(estacao);
    if (i < 0 || i === seq.length - 1) continue;
    const t = horas(r, v)[i][1];
    if (t >= 0 && t < 1440) saida.push({ v, t, destino: seq[seq.length - 1], r });
  }
  return saida.sort((a, b) => a.t - b.t);
}

export function FichaEstacao({ dados, i, redes, viagens, minuto, aoEscolher }: Base & { i: number; redes: Rede[]; viagens: Viagem[]; minuto: number }) {
  const [todas, setTodas] = useState(false), nome = dados.ferrovia.estacoes[i][0], ps = useMemo(() => partidas(redes, viagens, "comboios", i), [redes, viagens, i]), aSeguir = ps.filter((p) => p.t >= Math.floor(minuto)), lista = todas ? ps : aSeguir.slice(0, 7), linhas = dados.linhas.map((l, k) => ({ l, k })).filter(({ l }) => l.estacoes.includes(i) && l.passageiros && !l.nome.startsWith("Concordância"));
  return (
    <>
      <header className="tr-ficha-cabeca"><p>Estação de comboios</p><h3>{nome}</h3></header>
      {linhas.length > 0 && <p className="tr-etiquetas">{linhas.map(({ l, k }) => <button key={k} type="button" onClick={() => aoEscolher({ tipo: "linha", i: k })}>{l.nome}</button>)}</p>}
      <div className="tr-quadro"><p className="tr-quadro-topo"><span>{todas ? "Partidas do dia" : "Próximas partidas"}</span><span>{ps.length} neste dia</span></p>
        {lista.length ? <ol className={todas ? "tr-quadro-todas" : undefined}>{lista.map((p) => { const s = SERVICOS[p.r.horario ? ["AP", "IC", "IR", "R", "U", "F"][p.r.percursos[p.v.p].tipo] : "R"]; return <li key={`${p.v.p}-${p.v.t0}-${p.v.numero}`} data-passou={p.t < Math.floor(minuto) || undefined}><button type="button" onClick={() => aoEscolher({ tipo: "comboio", v: p.v })}><b>{hora(p.t)}</b><span>{p.r.estacoes[p.destino][0]}<small>{s.nome}{p.v.numero && ` ${p.v.numero}`}</small></span></button></li>; })}</ol> : <p className="tr-quadro-vazio">{ps.length ? "Já não há mais partidas neste dia." : "Não há partidas neste dia."}</p>}
        {ps.length > lista.length || todas ? <button type="button" className="tr-quadro-mais" onClick={() => setTodas(!todas)}>{todas ? "Ver só as próximas" : "Ver todas as partidas do dia"}</button> : null}
      </div>
      <p className="tr-aparte">Horário planeado. Para atrasos e supressões, consulte a <a href="https://www.cp.pt/" rel="noopener">CP</a>{ps.some((p) => p.v.numero && ["F"].includes(["AP", "IC", "IR", "R", "U", "F"][p.r.percursos[p.v.p].tipo])) && <> ou a <a href="https://www.fertagus.pt/" rel="noopener">Fertagus</a></>}.</p>
    </>
  );
}

export function FichaComboio({ dados, v, redes, minuto, aoEscolher }: Base & { v: Viagem; redes: Rede[]; minuto: number }) {
  const r = redes[v.rede], { seq, tipo } = r.percursos[v.p], hs = useMemo(() => horas(r, v), [r, v]), metro = r.chave !== "comboios", rm = metro ? dados.metros.findIndex((m) => m.chave === r.chave) : -1, linha = metro ? dados.metros[rm].linhas[tipo] : null, s = metro ? null : SERVICOS[["AP", "IC", "IR", "R", "U", "F"][tipo]];
  const q = posicao(r, v, minuto), nome = (i: number) => r.estacoes[i][0], passo = hs.filter(([, p]) => p <= minuto).length - 1;
  const onde = minuto < v.t0 ? `Parte às ${hora(v.t0)}.` : minuto > v.t1 ? `Chegou às ${hora(v.t1)}.` : q?.parado ? `Parado em ${nome(q.de)}, segundo o horário.` : q ? `Entre ${nome(q.de)} e ${nome(q.para)}, segundo o horário.` : "";
  return (
    <>
      <header className="tr-ficha-cabeca"><p>{metro ? <><i className="tr-cor" style={{ background: linha!.cor }} />{/^linha/i.test(linha!.nome) ? linha!.nome : `Linha ${linha!.id}`}, {dados.metros[rm].nome}</> : <>{s!.nome}{v.numero && ` ${v.numero}`}, {s!.empresa}</>}</p><h3>{nome(seq[0])} – {nome(seq[seq.length - 1])}</h3></header>
      <Numeros itens={[["Partida", hora(v.t0)], ["Chegada", hora(v.t1)], ["Duração", duracao(v.t1 - v.t0)]]} />
      <p className="tr-onde" aria-live="polite">{onde}</p>
      <ol className="tr-paragens" style={{ "--cor": linha?.cor ?? "var(--tr-fer)" } as React.CSSProperties}>{seq.map((e, i) => <li key={i} data-passou={i <= passo || undefined} data-aqui={(i === passo && minuto <= v.t1) || undefined}><button type="button" onClick={() => aoEscolher(metro ? { tipo: "metroEstacao", rede: rm, i: e } : { tipo: "estacao", i: e })}><b>{hora(i === seq.length - 1 ? hs[i][0] : hs[i][1])}</b><span>{nome(e)}</span></button></li>)}</ol>
    </>
  );
}

export function FichaLinha({ dados, i, redes, viagens, aoEscolher, porAbrir }: Base & { i: number; redes: Rede[]; viagens: Viagem[]; porAbrir: PorAbrir }) {
  const l = dados.linhas[i], r = redes.find((x) => x.chave === "comboios"), ir = redes.findIndex((x) => x.chave === "comboios");
  const { n, porEstacao } = useMemo(() => {
    const conta = new Map<number, number>();
    if (!r) return { n: 0, porEstacao: conta };
    const deste = new Set(dados.ferrovia.trocos.flatMap((t, j) => (t[2] === i ? [j] : []))), passa = r.percursos.map(({ seq }) => seq.some((e, k) => k > 0 && (dados.ferrovia.caminhos[`${Math.min(e, seq[k - 1])}-${Math.max(e, seq[k - 1])}`] ?? []).some((j) => deste.has(j))));
    let soma = 0;
    for (const v of viagens) if (v.rede === ir && v.t0 >= 0) { if (passa[v.p]) soma++; for (const e of new Set(r.percursos[v.p].seq)) conta.set(e, (conta.get(e) ?? 0) + 1); }
    return { n: soma, porEstacao: conta };
  }, [dados, i, r, ir, viagens]);
  const es = l.estacoes.map((e) => ({ e, nome: dados.ferrovia.estacoes[e][0], n: porEstacao.get(e) ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  return (
    <>
      <header className="tr-ficha-cabeca"><p>{l.passageiros ? "Linha de comboio" : "Linha só de mercadorias"}</p><h3>{l.nome}</h3></header>
      <Numeros itens={[["Extensão", `${n1(l.km)}\u00a0km`], ...(l.passageiros ? [["Comboios", n0(n), "neste dia"] as [string, string, string], ...(es.length ? [["Estações", n0(es.length), "com paragem"] as [string, string, string]] : [])] : [])]} />
      {porAbrir[l.nome] && <p className="tr-aparte">A continuação da linha até {porAbrir[l.nome].ate} ({n1(porAbrir[l.nome].km)} km) está construída, mas ainda não abriu.</p>}
      {es.length > 0 && <section><h4>Estações com mais comboios</h4><ul className="tr-trocos">{es.map((x) => <li key={x.e}><button type="button" onClick={() => aoEscolher({ tipo: "estacao", i: x.e })}><span>{x.nome}</span><b>{n0(x.n)}</b></button></li>)}</ul></section>}
    </>
  );
}

/** O plano de um metro pode acabar antes do dia escolhido: até sair o seguinte, repete-se a última semana. */
const PlanoAcabado = ({ rede, dia }: { rede?: Rede; dia: string }) => (rede && dia > rede.ate ? <p className="tr-aparte">O horário publicado acaba a {diaLongo(rede.ate)}. Depois desse dia, repete‑se a última semana.</p> : null);

export function FichaMetroLinha({ dados, k, viagens, redes, dia, aoEscolher }: Base & { k: number; redes: Rede[]; viagens: Viagem[]; dia: string }) {
  const { rede, i } = dados.linhasMetro[k], m = dados.metros[rede], l = m.linhas[i], ir = redes.findIndex((r) => r.chave === m.chave), n = ir < 0 ? null : viagens.filter((v) => v.rede === ir && v.t0 >= 0 && redes[ir].percursos[v.p].tipo === i).length;
  const ordem = useMemo(() => { const r = redes[ir], maior = r?.percursos.filter((p) => p.tipo === i).sort((a, b) => b.seq.length - a.seq.length)[0]; return maior ? maior.seq : l.estacoes; }, [redes, ir, i, l]);
  return (
    <>
      <header className="tr-ficha-cabeca"><p><i className="tr-cor" style={{ background: l.cor }} />{m.nome}</p><h3>{/^linha/i.test(l.nome) ? l.nome.split(":")[0] : `Linha ${l.id}`}</h3></header>
      <Numeros itens={[["Extensão", `${n1(l.km)}\u00a0km`], ["Estações", n0(l.estacoes.length)], ...(n === null ? [] : [["Metros", n0(n), "neste dia"] as [string, string, string]])]} />
      <PlanoAcabado rede={redes[ir]} dia={dia} />
      <ol className="tr-paragens tr-paragens-simples" style={{ "--cor": l.cor } as React.CSSProperties}>{ordem.map((e) => <li key={e} data-passou=""><button type="button" onClick={() => aoEscolher({ tipo: "metroEstacao", rede, i: e })}><span>{m.estacoes[e][0]}</span></button></li>)}</ol>
    </>
  );
}

export function FichaMetroEstacao({ dados, rede, i, redes, viagens, minuto, dia, aoEscolher }: Base & { rede: number; i: number; redes: Rede[]; viagens: Viagem[]; minuto: number; dia: string }) {
  const m = dados.metros[rede], ps = useMemo(() => partidas(redes, viagens, m.chave, i), [redes, viagens, m.chave, i]), linhas = dados.linhasMetro.map((l, k) => ({ l, k })).filter(({ l }) => l.rede === rede && m.linhas[l.i].estacoes.includes(i));
  const grupos = useMemo(() => { const g = new Map<string, { tipo: number; destino: string; ts: typeof ps }>(); for (const p of ps) { if (p.t < Math.floor(minuto)) continue; const tipo = p.r.percursos[p.v.p].tipo, d = p.r.estacoes[p.destino][0], c = `${tipo}|${d}`, x = g.get(c) ?? { tipo, destino: d, ts: [] }; if (x.ts.length < 3) x.ts.push(p); g.set(c, x); } return [...g.values()].filter((x) => x.ts[0].t < minuto + 90).sort((a, b) => a.tipo - b.tipo || a.ts[0].t - b.ts[0].t); }, [ps, minuto]);
  return (
    <>
      <header className="tr-ficha-cabeca"><p>Estação do {m.nome}</p><h3>{m.estacoes[i][0]}</h3></header>
      <p className="tr-etiquetas">{linhas.map(({ l, k }) => <button key={k} type="button" onClick={() => aoEscolher({ tipo: "metroLinha", k })}><i className="tr-cor" style={{ background: m.linhas[l.i].cor }} />{/^linha/i.test(m.linhas[l.i].nome) ? m.linhas[l.i].nome.split(":")[0] : `Linha ${m.linhas[l.i].id}`}</button>)}</p>
      <div className="tr-quadro"><p className="tr-quadro-topo"><span>Próximas partidas</span><span>{n0(ps.length)} neste dia</span></p>
        {grupos.length ? <ol>{grupos.map((g) => <li key={`${g.tipo}${g.destino}`}><button type="button" onClick={() => aoEscolher({ tipo: "comboio", v: g.ts[0].v })}><b>{hora(g.ts[0].t)}</b><span><i className="tr-cor" style={{ background: m.linhas[g.tipo].cor }} />{g.destino}{g.ts.length > 1 && <small>depois às {g.ts.slice(1).map((x) => hora(x.t)).join(" e ")}</small>}</span></button></li>)}</ol> : <p className="tr-quadro-vazio">{ps.length ? "Sem partidas na próxima hora e meia." : "Não há partidas neste dia."}</p>}
      </div>
      <p className="tr-aparte">Horário planeado, sem atrasos nem interrupções.</p>
      <PlanoAcabado rede={redes.find((x) => x.chave === m.chave)} dia={dia} />
    </>
  );
}

export function FichaAeroporto({ a, anos, meses }: { a: AeroportoMapa; anos: number[]; meses: string[] }) {
  const u = a.anos.length - 1, max = Math.max(...a.anos), varia = a.anos[u - 1] ? (a.anos[u] / a.anos[u - 1] - 1) * 100 : null, mes = meses.length - 1, nomeMes = (m: string) => new Intl.DateTimeFormat("pt-PT", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));
  return (
    <>
      <header className="tr-ficha-cabeca tr-ficha-aviao"><Aviao lado={52} /><div><p>{a.aerodromo ? "Aeródromo" : "Aeroporto"} <b>{a.iata}</b></p><h3>{a.nome}</h3>{a.oficial && <p>{a.oficial}</p>}</div></header>
      <Numeros itens={[[`Passageiros em ${anos[u]}`, n0(a.anos[u]), varia === null ? undefined : `${varia >= 0 ? "+" : "−"}${n1(Math.abs(varia))}\u00a0% do que em ${anos[u - 1]}`]]} />
      <div className="tr-anos" role="img" aria-label={`Passageiros por ano: ${anos.map((x, i) => `${x}, ${n0(a.anos[i])}`).join("; ")}`}>{anos.map((x, i) => <span key={x} data-dica={`${x}\n${n0(a.anos[i])} passageiros`}><i style={{ height: `${Math.max(1.5, (a.anos[i] / max) * 100)}%`, "--i": i } as React.CSSProperties} /><em>{i % 2 === u % 2 ? `’${String(x).slice(2)}` : ""}</em></span>)}</div>
      <Numeros itens={[...(a.voos ? [["Voos de passageiros", n0(a.voos), `em ${anos[u]}, ${n0(a.voos / 365)} por dia`] as [string, string, string]] : []), ...(a.carga ? [["Carga e correio", `${n0(a.carga)}\u00a0t`, `em ${anos[u]}`] as [string, string, string]] : []), ...(a.meses[mes] ? [["Último mês", n0(a.meses[mes]), `passageiros em ${nomeMes(meses[mes])}`] as [string, string, string]] : [])]} />
      {!a.aerodromo && a.anos[u] > 5e4 && <p className="tr-aparte"><Link href="/voos">Ver as rotas deste aeroporto</Link></p>}
      <p className="tr-aparte">Passageiros nos dois sentidos, em voos comerciais (Eurostat).</p>
    </>
  );
}
