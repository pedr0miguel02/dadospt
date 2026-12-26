"use client";

/** Escreve-se um nome e ele aparece na pulseira da maternidade: quantos bebés o receberam, em que lugar ficou e um em cada quantos. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { chave, type Contagem, type DadosNomes, ESCOLHER, num, type Sexo } from "@/lib/nomes";
import { useLargura } from "@/lib/useLargura";

const SUGESTOES = ["Maria", "Santiago", "Leonor", "João", "Benedita", "Pedro", "Kiara", "Aníbal"], BEBE: Record<Sexo, [string, string]> = { f: ["menina", "meninas"], m: ["menino", "meninos"] };
interface Achado { nome: string; s: Sexo; n: number; lugar: number; iguais: number; total: number }

export function Pulseira({ ano, inicial, topo, recente }: { ano: number; recente: DadosNomes["recente"]; inicial: { f: Contagem[]; m: Contagem[]; totais: Record<Sexo, number> }; topo: DadosNomes["topo"] }) {
  const [d, setD] = useState<DadosNomes | null>(null), [texto, setTexto] = useState("Maria"), [ativo, setAtivo] = useState(-1), [aberta, setAberta] = useState(false), caixa = useRef<HTMLInputElement>(null), pedido = useRef(false), [ref, L] = useLargura<HTMLDivElement>(1000);
  const pedir = () => { if (pedido.current) return; pedido.current = true; void fetch(`/dados/nomes/nomes.json?v=${process.env.NEXT_PUBLIC_DIA ?? ""}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setD).catch(() => { pedido.current = false; }); };
  useEffect(() => { const t = setTimeout(pedir, 1200), ouve = (e: Event) => { setTexto((e as CustomEvent<string>).detail); setAberta(false); pedir(); }; window.addEventListener(ESCOLHER, ouve); return () => { clearTimeout(t); window.removeEventListener(ESCOLHER, ouve); }; }, []);
  const listas = useMemo(() => ({ f: d?.f ?? inicial.f, m: d?.m ?? inicial.m }), [d, inicial]);
  const q = chave(texto), achados = useMemo(() => {
    const out: Achado[] = []; if (!q) return out; const certo = texto.trim().toLowerCase();
    // Com acentos diferentes há nomes diferentes (Maria, María): vale o que foi escrito e, se não existir, o mais dado
    for (const s of ["f", "m"] as const) { const l = listas[s], x = l.filter(([nome]) => chave(nome) === q), y = x.find(([nome]) => nome.toLowerCase() === certo) ?? x[0]; if (y) out.push({ nome: y[0], s, n: y[1], lugar: l.findIndex((z) => z[1] === y[1]) + 1, iguais: l.filter((z) => z[1] === y[1]).length, total: inicial.totais[s] }); }
    return out.sort((a, b) => b.n - a.n);
  }, [q, texto, listas, inicial]);
  const e = achados[0], propostas = useMemo(() => { if (!q || !d) return []; const v = new Map<string, number>(); for (const s of ["f", "m"] as const) for (const [nome, n] of listas[s]) if (chave(nome).startsWith(q)) v.set(nome, (v.get(nome) ?? 0) + n); return [...v].sort((a, b) => b[1] - a[1]).slice(0, 6); }, [q, d, listas]);
  const naLista = useMemo(() => (d ? (["f", "m"] as const).filter((s) => d.lista[s].some((n) => chave(n) === q)) : []), [d, q]), recusado = useMemo(() => d?.recusados.n.find((n) => chave(n) === q), [d, q]);
  const mostra = e?.nome ?? (texto.trim() ? texto.trim().replace(/^./, (c) => c.toUpperCase()) : "—"), em = e ? Math.round(e.total / e.n) : 0;
  const passos = e ? [...Object.entries(topo[e.s]), ...Object.entries(recente).map(([a, x]) => [a, x[e.s]] as const)].map(([a, l]) => ({ a, i: l.findIndex((x) => x[0] === e.nome), n: l.find((x) => x[0] === e.nome)?.[1] })) : [], sabe = passos.filter((p) => p.n !== undefined);
  // O ano mais recente em que se sabe quantos o receberam: entre os dez de 2024 em diante, entre os vinte de 2018 a 2023 ou, para os outros, a lista completa
  const ultimo = (s: Sexo, nome: string) => { for (const [a, x] of Object.entries(recente).reverse()) { const i = x[s].findIndex((y) => y[0] === nome); if (i >= 0) return { a, n: x[s][i][1], i, ate: x.ate }; } for (const [a, l] of Object.entries(topo[s]).reverse()) { const i = l.findIndex((y) => y[0] === nome); if (i >= 0 && Number(a) > ano) return { a, n: l[i][1], i, ate: "" }; } return null; };
  const eu = e ? ultimo(e.s, e.nome) : null, novo = Object.keys(recente).at(-1)!;
  const vai = (n: string) => { setTexto(n); setAberta(false); setAtivo(-1); caixa.current?.blur(); };
  // Um em cada N: N bebés em fila, com um só pintado. Acima de um certo número deixa de caber
  const maximo = L < 600 ? 110 : 240, bebes = Math.min(em, maximo), tamanho = bebes <= 12 ? 54 : bebes <= 40 ? 40 : 30, cabe = Math.max(5, Math.floor(L / tamanho));
  // Sem um bebé sozinho na última fila: escolhe-se o número por fila que a deixa mais cheia
  const cheia = (p: number) => (bebes % p ? (bebes % p) / p : 1), porLinha = bebes <= 8 ? bebes : bebes > 60 ? cabe : [cabe, cabe - 1, cabe - 2].filter((p) => p > 3).reduce((m, p) => (cheia(p) > cheia(m) ? p : m)), lado = Math.min(tamanho, L / porLinha);
  return (
    <section className="nom-heroi" id="nom-pulseira" data-fundo="amarelo" aria-labelledby="nom-escreva">
      <TituloSeccao id="nom-escreva" fonte="Instituto dos Registos e do Notariado">Escreva um nome<Info sobre="estas contas"><Ler>Escreva um nome para ver o número de bebés registados. As figuras mostram a proporção de bebés com esse nome e as barras a posição em cada ano: quanto mais alta, mais próxima do primeiro lugar.</Ler>São todos os nomes próprios dados a bebés registados em Portugal em {ano}, o único ano de que o Instituto dos Registos e do Notariado publicou a lista completa com a contagem. É considerado o primeiro nome próprio. Nos outros anos só estão disponíveis os vinte primeiros (dez, desde 2024), numa lista extraída mais tarde: por isso, os valores de {ano} diferem ligeiramente entre as duas.</Info></TituloSeccao>
      <p className="nom-quando">Os nomes mais registados têm dados até {recente[novo].ate} de {novo}. Para os outros, a última lista completa é a de {ano}.</p>
      <div className="nom-procura" onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget)) setAberta(false); }}>
        <input ref={caixa} value={texto} onFocus={(ev) => { pedir(); ev.currentTarget.select(); setAberta(true); }} onChange={(ev) => { setTexto(ev.target.value.slice(0, 24)); setAberta(true); setAtivo(-1); pedir(); }} role="combobox" aria-expanded={aberta && propostas.length > 1} aria-controls="nom-propostas" aria-label="Nome próprio" autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="search"
          onKeyDown={(ev) => { if (ev.key === "ArrowDown") { ev.preventDefault(); setAtivo((x) => Math.min(propostas.length - 1, x + 1)); } else if (ev.key === "ArrowUp") { ev.preventDefault(); setAtivo((x) => Math.max(-1, x - 1)); } else if (ev.key === "Enter") vai(ativo >= 0 ? propostas[ativo][0] : texto); else if (ev.key === "Escape") setAberta(false); }} />
        {aberta && propostas.length > 0 && !(propostas.length === 1 && chave(propostas[0][0]) === q) && <ul id="nom-propostas" role="listbox">{propostas.map(([n, v], i) => <li key={n} role="option" aria-selected={i === ativo}><button type="button" tabIndex={-1} onMouseDown={(ev) => ev.preventDefault()} onClick={() => vai(n)}>{n}<span>{num(v)}</span></button></li>)}</ul>}
        <div className="nom-sugestoes">{SUGESTOES.map((n) => <button key={n} type="button" aria-pressed={chave(n) === q} onClick={() => vai(n)}>{n}</button>)}</div>
      </div>
      <div className="nom-banda" key={mostra}>
        <svg viewBox="0 0 90 120" aria-hidden="true" className="nom-fecho"><path d="M90 14H34a22 22 0 0 0-22 22v48a22 22 0 0 0 22 22h56z" fill="#fff" />{[30, 60, 90].map((y) => <circle key={y} cx={36} cy={y} r={6} fill="#ffc72e" />)}</svg>
        <div><small>{e ? (achados.length > 1 ? "Menina ou menino" : e.s === "f" ? "Menina" : "Menino") : "Nome próprio"}</small><strong style={{ "--c": Math.max(4, [...mostra].length) } as React.CSSProperties}>{mostra}</strong><small>{e ? (eu?.ate ? `${eu.a}, até ${eu.ate}` : `Registos de ${eu?.a ?? ano}`) : "Sem registos"}</small></div>
        <svg viewBox="0 0 120 120" preserveAspectRatio="none" aria-hidden="true" className="nom-ponta"><path d="M0 14h92q28 0 28 46t-28 46H0z" fill="#fff" /><path d="M20 34h4v52h-4zM28 34h2v52h-2zM34 34h7v52h-7zM45 34h3v52h-3zM52 34h2v52h-2zM58 34h6v52h-6zM68 34h2v52h-2zM74 34h4v52h-4z" fill="#0b2257" /></svg>
      </div>
      <div className="nom-resposta" aria-live="polite">
        {e ? <>
          <div className="nom-contas" data-n={achados.length}>{achados.map((a) => { const u = ultimo(a.s, a.nome), q = u?.n ?? a.n, gente = a.s === "f" ? "às raparigas" : "aos rapazes"; return <p key={a.s}><b><Rolo texto={num(q)} sempre /></b><span>{q === 1 ? `${BEBE[a.s][0]} recebeu` : `${BEBE[a.s][1]} receberam`} este nome em <strong>{u?.a ?? ano}</strong>{u?.ate ? `, até ${u.ate}${u.a === novo ? "" : ", a última vez que esteve entre os dez primeiros"}` : u ? ", a última vez que esteve entre os vinte primeiros" : ", o ano da última lista completa"}. {u ? (u.i === 0 ? `Foi o mais dado ${gente}. ` : `Foi o ${u.i + 1}.º mais dado ${gente}. `) + `Em ${ano} tinham sido ${num(a.n)}.` : a.lugar === 1 ? `Foi o mais dado ${gente}.` : a.iguais > 20 ? `Empatado com outros ${num(a.iguais - 1)} nomes no ${num(a.lugar)}.º lugar.` : `Ficou em ${num(a.lugar)}.º lugar entre os nomes de ${a.s === "f" ? "rapariga" : "rapaz"}.`}</span></p>; })}</div>
          <div ref={ref}><h3>Em {ano}, 1 em cada {num(em)} {BEBE[e.s][1]}</h3>
            <svg className="nom-bebes" viewBox={`0 0 ${porLinha * 30} ${Math.ceil(bebes / porLinha) * 32}`} style={{ maxWidth: porLinha * lado }} aria-hidden="true">{Array.from({ length: bebes }, (_, i) => <g key={`${mostra}${i}`} transform={`translate(${(i % porLinha) * 30 + 15} ${Math.floor(i / porLinha) * 32 + 16})`} data-eu={i === Math.min(bebes - 1, Math.floor(porLinha / 2) + (bebes > porLinha * 2 ? porLinha : 0)) || undefined}><g style={{ animationDelay: `${Math.min(700, i * 7)}ms` }}><circle r={11} /><path d="M-4.6-1.5v1.6M4.6-1.5v1.6M-3.4 4.4q3.4 3 6.8 0" /><path className="nom-cabelo" d="M-1-11q1-4 4.4-3" /></g></g>)}</svg>
            {em > maximo && <p className="nom-nota">A figura mostra apenas {maximo} dos {num(em)}.</p>}</div>
          {sabe.length > 1 && <div className="nom-lugar"><h3>Posição em cada ano</h3><ol>{passos.map((p) => <li key={p.a} data-fora={p.n === undefined || undefined} data-dica={p.n === undefined ? `${p.a}: fora dos ${recente[p.a] ? "dez" : "vinte"} primeiros` : `${p.a}: ${num(p.n)} bebés${recente[p.a] ? `, até ${recente[p.a].ate}` : ""}`}><b>{p.i < 0 ? "–" : `${p.i + 1}.º`}</b><i style={{ height: p.i < 0 ? 3 : `${(20 - p.i) * 4.4}px` }} /><span>{L < 520 ? `’${p.a.slice(2)}` : p.a}</span></li>)}</ol></div>}
        </> : <p className="nom-nada">{!d ? "A procurar…" : !q ? "Escreva um nome para ver quantos bebés o receberam." : naLista.length ? <>Nenhum bebé registado em {ano} recebeu este nome, mas ele consta da lista de nomes já registados em Portugal, como nome de {naLista.map((s) => (s === "f" ? "rapariga" : "rapaz")).join(" e de ")}.</> : <>Nenhum bebé registado em {ano} recebeu este nome, nem consta da lista de nomes já registados em Portugal até junho de 2021.</>}</p>}
        {recusado && <p className="nom-carimbo"><b>Não admitido</b><span>O IRN não aceitava {recusado} como nome próprio até ao fim de 2016{naLista.length ? ", mas em 2021 já constava da lista de nomes registados, porque pais estrangeiros ou com outra nacionalidade podem usar nomes estrangeiros." : "."}</span></p>}
      </div>
    </section>
  );
}
