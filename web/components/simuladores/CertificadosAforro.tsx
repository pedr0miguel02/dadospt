"use client";

/** Certificados de Aforro, série F: quanto valem em cada um dos 15 anos, com o prémio de permanência a subir. */
import { useMemo, useState } from "react";

import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import { numero } from "@/lib/formato";
import { certificadosAforro } from "@/lib/trabalhoCalc";
import { useAnimado } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { ComoLer } from "@/components/Info";

const euros = (v: number, c = 0) => `${numero(v, c)} €`;

/** A taxa base segue a Euribor a três meses, entre 0 % e 2,5 %: abre na da última média mensal. */
export function SimuladorAforro({ inflacao, euribor }: { inflacao: { valor: number; periodo: string } | null; euribor: { valor: number; periodo: string } | null }) {
  const [montante, setMontante] = useState<number | null>(10_000);
  const [base, setBase] = useState(euribor ? Math.round(Math.min(2.5, Math.max(0, euribor.valor)) * 20) / 20 : 2.5);
  const [ano, setAno] = useState(10);
  const [precos, setPrecos] = useState<number | null>(inflacao ? Math.round(inflacao.valor * 10) / 10 : 2);
  const capital = montante ?? 0, valido = capital >= 100 && capital <= 250_000;
  const anos = useMemo(() => certificadosAforro(capital, base), [capital, base]);
  const a = anos[ano - 1], ganho = a.valor - capital, p = 1 + (precos ?? 0) / 100;
  const poder = a.valor / p ** ano;
  const animado = useAnimado(valido ? a.valor : 0);
  const [caixa, L] = useLargura<HTMLDivElement>(560);
  const A = 250, B = 206, T = 26, topo = Math.max(anos[14].valor, capital * p ** 15), piso = 0;
  const y = (v: number) => B - ((v - piso) / (topo - piso)) * (B - T), w = L / 15;
  const linha = Array.from({ length: 16 }, (_, k) => `${k ? "L" : "M"}${(k * w).toFixed(1)} ${y(capital * p ** k).toFixed(1)}`).join("");
  const escolher = (e: React.PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(); setAno(Math.max(1, Math.min(15, Math.ceil(((e.clientX - b.left) / b.width) * 15)))); };

  useImagemSimulador(() => (valido ? { visual: { tipo: "compor", partes: [
    { tipo: "manchete", rotulo: `${euros(capital)} em Certificados de Aforro, ao fim de ${ano} ${ano === 1 ? "ano" : "anos"}`, valor: numero(a.valor, 0), sufixo: "€", frase: `Mais **${euros(ganho)}** depois do IRS, com a taxa base sempre em ${numero(base, 2)} %.`, lado: [{ rotulo: "IRS pago", valor: euros(a.imposto) }, { rotulo: "Taxa nesse ano", valor: `${numero(a.taxa, 2)} %` }] },
    { tipo: "linha", unidade: "€", grafico: "area", zero: false, series: [{ nome: "Certificados", cor: "#1764f2", pontos: [[0, capital] as [number, number], ...anos.map((x) => [x.ano, x.valor] as [number, number])] }] },
  ] } as never } : null));

  return (
    <div className="sim-painel">
      <div className="sim-painel-cabeca"><h2>Rendimento estimado</h2><p>Série F, em comercialização. Os juros são calculados de três em três meses e somados ao capital.</p></div>
      <div className="sim-campos">
        <CampoValor rotulo="Montante" valor={montante} onMudar={setMontante} unidade="€" casas={0} maximo={250_000} ajuda={capital > 0 && capital < 100 ? "O mínimo é 100 €." : undefined} info="Cada conta pode ter entre 100 € e 250 000 € na série F." />
        <div className="sim-campo">
          <label className="sim-rotulo" htmlFor="smt-base">Taxa base: <strong>{numero(base, 2)} %</strong></label>
          <input id="smt-base" type="range" className="sim-deslizar" min={0} max={2.5} step={0.05} value={base} onChange={(e) => setBase(Number(e.target.value))} style={{ "--p": `${(base / 2.5) * 100}%` } as React.CSSProperties} />
          <p className="sim-ajuda">Segue a Euribor a três meses{euribor ? `, que foi de ${numero(euribor.valor, 2)} % em média em ${euribor.periodo}` : ""}. Muda todos os meses e fica sempre entre 0 % e 2,5 %.</p>
        </div>
        <div className="sim-campo">
          <label className="sim-rotulo" htmlFor="smt-prazo">Resgatar ao fim de: <strong>{ano} {ano === 1 ? "ano" : "anos"}</strong></label>
          <input id="smt-prazo" type="range" className="sim-deslizar" min={1} max={15} value={ano} onChange={(e) => setAno(Number(e.target.value))} style={{ "--p": `${((ano - 1) / 14) * 100}%` } as React.CSSProperties} />
        </div>
        <CampoValor rotulo="Inflação por ano, para comparar" valor={precos} onMudar={setPrecos} unidade="%" casas={1} maximo={50} info={inflacao ? `A inflação homóloga mais recente é ${numero(inflacao.valor, 1)} %, em ${inflacao.periodo} (INE). Pode alterar o valor para ver outros cenários.` : undefined} />
      </div>
      <div className="sim-resultado" aria-live="polite">
        <PartilharResultado />
        {valido ? (<>
          <div>
            <p className="sim-rotulo">Ao fim de {ano} {ano === 1 ? "ano" : "anos"}</p>
            <p className="sim-grande"><span className="numero">{numero(animado, 0)}</span><span className="unidade">€</span></p>
            <p className="sim-grande-nota">Mais {euros(ganho)} do que o montante aplicado, depois de descontados {euros(a.imposto)} de IRS (28 % dos juros). Com {numero(precos ?? 0, 1)} % de inflação por ano, tem o mesmo poder de compra que {euros(poder)} de hoje{poder < capital ? ": perde poder de compra" : ""}.</p>
          </div>
          <p className="sim-frase">No {ano}.º ano a taxa é <strong>{numero(a.taxa, 2)} %</strong>{a.premio > 0 && <>: {numero(base, 2)} % de base mais {numero(a.premio, 2)} de prémio de permanência</>}.</p>
        </>) : <p className="sim-frase">Escreva um montante entre 100 € e 250 000 €.</p>}
      </div>
      {valido && (
          <figure className="smt-aforro smt-largo" ref={caixa}>
            <figcaption><span><i data-v="capital" />Montante aplicado</span><span><i data-v="valor" />Juros depois do IRS, mais escuros com maior prémio</span><span><i data-v="precos" />Montante necessário para acompanhar a inflação <ComoLer>Cada coluna é um ano. A parte de baixo é o montante aplicado e a de cima são os juros acumulados. Se a coluna ultrapassar a linha tracejada, o rendimento foi superior à inflação; se ficar abaixo, o poder de compra diminuiu.</ComoLer></span></figcaption>
            <svg viewBox={`0 0 ${L} ${A}`} height={A} role="img" aria-label={anos.map((x) => `Ano ${x.ano}: ${euros(x.valor)}`).join("; ")} onPointerDown={escolher} onPointerMove={(e) => e.buttons && escolher(e)}>
              {anos.map((x) => (
                <g key={x.ano} data-ativo={x.ano === ano || undefined} data-dica={`Ano ${x.ano}: ${euros(x.valor)}\nTaxa de ${numero(x.taxa, 2)} % (${x.premio ? `${numero(base, 2)} + ${numero(x.premio, 2)} de prémio` : "sem prémio"}), ${euros(x.juros)} de juros no ano`}>
                  <rect className="smt-alvo" x={(x.ano - 1) * w} y={0} width={w} height={B} />
                  <rect className="smt-capital" x={(x.ano - 1) * w + 1.5} y={y(capital)} width={w - 3} height={B - y(capital)} rx={2} />
                  <rect x={(x.ano - 1) * w + 1.5} y={y(x.valor)} width={w - 3} height={Math.max(1, y(capital) - y(x.valor) - 1.5)} rx={2} style={{ fillOpacity: 0.4 + (0.6 * x.premio) / 1.75 }} />
                  {(L > 440 || x.ano % 2 === 1) && <text x={(x.ano - 0.5) * w} y={B + 17} textAnchor="middle">{x.ano}</text>}
                </g>
              ))}
              <path d={linha} />
              <text x={0} y={A - 4}>Anos</text>
            </svg>
          </figure>
      )}
    </div>
  );
}
