"use client";

/**
 * Recibos verdes: o que o cliente paga, o que se entrega ao Estado e o que fica, num recibo e no ano inteiro. As contas estão em lib/trabalhoCalc.ts.
 */
import { useMemo, useState } from "react";

import { Info } from "../Info";
import { Seletor } from "../Seletor";
import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import { numero } from "@/lib/formato";
import { COEFICIENTE_RV, LIMITE_IVA, recibosVerdes, RETENCAO_RV, type AtividadeRV } from "@/lib/trabalhoCalc";
import { useAnimado } from "@/lib/useAnimado";

const euros = (v: number, c = 2) => `${numero(v, c)} €`;
const pct = (v: number) => `${numero(v * 100, 1)} %`;
const IVAS = [{ valor: "0.23", rotulo: "Continente, 23 %" }, { valor: "0.22", rotulo: "Madeira, 22 %" }, { valor: "0.16", rotulo: "Açores, 16 %" }];

export function SimuladorRecibos() {
  const [mensal, setMensal] = useState<number | null>(1800);
  const [meses, setMeses] = useState(11);
  const [atividade, setAtividade] = useState<AtividadeRV>("lista");
  const [ano, setAno] = useState<"1" | "2" | "3">("3");
  const [ordenado, setOrdenado] = useState<number | null>(0);
  const [despesas, setDespesas] = useState<number | null>(0);
  const [iva, setIva] = useState("0.23");
  const r = useMemo(() => recibosVerdes({ mensal: mensal ?? 0, meses, atividade, anoAtividade: Number(ano) as 1 | 2 | 3, ordenado: ordenado ?? 0, despesas: despesas ?? 0, iva: Number(iva) as 0.23 }), [mensal, meses, atividade, ano, ordenado, despesas, iva]);
  const animado = useAnimado(r.liquido / 12), quota = r.ano ? r.liquido / r.ano : 0;
  const partes = [
    { id: "fica", nome: "Rendimento líquido", valor: r.liquido },
    { id: "ss", nome: "Segurança Social", valor: r.seguranca },
    { id: "irs", nome: "IRS do ano", valor: r.irs },
  ].filter((p) => p.valor > 0.5);

  useImagemSimulador(() => (r.ano ? { visual: { tipo: "compor", partes: [
    { tipo: "manchete", rotulo: "Rendimento líquido mensal, em média no ano", valor: numero(r.liquido / 12, 0), sufixo: "€", frase: `De **${euros(r.ano, 0)}** passados em recibos, ficam ${euros(r.liquido, 0)} (${pct(quota)}).`, lado: [{ rotulo: "Segurança Social", valor: euros(r.seguranca, 0) }, { rotulo: "IRS do ano", valor: euros(r.irs, 0) }] },
    { tipo: "barras", coluna: "O ano inteiro, sem IVA", itens: [{ nome: "Recibos passados", valor: r.ano, texto: euros(r.ano, 0), cor: "#8fa6ea" }, ...partes.map((p) => ({ nome: p.nome, valor: p.valor, texto: euros(p.valor, 0), cor: p.id === "fica" ? "#1764f2" : "#b9662b", realce: p.id === "fica" }))] },
  ] } } : null));

  return (
    <div className="sim-painel">
      <div className="sim-painel-cabeca"><h2>Cálculo dos recibos verdes</h2><p>Regime simplificado do IRS, com as taxas e os limites de 2026.</p></div>
      <div className="sim-campos">
        <CampoValor rotulo="Valor passado em recibos por mês, sem IVA" valor={mensal} onMudar={setMensal} unidade="€" maximo={50_000} />
        <div className="sim-campo">
          <label className="sim-rotulo" htmlFor="smt-meses">Meses com trabalho no ano: <strong>{meses}</strong></label>
          <input id="smt-meses" type="range" className="sim-deslizar" min={1} max={12} value={meses} onChange={(e) => setMeses(Number(e.target.value))} style={{ "--p": `${((meses - 1) / 11) * 100}%` } as React.CSSProperties} />
        </div>
        <Seletor legenda="Atividade" valor={atividade} onMudar={(v) => setAtividade(v as AtividadeRV)} opcoes={[{ valor: "lista", rotulo: "Profissão da lista do IRS" }, { valor: "outros", rotulo: "Outro serviço" }]}
          info={<>A lista do artigo 151.º do Código do IRS tem as profissões liberais: advogados, médicos, arquitetos, engenheiros, consultores, programadores, formadores, tradutores, designers e outras. Têm retenção de {pct(RETENCAO_RV.lista)} e pagam IRS sobre {pct(COEFICIENTE_RV.lista)} do valor faturado. Os outros serviços têm retenção de {pct(RETENCAO_RV.outros)} e pagam sobre {pct(COEFICIENTE_RV.outros)}.</>} />
        <Seletor legenda="Ano de atividade" valor={ano} onMudar={(v) => setAno(v as "1")} opcoes={[{ valor: "1", rotulo: "1.º" }, { valor: "2", rotulo: "2.º" }, { valor: "3", rotulo: "3.º ou mais" }]}
          info="No primeiro ano não se paga Segurança Social e, sem salário nem pensão, o IRS incide apenas sobre metade do rendimento tributável. No segundo ano incide sobre três quartos." />
        <CampoValor rotulo="Salário bruto mensal, se existir" valor={ordenado} onMudar={setOrdenado} unidade="€" maximo={50_000} info="Os trabalhadores que também descontam por conta de outrem só pagam Segurança Social pelos recibos na parte acima de quatro IAS de rendimento relevante por mês. Para o IRS, o rendimento dos recibos soma-se ao salário e fica sujeito à taxa do escalão correspondente ao total." />
        <CampoValor rotulo="Despesas da atividade no e-fatura, por ano" valor={despesas} onMudar={setDespesas} unidade="€" maximo={500_000} info="No regime simplificado é preciso justificar despesas iguais a 15 % do valor faturado. São considerados automaticamente 4 587,09 € (ou as contribuições para a Segurança Social, se forem superiores); a diferença é somada ao rendimento a tributar." />
        <Seletor legenda="IVA" valor={iva} onMudar={setIva} opcoes={IVAS} info={`Até ${numero(LIMITE_IVA, 0)} € por ano não é cobrado IVA (artigo 53.º do Código do IVA). Acima disso, o cliente paga o IVA e o prestador entrega-o ao Estado.`} />
      </div>
      <div className="sim-resultado" aria-live="polite">
        <PartilharResultado />
        <div>
          <p className="sim-rotulo">Rendimento líquido mensal, em média no ano</p>
          <p className="sim-grande"><span className="numero">{numero(animado, 0)}</span><span className="unidade">€</span></p>
          <p className="sim-grande-nota">De {euros(r.ano, 0)} em recibos no ano, ficam {euros(r.liquido, 0)} depois da Segurança Social e do IRS: {pct(quota)}.</p>
        </div>
        <div className="smt-ano" role="img" aria-label={partes.map((p) => `${p.nome}: ${euros(p.valor, 0)}`).join("; ")}>
          {partes.map((p) => (
            <span key={p.id} data-parte={p.id} style={{ flexGrow: p.valor }} data-dica={`${p.nome}: ${euros(p.valor, 0)}\n${pct(p.valor / r.ano)} do valor faturado`}>
              {p.valor / r.ano > 0.16 && <b>{pct(p.valor / r.ano)}</b>}
            </span>
          ))}
        </div>
        <ul className="smt-chaves">{partes.map((p) => <li key={p.id} data-parte={p.id}><i aria-hidden="true" />{p.nome}<strong>{euros(p.valor, 0)}</strong></li>)}</ul>
        <div className="smt-recibo">
          <h3>Cada recibo</h3>
          <dl>
            <div><dt>Valor do serviço</dt><dd>{euros(r.porRecibo.valor)}</dd></div>
            <div data-sinal="mais"><dt>IVA que o cliente paga</dt><dd>{r.comIva ? `+ ${euros(r.porRecibo.iva)}` : "isento"}</dd></div>
            <div data-sinal="menos"><dt>IRS que o cliente retém</dt><dd>{r.comRetencao ? `− ${euros(r.porRecibo.retencao)}` : "dispensado"}</dd></div>
            <div className="smt-recebe"><dt>Valor recebido</dt><dd>{euros(r.porRecibo.recebe)}</dd></div>
            <div data-sinal="menos"><dt>IVA a entregar</dt><dd>{r.comIva ? `− ${euros(r.porRecibo.iva)}` : "nada"}</dd></div>
            <div data-sinal="menos"><dt>Paga à Segurança Social no mês seguinte</dt><dd>{r.segurancaMes ? `− ${euros(r.segurancaMes)}` : "nada"}</dd></div>
          </dl>
        </div>
        {r.comRetencao && Math.abs(r.acerto) > 1 && (
          <p className="sim-frase">
            No acerto do IRS, em vez dos {euros(r.retencao, 0)} retidos deve {euros(r.irs, 0)}: {r.acerto > 0 ? <strong>recebe {euros(r.acerto, 0)}</strong> : <strong>paga mais {euros(-r.acerto, 0)}</strong>}.
            <Info sobre="o acerto do IRS">Cálculo para uma pessoa solteira, sem outros rendimentos além dos indicados e apenas com a dedução das despesas gerais familiares. As despesas de saúde, educação e habitação e os dependentes reduzem o imposto: ver o simulador do IRS.</Info>
          </p>
        )}
        {!r.comIva && r.ano > 0 && <p className="sim-frase">Com {euros(r.ano, 0)} por ano está abaixo dos {numero(LIMITE_IVA, 0)} €: não cobra IVA nem precisa de retenção na fonte.</p>}
        {r.acrescimo > 0 && <p className="sim-frase">Faltam {euros(r.acrescimo, 0)} de despesas justificadas, que se somam ao rendimento a tributar.</p>}
      </div>
    </div>
  );
}
