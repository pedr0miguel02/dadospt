"use client";

/**
 * A nota de quem lê entre as de todos os alunos que fizeram o mesmo exame. Cada lápis é um intervalo de notas, de pé em cima de uma
 * régua, e a altura é a percentagem de alunos: a vermelho as negativas, a azul as positivas, a amarelo a nota escolhida. Arrasta-se
 * no desenho ou usam-se os botões e as setas do teclado.
 */
import { useRef, useState } from "react";

import { ListaEscolha } from "@/components/ListaEscolha";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { n0, n1, NIVEL, type Nivel, type NivelExame, nota } from "@/lib/examesTipos";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

import { Lapis, Regua, TINTAS } from "./Lapis";

export function Comparar({ d, nivel, prova, aoEscolher, opcoes }: { d: Nivel; nivel: NivelExame; prova: string; aoEscolher: (c: string) => void; opcoes: { valor: string; rotulo: string }[] }) {
  const q = NIVEL[nivel], p = d.provas[prova], h = p.hist!;
  const [k, setK] = useState(nivel === "s" ? 14 : 12);
  const [caixa, W] = useLargura<HTMLDivElement>(760), [alvo, visto] = useVisto<HTMLDivElement>(0.3), arrasta = useRef(false);
  const pc = h.map((v) => (v / p.n) * 100), vivos = useAnimadoLista(visto ? pc : pc.map(() => 0), 900);
  const estreito = W < 560, A = estreito ? 240 : 330, R = 40, topo = 26, folga = estreito ? 3 : 8, passo = (W - 4) / 21, w = Math.min(passo - folga, 34);
  const teto = Math.max(...pc), marcas = [2, 4, 6, 8, 10, 15, 20, 30].filter((v) => v < teto * 1.02 && (teto < 11 || v % 5 === 0)), y = (v: number) => A - (v / teto) * (A - topo), xs = pc.map((_, i) => 2 + passo * (i + 0.5));
  const ate = h.slice(0, k).reduce((a, b) => a + b, 0), abaixo = (ate / p.n) * 100, aqui = pc[k], acima = 100 - abaixo - aqui;
  const de = k * q.passo, fim = k === 20, entre = nivel === "s" ? `entre ${de},0 e ${de},9 valores` : `entre ${de} e ${de + 4} pontos`, nv = de < 20 ? 1 : de < 50 ? 2 : de < 70 ? 3 : de < 90 ? 4 : 5;
  const mudar = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); setK(Math.max(0, Math.min(20, Math.floor(((e.clientX - r.left) / r.width) * W / passo)))); };
  const corte = nivel === "s" ? 9 : 10, larga = nivel === "b" && !fim;
  const valorTexto = nivel === "s" ? `${de} valores` : fim ? "100 pontos" : `${de} a ${de + 4} pontos`;
  return (
    <section aria-labelledby="exn-comparar">
      <TituloSeccao id="exn-comparar" ler={<>Cada lápis é um intervalo de notas e a altura é a percentagem de alunos que as tiveram. Os vermelhos são notas negativas e os azuis são positivas{nivel === "s" ? "; o lápis das duas cores junta as notas de 9,0 a 9,4, negativas, e de 9,5 a 9,9, positivas" : ""}. O amarelo é a nota que escolher: arraste no desenho para a mudar. Contam todas as provas da 1.ª fase de {d.ano}.{nivel === "s" ? " As línguas estrangeiras não aparecem na lista porque a fonte só publica a distribuição da parte escrita." : ""}</>}>A sua nota e a dos outros alunos, em {d.ano}</TituloSeccao>
      <div className="exn-comandos" data-sem-imagem><label>{nivel === "s" ? "Exame" : "Prova"} <ListaEscolha rotulo="Disciplina" valor={prova} onEscolher={aoEscolher} opcoes={opcoes} /></label></div>
      <div className="exn-comparar" ref={alvo}>
        <div ref={caixa} className="exn-lapis">
          <svg data-denso data-sem-movimento width={W} height={A + R + 8} viewBox={`0 0 ${W} ${A + R + 8}`} role="img" aria-label={`Distribuição das notas de ${d.nomes[prova]} em ${d.ano}`}
            onPointerDown={(e) => { arrasta.current = true; e.currentTarget.setPointerCapture(e.pointerId); mudar(e); }} onPointerMove={(e) => { if (arrasta.current) mudar(e); }} onPointerUp={() => { arrasta.current = false; }} onPointerCancel={() => { arrasta.current = false; }}>
            {marcas.map((v) => <g key={v} className="exn-grelha"><line x1={0} x2={W} y1={y(v)} y2={y(v)} /><text x={0} y={y(v) - 5}>{v} %</text></g>)}
            {vivos.map((v, i) => <g key={i} className="exn-um" data-dica={`${nivel === "s" ? (i === 20 ? "20 valores" : `${i},0 a ${i},9 valores`) : i === 20 ? "100 pontos" : `${i * 5} a ${i * 5 + 4} pontos`}\n${n0(h[i])} ${h[i] === 1 ? "aluno" : "alunos"}\n${n1(pc[i])} %`}>
              <rect x={xs[i] - passo / 2} y={0} width={passo} height={A} fill="transparent" />
              <Lapis x={xs[i] - w / 2} base={A} w={w} h={A - y(v)} cor={i === k ? TINTAS.sua : i < corte || (nivel === "s" && i === 9) ? TINTAS.negativa : TINTAS.positiva} cor2={nivel === "s" && i === 9 && i !== k ? TINTAS.positiva : undefined} />
            </g>)}
            <Regua xs={xs} passo={passo} y={A} w={W} altura={R} numeros={xs.map((_, i) => (nivel === "s" ? String(i) : i % (estreito ? 4 : 2) === 0 ? String(i * 5) : null))} />
            <g className="exn-sua" style={{ transform: `translateX(${xs[k]}px)` }}>
              <text y={Math.max(14, y(vivos[k]) - 8)} textAnchor="middle">{n1(aqui)} %</text>
              <path d={`M0 ${A + R - 7}l7 9h-14Z`} />
            </g>
          </svg>
          <label className="sr-only">A sua nota<input type="range" min={0} max={20} value={k} onChange={(e) => setK(+e.target.value)} aria-valuetext={valorTexto} /></label>
        </div>
        <div className="exn-folha">
          <p className="cab"><span>{d.nomes[prova]}</span><span>1.ª fase, {d.ano}</span></p>
          <div className="nota">
            <button type="button" data-sem-imagem aria-label="Menos" disabled={k === 0} onClick={() => setK(k - 1)}>−</button>
            <p><span>A sua nota</span><b className={de < q.positiva - (nivel === "s" ? 0.5 : 0) ? "neg" : undefined}>{nivel === "s" || fim ? de : <>{de}<i>a</i>{de + 4}</>}<svg key={`${prova}${k}`} viewBox={`0 0 ${larga ? 210 : 124} 74`} aria-hidden="true" data-sem-movimento preserveAspectRatio="none"><path d={larga ? "M164 7C118 -2 22 2 7 32c-10 27 44 39 104 38 56 -1 96 -17 91 -38C196 9 138 1 82 6" : "M98 9C68 -2 22 4 7 29c-11 21 16 40 54 40 35 0 60 -15 57 -36C115 12 84 3 50 7"} pathLength={1} /></svg></b><span>{nivel === "s" ? "valores" : `pontos, nível ${nv}`}</span></p>
            <button type="button" data-sem-imagem aria-label="Mais" disabled={fim} onClick={() => setK(k + 1)}>+</button>
          </div>
          <ul aria-live="polite">
            <li><b><Rolo texto={`${n1(abaixo)} %`} sempre /></b>tiveram menos de {de} {q.unidade}</li>
            <li className="sua"><b><Rolo texto={`${n1(aqui)} %`} sempre /></b>tiveram {fim ? `${q.maximo} ${q.unidade}` : entre}</li>
            {!fim && <li><b><Rolo texto={`${n1(Math.max(0, acima))} %`} sempre /></b>tiveram {de + q.passo} {q.unidade}{k < 19 ? " ou mais" : ""}</li>}
          </ul>
          <p className="exn-media">Média do país: <b>{nota(p.media, nivel)} {q.unidade}</b>, em {n0(p.n)} provas.</p>
        </div>
      </div>
    </section>
  );
}
