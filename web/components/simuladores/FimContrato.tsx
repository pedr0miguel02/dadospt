"use client";

/** Compensação no fim do contrato: cada período da lei é um degrau, e a área dos degraus são os dias de salário a receber. */
import { useMemo, useState } from "react";

import { Seletor } from "../Seletor";
import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import { numero } from "@/lib/formato";
import { compensacao, type FimContrato as Tipo } from "@/lib/trabalhoCalc";
import { useAnimado } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { ComoLer } from "@/components/Info";

const euros = (v: number, c = 2) => `${numero(v, c)} €`;
const data = (iso: string) => { const [a, m, d] = iso.split("-").map(Number); return `${d} ${["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."][m - 1]} ${a}`; };
const duracao = (anos: number) => { const m = Math.floor(anos * 12 + 0.02), a = Math.floor(m / 12), r = m % 12; return [a ? `${a} ${a === 1 ? "ano" : "anos"}` : "", r ? `${r} ${r === 1 ? "mês" : "meses"}` : ""].filter(Boolean).join(" e ") || "menos de um mês"; };

export function SimuladorFimContrato({ hoje }: { hoje: string }) {
  const [tipo, setTipo] = useState<Tipo>("coletivo");
  const [inicio, setInicio] = useState("2010-09-01");
  const [fim, setFim] = useState(hoje);
  const [salario, setSalario] = useState<number | null>(1300);
  const mudarTipo = (t: string) => { setTipo(t as Tipo); if (t === "termo" && inicio < "2020-01-01") setInicio(`${Number(fim.slice(0, 4)) - 2}${fim.slice(4)}`); };
  const valido = /^\d{4}-\d\d-\d\d$/.test(inicio) && /^\d{4}-\d\d-\d\d$/.test(fim) && inicio < fim && inicio > "1950-01-01";
  const r = useMemo(() => (valido && salario ? compensacao(inicio, fim, salario, tipo) : null), [valido, inicio, fim, salario, tipo]);
  const animado = useAnimado(r?.valor ?? 0);
  const [caixa, L] = useLargura<HTMLDivElement>(560);
  const A = 210, B = 178, max = tipo === "termo" ? 26 : r?.trocos.some((t) => t.dias === 30) ? 32 : 22;
  let x = 0;
  const total = r?.anos || 1;
  const degraus = (r?.trocos ?? []).map((t) => { const x0 = x, w = (t.anos / total) * L; x += w; return { ...t, x: x0, w }; });

  useImagemSimulador(() => (r ? { visual: { tipo: "compor", partes: [
    { tipo: "manchete", rotulo: "Compensação no fim do contrato", valor: numero(r.valor, 2), sufixo: "€", frase: `Por **${duracao(r.anos)}** de contrato, com ${euros(salario ?? 0)} de retribuição base e diuturnidades.`, lado: [{ rotulo: "Meses de salário", valor: numero(r.valor / (salario || 1), 1) }] },
    { tipo: "barras", coluna: "Dias de salário por ano, em cada período", itens: r.trocos.map((t) => ({ nome: t.nome, detalhe: `${t.dias} dias por ano`, valor: t.valor, texto: euros(t.valor, 0), cor: "#1764f2" })) },
  ] } } : null));

  return (
    <div className="sim-painel">
      <div className="sim-painel-cabeca"><h2>Compensação</h2><p>Aplica-se quando a empresa termina o contrato por motivos próprios ou quando um contrato a termo não é renovado.</p></div>
      <div className="sim-campos">
        <Seletor legenda="Motivo do fim do contrato" valor={tipo} onMudar={mudarTipo} opcoes={[{ valor: "coletivo", rotulo: "Despedimento pela empresa" }, { valor: "termo", rotulo: "Fim de um contrato a termo" }]}
          info="«Despedimento pela empresa» abrange o despedimento coletivo, a extinção do posto de trabalho e a inadaptação. No contrato a termo só há compensação se for a empresa a não o renovar. Em caso de demissão do trabalhador ou de despedimento com justa causa, não há compensação." />
        <div className="smt-datas">
          <label className="sim-campo"><span className="sim-rotulo">Início do contrato</span><span className="sim-valor"><input type="date" value={inicio} max={fim} min="1960-01-01" onChange={(e) => setInicio(e.target.value)} /></span></label>
          <label className="sim-campo"><span className="sim-rotulo">Último dia de trabalho</span><span className="sim-valor"><input type="date" value={fim} min={inicio} onChange={(e) => setFim(e.target.value)} /></span></label>
        </div>
        <CampoValor rotulo="Retribuição base e diuturnidades, por mês" valor={salario} onMudar={setSalario} unidade="€" maximo={50_000} info="São consideradas apenas a retribuição base e as diuturnidades. O subsídio de alimentação, as comissões e os prémios não estão incluídos." />
        <p className="sim-ajuda">Além da compensação, a empresa tem de pagar os dias trabalhados, as férias por gozar e as partes dos subsídios de férias e de Natal.</p>
      </div>
      <div className="sim-resultado" aria-live="polite">
        <PartilharResultado />
        {r ? (<>
          <div>
            <p className="sim-rotulo">Compensação</p>
            <p className="sim-grande"><span className="numero">{numero(animado, 2)}</span><span className="unidade">€</span></p>
            <p className="sim-grande-nota">{numero(r.valor / (salario || 1), 1)} meses de salário por {duracao(r.anos)} de contrato.{r.limite === "maximo" && " A soma dos períodos era maior, mas a lei fixa o máximo em 12 salários."}{r.limite === "minimo" && " Nos contratos anteriores a outubro de 2013, o mínimo é de três salários."}</p>
          </div>
          <ul className="smt-regras">
            {r.trocos.map((t) => <li key={t.de}><span>{t.nome}<small>{t.dias} dias por ano, {duracao(t.anos)}</small></span><strong>{euros(t.valor)}</strong></li>)}
            {r.limite && <li data-decide=""><span>{r.limite === "maximo" ? "Limite de 12 salários" : "Mínimo de três salários"}</span><strong>{euros(r.valor)}</strong></li>}
          </ul>
        </>) : <p className="sim-frase">Escolha uma data de início anterior ao último dia de trabalho e escreva a retribuição.</p>}
      </div>
      {r && (
          <figure className="smt-degraus smt-largo" ref={caixa}>
            <figcaption>Dias de salário por cada ano de contrato. A área de cada bloco é proporcional à compensação desse período.<ComoLer>A lei mudou ao longo dos anos e cada bloco é um período com a sua regra. A largura é o tempo de contrato nesse período e a altura os dias de salário por cada ano. A área é a compensação correspondente a esse período.</ComoLer></figcaption>
            <svg viewBox={`0 0 ${L} ${A}`} height={A} role="img" aria-label={degraus.map((d) => `${d.nome}: ${d.dias} dias por ano, ${euros(d.valor)}`).join("; ")}>
              {degraus.map((d, i) => {
                const h = (d.dias / max) * (B - 26);
                return (
                  <g key={i} data-dica={`${data(d.de)} a ${data(d.ate)}: ${euros(d.valor)}\n${d.dias} dias por ano durante ${duracao(d.anos)}`}>
                    <rect x={d.x} y={B - h} width={Math.max(1, d.w - 2)} height={h} rx={3} style={{ fillOpacity: 0.35 + (0.65 * d.dias) / 30 }} />
                    {d.w > 34 && <text x={d.x + d.w / 2 - 1} y={B - h - 7} textAnchor="middle" className="smt-dias">{d.dias}{d.w > 70 ? " dias" : ""}</text>}
                    {d.w > 62 && h > 24 && <text x={d.x + d.w / 2 - 1} y={B - h / 2 + 4} textAnchor="middle" className="smt-dentro" data-claro={d.dias >= 24 || undefined}>{euros(d.valor, 0)}</text>}
                  </g>
                );
              })}
              <line x1={0} x2={L} y1={B} y2={B} />
              <text x={0} y={B + 18}>{data(inicio)}</text><text x={L} y={B + 18} textAnchor="end">{data(fim)}</text>
            </svg>
          </figure>
      )}
    </div>
  );
}
