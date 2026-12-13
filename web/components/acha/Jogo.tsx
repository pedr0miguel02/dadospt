"use client";

/**
 * "Acha que sabe?": adivinhar números oficiais antes de os ver. Uma pergunta de cada vez: na
 * primeira desenha-se o resto de uma linha; nas outras arrasta-se a marca numa régua. Nada se
 * guarda nem se envia: as respostas ficam só no navegador, enquanto a página está aberta.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import Link from "@/components/Ligacao";
import type { Pergunta, PerguntaLinha, PerguntaRegua } from "@/lib/acha";
import { numero } from "@/lib/formato";

type Veredicto = "cheio" | "perto" | "longe";
interface Resposta { id: string; veredicto: Veredicto; dada: string; certa: string }

const NOMES: Record<Veredicto, string> = { cheio: "Em cheio", perto: "Perto", longe: "Longe" };

const fmt = (v: number, casas: number) => numero(v, casas);
const comSufixo = (v: number, casas: number, sufixo: string) => `${fmt(v, casas)} ${sufixo}`;

function veredicto(erroRelativo: number): Veredicto {
  return erroRelativo <= 0.05 ? "cheio" : erroRelativo <= 0.15 ? "perto" : "longe";
}

/* --- A régua ------------------------------------------------------------------------ */
function Regua({ p, aoResponder, resposta }: { p: PerguntaRegua; aoResponder: (r: Resposta) => void; resposta: Resposta | undefined }) {
  // A marca começa no início da régua: a resposta tem de ser um palpite, não o meio da régua
  const [palpite, setPalpite] = useState(p.min);
  const [tocou, setTocou] = useState(false);
  const revelado = !!resposta;
  const pos = (v: number) => ((v - p.min) / (p.max - p.min)) * 100;
  const marcas = useMemo(() => {
    const n = 10;
    return Array.from({ length: n + 1 }, (_, k) => p.min + ((p.max - p.min) * k) / n);
  }, [p.min, p.max]);

  function confirmar() {
    const erro = Math.abs(palpite - p.valor) / (p.max - p.min);
    aoResponder({ id: p.id, veredicto: veredicto(erro), dada: comSufixo(palpite, p.casas, p.sufixo), certa: comSufixo(p.valor, p.casas, p.sufixo) });
  }

  return (
    <div className="aq-regua" data-revelado={revelado ? "" : undefined}>
      <p className="aq-palpite" aria-live="polite">
        <span className="aq-palpite-rotulo">{revelado ? "Disse" : tocou ? "O seu palpite" : "Arraste a marca"}</span>
        <span className="aq-palpite-valor">{fmt(palpite, p.casas)}<small>{" "}{p.sufixo}</small></span>
      </p>
      <div className="aq-pista" style={{ "--g": `${pos(palpite)}%`, "--v": `${pos(p.valor)}%` } as React.CSSProperties}>
        <div className="aq-marcas" aria-hidden="true">
          {marcas.map((m, k) => <span key={k} style={{ left: `${(k / (marcas.length - 1)) * 100}%` }} data-grande={k % 5 === 0 ? "" : undefined}>{k % 5 === 0 ? fmt(m, Number.isInteger(m) ? 0 : 1) : ""}</span>)}
        </div>
        {revelado && <span className="aq-distancia" aria-hidden="true" />}
        {revelado && <span className="aq-certa" aria-hidden="true"><b>{fmt(p.valor, p.casas)}</b></span>}
        <input
          type="range"
          min={p.min}
          max={p.max}
          step={p.passo}
          value={palpite}
          disabled={revelado}
          aria-label={`${p.pergunta} (${p.sufixo})`}
          aria-valuetext={comSufixo(palpite, p.casas, p.sufixo)}
          onChange={(e) => { setPalpite(Number(e.target.value)); setTocou(true); }}
        />
      </div>
      {!revelado && <button type="button" className="botao-principal aq-confirmar" onClick={confirmar} disabled={!tocou}>{tocou ? "Ver a resposta" : "Arraste a marca primeiro"}</button>}
      {revelado && resposta && (
        <div className="aq-revelacao">
          <p className="aq-veredicto" data-v={resposta.veredicto}>{NOMES[resposta.veredicto]}</p>
          <p className="aq-certa-texto">
            A resposta: <strong>{comSufixo(p.valor, p.casas, p.sufixo)}</strong>, {p.quando}. {p.contexto}
          </p>
          <p className="aq-fonte">Fonte: {p.fonte}. <Link href={p.href}>Ver o indicador</Link></p>
        </div>
      )}
    </div>
  );
}

