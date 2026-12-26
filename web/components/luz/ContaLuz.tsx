"use client";

/**
 * A conta da luz: o consumo de cada um, a fatura linha a linha e todas as ofertas do simulador da ERSE, da mais barata para a mais cara.
 * O cálculo é o do simulador (lib/luzCalc.ts).
 */
import { useDeferredValue, useEffect, useMemo, useState } from "react";

import { ComoLer, Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { PartilharResultado, useImagemSimulador } from "@/components/simuladores/PartilharResultado";
import { TituloSeccao } from "@/components/TituloSeccao";
import { numero } from "@/lib/formato";
import { conta, FILTROS, ordenar, precos, repartir, type Conta, type Contagem, type Filtros, type Linha, type Oferta, type Perfil, type Quadro } from "@/lib/luzCalc";
import { dataLonga } from "@/lib/periodos";
import { useAnimado } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

import { Contador } from "./Contador";
import { Horas } from "./Horas";

const eur = (v: number, c = 2) => `${numero(v, c)}\u00a0€`;
const mais = (v: number, c = 2) => `${v > 0 ? "+" : ""}${eur(v, c)}`;
const kva = (v: number) => `${numero(v, Number.isInteger(v) ? 0 : v === 1.15 || v === 3.45 || v === 5.75 || v === 10.35 || v === 17.25 ? 2 : 1)}\u00a0kVA`;
/** Os três consumidores típicos da ERSE: kWh por ano, potência e parte no vazio (40 % em todos). */
const TIPICOS = [{ nome: "Casal sem filhos", ano: 1900, pot: 2 }, { nome: "Casal com dois filhos", ano: 5000, pot: 5 }, { nome: "Casal com quatro filhos", ano: 10900, pot: 7 }];
const MAX = 1200;
const REGULADA = "TUR";
interface Casas { [codigo: string]: { nome: string; tel?: string } }
const chave = (o: Oferta) => `${o.c} ${o.id}`;

function Deslizador({ id, rotulo, texto, valor, min, max, passo = 1, onMudar, marca, info }: { id: string; rotulo: string; texto: string; valor: number; min: number; max: number; passo?: number; onMudar: (v: number) => void; marca?: { em: number; nome: string }; info?: React.ReactNode }) {
  const p = ((valor - min) / (max - min)) * 100;
  return (
    <div className="sim-campo luz-desliza" data-sem-imagem="">
      <span className="sim-rotulo-linha"><label className="sim-rotulo" htmlFor={id}>{rotulo}</label>{info && <Info sobre={rotulo.toLowerCase()}>{info}</Info>}<output htmlFor={id}>{texto}</output></span>
      <input id={id} type="range" className="sim-deslizar" min={min} max={max} step={passo} value={valor} onChange={(e) => onMudar(Number(e.target.value))} aria-valuetext={texto} style={{ "--p": `${p}%` } as React.CSSProperties} />
      {marca && <span className="luz-marca" aria-hidden="true" style={{ left: `calc(${((marca.em - min) / (max - min)) * 100}% + ${9 - ((marca.em - min) / (max - min)) * 18}px)` }}>{marca.nome}</span>}
    </div>
  );
}

/** As três partes de uma conta, em proporção. */
function Partes({ c, maximo, altura = 30 }: { c: Conta; maximo: number; altura?: number }) {
  const l = [["redes", "Redes", c.redes], ["energia", "Energia e venda", c.energia + c.servicos - c.descontos], ["impostos", "Impostos e taxas", c.impostos]] as const, soma = c.total;
  return <span className="luz-partes" style={{ height: altura }}>{l.map(([k, n, v]) => <i key={k} data-parte={k} style={{ width: `${Math.max(0, v / maximo) * 100}%` }} data-dica={`${n}: ${eur(v)} por ano\n${numero((v / soma) * 100, 0)}\u00a0% da fatura`} />)}</span>;
}

/** O ponto em que a bi-horária passa a compensar: a conta das duas com cada parte do consumo no vazio. */
function Compensa({ p, q, vazio, preco }: { p: Perfil; q: Quadro; vazio: number; preco: { fixo: number; simples: number[]; bi: number[] } }) {
  const [caixa, L] = useLargura<HTMLDivElement>(620), [visto, chegou] = useVisto<HTMLDivElement>(0.3);
  const soma = p.kwh.reduce((a, b) => a + b, 0), A = 260, m = { e: 54, d: 14, c: 26, b: 40 };
  const de = (x: number) => conta(preco.fixo, preco.bi, { ...p, contagem: 2, kwh: repartir(soma, 2, x, 0) }, q).total;
  const simples = conta(preco.fixo, preco.simples, { ...p, contagem: 1, kwh: [soma] }, q).total;
  // As duas são retas: basta o preço de cada uma para saber onde se cruzam
  const corte = ((preco.bi[0] - preco.simples[0]) / (preco.bi[0] - preco.bi[1])) * 100;
  const topo = de(0) * 1.02, base = de(100) * 0.97, X = (x: number) => m.e + ((L - m.e - m.d) * x) / 100, Y = (v: number) => m.c + ((A - m.c - m.b) * (topo - v)) / (topo - base);
  const aqui = de(vazio), dif = simples - aqui;
  // Os eixos em euros por mês, em números redondos
  const passo = [1, 2, 5, 10, 20, 50, 100, 200].find((x) => (topo - base) / 12 / x <= 4.5) ?? 500, passos = [0, 25, 50, 75, 100];
  const ys = Array.from({ length: 8 }, (_, k) => (Math.ceil(base / 12 / passo) + k) * passo * 12).filter((v) => v < topo - (topo - base) * 0.04);
  return (
    <div ref={visto} className="luz-compensa">
      <div ref={caixa}>
        <svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} role="img" aria-label={`A partir de ${numero(corte, 0)} % do consumo no vazio, a bi-horária fica mais barata`} data-chegou={chegou ? "" : undefined}>
          {ys.map((v) => <g key={v}><line x1={m.e} x2={L - m.d} y1={Y(v)} y2={Y(v)} className="luz-grelha" /><text x={m.e - 8} y={Y(v) + 4} textAnchor="end" className="luz-eixo">{numero(v / 12, 0)}{"\u00a0"}€</text></g>)}
          {passos.map((x) => <text key={x} x={X(x)} y={A - 16} textAnchor={x === 0 ? "start" : x === 100 ? "end" : "middle"} className="luz-eixo">{x}{"\u00a0"}%</text>)}
          <rect x={X(corte)} y={m.c} width={X(100) - X(corte)} height={A - m.c - m.b} className="luz-ganha" />
          <line x1={X(0)} x2={X(100)} y1={Y(simples)} y2={Y(simples)} className="luz-reta" data-t="simples" pathLength={1} />
          <line x1={X(0)} x2={X(100)} y1={Y(de(0))} y2={Y(de(100))} className="luz-reta" data-t="bi" pathLength={1} />
          <line x1={X(corte)} x2={X(corte)} y1={m.c} y2={A - m.b} className="luz-corte" />
          <text x={X(corte) + 8} y={m.c + 15} className="luz-rotulo-corte">{numero(corte, 0)}{"\u00a0"}%</text>
          <text x={X(0) + 6} y={Y(simples) + 18} className="luz-nome-reta" data-t="simples">Simples</text>
          <text x={X(72)} y={Y(de(72)) - 10} className="luz-nome-reta" data-t="bi">Bi‑horária</text>
          <circle cx={X(vazio)} cy={Y(aqui)} r={7} className="luz-ponto" data-dica={`Com ${vazio}\u00a0% no vazio\nBi‑horária: ${eur(aqui / 12)} por mês\nSimples: ${eur(simples / 12)} por mês`} />
        </svg>
      </div>
      <p className="luz-frase">Com {vazio}{"\u00a0"}% do consumo no vazio, a bi‑horária fica <b>{eur(Math.abs(dif))} por ano {dif >= 0 ? "mais barata" : "mais cara"}</b> do que a simples.</p>
    </div>
  );
}

