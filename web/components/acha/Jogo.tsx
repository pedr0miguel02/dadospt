"use client";

/**
 * «Teste de conhecimentos»: dez perguntas tiradas à sorte de um banco grande, diferentes de cada vez que a página abre, com nove maneiras de
 * responder (deslizar uma régua, pintar cem pessoas, desenhar uma linha, pôr por ordem, duelos, círculos, o mapa...). Cada resposta
 * vale até 100 pontos. Nada se guarda nem se envia: fica tudo no navegador, enquanto a página está aberta.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import Link from "@/components/Ligacao";
import { Partilhar } from "@/components/Partilhar";
import { FUNDO, type Pergunta, type PLinhas, type TipoPergunta } from "@/lib/achaTipos";
import { useAnimado } from "@/lib/useAnimado";

import { baralhar } from "./comum";
import { Ano, Gente, Regua } from "./Medir";
import { Duelo, Linhas, Ordem } from "./Escolher";
import { Linha, Mapa, Tamanho } from "./Desenhar";

export interface Resultado { pontos: number; disse: string; era: string }
const N = 10, TIPOS: TipoPergunta[] = ["regua", "gente", "linha", "ano", "linhas", "ordem", "duelo", "tamanho", "mapa"];
const nota = (p: number) => (p >= 90 ? "Resposta exata" : p >= 65 ? "Perto" : p >= 35 ? "Aproximado" : "Longe");

/** Uma de cada feitio e mais uma, por uma ordem qualquer; nunca duas sobre o mesmo indicador. */
function tirar(banco: Pergunta[], usadas: Set<string>): Pergunta[] {
  const l: Pergunta[] = [], tema = (p: Pergunta) => p.href.split("#")[0];
  for (const t of baralhar([...TIPOS, baralhar(TIPOS)[0]])) {
    const c = baralhar(banco.filter((p) => p.tipo === t && !l.some((q) => tema(q) === tema(p) || q.id === p.id))), p = c.find((x) => !usadas.has(x.id)) ?? c[0];
    if (p) l.push(p);
  }
  for (const p of l) usadas.add(p.id);
  return l.slice(0, N);
}