/* --- Desenhar a linha ---------------------------------------------------------------- */
function Linha({ p, aoResponder, resposta }: { p: PerguntaLinha; aoResponder: (r: Resposta) => void; resposta: Resposta | undefined }) {
  const caixa = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [L, setL] = useState(720);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setL(Math.max(300, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const A = L < 560 ? 280 : 340;
  const M = { esq: 44, dir: 20, topo: 18, base: 30 };
  const anos = p.pontos.map((x) => x[0]);
  const a0 = anos[0], a1 = anos[anos.length - 1];
  const x = (a: number) => M.esq + ((a - a0) / (a1 - a0)) * (L - M.esq - M.dir);
  const y = (v: number) => A - M.base - (v / p.max) * (A - M.topo - M.base);
  const vDeY = (py: number) => Math.max(0, Math.min(p.max, ((A - M.base - py) / (A - M.topo - M.base)) * p.max));
  const conhecidos = p.pontos.filter(([a]) => a <= p.corte);
  const escondidos = p.pontos.filter(([a]) => a > p.corte);
  const valorCorte = conhecidos[conhecidos.length - 1][1];
  const [desenho, setDesenho] = useState<Record<number, number>>({});
  const [ativo, setAtivo] = useState(false);
  const [teclaAno, setTeclaAno] = useState(p.corte + 1);
  const revelado = !!resposta;
  const completo = escondidos.every(([a]) => desenho[a] !== undefined);

  function marcar(clienteX: number, clienteY: number) {
    const r = svg.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((clienteX - r.left) / r.width) * L;
    const py = ((clienteY - r.top) / r.height) * A;
    const ano = Math.round(a0 + ((px - M.esq) / (L - M.esq - M.dir)) * (a1 - a0));
    if (ano <= p.corte || ano > a1) return;
    const v = vDeY(py);
    setDesenho((d) => {
      const novo = { ...d, [ano]: v };
      // Preenche os anos saltados com uma reta, para o traço não ficar com buracos
      const antes = Object.keys(novo).map(Number).filter((a) => a < ano).sort((m, n) => n - m)[0] ?? p.corte;
      const vAntes = antes === p.corte ? valorCorte : novo[antes];
      for (let a = antes + 1; a < ano; a++) if (novo[a] === undefined) novo[a] = vAntes + ((v - vAntes) * (a - antes)) / (ano - antes);
      return novo;
    });
  }

  function tecla(e: React.KeyboardEvent) {
    if (revelado) return;
    const passo = p.max / 50;
    const atual = desenho[teclaAno] ?? desenho[teclaAno - 1] ?? valorCorte;
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      setDesenho((d) => ({ ...d, [teclaAno]: Math.max(0, Math.min(p.max, atual + (e.key === "ArrowUp" ? passo : -passo))) }));
    } else if (e.key === "ArrowRight" && teclaAno < a1) {
      e.preventDefault();
      setDesenho((d) => ({ ...d, [teclaAno]: d[teclaAno] ?? atual }));
      setTeclaAno(teclaAno + 1);
    } else if (e.key === "ArrowLeft" && teclaAno > p.corte + 1) {
      e.preventDefault();
      setTeclaAno(teclaAno - 1);
    }
  }

  function confirmar() {
    const erros = escondidos.map(([a, v]) => Math.abs((desenho[a] ?? valorCorte) - v));
    const medio = erros.reduce((s, e) => s + e, 0) / erros.length;
    const ultimoDado = desenho[a1] ?? valorCorte;
    aoResponder({ id: p.id, veredicto: veredicto(medio / p.max), dada: `${fmt(ultimoDado, 0)} mil em ${a1}`, certa: `${fmt(p.pontos[p.pontos.length - 1][1], 0)} mil em ${a1}` });
  }

  const linhaConhecida = conhecidos.map(([a, v], k) => `${k ? "L" : "M"}${x(a).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  const anosDesenhados = escondidos.map(([a]) => a).filter((a) => desenho[a] !== undefined);
  const linhaLeitor = anosDesenhados.length
    ? `M${x(p.corte).toFixed(1)} ${y(valorCorte).toFixed(1)}` + anosDesenhados.map((a) => `L${x(a).toFixed(1)} ${y(desenho[a]).toFixed(1)}`).join("")
    : "";
  const linhaCerta = `M${x(p.corte).toFixed(1)} ${y(valorCorte).toFixed(1)}` + escondidos.map(([a, v]) => `L${x(a).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  const grelha = [0, 0.25, 0.5, 0.75, 1].map((f) => f * p.max);

  return (
    <div className="aq-linha" ref={caixa}>
      <svg
        ref={svg}
        viewBox={`0 0 ${L} ${A}`}
        className="aq-linha-svg"
        role={revelado ? "img" : "application"}
        tabIndex={revelado ? -1 : 0}
        aria-label={revelado
          ? `A linha certa: ${p.pontos.map(([a, v]) => `${a}, ${fmt(v, 0)} mil`).join("; ")}.`
          : `Gráfico para desenhar: os valores até ${p.corte} estão desenhados. Arraste por cima da zona sombreada, ou use as setas: para cima e para baixo muda o valor de ${teclaAno}, para a direita passa ao ano seguinte.`}
        data-ativo={ativo ? "" : undefined}
        onKeyDown={tecla}
        onPointerDown={(e) => { if (revelado) return; (e.target as Element).setPointerCapture?.(e.pointerId); setAtivo(true); marcar(e.clientX, e.clientY); }}
        onPointerMove={(e) => { if (ativo && !revelado) marcar(e.clientX, e.clientY); }}
        onPointerUp={() => setAtivo(false)}
        onPointerCancel={() => setAtivo(false)}
      >
        {grelha.map((g) => (
          <g key={g} className="aq-grelha">
            <line x1={M.esq} x2={L - M.dir} y1={y(g)} y2={y(g)} />
            <text x={M.esq - 8} y={y(g) + 4} textAnchor="end">{fmt(g, 0)}</text>
          </g>
        ))}
        <rect className="aq-zona" x={x(p.corte)} y={M.topo} width={x(a1) - x(p.corte)} height={A - M.topo - M.base} />
        {!revelado && !anosDesenhados.length && (
          <text className="aq-zona-texto" x={(x(p.corte) + x(a1)) / 2} y={(M.topo + A - M.base) / 2} textAnchor="middle">Desenhe aqui</text>
        )}
        {[a0, p.corte, a1].map((a) => <text key={a} className="aq-ano" x={x(a)} y={A - 8} textAnchor="middle">{a}</text>)}
        <path className="aq-conhecida" d={linhaConhecida} />
        <circle className="aq-ponto" cx={x(p.corte)} cy={y(valorCorte)} r="5" />
        {linhaLeitor && <path className="aq-leitor" d={linhaLeitor} data-revelado={revelado ? "" : undefined} />}
        {revelado && <path className="aq-certa-linha" d={linhaCerta} pathLength={1} />}
        {revelado && (
          <text className="aq-certa-rotulo" x={x(a1) - 4} y={y(p.pontos[p.pontos.length - 1][1]) - 10} textAnchor="end">
            {fmt(p.pontos[p.pontos.length - 1][1], 0)} mil
          </text>
        )}
        {!revelado && <line className="aq-cursor" x1={x(teclaAno)} x2={x(teclaAno)} y1={M.topo} y2={A - M.base} />}
      </svg>
      {!revelado && (
        <button type="button" className="botao-principal aq-confirmar" onClick={confirmar} disabled={!anosDesenhados.length}>
          {completo ? "Ver a linha certa" : anosDesenhados.length ? "Ver a linha certa (o resto fica igual)" : "Desenhe a linha primeiro"}
        </button>
      )}
      {revelado && resposta && (
        <div className="aq-revelacao">
          <p className="aq-veredicto" data-v={resposta.veredicto}>{NOMES[resposta.veredicto]}</p>
          <p className="aq-certa-texto">{p.contexto}</p>
          <p className="aq-fonte">Fonte: {p.fonte}. <Link href={p.href}>Ver o indicador</Link></p>
        </div>
      )}
    </div>
  );
}

/* --- O jogo --------------------------------------------------------------------------- */
export function Jogo({ perguntas }: { perguntas: Pergunta[] }) {
  const [i, setI] = useState(0);
  const [respostas, setRespostas] = useState<Record<string, Resposta>>({});
  const topo = useRef<HTMLDivElement>(null);
  const fim = i >= perguntas.length;
  const p = perguntas[Math.min(i, perguntas.length - 1)];
  const resposta = respostas[p.id];

  function seguinte() {
    setI((k) => k + 1);
    requestAnimationFrame(() => topo.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    requestAnimationFrame(() => topo.current?.focus({ preventScroll: true }));
  }
  function recomecar() {
    setRespostas({});
    setI(0);
    requestAnimationFrame(() => topo.current?.focus());
  }

  const contagem = (v: Veredicto) => Object.values(respostas).filter((r) => r.veredicto === v).length;

  return (
    <div className="aq-jogo" ref={topo} tabIndex={-1}>
      <ol className="aq-progresso" aria-label="Progresso">
        {perguntas.map((q, k) => (
          <li key={q.id} data-atual={k === i ? "" : undefined} data-v={respostas[q.id]?.veredicto}>
            <span className="sr-only">Pergunta {k + 1}{respostas[q.id] ? `: ${NOMES[respostas[q.id].veredicto]}` : ""}</span>
          </li>
        ))}
      </ol>
      {!fim ? (
        <section className="aq-cartao" key={p.id} aria-labelledby="aq-pergunta">
          <p className="aq-numero">Pergunta {i + 1} de {perguntas.length}</p>
          <h2 id="aq-pergunta" className="aq-pergunta">{p.pergunta}</h2>
          <p className="aq-ajuda">{p.ajuda}</p>
          {p.tipo === "regua"
            ? <Regua p={p} resposta={resposta} aoResponder={(r) => setRespostas((x) => ({ ...x, [r.id]: r }))} />
            : <Linha p={p} resposta={resposta} aoResponder={(r) => setRespostas((x) => ({ ...x, [r.id]: r }))} />}
          {resposta && (
            <button type="button" className="botao-principal aq-seguinte" onClick={seguinte}>
              {i + 1 < perguntas.length ? "Pergunta seguinte" : "Ver o resultado"}
            </button>
          )}
        </section>
      ) : (
        <section className="aq-cartao aq-final" aria-labelledby="aq-resultado">
          <h2 id="aq-resultado" className="aq-pergunta">
            {contagem("cheio")} em cheio, {contagem("perto")} perto e {contagem("longe")} longe
          </h2>
          <ol className="aq-resumo">
            {perguntas.map((q) => {
              const r = respostas[q.id];
              return (
                <li key={q.id} data-v={r?.veredicto}>
                  <span className="aq-resumo-marca" aria-hidden="true" />
                  <span className="aq-resumo-pergunta"><Link href={q.href}>{q.pergunta}</Link></span>
                  <span className="aq-resumo-valores">{r ? <>Disse {r.dada}; era {r.certa}. <b>{NOMES[r.veredicto]}</b>.</> : "Sem resposta."}</span>
                </li>
              );
            })}
          </ol>
          <button type="button" className="botao-secundario" onClick={recomecar}>Jogar outra vez</button>
        </section>
      )}
    </div>
  );
}