export function ContaLuz({ potencias, quadro, seguinte, inicial, lojas, atualizado }: {
  potencias: number[]; quadro: Quadro; seguinte: (Quadro & { desde: string }) | null;
  /** As primeiras ofertas com o consumo de partida, já feitas no servidor. */ inicial: Oferta[]; lojas: Casas; atualizado: string;
}) {
  const [ano, setAno] = useState(TIPICOS[0].ano), [pot, setPot] = useState(TIPICOS[0].pot), [contagem, setContagem] = useState<Contagem>(1);
  const [vazio, setVazio] = useState(40), [ponta, setPonta] = useState(20), [numerosa, setNumerosa] = useState(false), [social, setSocial] = useState(false);
  const [f, setF] = useState<Filtros>(FILTROS), [todas, setTodas] = useState<Oferta[] | null>(null), [erro, setErro] = useState(false), [quantas, setQuantas] = useState(10);
  const [escolhida, setEscolhida] = useState(`${REGULADA} ${REGULADA}`), [aberta, setAberta] = useState<string | null>(null);
  useEffect(() => {
    fetch("/dados/luz.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((j: { ofertas: Oferta[] }) => setTodas(j.ofertas)).catch(() => setErro(true));
  }, []);

  const mes = ano / 12, podeSocial = pot <= 5;
  const p: Perfil = useMemo(() => ({ pot, contagem, kwh: repartir(ano, contagem, vazio, ponta), numerosa, social: social && podeSocial }), [pot, contagem, ano, vazio, ponta, numerosa, social, podeSocial]);
  const ofertas = todas ?? inicial, pLento = useDeferredValue(p);
  const lista = useMemo(() => ordenar(ofertas, pLento, quadro, f), [ofertas, pLento, quadro, f]);
  const regulada = useMemo(() => ofertas.find((o) => o.c === REGULADA)!, [ofertas]);
  const daOferta = (o: Oferta): Linha | null => { const pr = precos(o, p.pot, p.contagem); return pr && { o, conta: conta(pr[0], pr[1], p, quadro, o), valor: 0 }; };
  const reg = daOferta(regulada)!, atual = (escolhida === chave(regulada) ? null : (() => { const o = ofertas.find((x) => chave(x) === escolhida); return o ? daOferta(o) : null; })()) ?? reg;
  const c = atual.conta, pr = precos(atual.o, p.pot, p.contagem)!, nomeLoja = (x: Oferta) => lojas[x.c]?.nome ?? x.c;
  const melhor = lista[0], valorReg = f.novos ? reg.conta.total : reg.conta.depois, ganho = melhor ? valorReg - melhor.valor : 0;
  const totalMes = useAnimado(c.total / 12);
  const nomesPer = contagem === 1 ? ["Energia"] : contagem === 2 ? ["Energia fora de vazio", "Energia no vazio"] : ["Energia na ponta", "Energia nas cheias", "Energia no vazio"];
  const linhas: [string, string, number][] = [
    ["Potência contratada", `365 dias × ${numero(pr[0] - (p.social ? quadro.social.fixo[p.pot] : 0), 4)}\u00a0€`, c.fixo],
    ...p.kwh.map((k, i): [string, string, number] => { const d = p.social ? quadro.social.energia[contagem === 1 ? 0 : contagem === 2 ? 1 + i : 3 + i] : 0; return [nomesPer[i], `${numero(k, 0)} kWh × ${numero(pr[1][i] - d, 4)}\u00a0€`, k * (pr[1][i] - d)]; }),
    ["Contribuição para o audiovisual", "12 meses, para a televisão e a rádio públicas", c.cav],
    ...(c.iec ? [["Imposto especial de consumo", `${numero(ano, 0)} kWh × 0,001\u00a0€`, c.iec] as [string, string, number]] : []),
    ["IVA", "6\u00a0% numa parte, 23\u00a0% no resto", c.iva],
    ...(c.servicos ? [["Serviços obrigatórios", "assistência ou outros, com IVA", c.servicos] as [string, string, number]] : []),
    ...(c.descontos ? [["Descontos", c.depois - c.total > 0.005 ? "parte é só no primeiro ano" : "para todos os clientes", -c.descontos] as [string, string, number]] : []),
  ];

  // As barras da lista medem a diferença para o mercado regulado
  const visiveis = lista.slice(0, quantas), difs = lista.map((x) => x.valor - valorReg), lo = Math.min(0, ...difs), hi = Math.max(1, ...difs.slice(0, Math.max(quantas, 10))), vao = hi - lo || 1;
  const zero = (-lo / vao) * 100;
  const nova = seguinte && conta(seguinte.regulada.fixo[pot], energiaRegulada(seguinte, pot, contagem), p, seguinte);
  const maxAno = Math.max(reg.conta.total, nova?.total ?? 0);
  const mudar = (k: keyof Filtros) => { setF((x) => ({ ...x, [k]: !x[k] })); setQuantas(10); };

  useImagemSimulador(() => ({ visual: { tipo: "compor", partes: [
    { tipo: "manchete", rotulo: `${numero(mes, 0)} kWh por mês e ${kva(potencias[pot])}: ${nomeLoja(atual.o)}`, valor: numero(c.total / 12, 2), sufixo: "€ por mês", frase: `Redes: **${eur(c.redes / 12)}**. Energia e venda: **${eur((c.energia + c.servicos - c.descontos) / 12)}**. Impostos e taxas: **${eur(c.impostos / 12)}**.` },
    { tipo: "barras", coluna: "Custo mensal estimado", itens: visiveis.slice(0, 8).map((x) => ({ nome: nomeLoja(x.o), valor: x.valor / 12, texto: eur(x.valor / 12), realce: x.o.c === REGULADA })) },
  ] } }));

  return (
    <>
      <section className="luz-palco" aria-label="A sua conta da luz">
        <div className="luz-lado">
          <Contador kwh={mes} potencia={kva(potencias[pot])} contagem={contagem === 1 ? "Tarifa simples" : contagem === 2 ? "Bi‑horária" : "Tri‑horária"} />
          <div className="sim-campos luz-campos">
            <div className="luz-tipicos" role="group" aria-label="Consumos típicos, segundo a ERSE">
              <span className="sim-rotulo">Consumos típicos, segundo a ERSE</span>
              <div className="sim-atalhos">{TIPICOS.map((t) => <button key={t.nome} type="button" aria-pressed={ano === t.ano && pot === t.pot} onClick={() => { setAno(t.ano); setPot(t.pot); }}>{t.nome}</button>)}</div>
            </div>
            <Deslizador id="luz-mes" rotulo="Consumo por mês" texto={`${numero(mes, 0)}\u00a0kWh`} valor={Math.min(MAX, Math.round(mes))} min={10} max={MAX} passo={5} onMudar={(v) => setAno(v * 12)}
              marca={podeSocial ? { em: numerosa ? 300 : 200, nome: `IVA a 6 % até este valor` } : undefined}
              info="Está na fatura, em quilowatts‑hora (kWh). Se a fatura for de dois meses, divida por dois. O cálculo distribui o consumo de forma igual pelos meses do ano." />
            <Deslizador id="luz-pot" rotulo="Potência contratada" texto={kva(potencias[pot])} valor={pot} min={0} max={potencias.length - 1} onMudar={setPot}
              info="Está na primeira página da fatura, em kVA. É a potência máxima que pode ser usada ao mesmo tempo sem o quadro desligar. Até 6,9 kVA, uma parte da fatura tem IVA a 6 %." />
            <Seletor legenda="Contagem" opcoes={[{ valor: "1", rotulo: "Simples" }, { valor: "2", rotulo: "Bi‑horária", curto: "Bi" }, { valor: "3", rotulo: "Tri‑horária", curto: "Tri" }]} valor={String(contagem)} onMudar={(v) => setContagem(Number(v) as Contagem)} info="Na tarifa simples, o preço é igual a todas as horas. Na bi‑horária, a energia é mais barata durante a noite (horas de vazio). Na tri‑horária existem ainda as horas de ponta, as mais caras." />
            {contagem > 1 && <Deslizador id="luz-vazio" rotulo="Percentagem de consumo no vazio" texto={`${vazio}\u00a0%`} valor={vazio} min={0} max={100} passo={1} onMudar={setVazio} info="O valor inicial é 40 %, usado pela ERSE nos consumidores típicos. O valor certo está na fatura, que separa os kWh de cada período." />}
            {contagem === 3 && <Deslizador id="luz-ponta" rotulo="Percentagem de consumo na ponta" texto={`${Math.min(ponta, 100 - vazio)}\u00a0%`} valor={Math.min(ponta, 100 - vazio)} min={0} max={Math.max(1, 100 - vazio)} onMudar={setPonta} info="O valor inicial de 20 % é apenas indicativo. O valor certo está na fatura." />}
            <label className="sim-caixa"><input type="checkbox" checked={numerosa} onChange={(e) => setNumerosa(e.target.checked)} /><span>Família de cinco ou mais pessoas<Info sobre="as famílias numerosas">Até 6,9 kVA, pagam IVA a 6 % nos primeiros 300 kWh de cada 30 dias, em vez de 200. É preciso pedir ao comercializador (Lei n.º 19/2022).</Info></span></label>
            <label className="sim-caixa" data-desligada={podeSocial ? undefined : ""}><input type="checkbox" checked={social && podeSocial} disabled={!podeSocial} onChange={(e) => setSocial(e.target.checked)} /><span>Tem tarifa social<Info sobre="a tarifa social">É um desconto igual em todos os comercializadores, até 6,9 kVA, para quem recebe prestações como o complemento solidário para idosos, o rendimento social de inserção, a prestação de desemprego, o abono de família ou a pensão social, ou tem rendimentos baixos. É atribuído automaticamente. O cálculo usa também a contribuição para o audiovisual de 1 € por mês, aplicável a parte destas famílias, como faz o simulador da ERSE.</Info></span></label>
          </div>
        </div>
        <div className="sim-resultado luz-fatura" aria-live="polite">
          <PartilharResultado />
          <div>
            <p className="sim-rotulo luz-de">{nomeLoja(atual.o)}{atual.o.c !== REGULADA && <small>{atual.o.n}</small>}</p>
            <p className="sim-grande"><span className="numero">{numero(totalMes, 2)}</span><span className="unidade">€ por mês</span></p>
            <p className="sim-grande-nota">{eur(c.total)} por ano, com todos os impostos{c.depois - c.total > 0.5 ? `. A partir do segundo ano, sem os descontos de novo cliente, ${eur(c.depois)}` : ""}.</p>
          </div>
          <div className="luz-vai">
            <Partes c={c} maximo={c.total} altura={38} />
            <ul>{([["redes", "Redes", c.redes], ["energia", "Energia e venda", c.energia + c.servicos - c.descontos], ["impostos", "Impostos e taxas", c.impostos]] as const).map(([k, n, v]) => <li key={k}><i data-parte={k} />{n}<b>{numero((v / c.total) * 100, 0)}{"\u00a0"}%</b></li>)}</ul>
            <span className="luz-vai-ler"><ComoLer>A barra completa é o valor da fatura. «Redes» é a tarifa de acesso, fixada pela ERSE e igual em todos os comercializadores, que paga as redes e os custos de interesse geral. «Energia e venda» é o valor cobrado pelo comercializador. O restante são impostos e taxas.</ComoLer></span>
          </div>
          <div className="luz-linhas">{linhas.map(([n, d, v]) => <div key={n} className="sim-conta-linha"><span>{n}<small>{d}</small></span><span>{eur(v)}</span></div>)}<div className="sim-conta-linha luz-total"><span>Total do ano</span><span>{eur(c.total)}</span></div></div>
          {escolhida !== chave(regulada) && <button type="button" className="luz-voltar" data-sem-imagem="" onClick={() => setEscolhida(chave(regulada))}>Voltar ao mercado regulado</button>}
        </div>
      </section>

      <section className="luz-seccao" aria-labelledby="luz-ofertas">
        <TituloSeccao id="luz-ofertas" base="luz-titulo" fonte={`ERSE, simulador de preços de energia, ofertas de ${dataLonga(atualizado)}`}>
          Ofertas para o consumo indicado
          <Info sobre="as ofertas"><Ler>Cada barra é a diferença para o mercado regulado, que é a linha ao meio. Para a esquerda, a oferta é mais barata; para a direita, mais cara. O valor à direita é o custo médio mensal, com impostos e taxas.</Ler>São as que cada comercializador comunica à ERSE para Portugal continental, sem as que se destinam só a empresas. A ordem depende apenas do preço. O preço de uma oferta indexada muda todos os meses com o mercado; o cálculo usa o preço que a ERSE espera para os próximos três meses.</Info>
        </TituloSeccao>
        <p className="luz-frase luz-manchete">{melhor && melhor.o.c !== REGULADA && ganho > 0.5
          ? <>Com este consumo, a oferta mais barata que {f.condicoes ? "há" : "qualquer pessoa pode contratar"} custa <b><Rolo texto={numero(melhor.valor / 12, 2)} />{"\u00a0"}€ por mês</b>{f.novos && melhor.conta.depois - melhor.conta.total > 0.5 ? " no primeiro ano" : ""}, menos {eur(ganho)} por ano do que o mercado regulado.{f.novos && melhor.conta.depois - melhor.conta.total > 0.5 && <> Sem o desconto de novo cliente, passa depois para {eur(melhor.conta.depois / 12)}.</>}</>
          : <>Com este consumo e estes filtros, nenhuma oferta é mais barata do que o mercado regulado, que custa <b>{eur(valorReg / 12)} por mês</b>.</>}</p>
        <div className="luz-filtros" role="group" aria-label="Ofertas a incluir" data-sem-imagem="">
          {([["novos", "Desconto de novo cliente"], ["indexadas", "Preço indexado"], ["fidelizacao", "Fidelização"], ["condicoes", "Com condições"], ["servicos", "Com serviços pagos"], ["renovavel", "Só renovável"]] as [keyof Filtros, string][]).map(([k, n]) => <button key={k} type="button" aria-pressed={f[k]} onClick={() => mudar(k)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.4 8.6l3 3 6.2-7" /></svg>{n}</button>)}
          <Info sobre="os filtros">Um preço indexado muda todos os meses com o mercado. Com fidelização, a rescisão antes do prazo pode ter custos. A lista inicial não inclui as ofertas com condições de adesão (ser sócio de um clube, ter outro contrato, contratar só pela internet) nem as que obrigam a pagar um serviço, como a assistência em casa. Use os botões para as incluir.</Info>
        </div>
        <ol className="luz-lista" style={{ "--zero": `${zero.toFixed(2)}%` } as React.CSSProperties}>
          {visiveis.map((x, k) => {
            const id = chave(x.o), dif = x.valor - valorReg, e_reg = x.o.c === REGULADA, larg = (Math.abs(dif) / vao) * 100, aberto = aberta === id, pp = precos(x.o, p.pot, p.contagem);
            return (
              <li key={id} data-reg={e_reg ? "" : undefined} data-aberta={aberto ? "" : undefined} style={{ "--k": k } as React.CSSProperties}>
                <button type="button" className="luz-oferta" aria-expanded={aberto} onClick={() => { setAberta(aberto ? null : id); setEscolhida(id); }}>
                  <span className="luz-lugar">{k + 1}</span>
                  <span className="luz-quem"><b>{nomeLoja(x.o)}</b><small>{e_reg ? "Preço fixado pela ERSE" : x.o.n}</small></span>
                  <span className="luz-dif" data-dica={e_reg ? "O mercado regulado é a referência" : `${dif <= 0 ? "Menos" : "Mais"} ${eur(Math.abs(dif))} por ano do que o mercado regulado`}><i data-lado={dif <= 0 ? "menos" : "mais"} style={dif <= 0 ? { left: `${zero - larg}%`, width: `${larg}%` } : { left: `${zero}%`, width: `${Math.min(larg, 100 - zero)}%` }} /></span>
                  <span className="luz-preco"><b>{numero(x.valor / 12, 2)}{"\u00a0"}€</b><small>{e_reg ? "por mês" : `${mais(dif, 0)} por ano`}</small>{f.novos && x.conta.depois - x.conta.total > 0.5 && <small>depois, {eur(x.conta.depois / 12)}</small>}</span>
                </button>
                {aberto && <div className="luz-detalhe">
                  <dl>
                    {pp && <div><dt>Potência</dt><dd>{numero(pp[0], 4)}{"\u00a0"}€ por dia</dd></div>}
                    {pp && <div><dt>Energia</dt><dd>{pp[1].map((v) => numero(v, 4)).join(" / ")}{"\u00a0"}€ por kWh</dd></div>}
                    {x.o.dur && <div><dt>Contrato</dt><dd>{x.o.dur} {x.o.dur === 1 ? "mês" : "meses"}{x.o.fid ? ", com fidelização" : ""}</dd></div>}
                    {x.conta.depois - x.conta.total > 0.5 && <div><dt>Segundo ano</dt><dd>{eur(x.conta.depois / 12)} por mês</dd></div>}
                    {x.o.servicos && <div><dt>Serviços</dt><dd>{eur(x.o.servicos)} por ano</dd></div>}
                    {x.o.fim && <div><dt>Disponível até</dt><dd>{dataLonga(x.o.fim)}</dd></div>}
                    <div><dt>Energia renovável</dt><dd>{x.o.ren ? "Toda" : "Não indicada"}</dd></div>
                    {x.o.idx && <div><dt>Preço</dt><dd>Muda com o mercado</dd></div>}
                  </dl>
                  {x.o.txt && <p>{x.o.txt}</p>}
                  {x.o.cond && <p><b>Para aderir:</b> {x.o.cond}</p>}
                  {x.o.srv && <p><b>Serviço incluído:</b> {x.o.srv}</p>}
                  <p className="luz-detalhe-fim">Texto do comercializador, tal como está no simulador da ERSE. {x.o.link && /^https?:/.test(x.o.link) && <a href={x.o.link} rel="nofollow noopener">Ver a oferta</a>}</p>
                </div>}
              </li>
            );
          })}
        </ol>
        <div className="luz-mais" data-sem-imagem="">
          {lista.length > quantas && <button type="button" onClick={() => setQuantas((n) => n + 20)}>Mostrar mais {Math.min(20, lista.length - quantas)}</button>}
          <button type="button" onClick={() => mudar("uma")} disabled={!todas}>{f.uma ? "Ver todas as ofertas de cada comercializador" : "Ver só a melhor de cada comercializador"}</button>
          {erro && <span>Não foi possível carregar todas as ofertas. Atualize a página.</span>}
        </div>
        <p className="luz-fonte">Fonte: <a href="https://www.erse.pt/simuladores/precos-de-energia/">ERSE, simulador de preços de energia</a>, ofertas de {dataLonga(atualizado)}. A lista não dispensa a leitura do contrato.</p>
      </section>

      <div className="luz-dupla">
        <section className="luz-seccao" aria-labelledby="luz-bi">
          <TituloSeccao id="luz-bi" base="luz-titulo" fonte="ERSE, tarifas do mercado regulado">
            Comparação entre a tarifa simples e a bi‑horária
            <Info sobre="esta conta"><Ler>Quanto mais à direita, maior a percentagem de consumo nas horas de vazio. O custo da tarifa simples não varia e o da bi‑horária diminui. No ponto em que as linhas se cruzam, o custo é igual. Na área a cor, a bi‑horária é mais barata. O ponto corresponde aos valores indicados.</Ler>Usa os preços do mercado regulado com a potência e o consumo que escolheu. Nos outros comercializadores, o ponto em que passa a compensar muda com os preços de cada um.</Info>
          </TituloSeccao>
          <Compensa p={p} q={quadro} vazio={vazio} preco={{ fixo: quadro.regulada.fixo[pot], simples: energiaRegulada(quadro, pot, 1), bi: energiaRegulada(quadro, pot, 2) }} />
          {contagem === 1 && <Deslizador id="luz-vazio2" rotulo="Percentagem de consumo no vazio" texto={`${vazio}\u00a0%`} valor={vazio} min={0} max={100} onMudar={setVazio} />}
        </section>
        {nova && seguinte && (
          <section className="luz-seccao" aria-labelledby="luz-ano">
            <TituloSeccao id="luz-ano" base="luz-titulo" fonte="ERSE, quadros de tarifas">
              Alterações em {seguinte.desde.slice(0, 4)}
              <Info sobre="as novas tarifas"><Ler>Cada barra é o custo anual no mercado regulado, com o consumo indicado. As cores distinguem as redes, a energia e os impostos.</Ler>A ERSE fixa todos os anos, até 15 de dezembro, as tarifas do mercado regulado e as das redes. As tarifas das redes aplicam‑se a todos os consumidores, incluindo os do mercado livre.</Info>
            </TituloSeccao>
            <div className="luz-anos">
              {([["Agora", reg.conta], [`A partir de ${dataLonga(seguinte.desde)}`, nova]] as [string, Conta][]).map(([n, x]) => <div key={n}><p><span>{n}</span><b>{eur(x.total / 12)}<small> por mês</small></b></p><Partes c={x} maximo={maxAno} altura={34} /></div>)}
              <ul>{([["redes", "Redes", nova.redes - reg.conta.redes], ["energia", "Energia e venda", nova.energia - reg.conta.energia], ["impostos", "Impostos e taxas", nova.impostos - reg.conta.impostos]] as const).map(([k, n, v]) => <li key={k}><i data-parte={k} />{n}<b>{mais(v)}</b></li>)}</ul>
            </div>
            <p className="luz-frase">No mercado regulado, o custo anual {Math.abs(nova.total - reg.conta.total) < 0.6 ? "fica quase igual" : <>{nova.total > reg.conta.total ? "sobe" : "desce"} <b>{eur(Math.abs(nova.total - reg.conta.total))} por ano</b> ({numero((Math.abs(nova.total - reg.conta.total) / reg.conta.total) * 100, 1)}{"\u00a0"}%)</>}.</p>
          </section>
        )}
      </div>

      <section className="luz-seccao luz-seccao-horas" aria-labelledby="luz-horas">
        <TituloSeccao id="luz-horas" base="luz-titulo" fonte="ERSE, Diretivas n.º 1/2026 e n.º 3/2026">
          Períodos horários da eletricidade
          <Info sobre="os preços por hora"><Ler>Cada linha é um dia, da meia‑noite à meia‑noite. Quanto mais escura a cor, mais cara a energia. O traço vertical indica a hora atual.</Ler>São os preços do mercado regulado, sem IVA, para potências superiores a 2,3 kVA. Aplicam‑se apenas às tarifas bi‑horária e tri‑horária em Portugal continental; os Açores e a Madeira têm horários próprios.</Info>
        </TituloSeccao>
        <Horas bi={energiaRegulada(quadro, 5, 2)} tri={energiaRegulada(quadro, 5, 3)} />
        <p className="luz-fonte">Fonte: ERSE, <a href="https://files.diariodarepublica.pt/2s/2026/01/004000000/0018600288.pdf">Diretiva n.º 1/2026</a> (horas em vigor) e <a href="https://www.erse.pt/atividade/regulacao/tarifas-e-precos-eletricidade/#periodos-horarios">Diretiva n.º 3/2026</a> (horas novas). Ver também <Link href="/eletricidade">produção de eletricidade por fonte</Link>.</p>
      </section>
    </>
  );
}

function energiaRegulada(q: Quadro, pot: number, contagem: Contagem): number[] {
  const l = pot <= 1 ? q.regulada.baixa : q.regulada.alta;
  return contagem === 1 ? [l[0]] : contagem === 2 ? l.slice(1, 3) : l.slice(3, 6);
}
