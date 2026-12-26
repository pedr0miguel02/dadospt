"use client";

/** Comprar ou arrendar: ao fim de quantos anos quem compra fica com mais dinheiro do que quem arrenda. */
import { useMemo, useState } from "react";

import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { numero } from "@/lib/formato";
import { comprarOuArrendar } from "@/lib/compraRendaCalc";
import { calcularCompra, type Jovem } from "@/lib/imtCalc";
import type { TaxasIMT, TaxasSelo } from "@/lib/taxasLegaisTipos";
import { useAnimado } from "@/lib/useAnimado";

import { Seletor } from "../Seletor";
import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import { ComoLer } from "@/components/Info";

const euros = (v: number) => `${numero(v, 0)}\u202f€`;
const HORIZONTE = 40;

function Deslizador({ id, rotulo, valor, onMudar, min, max, passo = 1, texto, ajuda }: { id: string; rotulo: string; valor: number; onMudar: (v: number) => void; min: number; max: number; passo?: number; texto: string; ajuda?: React.ReactNode }) {
  return (
    <div className="sim-campo">
      <label className="sim-rotulo" htmlFor={id}>{rotulo}: <strong>{texto}</strong></label>
      <input id={id} type="range" className="sim-deslizar" min={min} max={max} step={passo} value={valor} onChange={(e) => onMudar(Number(e.target.value))} aria-valuetext={texto} style={{ "--p": `${((valor - min) / (max - min)) * 100}%` } as React.CSSProperties} />
      {ajuda && <p className="sim-ajuda">{ajuda}</p>}
    </div>
  );
}

