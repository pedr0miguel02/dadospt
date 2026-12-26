"use client";

/** Quando me posso reformar: a parte da pensão que se recebe em cada idade, dos 60 aos 70 anos. */
import { useMemo, useState } from "react";

import { Seletor } from "../Seletor";
import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import { numero } from "@/lib/formato";
import { fatorSustentabilidade, percursoReforma, type PontoRF } from "@/lib/trabalhoCalc";
import { useAnimado } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { ComoLer } from "@/components/Info";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const idade = (m: number) => `${Math.floor(m / 12)} anos${m % 12 ? ` e ${m % 12} ${m % 12 === 1 ? "mês" : "meses"}` : ""}`;
const pct = (v: number) => `${numero(v * 100, 1)} %`;
const MOTIVO: Record<PontoRF["motivo"], string> = {
  "sem direito": "Ainda não pode pedir a pensão", antecipada: "Reforma antecipada, com penalização", "antecipada-fs": "Reforma antecipada, com duas penalizações",
  longa: "Carreira muito longa, sem penalização", normal: "Idade da reforma, sem penalização", bonificada: "Depois da idade da reforma, com aumento",
};

export function SimuladorReforma({ hoje }: { hoje: { ano: number; mes: number } }) {
  const [nasce, setNasce] = useState<number | null>(1964);
  const [mes, setMes] = useState("6");
  const [descontos, setDescontos] = useState(38);
  const [cedo, setCedo] = useState("nao");
  const [pensao, setPensao] = useState<number | null>(1000);
  const anoN = nasce ?? 1964, valido = anoN >= 1956 && anoN <= hoje.ano - 18;
  const pontos = useMemo(() => (valido ? percursoReforma({ nascimento: { ano: anoN, mes: Number(mes) }, anosDescontos: descontos, antesDos17: cedo === "sim", hoje }) : []), [valido, anoN, mes, descontos, cedo, hoje]);
  const primeiro = pontos.find((p) => p.fracao !== null), semCorte = pontos.find((p) => p.fracao !== null && p.fracao >= 1);
  const [escolha, setEscolha] = useState<number | null>(null);
  const atual = pontos.find((p) => p.idade === escolha) ?? semCorte ?? pontos.at(-1) ?? null;
  const animado = useAnimado(atual?.fracao ? (pensao ?? 0) * atual.fracao : 0);
  const [caixa, L] = useLargura<HTMLDivElement>(620);
  const A = 260, B = 214, T = 24, dir = 8, MAX = Math.max(1.25, ...pontos.map((p) => (p.fracao ?? 0) * 1.06));
  const x = (m: number) => ((m - 720) / 120) * (L - dir), y = (v: number) => B - (v / MAX) * (B - T);
  // Um troço por cada situação seguida
  const trocos: PontoRF[][] = [];
  for (const p of pontos) { const u = trocos.at(-1); if (p.fracao === null) continue; if (u && u[0].motivo === p.motivo && u.at(-1)!.idade === p.idade - 1) u.push(p); else trocos.push([p]); }
  const area = (t: PontoRF[]) => { const f = [...t, { ...t.at(-1)!, idade: t.at(-1)!.idade + 1 }]; return `M${x(f[0].idade)} ${B}${f.map((p) => `L${x(p.idade).toFixed(1)} ${y(p.fracao!).toFixed(1)}`).join("")}L${x(f.at(-1)!.idade)} ${B}Z`; };
  const mover = (e: React.PointerEvent<SVGSVGElement>) => { if (!pontos.length) return; const b = e.currentTarget.getBoundingClientRect(); const m = Math.round(720 + ((e.clientX - b.left) / b.width) * L / (L - dir) * 120); setEscolha(Math.max(pontos[0].idade, Math.min(840, m))); };
  const quando = (p: PontoRF) => `${MESES[p.mes - 1]} de ${p.ano}`;

  useImagemSimulador(() => (atual?.fracao ? { visual: { tipo: "compor", partes: [
    { tipo: "manchete", rotulo: `Pensão a partir dos ${idade(atual.idade)}`, valor: numero((atual.fracao) * 100, 1), sufixo: "%", frase: `${MOTIVO[atual.motivo]}, em ${quando(atual)}, com ${Math.floor(atual.anos)} anos de descontos.`, lado: semCorte ? [{ rotulo: "Sem penalização aos", valor: idade(semCorte.idade) }] : [] },
  ] } } : null));

  return (
    <div className="sim-painel sim-painel-reforma">
      <div className="sim-painel-cabeca"><h2>Pensão por idade de reforma</h2><p>Regime geral da Segurança Social, supondo descontos até à data da reforma.</p></div>
      <div className="sim-campos">
        <div className="smt-datas">
          <CampoValor rotulo="Ano de nascimento" valor={nasce} onMudar={(v) => { setNasce(v); setEscolha(null); }} unidade="" casas={0} maximo={2010} />
          <label className="sim-campo"><span className="sim-rotulo">Mês</span><span className="sim-valor"><select value={mes} onChange={(e) => { setMes(e.target.value); setEscolha(null); }}>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></span></label>
        </div>
        <div className="sim-campo">
          <label className="sim-rotulo" htmlFor="smt-carreira">Anos de descontos até hoje: <strong>{descontos}</strong></label>
          <input id="smt-carreira" type="range" className="sim-deslizar" min={0} max={52} value={descontos} onChange={(e) => { setDescontos(Number(e.target.value)); setEscolha(null); }} style={{ "--p": `${(descontos / 52) * 100}%` } as React.CSSProperties} />
        </div>
        <Seletor legenda="Começou a descontar antes dos 17 anos" valor={cedo} onMudar={(v) => { setCedo(v); setEscolha(null); }} opcoes={[{ valor: "nao", rotulo: "Não" }, { valor: "sim", rotulo: "Sim" }]} info="Quem começou a descontar antes dos 17 anos pode reformar-se sem penalização a partir dos 60 anos com 46 anos de descontos. Nos restantes casos são necessários 48." />
        <CampoValor rotulo="Pensão calculada, sem penalizações nem aumentos" valor={pensao} onMudar={setPensao} unidade="€" maximo={20_000} info="O valor que a Segurança Social calcula a partir dos salários de toda a carreira. Pode consultá-lo no simulador de pensões da Segurança Social Direta. Neste simulador serve para calcular as penalizações em euros." />
      </div>
      <div className="sim-resultado" aria-live="polite">
        <PartilharResultado />
        {valido && atual ? (<>
          <div>
            <p className="sim-rotulo">Aos {idade(atual.idade)}, em {quando(atual)}</p>
            {atual.fracao !== null ? (<>
              <p className="sim-grande"><span className="numero">{numero(animado, 0)}</span><span className="unidade">€ por mês</span></p>
              <p className="sim-grande-nota">
                {MOTIVO[atual.motivo]}: <strong>{pct(atual.fracao)}</strong> da pensão.{" "}
                {atual.motivo.startsWith("antecipada") && <>São {atual.meses} {atual.meses === 1 ? "mês" : "meses"} a 0,5 %{atual.motivo === "antecipada-fs" && <> e o fator de sustentabilidade, {pct(fatorSustentabilidade(atual.ano))}</>}, de forma permanente.</>}
                {atual.motivo === "bonificada" && <>São {atual.meses} meses de trabalho adicionais.</>}
              </p>
            </>) : <p className="sim-frase">{atual.anos < 15 ? "São precisos pelo menos 15 anos de descontos." : `Antes da idade da reforma são necessários 40 anos de descontos. Nesta data teria ${Math.floor(atual.anos)}.`}</p>}
          </div>
          <ul className="smt-regras">
            {primeiro && primeiro !== semCorte && <li><span>Data mais próxima possível<small>{MOTIVO[primeiro.motivo]}</small></span><strong><button type="button" onClick={() => setEscolha(primeiro.idade)}>{idade(primeiro.idade)}</button></strong></li>}
            {semCorte && <li data-decide=""><span>Sem penalização<small>{quando(semCorte)}, com {Math.floor(semCorte.anos)} anos de descontos</small></span><strong><button type="button" onClick={() => setEscolha(semCorte.idade)}>{idade(semCorte.idade)}</button></strong></li>}
            <li><span>Aos 70 anos<small>Último mês com aumento</small></span><strong><button type="button" onClick={() => setEscolha(840)}>{pontos.at(-1)?.fracao ? pct(pontos.at(-1)!.fracao!) : "sem direito"}</button></strong></li>
          </ul>
        </>) : <p className="sim-frase">Escreva um ano de nascimento entre 1956 e {hoje.ano - 18}.</p>}
      </div>
      {valido && atual && (
          <figure className="smt-reforma smt-largo" ref={caixa}>
            <figcaption>Percentagem da pensão conforme a idade de reforma. Arraste para escolher.<ComoLer>O eixo horizontal é a idade de reforma e a altura é a percentagem da pensão: 100 % é a pensão completa. A vermelho estão as idades com penalização permanente e a azul as idades com aumento.</ComoLer></figcaption>
            <svg viewBox={`0 0 ${L} ${A}`} height={A} role="slider" tabIndex={0} aria-label="Idade da reforma" aria-valuemin={60} aria-valuemax={70} aria-valuenow={Math.floor(atual.idade / 12)} aria-valuetext={`${idade(atual.idade)}: ${atual.fracao === null ? "sem direito" : pct(atual.fracao)}`} data-denso=""
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); mover(e); }} onPointerMove={(e) => e.buttons && mover(e)}
              onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key]; if (d) { e.preventDefault(); setEscolha(Math.max(pontos[0].idade, Math.min(840, atual.idade + d))); } }}>
              {[0.5, 1].map((v) => <g key={v} className="smt-grelha"><line x1={0} x2={L} y1={y(v)} y2={y(v)} /><text x={0} y={y(v) - 5}>{v * 100} %</text></g>)}
              {trocos.map((t) => <path key={t[0].idade} data-motivo={t[0].motivo} d={area(t)} />)}
              {Array.from({ length: 11 }, (_, k) => k).filter((k) => L > 420 || k % 2 === 0).map((k) => <text key={k} x={x(720 + k * 12)} y={B + 18} textAnchor={k === 0 ? "start" : k === 10 ? "end" : "middle"}>{60 + k}</text>)}
              <text x={0} y={A - 6}>Idade</text>
              <g className="smt-cursor" transform={`translate(${x(atual.idade)} 0)`}><line y1={T - 12} y2={B} /><circle cy={y(atual.fracao ?? 0)} r={8} /></g>
            </svg>
            <ul className="smt-chaves">
              {(["antecipada", "antecipada-fs", "longa", "normal", "bonificada"] as const).filter((m) => trocos.some((t) => t[0].motivo === m) && m !== "normal").map((m) => <li key={m} data-motivo={m}><i aria-hidden="true" />{MOTIVO[m]}</li>)}
            </ul>
          </figure>
      )}
    </div>
  );
}
