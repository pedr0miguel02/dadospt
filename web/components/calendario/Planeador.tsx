"use client";

/**
 * Planeador de férias: num período escolhido, com um número de dias de férias, um número de períodos
 * e um mínimo de dias por período, junta as férias aos fins de semana e aos feriados que se aplicam
 * (região, concelho e, se se quiser, Carnaval) e calcula o plano com mais dias de descanso no total
 * (lib/calendario.ts, otimizarFerias: a solução exata). O plano mostra-se em calendário e pode
 * guardar-se como imagem ou partilhar-se por ligação.
 */
import { useDeferredValue, useEffect, useId, useMemo, useState } from "react";

import {
  dataAbrev, dataCurtaPt, dataExtenso, deMs, descansoEntre, diasEntre, fimDeSemana, hojeLisboa, intervalo, MESES_CURTOS, otimizarFerias,
  paraMs, periodoAbrev, planearFerias, pontes, somar, type Feriado, type FeriadoMunicipal, type Folga, type PlanoFerias,
} from "@/lib/calendario";

import { Partilhar } from "../Partilhar";
import { Faixa, Legenda, Semanas, type TipoDia } from "./Dias";
import { EscolherData } from "./EscolherData";
import { EscolhaLocal, Segmentos, useLocal, type ConcelhoOpcao } from "./Local";
import { Info, Ler } from "../Info";

const MAX_DIAS = 30;
const MAX_PERIODOS = 6;
/** Código do Trabalho, artigo 241.º, n.º 8: repartidas as férias, um período tem de ter 10 dias úteis seguidos. */
const DIAS_LEI = 10;
const fmt1 = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1 });
const NOMES_REGIAO = { continente: "Continente", acores: "Açores", madeira: "Madeira" } as const;

function nomesFeriados(fs: Feriado[]): string {
  return [...new Set(fs.map((f) => f.nome))].join(", ");
}

function tipoDe(ferias: Set<string>, descanso: Map<string, Feriado[]>) {
  return (d: string): TipoDia => (ferias.has(d) ? "ferias" : descanso.has(d) ? "feriado" : fimDeSemana(d) ? "fds" : "util");
}

/** Os dias que um plano pede: o período longo (se a regra da lei conta) e o mínimo dos outros. */
function precisa(periodos: number, minimo: number, regra: boolean): number {
  return regra ? Math.max(DIAS_LEI, minimo) + (periodos - 1) * minimo : periodos * minimo;
}

function Contador({ id, rotulo, ajuda, info, valor, min, max, onMudar }: {
  id: string; rotulo: string; ajuda?: string; info?: React.ReactNode; valor: number; min: number; max: number; onMudar: (n: number) => void;
}) {
  return (
    <div className="cal-campo">
      {info ? (
        <span className="rotulo-com-info">
          <label className="cal-rotulo" htmlFor={id}>{rotulo}</label>
          <Info sobre={rotulo.charAt(0).toLowerCase() + rotulo.slice(1)}>{info}</Info>
        </span>
      ) : (
        <label className="cal-rotulo" htmlFor={id}>{rotulo}</label>
      )}
      <div className="cal-numero">
        <button type="button" aria-label={`${rotulo}: menos um`} disabled={valor <= min} onClick={() => onMudar(Math.max(min, valor - 1))}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        </button>
        <input id={id} type="number" inputMode="numeric" min={min} max={max} value={valor}
          onChange={(ev) => onMudar(Math.max(min, Math.min(max, Number(ev.target.value) || min)))} />
        <button type="button" aria-label={`${rotulo}: mais um`} disabled={valor >= max} onClick={() => onMudar(Math.min(max, valor + 1))}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7M6 2.5v7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        </button>
      </div>
      {ajuda && <p className="cal-dica">{ajuda}</p>}
    </div>
  );
}