export function SimuladorCompraRenda({ taxaMedia, mesTaxa, imt, selo, precos, coeficiente }: {
  taxaMedia: number; mesTaxa: string; imt: TaxasIMT; selo: TaxasSelo;
  /** O preço mediano das casas vendidas, no início da série com o método atual e agora. */
  precos: { de: string; ate: string; valorDe: number; valorAte: number } | null;
  coeficiente: { ano: number; subida: number } | null;
}) {
  const [preco, setPreco] = useState<number | null>(200_000);
  const [renda, setRenda] = useState<number | null>(900);
  const [entrada, setEntrada] = useState(10);
  const [prazo, setPrazo] = useState(35);
  const [taxa, setTaxa] = useState<number | null>(Math.round(taxaMedia * 100) / 100);
  const [custos, setCustos] = useState<number | null>(1200);
  const [jovem, setJovem] = useState<Jovem>("nao");
  const [casaSobe, setCasaSobe] = useState(2);
  const [rendaSobe, setRendaSobe] = useState(2);
  const [poupanca, setPoupanca] = useState(2);
  const [ano, setAno] = useState(15);

  const p = preco ?? 0, valido = p >= 10_000 && (renda ?? 0) > 0;
  const r = useMemo(() => {
    const credito = p * (1 - entrada / 100);
    const compra = calcularCompra({ valor: p, tipo: "hpp", regioes: false, jovem, naoResidente: false, credito, prazoAnos: prazo }, imt, selo);
    return { impostos: compra.total, ...comprarOuArrendar({ preco: p, renda: renda ?? 0, entrada, taxa: taxa ?? 0, prazo, impostos: compra.total, custos: custos ?? 0, casaSobe, rendaSobe, poupanca }, HORIZONTE) };
  }, [p, renda, entrada, prazo, taxa, custos, jovem, casaSobe, rendaSobe, poupanca, imt, selo]);
  const a = r.anos[ano], dif = a.comprar - a.arrendar;
  const animado = useAnimado(valido ? Math.abs(dif) : 0);
  const linhas = useMemo(() => [
    { nome: "Quem compra", valores: r.anos.map((x) => x.comprar), cor: "var(--azulejo)" },
    { nome: "Quem arrenda", valores: r.anos.map((x) => x.arrendar), cor: "var(--brasa, #d95f3b)" },
  ], [r]);
  const capitalMes = r.prestacao - r.jurosPrimeiroMes, custosMes = (custos ?? 0) / 12, maxMes = Math.max(r.prestacao + custosMes, renda ?? 0, 1);
  const barra = [
    { nome: "Juros", v: r.jurosPrimeiroMes, c: "juros" }, { nome: "IMI, condomínio, seguros e obras", v: custosMes, c: "custos" }, { nome: "Capital, que fica seu", v: capitalMes, c: "capital" },
  ];

  useImagemSimulador(() => (valido ? { visual: { tipo: "compor", partes: [
    { tipo: "manchete", rotulo: `Casa de ${euros(p)} ou renda de ${euros(renda ?? 0)}: ao fim de ${ano} anos`, valor: numero(Math.abs(dif), 0), sufixo: "€", frase: `**${dif >= 0 ? "Quem compra" : "Quem arrenda"}** tem um património maior, com os preços das casas a subir ${numero(casaSobe, 1)} % por ano, as rendas ${numero(rendaSobe, 1)} % e a poupança a render ${numero(poupanca, 1)} %.` },
    { tipo: "linha", unidade: "€", grafico: "linhas", zero: true, series: [
      { nome: "Compra", cor: "#1764f2", pontos: r.anos.map((x) => [x.ano, x.comprar] as [number, number]) }, { nome: "Arrenda", cor: "#d95f3b", pontos: r.anos.map((x) => [x.ano, x.arrendar] as [number, number]) }] },
  ] } as never } : null));

  return (
    <div className="sim-painel">
      <div className="sim-painel-cabeca"><h2>A casa e a renda</h2><p>Os dois cenários começam com o mesmo montante. Em cada ano, a diferença de custos é aplicada em poupança por quem gasta menos com a habitação.</p></div>
      <div className="sim-campos">
        <CampoValor rotulo="Preço da casa" valor={preco} onMudar={setPreco} unidade="€" casas={0} maximo={10_000_000} />
        <CampoValor rotulo="Renda de uma casa equivalente" valor={renda} onMudar={setRenda} unidade="€ por mês" casas={0} maximo={50_000} />
        <Deslizador id="cra-entrada" rotulo="Entrada" valor={entrada} onMudar={setEntrada} min={0} max={100} passo={5} texto={`${entrada} %, ${euros((p * entrada) / 100)}`} />
        <Deslizador id="cra-prazo" rotulo="Prazo do crédito" valor={prazo} onMudar={setPrazo} min={5} max={40} texto={`${prazo} anos`} />
        <CampoValor rotulo="Taxa de juro do crédito" valor={taxa} onMudar={setTaxa} unidade="%" casas={2} maximo={20} info={`A taxa média dos novos créditos à habitação foi de ${numero(taxaMedia, 2)} % em ${mesTaxa} (Banco de Portugal).`} />
        <CampoValor rotulo="IMI, condomínio, seguros e obras" valor={custos} onMudar={setCustos} unidade="€ por ano" casas={0} maximo={100_000} info="Custos pagos apenas pelo proprietário. Aumentam todos os anos ao ritmo da renda." />
        <div className="sim-campo"><Seletor legenda="IMT Jovem" opcoes={[{ valor: "nao", rotulo: "Não" }, { valor: "metade", rotulo: "Um dos dois" }, { valor: "todos", rotulo: "Sim" }]} valor={jovem} onMudar={(v) => setJovem(v as Jovem)} /></div>
      </div>
      <div className="sim-resultado" aria-live="polite">
        <PartilharResultado />
        {valido ? (<>
          <div>
            <p className="sim-rotulo">Ao fim de {ano} {ano === 1 ? "ano" : "anos"}, {dif >= 0 ? "quem compra" : "quem arrenda"} tem a mais</p>
            <p className="sim-grande"><span className="numero">{numero(animado, 0)}</span><span className="unidade">€</span></p>
            <p className="sim-grande-nota">
              {r.cruza === null ? `Com estas hipóteses, arrendar resulta num património maior durante os ${HORIZONTE} anos.` : r.cruza <= 1 ? "Com estas hipóteses, comprar é mais vantajoso desde o primeiro ano." : `Comprar passa a ser mais vantajoso a partir do ${r.cruza}.º ano.`}
            </p>
          </div>
          <div className="cra-mes">
            <h3>Custos do primeiro mês<ComoLer>O comprimento da barra é o valor pago. A parte azul é a amortização da dívida, que aumenta o património.</ComoLer></h3>
            <p><span>Quem compra</span><b>{euros(r.prestacao + custosMes)}</b></p>
            <div className="cra-barra">{barra.map((b) => <i key={b.c} data-c={b.c} style={{ width: `${(b.v / maxMes) * 100}%` }} data-dica={`${b.nome}: ${euros(b.v)}`} />)}</div>
            <p><span>Quem arrenda</span><b>{euros(renda ?? 0)}</b></p>
            <div className="cra-barra"><i data-c="renda" style={{ width: `${((renda ?? 0) / maxMes) * 100}%` }} data-dica={`Renda: ${euros(renda ?? 0)}`} /></div>
            <ul>{barra.map((b) => <li key={b.c}><i data-c={b.c} />{b.nome} <b>{euros(b.v)}</b></li>)}</ul>
          </div>
          <p className="sim-frase">A compra exige <strong>{euros(r.inicial)}</strong> no início: {euros(r.inicial - r.impostos)} de entrada e {euros(r.impostos)} de impostos.</p>
        </>) : <p className="sim-frase">Escreva o preço da casa e a renda.</p>}
      </div>
      <fieldset className="cra-hipoteses smt-largo">
        <legend>Hipóteses anuais</legend>
        <Deslizador id="cra-casa" rotulo="Subida do preço das casas" valor={casaSobe} onMudar={setCasaSobe} min={-3} max={10} passo={0.5} texto={`${numero(casaSobe, 1)} %`}
          ajuda={precos ? `O preço mediano das casas vendidas passou de ${euros(precos.valorDe)} por m² no ${precos.de} para ${euros(precos.valorAte)} no ${precos.ate} (INE).` : undefined} />
        <Deslizador id="cra-renda" rotulo="A renda e os custos sobem" valor={rendaSobe} onMudar={setRendaSobe} min={0} max={8} passo={0.5} texto={`${numero(rendaSobe, 1)} %`}
          ajuda={coeficiente ? `Em ${coeficiente.ano}, as rendas em vigor podem subir ${numero(coeficiente.subida, 2)} %.` : undefined} />
        <Deslizador id="cra-poup" rotulo="Rendimento da poupança, depois de impostos" valor={poupanca} onMudar={setPoupanca} min={0} max={8} passo={0.5} texto={`${numero(poupanca, 1)} %`} />
      </fieldset>
      {valido && (
        <figure className="cra-grafico smt-largo">
          <figcaption>Património em cada cenário ao longo dos anos. Na compra, é o valor da casa menos a dívida. Escolha um ano para ver os valores.<ComoLer>A linha mais alta corresponde ao cenário com maior património nesse ano. No ponto em que se cruzam, os dois cenários são equivalentes.</ComoLer></figcaption>
          <LinhaAnos anos={r.anos.map((x) => String(x.ano))} linhas={linhas} formatar={(v) => (Math.abs(v) >= 1000 ? `${numero(v / 1000, 0)} mil €` : euros(v))} altura={290} ano={ano} aoEscolher={setAno} area={false}
            rotulo={`Quem compra tem ${euros(a.comprar)} e quem arrenda ${euros(a.arrendar)} ao fim de ${ano} anos`} />
          <dl className="cra-contas">
            <div><dt>Valor da casa</dt><dd>{euros(a.casa)}</dd></div>
            <div><dt>Dívida ao banco</dt><dd>{euros(a.divida)}</dd></div>
            <div><dt>Renda por mês nesse ano</dt><dd>{euros(a.renda)}</dd></div>
            <div><dt>Poupança de quem arrenda</dt><dd>{euros(a.arrendar)}</dd></div>
          </dl>
        </figure>
      )}
    </div>
  );
}