export function Jogo({ total }: { total: number }) {
  const [banco, setBanco] = useState<Pergunta[] | null>(null), [ps, setPs] = useState<Pergunta[]>([]), [i, setI] = useState(0), [rs, setRs] = useState<(Resultado | undefined)[]>([]), [falhou, setFalhou] = useState(false), topo = useRef<HTMLDivElement>(null), usadas = useRef(new Set<string>());
  useEffect(() => { fetch("/dados/acha.json").then((r) => r.json()).then((d: Pergunta[]) => { setBanco(d); setPs(tirar(d, usadas.current)); }).catch(() => setFalhou(true)); }, []);
  const p = ps[i], r = rs[i], fim = ps.length > 0 && i >= ps.length, soma = rs.reduce((s, x) => s + (x?.pontos ?? 0), 0), visto = useAnimado(soma, 700);
  const responder = useCallback((x: Resultado) => setRs((l) => { const n = [...l]; n[i] = { ...x, pontos: Math.max(0, Math.min(100, Math.round(x.pontos))) }; return n; }), [i]);
  const subir = () => requestAnimationFrame(() => { const e = topo.current; if (!e) return; if (e.getBoundingClientRect().top < 60) e.scrollIntoView({ behavior: "smooth", block: "start" }); e.focus({ preventScroll: true }); });
  const seguinte = () => { setI((k) => k + 1); subir(); }, outra = () => { if (!banco) return; setPs(tirar(banco, usadas.current)); setRs([]); setI(0); subir(); };
  const outras = useMemo(() => (banco ?? []).filter((x): x is PLinhas => x.tipo === "linhas"), [banco]);

  return (
    <div className="aq" data-fundo={fim ? "marinho" : p ? FUNDO[p.tipo] : "marinho"} data-tipo={p?.tipo} ref={topo} tabIndex={-1} data-sem-movimento>
      <div className="aq-cimo">
        <ol className="hcn-cenas" aria-label="Progresso">{Array.from({ length: N }, (_, k) => <li key={k} data-feita={k < i || rs[k] ? "" : undefined}><i style={{ "--p": (rs[k]?.pontos ?? 0) / 100 } as React.CSSProperties} /><span className="sr-only">Pergunta {k + 1}{rs[k] ? `: ${rs[k]!.pontos} pontos` : ""}</span></li>)}</ol>
        <p aria-live="polite"><b>{Math.round(visto)}</b> pontos</p>
      </div>
      {!p && !fim && <div className="aq-espera">{falhou ? <p>Não foi possível carregar as perguntas. Atualize a página.</p> : <p>A escolher dez perguntas entre {total}…</p>}</div>}
      {p && (
        <section className="aq-pergunta" key={p.id} aria-labelledby="aq-p">
          <header>
            <small>{i + 1} de {ps.length}</small>
            <h2 id="aq-p">{p.pergunta}</h2>
            {p.ajuda && <p>{p.ajuda}</p>}
          </header>
            {r && (
              <div className="aq-veredicto" role="status">
                <p className="aq-nota"><b>{r.pontos}</b><span>{nota(r.pontos)}</span></p>
                <p>{p.contexto}</p>
                <p className="aq-fonte"><Link href={p.href}>Ver os dados</Link> Fonte: {p.fonte}.</p>
                <button type="button" className="aq-botao" onClick={seguinte}>{i + 1 < ps.length ? "Seguinte" : "Ver o resultado"}</button>
              </div>
            )}
          <div className="aq-resposta">
            {p.tipo === "regua" ? <Regua p={p} r={r} dar={responder} /> : p.tipo === "ano" ? <Ano p={p} r={r} dar={responder} /> : p.tipo === "gente" ? <Gente p={p} r={r} dar={responder} /> : p.tipo === "linha" ? <Linha p={p} r={r} dar={responder} /> : p.tipo === "linhas" ? <Linhas p={p} r={r} dar={responder} outras={outras} /> : p.tipo === "ordem" ? <Ordem p={p} r={r} dar={responder} /> : p.tipo === "duelo" ? <Duelo p={p} r={r} dar={responder} /> : p.tipo === "tamanho" ? <Tamanho p={p} r={r} dar={responder} /> : <Mapa p={p} r={r} dar={responder} />}
          </div>
        </section>
      )}
      {fim && (
        <section className="aq-final" aria-labelledby="aq-f">
          <header>
            <h2 id="aq-f">{Math.round(visto)}<small> em 1000</small></h2>
            <p>{soma >= 800 ? "Resultado excelente." : soma >= 600 ? "Resultado muito bom." : soma >= 400 ? "Resultado médio." : "Resultado abaixo da média. Pode ver a resposta de cada pergunta na lista."}</p>
            <div>
              <button type="button" className="aq-botao" onClick={outra}>Outras dez perguntas</button>
              <Partilhar ligacao={() => window.location.href.split("#")[0]} titulo="Teste de conhecimentos" objeto="resultado" nomeFicheiro={() => "lusometro-acha-que-sabe.png"} imagem={async () => (await import("@/lib/imagemPartilha")).desenharCartao({ titulo: "Teste de conhecimentos sobre Portugal", subtitulo: "Dez perguntas escolhidas ao acaso. A resposta oficial aparece depois de cada escolha.", fonte: "Fontes: as de cada pergunta, indicadas na resposta", endereco: "lusometro.pt/acha-que-sabe", ficheiro: "acha-que-sabe", visual: { tipo: "resultado", destaque: { rotulo: "O meu resultado", valor: String(soma), sufixo: "em 1000" }, linhas: ps.slice(0, 6).map((q, k) => ({ rotulo: q.pergunta, valor: `${rs[k]?.pontos ?? 0}` })) } })} />
            </div>
          </header>
          <ol>{ps.map((q, k) => { const x = rs[k]; return <li key={q.id} data-fundo={FUNDO[q.tipo]} style={{ "--i": k } as React.CSSProperties}><b>{x?.pontos ?? 0}</b><Link href={q.href}>{q.pergunta}</Link>{x && <span>{x.era ? `Disse ${x.disse}. Era ${x.era}.` : x.disse}</span>}</li>; })}</ol>
        </section>
      )}
    </div>
  );
}
