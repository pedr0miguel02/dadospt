"use client";

/** Cultura: a plateia dos espetáculos, a parede dos museus, a estante dos livros, os jornais em papel, o mapa e a despesa das câmaras. */
import { useMemo, useState } from "react";

import { Blocos } from "@/components/graficos/Blocos";
import { Correr } from "@/components/graficos/Correr";
import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { MapaPainel, type MedidaMapa } from "@/components/graficos/MapaPainel";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosCultura, DOMINIOS, PLATEIA, TEMAS_LIVRO, TIPOS_MUSEU } from "@/lib/cultura";
import { euros, eurosExtenso } from "@/lib/euros";
import { n0, p } from "@/lib/greves";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const mi = (v: number) => (v >= 1e6 ? `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })} milhões` : `${n0(Math.round(v / 1000))} mil`), eu2 = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0€`;

/** Uma sala vista de cima: um lugar por cada 50 mil espectadores, com a cor do tipo de espetáculo. O palco está em baixo. */
export function Plateia({ d, fonte }: { d: DadosCultura["espetaculos"]; fonte: string }) {
  const [k, setK] = useState(d.anos.length - 1), [sel, setSel] = useState<string | null>(null), [ref, visto] = useVisto<HTMLDivElement>(0.15), un = 50000, max = Math.max(...d.total.espectadores.map((x) => x ?? 0));
  const grupos = PLATEIA.map((g) => { const l = d.modalidades.filter((m) => g.de.includes(m.id)), s = (c: "espectadores" | "sessoes" | "bilhetes" | "receitas") => l.reduce((t, m) => t + (m[c][k] ?? 0), 0); return { ...g, e: s("espectadores"), s: s("sessoes"), b: s("bilhetes"), r: s("receitas") }; }), T = d.total.espectadores[k]!;
  /** Os lugares em arcos à volta do palco, da primeira fila para a última. */
  const lugares = useMemo(() => { const n = Math.ceil(max / un), l: { x: number; y: number; a: number; f: number }[] = []; for (let f = 0; l.length < n; f++) { const r = 150 + f * 27, q = Math.floor((r * Math.PI * 0.92) / 24.5); for (let j = 0; j < q && l.length < n; j++) { const a = Math.PI * (0.96 - (0.92 * (j + 0.5)) / q); l.push({ x: Math.cos(a) * r, y: -Math.sin(a) * r, a, f }); } } return l; }, [max]);
  const cores = grupos.flatMap((g) => Array<string>(Math.round(g.e / un)).fill(g.id)), R = 150 + (lugares.at(-1)!.f + 0.8) * 27, e = grupos.find((g) => g.id === sel);
  return (
    <section className="pgn-seccao" aria-labelledby="ctr-plateia">
      <TituloSeccao id="ctr-plateia" fonte={fonte}>
        Espectadores de espetáculos ao vivo em {d.anos[k]}
        <Info sobre="esta sala"><Ler>Cada cadeira são 50 mil espectadores e a cor é o tipo de espetáculo. As filas enchem‑se da frente para trás: quanto mais cadeiras ocupadas, mais espectadores nesse ano. A sala cheia é o ano com mais público. Toque num tipo de espetáculo para ver os números.</Ler>Conta quem pagou bilhete e quem entrou de graça, por exemplo nas festas das câmaras. Uma pessoa que foi a cinco espetáculos conta cinco vezes. O preço médio é a receita a dividir pelos bilhetes vendidos. Não inclui o cinema nem o desporto.</Info>
      </TituloSeccao>
      <div className="pgn-escolhas"><Correr anos={d.anos} k={k} setK={setK} ms={1100} /></div>
      <p className="pgn-frase" aria-live="polite">{e ? <><b>{e.nome}</b>, em {d.anos[k]}: {mi(e.e)} de espectadores em {n0(e.s)} sessões. Venderam‑se {mi(e.b)} de bilhetes, a um preço médio de {eu2(e.r / e.b)}.</> : <>Em {d.anos[k]} houve <b>{mi(T)} de espectadores</b> em {n0(d.total.sessoes[k]!)} sessões. Venderam‑se {mi(d.total.bilhetes[k]!)} de bilhetes, a um preço médio de {eu2(d.total.receitas[k]! / d.total.bilhetes[k]!)}.</>}</p>
      <div className="ctr-sala" ref={ref} data-visto={visto ? "" : undefined}>
        <svg viewBox={`${-R - 6} ${-R - 6} ${2 * R + 12} ${R + 52}`} role="img" aria-label={grupos.map((g) => `${g.nome}: ${mi(g.e)}`).join("; ")}>
          <path d="M-128 40V6a128 104 0 0 1 256 0v34z" className="ctr-palco" /><path d="M-128 40q-22 -4 -26 -34M128 40q22 -4 26 -34" className="ctr-cortina" /><text x={0} y={18} textAnchor="middle" className="ctr-palco-nome">Palco</text>
          {lugares.map((q, i) => <g key={i} transform={`translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${(90 - (q.a * 180) / Math.PI).toFixed(1)})`}><g className="ctr-lugar" data-c={cores[i]} data-fora={(sel && cores[i] !== sel) || undefined} style={{ "--i": q.f } as React.CSSProperties}><rect x={-9.5} y={-9} width={19} height={9} rx={4.5} /><rect x={-7.5} y={-3} width={15} height={12} rx={3.5} /></g></g>)}
        </svg>
        <ul className="ctr-tipos">{grupos.map((g) => <li key={g.id}><button type="button" aria-pressed={sel === g.id} onClick={() => setSel(sel === g.id ? null : g.id)}><i data-c={g.id} /><span>{g.nome}</span><b>{mi(g.e)}</b><small>Preço médio: {g.b ? eu2(g.r / g.b) : "sem dados"}</small></button></li>)}</ul>
      </div>
    </section>
  );
}

/** Um quadro por tipo de museu; a área é o número de visitantes e a parte pintada em baixo são os estrangeiros. */
export function Museus({ m, fonte }: { m: DadosCultura["museus"]; fonte: string }) {
  const u = m.anos.length - 1, [k, setK] = useState(u), [caixa, L] = useLargura<HTMLUListElement>(1160), [ref, visto] = useVisto<HTMLDivElement>(0.12), tipos = Object.entries(m.tipos).sort((a, b) => b[1].visitantes - a[1].visitantes), maior = tipos[0][1].visitantes, lado = L < 640 ? 150 : 212, mv = Math.max(...m.visitantes.map((x) => x ?? 0));
  return (
    <section className="pgn-seccao" aria-labelledby="ctr-museus">
      <TituloSeccao id="ctr-museus" fonte={fonte}>
        Visitantes dos museus em {m.anos[u]}
        <Info sobre="estes quadros"><Ler>Cada quadro é um tipo de museu e a área é o número de visitantes. A parte laranja são os visitantes estrangeiros e a azul são os outros. Nas colunas, cada ano tem a mesma divisão.</Ler>O INE conta os museus que têm pelo menos uma sala de exposição, abriram ao público no ano e cumprem outros requisitos, como ter um conservador ou um técnico superior. Uma pessoa que visitou três museus conta três vezes. Um museu misto tem coleções de vários tipos.</Info>
      </TituloSeccao>
      <p className="pgn-frase">Em {m.anos[u]}, {n0(m.museus[u]!)} museus receberam <b>{mi(m.visitantes[u]!)} de visitantes</b>, dos quais {p((m.estrangeiros[u]! / m.visitantes[u]!) * 100)} estrangeiros e {p((m.escolas[u]! / m.visitantes[u]!) * 100)} em grupos escolares.</p>
      <ul className="ctr-parede" ref={caixa}>{tipos.map(([t, x], i) => { const q = Math.sqrt(x.visitantes / maior) * lado; return <li key={t} style={{ "--q": `${q.toFixed(0)}px`, "--e": x.estrangeiros / x.visitantes, "--i": i } as React.CSSProperties} data-dica={`${TIPOS_MUSEU[t]}\n${n0(x.visitantes)} visitantes\nEstrangeiros: ${p((x.estrangeiros / x.visitantes) * 100)}\nEm grupos escolares: ${p((x.escolas / x.visitantes) * 100)}`}><div><i /></div><b>{TIPOS_MUSEU[t]}</b><span>{mi(x.visitantes)}</span><small>{n0(x.museus)} museus</small></li>; })}</ul>
      <h3 className="pgn-sub">Visitantes em cada ano</h3>
      <p className="pgn-frase" aria-live="polite">{m.anos[k]}: <b>{mi(m.visitantes[k]!)}</b> de visitantes em {n0(m.museus[k]!)} museus. Estrangeiros: {p((m.estrangeiros[k]! / m.visitantes[k]!) * 100)}.</p>
      <div className="ctr-anos" ref={ref} data-visto={visto ? "" : undefined}>{m.anos.map((a, i) => <button key={a} type="button" aria-pressed={i === k} aria-label={`${a}: ${mi(m.visitantes[i]!)}`} onClick={() => setK(i)} style={{ "--h": m.visitantes[i]! / mv, "--e": m.estrangeiros[i]! / m.visitantes[i]!, "--i": i } as React.CSSProperties} data-dica={`${a}\n${n0(m.visitantes[i]!)} visitantes\nEstrangeiros: ${n0(m.estrangeiros[i]!)}`}><span><b>{(m.visitantes[i]! / 1e6).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b><i><u /></i></span><em>{String(a).slice(2)}</em></button>)}</div>
      <ul className="pgn-chave ctr-chave"><li><i data-v="e" />Estrangeiros</li><li><i data-v="o" />Outros visitantes</li><li>Milhões de visitantes</li></ul>
    </section>
  );
}

const TONS = ["7", "4", "3", "1", "2", "6", "5", "9", "8"];
/** A estante: uma lombada por cada 50 livros editados, arrumada por tema. */
export function Estante({ l, fonte }: { l: DadosCultura["livros"]; fonte: string }) {
  const u = l.anos.length - 1, un = 50, t = l.total[u]!, temas = TONS.map((c) => [c, l.temas[c]] as const).sort((a, b) => b[1] - a[1]), [ref, visto] = useVisto<HTMLDivElement>(0.1), [sel, setSel] = useState<string | null>(null), linguas: Record<string, string> = { "2": "Alemão", "3": "Espanhol", "4": "Francês", "5": "Inglês", "7": "Outras línguas" }, lin = Object.entries(l.linguas).sort((a, b) => b[1] - a[1]), tl = lin.reduce((s, x) => s + x[1], 0);
  const livros = temas.flatMap(([c, n]) => Array.from({ length: Math.round(n / un) }, (_, i) => { const q = Math.abs(Math.sin((Number(c) * 97 + i) * 12.9898) * 43758.5453) % 1, w = Math.abs(Math.sin((Number(c) * 31 + i) * 78.233) * 12543.123) % 1; return { c, h: 62 + Math.round(q * 34), w: 8 + Math.round(w * 7), i }; }));
  return (
    <section className="pgn-seccao" aria-labelledby="ctr-livros">
      <TituloSeccao id="ctr-livros" fonte="Biblioteca Nacional de Portugal, publicado pelo INE">
        Livros editados em {l.anos[u]}, por tema
        <Info sobre="esta estante"><Ler>Cada lombada são 50 livros diferentes editados em papel nesse ano e a cor é o tema. Os livros do mesmo tema estão juntos. Toque num tema para o destacar.</Ler>Conta os títulos com número de depósito legal, e não os exemplares impressos. Um livro pode ter mais do que um tema, por isso a soma dos temas é maior do que o número de livros e a soma das percentagens passa de 100. A altura e a largura das lombadas não têm significado.</Info>
      </TituloSeccao>
      <p className="pgn-frase">Em {l.anos[u]} foram editados <b>{n0(l.total[u]!)} livros</b> em papel em Portugal: {n0(l.originais[u]!)} originais e {n0(l.traduzidos[u]!)} traduzidos de outras línguas. O ano com mais livros desde {l.anos[0]} foi {l.anos[l.total.indexOf(Math.max(...l.total.map((x) => x ?? 0)))]}, com {n0(Math.max(...l.total.map((x) => x ?? 0)))}.</p>
      <div className="ctr-estante" ref={ref} data-visto={visto ? "" : undefined} aria-hidden="true">{livros.map((b, i) => <i key={i} data-c={b.c} data-fora={(sel && sel !== b.c) || undefined} style={{ height: b.h, width: b.w, marginTop: 98 - b.h, "--i": i } as React.CSSProperties} />)}</div>
      <ul className="ctr-temas">{temas.map(([c, n]) => <li key={c}><button type="button" aria-pressed={sel === c} onClick={() => setSel(sel === c ? null : c)}><i data-c={c} /><span>{TEMAS_LIVRO[c]}</span><b>{n0(n)}</b><small>{p((n / t) * 100)}</small></button></li>)}</ul>
      <h3 className="pgn-sub">Língua original dos livros traduzidos</h3>
      <ul className="ctr-linguas">{lin.map(([c, n]) => <li key={c} style={{ "--w": n / tl } as React.CSSProperties} data-dica={`${linguas[c]}\n${n0(n)} livros`}><i /><span>{linguas[c]}</span><b>{p((n / tl) * 100)}</b></li>)}</ul>
    </section>
  );
}

export function Jornais({ j, habitantes, fonte }: { j: DadosCultura["jornais"]; habitantes: number; fonte: string }) {
  const u = j.anos.length - 1, a0 = j.jornais.findIndex((x) => x !== null), max = j.jornais.indexOf(Math.max(...j.jornais.map((x) => x ?? 0)));
  return (
    <section className="pgn-seccao" aria-labelledby="ctr-jornais">
      <TituloSeccao id="ctr-jornais" fonte={fonte}>
        Jornais e revistas vendidos em papel
        <Info sobre="estas linhas"><Ler>A linha azul são os exemplares de jornais vendidos em cada ano e a linha laranja são os de revistas. Passe pelos anos para ver os valores.</Ler>Conta os exemplares vendidos da edição em papel. Não conta os exemplares oferecidos nem as assinaturas digitais.</Info>
      </TituloSeccao>
      <p className="pgn-frase">Em {j.anos[u]} venderam‑se <b>{mi(j.jornais[u]!)} de jornais</b> em papel, {(j.jornais[u]! / habitantes).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} por habitante. Em {j.anos[max]}, o ano com mais vendas, foram {mi(j.jornais[max]!)}. As revistas passaram de {mi(j.revistas[a0]!)} em {j.anos[a0]} para {mi(j.revistas[u]!)}.</p>
      <LinhaAnos anos={j.anos.slice(a0).map(String)} altura={280} formatar={(v) => (v ? `${n0(v / 1e6)} milhões` : "0")} rotulo="Exemplares vendidos em papel" linhas={[{ nome: "Jornais", valores: j.jornais.slice(a0), cor: "var(--ctr-a)" }, { nome: "Revistas", valores: j.revistas.slice(a0), cor: "var(--ctr-l)" }]} />
    </section>
  );
}

export function Despesa({ d, fonte }: { d: DadosCultura["despesa"]; fonte: string }) {
  const u = d.total.length - 1, livros = d.dominios.livros.total, blocos = Object.entries(DOMINIOS).map(([id, D]) => { const x = d.dominios[id], mais = id === "bibliotecas" ? livros : 0; return { id, nome: D.nome, valor: x.total + mais, cor: D.cor, filhos: [...Object.entries(x.partes).map(([q, v]) => ({ nome: D.partes[q], valor: v })), ...(mais ? [{ nome: "Livros", valor: mais }] : [])].sort((a, b) => b.valor - a.valor) }; });
  return (
    <section className="pgn-seccao" aria-labelledby="ctr-despesa">
      <TituloSeccao id="ctr-despesa" fonte={fonte}>
        Despesa das câmaras municipais em cultura em {d.ano}
        <Info sobre="estes retângulos"><Ler>A área de cada retângulo é o dinheiro gasto pelas câmaras nessa parte da cultura. Toque num retângulo para ver em que foi gasto.</Ler>«Livros e arquivos» junta dois domínios da fonte: as bibliotecas e arquivos e os livros e publicações. Junta as despesas correntes, como salários e espetáculos, e as de capital, como obras. Não inclui a despesa do Estado central nem os apoios da União Europeia pagos diretamente a outras entidades. Faltam aqui domínios mais pequenos, como as artes visuais e o audiovisual, que somam {eurosExtenso(d.total[u]! - blocos.reduce((s, b) => s + b.valor, 0))} e só entram no total.</Info>
      </TituloSeccao>
      <p className="pgn-frase">Em {d.ano} as câmaras municipais gastaram <b>{eurosExtenso(d.total[u]!)}</b> em cultura. Em {d.anos[0]} tinham gasto {eurosExtenso(d.total[0]!)}. Os valores não descontam a inflação.</p>
      <Blocos blocos={blocos} formatar={euros} rotulo="Despesa das câmaras municipais em cultura, por domínio" alturaLarga={400} alturaEstreita={520} />
    </section>
  );
}

export function Mapa({ d, pop, nomes, fonte }: { d: DadosCultura; pop: Record<string, number>; nomes: Record<string, string>; fonte: string }) {
  const c = Object.entries(d.concelhos), T = Object.values(pop).reduce((a, b) => a + b, 0), casa = (f: (v: (number | null)[], k: string) => number | null) => Object.fromEntries(c.map(([k, v]) => [k, [f(v, k)]])), a = [d.ano];
  const medidas: MedidaMapa[] = [
    { id: "desp", nome: "Despesa da câmara", curto: "Despesa", titulo: "Despesa da câmara em cultura por habitante", anos: [d.despesa.ano], v: casa((v) => v[5]), pais: [d.pais.despesaHab], casas: 0, un: "€", nota: "É a despesa da câmara municipal em atividades culturais e criativas a dividir pelos habitantes do concelho." },
    { id: "esp", nome: "Espectadores", curto: "Público", titulo: "Espectadores de espetáculos por habitante", anos: a, v: casa((v, k) => (v[2] === null || !pop[k] ? null : v[2] / pop[k])), pais: [d.pais.espectadores / T], casas: 1, nota: "Conta os espectadores dos espetáculos realizados no concelho, mesmo que vivam noutro sítio. Um festival pode multiplicar o número. Nos concelhos sem valor, o INE não o publica por ser confidencial." },
    { id: "vis", nome: "Visitantes de museus", curto: "Museus", titulo: "Visitantes de museus por habitante", anos: a, v: casa((v, k) => (v[1] === null || !pop[k] ? null : v[1] / pop[k])), pais: [d.pais.visitantes / T], casas: 1, nota: "Conta os visitantes dos museus do concelho. Quando só há um ou dois museus, o INE pode não publicar o valor por ser confidencial." },
    { id: "cla", nome: "Património classificado", curto: "Imóveis", titulo: "Bens imóveis classificados", anos: a, v: casa((v) => v[8]), pais: [null], nota: "É o número de monumentos nacionais e de imóveis de interesse público e municipal, como castelos, igrejas, pontes e palácios." },
  ];
  return <MapaPainel id="ctr-mapa" medidas={medidas} nomes={nomes} fonte={fonte} frase={(m, n, v, ano, k) => { const x = d.concelhos[k]; return m.id === "desp" ? <>Em {ano}, a câmara de {n} gastou {eurosExtenso(x[6]!)} em cultura: <b>{v}</b> por habitante.</> : m.id === "esp" ? <>Em {ano}, os espetáculos em {n} tiveram {n0(x[2]!)} espectadores: <b>{v}</b> por habitante.{x[3] !== null && <> O preço médio do bilhete foi de {eu2(x[3])}.</>}</> : m.id === "vis" ? <>Em {ano}, {x[0] === 1 ? "o museu" : `os ${n0(x[0] ?? 0)} museus`} de {n} {x[0] === 1 ? "recebeu" : "receberam"} {n0(x[1]!)} visitantes: <b>{v}</b> por habitante.</> : <>{n} tem <b>{v} {x[8] === 1 ? "bem imóvel classificado" : "bens imóveis classificados"}</b>, {x[7] ? <>dos quais {n0(x[7])} {x[7] === 1 ? "é monumento nacional" : "são monumentos nacionais"}</> : "nenhum como monumento nacional"}.</>; }} />;
}