function Opcao({ p, selo, descanso }: { p: PlanoFerias; selo?: string; descanso: Map<string, Feriado[]> }) {
  const ferias = new Set(p.ferias);
  const tipo = tipoDe(ferias, descanso);
  const nome = (d: string) => descanso.get(d)?.map((f) => f.nome).join(", ");
  const n = p.ferias.length;
  return (
    <li className="cal-opcao">
      <div className="cal-opcao-texto">
        {selo && <p className="cal-selo">{selo}</p>}
        <p className="cal-opcao-total">
          <span className="cal-opcao-num">{p.dias}</span>
          <span className="cal-opcao-unid">dias seguidos de descanso</span>
        </p>
        <p className="cal-opcao-custo">
          com <strong>{n} {n === 1 ? "dia" : "dias"} de férias</strong>
          {n > 0 && <span className="cal-opcao-rende">, cada um vale {fmt1.format(p.dias / n)} dias de descanso</span>}
        </p>
        <p className="cal-opcao-datas">{periodoAbrev(p.inicio, p.fim, true)}</p>
        {p.feriados.length > 0 && <p className="cal-opcao-feriados">Com {nomesFeriados(p.feriados)}</p>}
        <p className="sr-only">
          De {dataExtenso(p.inicio, true)} a {dataExtenso(p.fim, true)}. Dias de férias a marcar: {p.ferias.map((d) => dataExtenso(d)).join("; ")}.
        </p>
      </div>
      <div className="cal-opcao-calendario">
        <Semanas inicio={p.inicio} fim={p.fim} tipo={tipo} nome={nome} />
        <Legenda tipos={p.feriados.length ? ["ferias", "feriado", "fds"] : ["ferias", "fds"]} />
      </div>
    </li>
  );
}

/** O período escolhido numa barra, com os meses, os feriados em dia útil e os períodos do plano. */
function LinhaDoTempo({ de, ate, periodos, descanso }: { de: string; ate: string; periodos: PlanoFerias[]; descanso: Map<string, Feriado[]> }) {
  const total = diasEntre(de, ate) + 1;
  const pos = (d: string) => `${(Math.min(Math.max(diasEntre(de, d), 0), total) / total) * 100}%`;
  const meses: string[] = [];
  for (let d = `${de.slice(0, 7)}-01`; d <= ate; d = `${somar(`${d.slice(0, 7)}-28`, 7).slice(0, 7)}-01`) if (d >= de) meses.push(d);
  const passo = meses.length > 14 ? 3 : meses.length > 8 ? 2 : 1;
  const feriados = [...descanso.entries()].filter(([d, fs]) => d >= de && d <= ate && fs.length && !fimDeSemana(d));
  return (
    <div className="cal-tempo" aria-hidden="true">
      <div className="cal-tempo-barra">
        {meses.map((d) => <span key={d} className="cal-tempo-mes" style={{ left: pos(d) }} />)}
        {periodos.map((p, k) => (
          <span key={p.inicio} className="cal-tempo-periodo" style={{ left: pos(p.inicio), width: `max(6px, calc(${pos(somar(p.fim, 1))} - ${pos(p.inicio)}))` }}>
            <span className="cal-tempo-n">{k + 1}</span>
          </span>
        ))}
      </div>
      <div className="cal-tempo-feriados">
        {feriados.map(([d, fs]) => <span key={d} style={{ left: pos(d) }} title={`${dataAbrev(d)}: ${fs.map((f) => f.nome).join(", ")}`} />)}
      </div>
      <div className="cal-tempo-meses">
        {meses.map((d, k) => (k % passo ? null : (
          <span key={d} style={{ left: pos(d) }}>
            {MESES_CURTOS[Number(d.slice(5, 7)) - 1].replace(".", "")}{d.slice(5, 7) === "01" ? ` ${d.slice(0, 4)}` : ""}
          </span>
        )))}
      </div>
    </div>
  );
}

/** Uma ponte: um só dia de férias que junta um feriado ao fim de semana. */
export function CartaoPonte({ f, descanso, ligacao, passado = false }: { f: Folga; descanso: Map<string, Feriado[]>; ligacao?: React.ReactNode; passado?: boolean }) {
  const tipo = tipoDe(new Set(f.ferias), descanso);
  const nome = (d: string) => descanso.get(d)?.map((x) => x.nome).join(", ");
  return (
    <li className={`cal-cartao${passado ? " cal-passado" : ""}`}>
      <p className="cal-cartao-titulo"><span className="cal-cartao-num">{f.dias}</span> dias de descanso</p>
      <Faixa dias={intervalo(f.inicio, f.fim)} tipo={tipo} nome={nome} />
      <p className="cal-cartao-sub">1 dia de férias a {dataCurtaPt(f.ferias[0])}</p>
      <p className="cal-cartao-nota">{nomesFeriados(f.feriados)}</p>
      {ligacao}
    </li>
  );
}

