"use client";

/**
 * Simulador de investimento: quanto vale no fim um montante inicial e entregas mensais, com juros
 * compostos, comissões, imposto e inflação; ou quanto é preciso pôr por mês para chegar a um valor.
 * As contas estão em lib/investimentoCalc.ts; os juros dos depósitos e das OT e a inflação de partida
 * vêm de dadosInvestimento() em lib/simuladores.ts.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { Seletor } from "@/components/Seletor";
import { numero } from "@/lib/formato";
import {
  anosParaDuplicar, mensalPara, simularInvestimento,
  type AnoInvestimento, type EntradaInvestimento, type QuandoImposto,
} from "@/lib/investimentoCalc";
import type { ReferenciaTaxa } from "@/lib/simuladores";
import { useAnimado } from "@/lib/useAnimado";

import { Info, Ler } from "../Info";
import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import type { Visual } from "@/lib/cartaoPartilha";

const euros = (v: number) => `${numero(Math.round(v), 0)} €`;
const taxaTxt = (v: number, casas = 2) => `${numero(v, casas)} %`;

type Objetivo = "valor" | "mensal";

export function SimuladorInvestimento({ depositos, ot, inflacao }: { depositos: ReferenciaTaxa | null; ot: ReferenciaTaxa | null; inflacao: ReferenciaTaxa | null }) {
  const inflacaoPartida = inflacao?.valor ?? 2;
  const [objetivo, setObjetivo] = useState<Objetivo>("valor");
  const [inicial, setInicial] = useState<number | null>(5000);
  const [mensal, setMensal] = useState<number | null>(200);
  const [meta, setMeta] = useState<number | null>(100000);
  const [metaHoje, setMetaHoje] = useState(true);
  const [aumento, setAumento] = useState<number | null>(0);
  const [anos, setAnos] = useState<number | null>(20);
  const [taxa, setTaxa] = useState<number | null>(5);
  const [comissao, setComissao] = useState<number | null>(0.2);
  const [imposto, setImposto] = useState<number | null>(28);
  const [quando, setQuando] = useState<QuandoImposto>("fim");
  const [inflacaoEsc, setInflacao] = useState<number | null>(inflacaoPartida);
  const [exemplo, setExemplo] = useState<string | null>(null);

  const exemplos = [
    depositos && { nome: "Depósito a prazo", taxa: depositos.valor, comissao: 0, quando: "anual" as const, nota: `juro médio dos novos depósitos a prazo, ${depositos.periodo} (Banco de Portugal)` },
    ot && { nome: "Obrigações do Tesouro", taxa: ot.valor, comissao: 0, quando: "anual" as const, nota: `juro das obrigações a 10 anos, ${ot.periodo} (Banco de Portugal)` },
    { nome: "Fundo ou ETF (exemplo)", taxa: 6, comissao: 0.2, quando: "fim" as const, nota: "um exemplo: 6 % ao ano antes de custos e 0,2 % de comissões; a rentabilidade das ações não é garantida e muda muito de ano para ano" },
  ].filter(Boolean) as { nome: string; taxa: number; comissao: number; quando: QuandoImposto; nota: string }[];
  const usar = (x: (typeof exemplos)[number]) => {
    setTaxa(x.taxa);
    setComissao(x.comissao);
    setQuando(x.quando);
    setImposto(28);
    setExemplo(x.nome);
  };
  const notaExemplo = exemplos.find((x) => x.nome === exemplo && x.taxa === taxa && x.comissao === comissao && x.quando === quando)?.nota;

  const base: EntradaInvestimento = {
    inicial: inicial ?? 0, mensal: mensal ?? 0, aumento: aumento ?? 0, anos: Math.min(60, anos ?? 0), taxa: taxa ?? 0,
    comissao: comissao ?? 0, imposto: imposto ?? 0, quando, inflacao: inflacaoEsc ?? 0,
  };
  const chave = JSON.stringify([base, objetivo, meta, metaHoje]);
  const { entrada, precisa } = useMemo(() => {
    if (objetivo === "mensal" && meta) {
      const m = mensalPara(base, meta, metaHoje);
      return { entrada: { ...base, mensal: m ?? 0 }, precisa: m };
    }
    return { entrada: base, precisa: null };
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  const r = useMemo(() => simularInvestimento(entrada), [JSON.stringify(entrada)]); // eslint-disable-line react-hooks/exhaustive-deps
  const valido = (anos ?? 0) > 0 && (objetivo === "mensal" ? (meta ?? 0) > 0 : (inicial ?? 0) + (mensal ?? 0) > 0);
  // Um número animado para cada pergunta: ao trocar de pergunta, o número não desliza de uma para a outra
  const animadoValor = useAnimado(valido && objetivo === "valor" ? r.final : 0);
  const animadoMensal = useAnimado(valido && objetivo === "mensal" ? precisa ?? 0 : 0);
  const grande = objetivo === "mensal" ? animadoMensal : animadoValor;
  const duplica = anosParaDuplicar(r.taxaLiquida);

  // A imagem para partilhar: o resultado em grande, o que o dinheiro rendeu e o mesmo dinheiro noutros sítios
  useImagemSimulador(() => {
    if (!valido || (objetivo === "mensal" && precisa === null)) return null;
    const ganhos = r.final - r.investido;
    const partes: Visual[] = [{
      tipo: "manchete",
      rotulo: objetivo === "mensal" ? `Para chegar a ${euros(meta ?? 0)}${metaHoje ? " de hoje" : ""} em ${anos} anos, é necessário investir por mês` : `Ao fim de ${anos} ${anos === 1 ? "ano" : "anos"}, o valor é`,
      valor: numero(Math.round(objetivo === "mensal" ? precisa ?? 0 : r.final), 0),
      sufixo: "€",
      frase: objetivo === "mensal" ? `No fim, ${euros(r.final)}, ou **${euros(r.real)}** em euros de hoje.` : `Em euros de hoje, com ${taxaTxt(inflacaoEsc ?? 0, 1)} de inflação por ano: **${euros(r.real)}**.`,
      lado: [
        { rotulo: "Montante investido", valor: euros(r.investido) },
        { rotulo: "Rentabilidade depois de custos e impostos, ao ano", valor: taxaTxt(r.taxaLiquida) },
      ],
    }];
    if (ganhos > 0) {
      partes.push({
        tipo: "fatias",
        titulo: "O que o dinheiro rendeu, antes de custos e impostos",
        partes: [
          { rotulo: "O que investi", valor: r.investido, cor: "#1764f2" },
          { rotulo: "Ganhos líquidos", valor: ganhos, cor: "#0e9384" },
          { rotulo: "Comissões", valor: r.comissoes, cor: "#f2a48e" },
          { rotulo: "Impostos", valor: r.impostos, cor: "#b23a26" },
        ].filter((f) => f.valor > 0.5).map((f, _i, todas) => {
          // Dentro da barra, a percentagem do total; o valor em euros fica na legenda
          const soma = todas.reduce((t, x) => t + x.valor, 0) || 1;
          return { ...f, texto: euros(f.valor), dentro: `${numero((f.valor / soma) * 100, 0)} %`, detalhe: `${numero((f.valor / soma) * 100, 1)} %` };
        }),
      });
    }
    if (comparacao.length > 1) {
      partes.push({
        tipo: "barras",
        coluna: "Comparação com outras aplicações: valor final, em euros de hoje",
        itens: comparacao.map((l) => ({ nome: l.nome, valor: l.r.real, texto: euros(l.r.real), cor: l.minha ? "#1764f2" : "#8fa6ea", realce: !!l.minha })),
      });
    }
    return { visual: { tipo: "compor", partes } };
  });

  // As mesmas entregas noutras aplicações (com o imposto de cada uma)
  const comparacao = useMemo(() => {
    const linhas = [
      { nome: "Na conta à ordem, sem juros", e: { ...entrada, taxa: 0, comissao: 0 } },
      ...(depositos ? [{ nome: `Depósito a prazo (${taxaTxt(depositos.valor)})`, e: { ...entrada, taxa: depositos.valor, comissao: 0, imposto: 28, quando: "anual" as const } }] : []),
      ...(ot ? [{ nome: `Obrigações do Tesouro (${taxaTxt(ot.valor)})`, e: { ...entrada, taxa: ot.valor, comissao: 0, imposto: 28, quando: "anual" as const } }] : []),
      { nome: "Esta simulação", e: entrada, minha: true },
    ];
    return linhas.map((l) => ({ ...l, r: simularInvestimento(l.e) }));
  }, [JSON.stringify(entrada)]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <section className="sim-painel" aria-labelledby="sim-inv-titulo">
        <header className="sim-painel-cabeca">
          <h2 id="sim-inv-titulo">Simulador de investimento</h2>
          <p>Juros compostos com entregas mensais, comissões, imposto sobre os ganhos e inflação.</p>
        </header>
        <div className="sim-campos">
          <Seletor
            legenda="Calcular"
            opcoes={[{ valor: "valor", rotulo: "Valor final" }, { valor: "mensal", rotulo: "Entrega mensal" }]}
            valor={objetivo}
            onMudar={(v) => setObjetivo(v as Objetivo)}
          />
          <div className="sim-campo">
            <span className="sim-rotulo" id="inv-exemplos">Exemplos</span>
            <div className="sim-atalhos" role="group" aria-labelledby="inv-exemplos">
              {exemplos.map((x) => (
                <button key={x.nome} type="button" aria-pressed={notaExemplo !== undefined && exemplo === x.nome} onClick={() => usar(x)}>{x.nome}</button>
              ))}
            </div>
            {notaExemplo && <p className="sim-ajuda">Rentabilidade: {notaExemplo}.</p>}
          </div>
          <div className="sim-linha">
            <CampoValor rotulo="Montante inicial" valor={inicial} onMudar={setInicial} unidade="€" casas={0} maximo={1e9} />
            {objetivo === "valor" ? (
              <CampoValor rotulo="Entrega por mês" valor={mensal} onMudar={setMensal} unidade="€" casas={0} maximo={1e7} />
            ) : (
              <CampoValor rotulo="Objetivo" valor={meta} onMudar={setMeta} unidade="€" casas={0} maximo={1e10} />
            )}
          </div>
          {objetivo === "mensal" && (
            <Seletor
              legenda="O valor está em"
              opcoes={[{ valor: "hoje", rotulo: "Em euros de hoje" }, { valor: "fim", rotulo: "Em euros do fim" }]}
              valor={metaHoje ? "hoje" : "fim"}
              onMudar={(v) => setMetaHoje(v === "hoje")}
              info="«Em euros de hoje»: o valor com o poder de compra atual (o cálculo inclui a inflação até ao fim do prazo). «Em euros do fim»: o montante nominal no fim do prazo, sem ajuste à inflação."
            />
          )}
          <div className="sim-linha">
            <CampoValor
              rotulo="Prazo"
              valor={anos}
              onMudar={setAnos}
              unidade="anos"
              casas={0}
              maximo={60}
            />
            <CampoValor
              rotulo="Aumento das entregas"
              valor={aumento}
              onMudar={setAumento}
              unidade="% ao ano"
              casas={1}
              maximo={50}
              info="Aumento das entregas mensais em cada ano (por exemplo, ao ritmo dos salários ou da inflação). Com 0, ficam iguais."
            />
          </div>
          <fieldset className="dia-grupo">
            <legend>Rentabilidade e custos</legend>
            <div className="sim-linha">
              <CampoValor
                rotulo="Rentabilidade"
                valor={taxa}
                onMudar={(v) => { setTaxa(v); }}
                unidade="% ao ano"
                casas={2}
                maximo={50}
                info="O juro ou a valorização por ano, antes das comissões e dos impostos (a TANB de um depósito, por exemplo). As rentabilidades passadas não garantem as futuras."
              />
              <CampoValor
                rotulo="Comissões"
                valor={comissao}
                onMudar={setComissao}
                unidade="% ao ano"
                casas={2}
                maximo={10}
                info="Comissões cobradas todos os anos sobre o valor investido: de gestão de um fundo (a TER de um ETF) ou de guarda de títulos. Num depósito, em geral, não há."
              />
            </div>
            <div className="sim-linha">
              <CampoValor
                rotulo="Imposto sobre os ganhos"
                valor={imposto}
                onMudar={setImposto}
                unidade="%"
                casas={1}
                maximo={100}
                info="Os juros e as mais-valias pagam 28 % de IRS (taxa liberatória ou especial; pode optar-se por englobar no IRS). Os PPR e os certificados de aforro têm regras próprias."
              />
              <CampoValor
                rotulo="Inflação"
                valor={inflacaoEsc}
                onMudar={setInflacao}
                unidade="% ao ano"
                casas={1}
                maximo={50}
                info={inflacao ? `O valor inicial é a inflação média dos últimos 12 meses publicada pelo INE (${inflacao.periodo}: ${numero(inflacao.valor, 1)} %). O objetivo do Banco Central Europeu é 2 % a médio prazo.` : "O objetivo do Banco Central Europeu é 2 % a médio prazo."}
              />
            </div>
            <Seletor
              legenda="O imposto paga-se"
              opcoes={[{ valor: "anual", rotulo: "Todos os anos" }, { valor: "fim", rotulo: "Só no fim" }]}
              valor={quando}
              onMudar={(v) => setQuando(v as QuandoImposto)}
              info="Os juros dos depósitos e os cupões das obrigações pagam imposto todos os anos, quando se recebem: o valor do imposto deixa de render. Nos fundos de acumulação e nas ações, o imposto só é pago na venda, no fim: até lá, esse valor continua a render."
            />
          </fieldset>
        </div>

        <div className="sim-resultado" aria-live="polite">
          <PartilharResultado />
          {!valido ? (
            <p className="sim-frase">Escreva os montantes e o prazo para ver o resultado.</p>
          ) : objetivo === "mensal" && precisa === null ? (
            <p className="sim-frase">Com estes valores, o objetivo não é atingido.</p>
          ) : (
            <>
              <p className="sim-frase">
                {objetivo === "mensal" ? <>Para chegar a <strong>{euros(meta ?? 0)}</strong>{metaHoje ? " de hoje" : ""} em {anos} anos, é necessário investir por mês</> : <>Ao fim de {anos} {anos === 1 ? "ano" : "anos"}, o valor é</>}
              </p>
              <p className="sim-grande">
                <span className="numero">{numero(Math.round(grande), 0)}</span>
                <span className="unidade">€</span>
              </p>
              <p className="sim-grande-nota">
                {objetivo === "mensal" ? <>No fim, {euros(r.final)}, ou {euros(r.real)} em euros de hoje.</> : <>Em euros de hoje, com {taxaTxt(inflacaoEsc ?? 0, 1)} de inflação por ano: <strong>{euros(r.real)}</strong>.</>}
              </p>
              <div className="sim-conta">
                <p className="sim-conta-linha"><span>Montante investido</span><span>{euros(r.investido)}</span></p>
                <p className="sim-conta-linha"><span>Ganhos antes de custos</span><span>+ {euros(r.bruto - r.investido + r.comissoes + (quando === "anual" ? r.impostos : 0))}</span></p>
                {r.comissoes > 0.5 && <p className="sim-conta-linha"><span>Comissões</span><span>− {euros(r.comissoes)}</span></p>}
                {r.impostos > 0.5 && <p className="sim-conta-linha"><span>Impostos</span><span>− {euros(r.impostos)}</span></p>}
                <p className="sim-conta-linha"><span>Valor no fim</span><span>{euros(r.final)}</span></p>
              </div>
              <p className="sim-grande-nota">
                Rentabilidade depois de custos e impostos: <strong>{taxaTxt(r.taxaLiquida)}</strong> ao ano
                {inflacaoEsc ? <>, ou {taxaTxt(((1 + r.taxaLiquida / 100) / (1 + (inflacaoEsc ?? 0) / 100) - 1) * 100)} acima da inflação</> : null}.
                {duplica && duplica < 200 ? <> A este ritmo, o dinheiro duplica em {numero(duplica, 1)} anos.</> : null}
                <Info sobre="a rentabilidade líquida">
                  A taxa anual constante que, com as mesmas entregas, daria o mesmo valor final: inclui as comissões e os impostos.
                  O tempo para duplicar é o de um montante aplicado de uma vez a essa taxa.
                </Info>
              </p>
            </>
          )}
        </div>
      </section>

      {valido && (objetivo === "valor" || precisa !== null) && r.anos.length > 1 && (
        <>
          <section className="sim-secao" aria-labelledby="inv-grafico">
            <h2 id="inv-grafico">Evolução do investimento<Info rotulo="Como se lê este gráfico"><Ler>A parte cinzenta é o montante investido e a azul são os ganhos. A linha a tracejado é o valor em euros de hoje, descontada a inflação.</Ler></Info></h2>
            <p className="sim-sub">Montante investido e ganhos em cada ano, depois das comissões. A linha é o valor em euros de hoje.</p>
            <GraficoCrescimento anos={r.anos} />
          </section>
          <section className="sim-secao" aria-labelledby="inv-comparar">
            <h2 id="inv-comparar">Comparação com outras aplicações<Info rotulo="Como se lê este gráfico"><Ler>Cada barra é uma aplicação e o comprimento é o valor final, em euros de hoje. O traço é o montante investido: se a barra não o atinge, a inflação foi superior ao rendimento.</Ler></Info></h2>
            <p className="sim-sub">
              Com as mesmas entregas e o mesmo prazo, o valor no fim em euros de hoje. Nos depósitos e nas obrigações, com o juro mais
              recente do Banco de Portugal durante todo o prazo e 28 % de imposto todos os anos. O traço é o que se investiu, também em
              euros de hoje (cada entrega com o poder de compra do mês em que foi feita).
            </p>
            <BarrasComparacao linhas={comparacao.map((l) => ({ nome: l.nome, valor: l.r.real, investido: l.r.investidoReal, minha: !!l.minha }))} />
          </section>
          <section className="sim-secao" aria-labelledby="inv-tabela">
            <h2 id="inv-tabela">Evolução anual</h2>
            <div className="sim-tabela-caixa inv-tabela-caixa" tabIndex={0} role="group" aria-label="Tabela (desliza na horizontal)">
              <table className="sim-tabela">
                <thead>
                  <tr>
                    <th scope="col">Ano</th>
                    <th scope="col">Investido</th>
                    <th scope="col">Juros</th>
                    <th scope="col" className="sim-so-largo">Comissões</th>
                    <th scope="col" className="sim-so-largo">Impostos</th>
                    <th scope="col">Valor</th>
                    <th scope="col">Em euros de hoje</th>
                  </tr>
                </thead>
                <tbody>
                  {r.anos.slice(1).map((a) => (
                    <tr key={a.ano}>
                      <th scope="row">{a.ano}</th>
                      <td>{euros(a.investido)}</td>
                      <td>{euros(a.juros)}</td>
                      <td className="sim-so-largo">{a.comissoes ? euros(a.comissoes) : "—"}</td>
                      <td className="sim-so-largo">{a.impostos ? euros(a.impostos) : "—"}</td>
                      <td>{euros(a.saldo)}</td>
                      <td>{euros(a.real)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {quando === "fim" && r.impostos > 0.5 && <p className="sim-ajuda">O imposto, {euros(r.impostos)}, paga-se no fim, ao resgatar; não está nos valores de cada ano.</p>}
          </section>
        </>
      )}
    </>
  );
}

/** Área do investido e dos ganhos, ano a ano, com a linha do valor real; passar o rato mostra o ano. */
function GraficoCrescimento({ anos }: { anos: AnoInvestimento[] }) {
  // O desenho tem a largura real da caixa (as letras ficam com o mesmo tamanho no telemóvel e no computador)
  const figura = useRef<HTMLElement>(null);
  const [L, setL] = useState(760);
  useEffect(() => {
    const el = figura.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setL(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const A = L < 520 ? 230 : 300;
  const m = { e: 60, d: 12, c: 12, b: 26 };
  const maximo = Math.max(...anos.map((a) => a.saldo), 1);
  // Marcas redondas: 1, 2, 2,5 ou 5 vezes uma potência de 10, umas 4 marcas até ao topo
  const bruto = maximo / 4;
  const p10 = Math.pow(10, Math.floor(Math.log10(bruto)));
  const passoY = [1, 2, 2.5, 5, 10].map((f) => f * p10).find((v) => v >= bruto) ?? 10 * p10;
  const topo = Math.ceil(maximo / passoY) * passoY;
  const n = anos.length - 1;
  const x = (i: number) => m.e + (i / Math.max(1, n)) * (L - m.e - m.d);
  const y = (v: number) => A - m.b - (v / topo) * (A - m.b - m.c);
  const area = (f: (a: AnoInvestimento) => number) => `M${x(0)},${y(0)} ${anos.map((a, i) => `L${x(i).toFixed(1)},${y(f(a)).toFixed(1)}`).join(" ")} L${x(n)},${y(0)} Z`;
  const linha = anos.map((a, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(a.real).toFixed(1)}`).join(" ");
  const marcas = Array.from({ length: Math.round(topo / passoY) + 1 }, (_, k) => passoY * k);
  const caixa = useRef<SVGSVGElement>(null);
  const [aqui, setAqui] = useState<number | null>(null);
  const mover = (ev: React.PointerEvent) => {
    const r = caixa.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((ev.clientX - r.left) / r.width) * L;
    setAqui(Math.max(0, Math.min(n, Math.round(((px - m.e) / (L - m.e - m.d)) * n))));
  };
  const curto = (v: number) => (v >= 1e6 ? `${numero(v / 1e6, v % 1e6 ? 1 : 0)} M€` : v >= 1e3 ? `${numero(v / 1e3, v % 1e3 ? 1 : 0)} mil €` : `${numero(v, 0)} €`);
  const sel = aqui !== null ? anos[aqui] : null;
  const passoAnos = n <= 12 ? 1 : n <= 30 ? 5 : 10;
  return (
    <figure className="inv-grafico" ref={figura}>
      <svg ref={caixa} viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Valor em cada ano: de ${euros(anos[0].saldo)} a ${euros(anos[n].saldo)} ao fim de ${anos[n].ano} anos, dos quais ${euros(anos[n].investido)} investidos.`} onPointerMove={mover} onPointerLeave={() => setAqui(null)}>
        {marcas.map((v) => (
          <g key={v}>
            <line className="inv-grelha" x1={m.e} x2={L - m.d} y1={y(v)} y2={y(v)} />
            <text className="inv-eixo" x={m.e - 8} y={y(v) + 4} textAnchor="end">{curto(v)}</text>
          </g>
        ))}
        {anos.map((a, i) => (i % passoAnos === 0 || i === n) && (
          <text key={a.ano} className="inv-eixo" x={x(i)} y={A - 8} textAnchor="middle">{a.ano}</text>
        ))}
        <path className="inv-area-ganhos" d={area((a) => a.saldo)} />
        <path className="inv-area-investido" d={area((a) => Math.min(a.investido, a.saldo))} />
        <path className="inv-linha-real" d={linha} />
        {sel && (
          <g>
            <line className="inv-cursor" x1={x(aqui!)} x2={x(aqui!)} y1={m.c} y2={A - m.b} />
            <circle className="inv-ponto" cx={x(aqui!)} cy={y(sel.saldo)} r={4.5} />
          </g>
        )}
      </svg>
      <figcaption className="inv-legenda">
        {sel ? (
          <>
            <strong>Ano {sel.ano}</strong>
            <span><i className="inv-chave-investido" />Investido {euros(sel.investido)}</span>
            <span><i className="inv-chave-ganhos" />Ganhos {euros(sel.saldo - sel.investido)}</span>
            <span><i className="inv-chave-real" />Em euros de hoje {euros(sel.real)}</span>
          </>
        ) : (
          <>
            <span><i className="inv-chave-investido" />Investido</span>
            <span><i className="inv-chave-ganhos" />Ganhos</span>
            <span><i className="inv-chave-real" />Valor em euros de hoje</span>
          </>
        )}
      </figcaption>
    </figure>
  );
}

function BarrasComparacao({ linhas }: { linhas: { nome: string; valor: number; investido: number; minha: boolean }[] }) {
  const maximo = Math.max(...linhas.map((l) => Math.max(l.valor, l.investido)), 1);
  return (
    <div className="inv-barras">
      {linhas.map((l) => (
        <div key={l.nome} className="inv-barra" data-minha={l.minha ? "" : undefined}>
          <span className="inv-barra-nome">{l.nome}</span>
          <span className="inv-barra-trilho" aria-hidden="true">
            <span style={{ width: `${(l.valor / maximo) * 100}%` }} />
            <b style={{ left: `${(l.investido / maximo) * 100}%` }} />
          </span>
          <span className="inv-barra-valor">
            {euros(l.valor)}
            <small>{l.valor >= l.investido ? "acima da inflação" : "abaixo da inflação"}</small>
          </span>
        </div>
      ))}
      <p className="sim-ajuda"><span className="inv-traco" aria-hidden="true" /> o que se investiu, em euros de hoje. Abaixo dele, a inflação é superior ao rendimento.</p>
    </div>
  );
}