export function Planeador({ municipais, concelhos }: { municipais: FeriadoMunicipal[]; concelhos: ConcelhoOpcao[] }) {
  const id = useId();
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [dias, setDiasE] = useState(5);
  const [periodos, setPeriodosE] = useState(1);
  const [minimo, setMinimoE] = useState(1);
  const [regra, setRegraE] = useState(true);
  const [hoje, setHoje] = useState<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const h = hojeLisboa();
    setHoje(h);
    const valida = (x: string | null) => (x && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(paraMs(x)) ? x : null);
    setDe(valida(q.get("de")) ?? h);
    setAte(valida(q.get("ate")) ?? deMs(paraMs(`${Number(h.slice(0, 4)) + 1}${h.slice(4)}`) - 86_400_000));
    const inteiro = (k: string, a: number, b: number) => { const n = Number(q.get(k)); return q.get(k) && Number.isInteger(n) && n >= a && n <= b ? n : null; };
    const d = inteiro("dias", 1, MAX_DIAS) ?? 5;
    const k = inteiro("periodos", 1, MAX_PERIODOS) ?? 1;
    const m = inteiro("minimo", 1, MAX_DIAS) ?? 1;
    const r = q.get("regra") !== "0";
    // Só se aceitam combinações possíveis (as mesmas contas dos botões)
    const rr = r && d >= DIAS_LEI;
    let kk = Math.min(k, d), mm = m;
    while (precisa(kk, mm, rr) > d) { if (mm > 1) mm--; else kk--; }
    setDiasE(d); setPeriodosE(kk); setMinimoE(mm); setRegraE(r);
  }, []);
  const regraConta = regra && dias >= DIAS_LEI;

  // Os botões nunca deixam pedir o impossível: os máximos dependem das outras escolhas
  let maxPeriodos = MAX_PERIODOS;
  while (maxPeriodos > 1 && precisa(maxPeriodos, minimo, regraConta) > dias) maxPeriodos--;
  let maxMinimo = dias;
  while (maxMinimo > 1 && precisa(periodos, maxMinimo, regraConta) > dias) maxMinimo--;
  const setDias = (d: number) => {
    let k = Math.min(periodos, d), m = minimo;
    const r = regra && d >= DIAS_LEI;
    while (precisa(k, m, r) > d) { if (m > 1) m--; else k--; }
    setDiasE(d); setPeriodosE(k); setMinimoE(m);
  };
  const setRegra = (r: boolean) => {
    let k = periodos, m = minimo;
    while (precisa(k, m, r && dias >= DIAS_LEI) > dias) { if (k > 1) k--; else m--; }
    setRegraE(r); setPeriodosE(k); setMinimoE(m);
  };

  const local = useLocal(municipais, { de, ate, dias: String(dias), periodos: periodos > 1 ? String(periodos) : "", minimo: minimo > 1 ? String(minimo) : "", regra: regra ? "" : "0" });
  const e = local.escolha;
  const valido = Boolean(de && ate && de <= ate && diasEntre(de, ate) <= 731);
  const chave = [e.regiao, e.municipal?.codigo, e.comCarnaval].join();

  // Os feriados de todo o período (e um pouco à volta, para os períodos que passam a fronteira)
  const descanso = useMemo(() => (de && ate ? descansoEntre(somar(de, -40), somar(ate > de ? ate : de, 40), e) : new Map<string, Feriado[]>()), [de, ate, chave]); // eslint-disable-line react-hooks/exhaustive-deps
  // Para marcar os feriados no calendário de escolha das datas (de 2026 até três anos depois)
  const descansoEscolha = useMemo(() => descansoEntre("2026-01-01", `${Number((hoje ?? "2026").slice(0, 4)) + 3}-12-31`, e), [hoje, chave]); // eslint-disable-line react-hooks/exhaustive-deps
  const feriadoEm = (d: string) => descansoEscolha.get(d)?.map((f) => f.nome).join(", ");

  // O cálculo corre com os valores "diferidos": os botões respondem logo e o plano vem a seguir
  const agora = JSON.stringify({ de, ate, dias, periodos, minimo, regraConta, chave, valido });
  const adiado = useDeferredValue(agora);
  const pedido = useMemo(() => JSON.parse(adiado) as { de: string; ate: string; dias: number; periodos: number; minimo: number; regraConta: boolean; chave: string; valido: boolean }, [adiado]);
  const plano = useMemo(
    () => (pedido.valido ? otimizarFerias(pedido.de, pedido.ate, pedido.dias, pedido.periodos, pedido.minimo, e, pedido.regraConta ? DIAS_LEI : 0) : null),
    [pedido], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // Com um só período, as outras boas opções (que não se sobrepõem à melhor)
  const outras = useMemo(() => {
    if (!pedido.valido || pedido.periodos !== 1 || !plano?.periodos.length) return [];
    const p0 = plano.periodos[0];
    const precisaDias = pedido.regraConta ? Math.max(DIAS_LEI, pedido.minimo) : pedido.minimo;
    return planearFerias(pedido.de, pedido.ate, pedido.dias, e, 8)
      .filter((p) => p.ferias.length >= precisaDias && (p.fim < p0.inicio || p.inicio > p0.fim))
      .slice(0, 4);
  }, [plano, pedido]); // eslint-disable-line react-hooks/exhaustive-deps
  const asPontes = useMemo(() => {
    if (!valido || periodos !== 1) return [];
    const res: Folga[] = [];
    for (let a = Number(de.slice(0, 4)); a <= Number(ate.slice(0, 4)); a++) res.push(...pontes(a, e).filter((p) => p.ferias[0] >= de && p.ferias[0] <= ate));
    return res;
  }, [valido, de, ate, periodos, chave]); // eslint-disable-line react-hooks/exhaustive-deps
  const resumo = useMemo(() => {
    if (!valido) return null;
    let uteis = 0, fer = 0;
    for (const d of intervalo(de, ate)) {
      if (fimDeSemana(d)) continue;
      if (descanso.has(d)) fer++;
      else uteis++;
    }
    return { uteis, fer };
  }, [valido, de, ate, descanso]);

  const mudarDe = (d: string) => {
    setDe(d);
    if (ate && d > ate) setAte(d);
  };

  // Imagem e ligação do plano
  const nomeConcelho = local.concelho ? concelhos.find((x) => x.codigo === local.concelho)?.nome : null;
  const condicoes = [
    `${dias} ${dias === 1 ? "dia" : "dias"} de férias em ${periodos} ${periodos === 1 ? "período" : "períodos"}`,
    minimo > 1 ? `com pelo menos ${minimo} dias cada` : null,
    periodos > 1 && regraConta ? `um deles com ${DIAS_LEI} dias úteis seguidos` : null,
  ].filter(Boolean).join(", ");
  const imagem = async () => {
    if (!plano) throw new Error("Sem plano.");
    const { desenharPlano } = await import("@/lib/imagemFerias");
    return desenharPlano({
      titulo: `O melhor plano de férias: ${plano.descanso} dias de descanso`,
      subtitulo: `${condicoes[0].toUpperCase()}${condicoes.slice(1)}, de ${dataAbrev(de, true)} a ${dataAbrev(ate, true)}.`,
      destaque: `${NOMES_REGIAO[local.regiao]}${nomeConcelho ? `. Concelho: ${nomeConcelho}` : ""}. Folga no Carnaval: ${local.comCarnaval ? "sim" : "não"}.`,
      de, ate, plano, descanso,
    });
  };
  const aCalcular = adiado !== agora;

  return (
    <div className="cal">
      <div className="cal-painel">
        <div className="cal-periodo">
          <EscolherData rotulo="De" valor={de} onMudar={mudarDe} min="2026-01-01" feriado={feriadoEm} hoje={hoje} />
          <EscolherData rotulo="Até" valor={ate} onMudar={setAte} min={de || "2026-01-01"} max={de ? somar(de, 731) : undefined} inicioPeriodo={de} feriado={feriadoEm} hoje={hoje} />
        </div>
        <div className="cal-como">
          <Contador id={`${id}-n`} rotulo="Dias de férias a gastar" valor={dias} min={1} max={MAX_DIAS} onMudar={setDias} />
          <Contador id={`${id}-k`} rotulo="Períodos de férias" info="Em quantas partes quer repartir os dias de férias." ajuda={periodos === maxPeriodos && maxPeriodos < MAX_PERIODOS ? "o máximo com estes dias e este mínimo" : undefined} valor={periodos} min={1} max={maxPeriodos} onMudar={setPeriodosE} />
          <Contador id={`${id}-m`} rotulo="Mínimo por período" info="Dias de férias seguidos que cada período tem de ter, no mínimo." valor={minimo} min={1} max={maxMinimo} onMudar={setMinimoE} />
          <div className="cal-regra">
            <Segmentos
              rotulo={`Um período com ${DIAS_LEI} dias úteis seguidos`}
              opcoes={[{ valor: "sim", rotulo: "Sim" }, { valor: "nao", rotulo: "Não" }]}
              valor={regra ? "sim" : "nao"}
              onMudar={(v) => setRegra(v === "sim")}
              info={`Quando as férias se repartem, a lei pede um período de ${DIAS_LEI} dias úteis seguidos (Código do Trabalho, artigo 241.º, n.º 8). Só conta com ${DIAS_LEI} ou mais dias de férias.`}
            />
            {dias < DIAS_LEI && <p className="cal-dica">Só conta com {DIAS_LEI} ou mais dias de férias.</p>}
          </div>
        </div>
        <EscolhaLocal estado={local} concelhos={concelhos} ano={de ? Number(de.slice(0, 4)) : undefined} />
      </div>

      {!valido && de && ate && <p className="cal-aviso">Escolha um período em que a data de início venha antes da data de fim (até dois anos).</p>}
      {resumo && (
        <ul className="cal-numeros" aria-label="Neste período">
          <li><strong>{resumo.uteis}</strong> dias úteis no período</li>
          <li><strong>{resumo.fer}</strong> {resumo.fer === 1 ? "feriado calha" : "feriados calham"} em dia útil</li>
          <li><strong>{dias}</strong> {dias === 1 ? "dia" : "dias"} de férias a gastar</li>
        </ul>
      )}

      {valido && (
        <section aria-labelledby="cal-plano" className="cal-seccao" aria-busy={aCalcular}>
          <div className="cal-cabeca-plano">
            <h2 id="cal-plano">O melhor plano</h2>
            {plano && (
              <Partilhar
                objeto="plano"
                titulo={`Plano de férias: ${plano.descanso} dias de descanso`}
                ligacao={() => window.location.href}
                imagem={imagem}
                nomeFicheiro={() => `plano-de-ferias-${de}-a-${ate}.png`}
              />
            )}
          </div>
          {plano ? (
            <div className={`cal-plano${aCalcular ? " cal-a-calcular" : ""}`}>
              <div className="cal-plano-resumo">
                <p className="cal-plano-total">
                  <span className="cal-plano-num">{plano.descanso}</span>
                  <span className="cal-plano-txt">
                    <strong>dias de descanso no total</strong>
                    <span>
                      com {plano.ferias} {plano.ferias === 1 ? "dia" : "dias"} de férias em {plano.periodos.length} {plano.periodos.length === 1 ? "período" : "períodos"}
                    </span>
                  </span>
                </p>
                <p className="cal-plano-nota">
                  Nenhuma outra escolha dos dias, nestas condições, dá mais dias de descanso.
                  {plano.ferias < dias ? ` Sobram ${dias - plano.ferias} ${dias - plano.ferias === 1 ? "dia" : "dias"} de férias, que neste período não juntam mais descanso.` : ""}
                </p>
                {plano.periodos.length > 1 && <LinhaDoTempo de={de} ate={ate} periodos={plano.periodos} descanso={descanso} />}
              </div>
              <ol className="cal-opcoes">
                {plano.periodos.map((p, k) => (
                  <Opcao key={p.inicio} p={p} descanso={descanso} selo={plano.periodos.length > 1 ? `${k + 1}.º período` : "A melhor opção"} />
                ))}
              </ol>
            </div>
          ) : (
            <p className="cal-aviso">
              Não há dias úteis suficientes neste período para {condicoes}. Alargue as datas ou reduza os períodos ou o mínimo.
            </p>
          )}
        </section>
      )}

      {outras.length > 0 && (
        <section aria-labelledby="cal-outras" className="cal-seccao">
          <h2 id="cal-outras">Outras boas opções</h2>
          <ol className="cal-opcoes">
            {outras.map((p) => <Opcao key={p.inicio} p={p} descanso={descanso} />)}
          </ol>
        </section>
      )}

      {asPontes.length > 0 && (
        <section aria-labelledby="cal-pontes-p" className="cal-seccao">
          <h2 id="cal-pontes-p">
            Pontes neste período
            <Info sobre="uma ponte"><Ler>Cada quadradinho é um dia seguido sem trabalho. Os aos quadradinhos são feriados, os azuis são os dias de férias que gasta e os outros são o fim de semana.</Ler>Cada ponte gasta um dia de férias e junta-o a um feriado e ao fim de semana. Para repartir as férias, escolha mais do que um período lá em cima.</Info>
          </h2>
          <ul className="cal-cartoes" tabIndex={0} aria-labelledby="cal-pontes-p">
            {asPontes.map((f) => <CartaoPonte key={f.ferias[0]} f={f} descanso={descanso} passado={hoje !== null && f.ferias[0] < hoje} />)}
          </ul>
        </section>
      )}
      <p className="cal-explica">
        O Código do Trabalho dá pelo menos 22 dias úteis de férias por ano (artigo 238.º). As datas das férias marcam-se por
        acordo com o empregador; o planeador só mostra como os dias se juntam aos fins de semana e aos feriados.
      </p>
    </div>
  );
}
