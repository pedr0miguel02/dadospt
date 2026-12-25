"use client";

/**
 * Feriados de um ano (de 2026 em diante): o próximo, a lista, os fins de semana prolongados,
 * as pontes e o ano mês a mês com os dias úteis, para o continente, os Açores ou a Madeira e, se
 * se escolher, com o feriado municipal do concelho.
 */
import Link from "@/components/Ligacao";
import { useEffect, useMemo, useState } from "react";

import {
  dataExtenso, DIAS_SEMANA, diaDaSemana, diasEntre, diasUteisPorMes, feriadosDoAno, fimDeSemana, finsDeSemanaProlongados,
  hojeLisboa, intervalo, MESES, periodoAbrev, pontes, proximoFeriado, type Feriado, type FeriadoMunicipal, type Folga,
} from "@/lib/calendario";

import { ListaPendente } from "../ListaPendente";
import { Faixa, Legenda, MesMini, QuadradoData, SemCorte, type TipoDia } from "./Dias";
import { EscolhaLocal, useLocal, type ConcelhoOpcao } from "./Local";
import { CartaoPonte } from "./Planeador";
import { Info, Ler } from "../Info";
import { TituloSeccao } from "@/components/TituloSeccao";

const TIPO: Record<Feriado["tipo"], string> = { nacional: "Nacional", regional: "Regional", municipal: "Municipal", facultativo: "Facultativo" };

function falta(hoje: string, d: string): string {
  const n = diasEntre(hoje, d);
  return n === 0 ? "É hoje" : n === 1 ? "É amanhã" : `Daqui a ${n} dias`;
}

export function Feriados({ municipais, concelhos, anos }: { municipais: FeriadoMunicipal[]; concelhos: ConcelhoOpcao[]; anos: number[] }) {
  const [ano, setAno] = useState(anos[0]);
  const [hoje, setHoje] = useState<string | null>(null);
  useEffect(() => {
    const h = hojeLisboa();
    setHoje(h);
    const pedido = Number(new URLSearchParams(window.location.search).get("ano"));
    const atual = Number(h.slice(0, 4));
    if (anos.includes(pedido)) setAno(pedido);
    else if (anos.includes(atual)) setAno(atual);
  }, [anos]);
  const local = useLocal(municipais, { ano: String(ano) });
  const e = local.escolha;
  const chave = [ano, e.regiao, e.municipal?.codigo, e.comCarnaval].join();

  const lista = useMemo(() => feriadosDoAno(ano, e), [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  const prolongados = useMemo(() => finsDeSemanaProlongados(ano, e), [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  const asPontes = useMemo(() => pontes(ano, e), [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  const uteis = useMemo(() => diasUteisPorMes(ano, e), [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  // Os feriados que contam, por data (com os dos anos vizinhos, para as folgas na passagem de ano)
  const descanso = useMemo(() => {
    const m = new Map<string, Feriado[]>();
    for (const a of [ano - 1, ano, ano + 1]) {
      for (const f of feriadosDoAno(a, e)) if (f.tipo !== "facultativo" || e.comCarnaval) m.set(f.data, [...(m.get(f.data) ?? []), f]);
    }
    return m;
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  const carnaval = lista.find((f) => f.tipo === "facultativo");
  const tipoDia = (d: string): TipoDia => (descanso.has(d) ? "feriado" : fimDeSemana(d) ? "fds" : !e.comCarnaval && d === carnaval?.data ? "facultativo" : "util");
  const nomeDia = (d: string) => (descanso.get(d) ?? (d === carnaval?.data ? [carnaval] : [])).map((f) => f.nome).join(", ") || undefined;

  const proximo = hoje ? proximoFeriado(hoje, e) : null;
  const total = uteis.reduce((s, m) => s + m.uteis, 0);
  const contam = lista.filter((f) => f.tipo !== "facultativo" || e.comCarnaval);
  const emDiaUtil = contam.filter((f) => !fimDeSemana(f.data)).length;
  const planear = (f: Folga) => `/calendario/ferias?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(local.consulta)), de: f.inicio, ate: f.fim, dias: String(Math.max(1, f.ferias.length)) }).toString()}`;
  // Onde entra a marca de hoje na lista (só no ano em curso)
  const iHoje = hoje && hoje.startsWith(String(ano)) ? lista.findIndex((f) => f.data >= hoje) : -1;

  return (
    <div className="cal">
      <div className="cal-painel">
        <EscolhaLocal estado={local} concelhos={concelhos} ano={ano} />
      </div>

      {proximo && hoje && (
        <section className="cal-heroi" aria-labelledby="cal-prox">
          <QuadradoData data={proximo.data} grande />
          <div className="cal-heroi-texto">
            <p className="cal-heroi-rotulo" id="cal-prox">Próximo feriado</p>
            <p className="cal-heroi-valor">{proximo.nome}</p>
            <p className="cal-heroi-data"><SemCorte texto={dataExtenso(proximo.data, true)} /></p>
          </div>
          <p className="cal-heroi-falta">{falta(hoje, proximo.data)}</p>
        </section>
      )}

      <section aria-labelledby="cal-ano" className="cal-seccao">
        <div className="cal-cabeca-ano">
          <TituloSeccao base="" id="cal-ano">Feriados de {ano}</TituloSeccao>
          <ListaPendente rotulo="Ano" valor={String(ano)} onMudar={(v) => setAno(Number(v))} opcoes={anos.map((a) => ({ valor: String(a), rotulo: String(a) }))} />
        </div>
        <ul className="cal-numeros" aria-label={`Resumo de ${ano}`}>
          <li><strong>{contam.length}</strong> feriados{e.comCarnaval ? ", com o Carnaval" : ""}</li>
          <li><strong>{emDiaUtil}</strong> em dias úteis</li>
          <li><strong>{total}</strong> dias úteis no ano</li>
        </ul>
        <ol className="cal-lista">
          {lista.flatMap((f, k) => {
            const w = diaDaSemana(f.data);
            const passado = hoje !== null && f.data < hoje;
            const naoConta = f.tipo === "facultativo" && !e.comCarnaval;
            const item = (
              <li key={`${f.data}-${f.nome}`} className={`cal-item${passado ? " cal-passado" : ""}${naoConta ? " cal-item-facultativo" : ""}`}>
                <QuadradoData data={f.data} />
                <div className="cal-item-texto">
                  <p className="cal-item-nome">{f.nome}</p>
                  <p className="cal-item-sub">
                    <SemCorte texto={`${DIAS_SEMANA[w][0].toUpperCase()}${DIAS_SEMANA[w].slice(1)}${w === 0 || w === 6 ? ", ao fim de semana" : ""}`} />
                    {passado && <span className="sr-only"> (já passou)</span>}
                  </p>
                  {f.nota && <p className="cal-item-nota">{f.nota}</p>}
                </div>
                <span className={`cal-tipo cal-tipo-${f.tipo}`}>{TIPO[f.tipo]}</span>
              </li>
            );
            return k === iHoje ? [<li key="hoje" className="cal-hoje-linha" aria-hidden="true"><span>Hoje</span></li>, item] : [item];
          })}
        </ol>
      </section>

      <section aria-labelledby="cal-prol" className="cal-seccao">
        <TituloSeccao base="" id="cal-prol">
          Fins de semana prolongados
          <Info sobre="um fim de semana prolongado"><Ler>Cada quadradinho é um dia seguido sem trabalho. Os aos quadradinhos são feriados e os lisos são o fim de semana.</Ler>Três ou mais dias seguidos de descanso, sem gastar dias de férias.</Info>
        </TituloSeccao>
        {prolongados.length ? (
          <ul className="cal-cartoes" tabIndex={0} aria-labelledby="cal-prol">
            {prolongados.map((f) => (
              <li key={f.inicio} className={`cal-cartao${hoje && f.fim < hoje ? " cal-passado" : ""}`}>
                <p className="cal-cartao-titulo"><span className="cal-cartao-num">{f.dias}</span> dias de descanso</p>
                <Faixa dias={intervalo(f.inicio, f.fim)} tipo={tipoDia} nome={nomeDia} />
                <p className="cal-cartao-sub">{periodoAbrev(f.inicio, f.fim)}</p>
                <p className="cal-cartao-nota">{[...new Set(f.feriados.map((x) => x.nome))].join(", ")}</p>
              </li>
            ))}
          </ul>
        ) : <p className="cal-explica">Nenhum em {ano}.</p>}
      </section>

      <section aria-labelledby="cal-pontes" className="cal-seccao">
        <TituloSeccao base="" id="cal-pontes">
          Pontes
          <Info sobre="uma ponte"><Ler>Cada quadradinho é um dia seguido sem trabalho. Os aos quadradinhos são feriados, os azuis são os dias de férias que gasta e os outros são o fim de semana.</Ler>Um dia de férias entre um feriado e o fim de semana (ou outro feriado) dá quatro ou mais dias seguidos de descanso.</Info>
        </TituloSeccao>
        {asPontes.length ? (
          <ul className="cal-cartoes" tabIndex={0} aria-labelledby="cal-pontes">
            {asPontes.map((f) => (
              <CartaoPonte
                key={f.ferias[0]}
                f={f}
                descanso={descanso}
                passado={hoje !== null && f.ferias[0] < hoje}
                ligacao={<Link className="cal-cartao-ligacao" href={planear(f)}>Ver no planeador de férias</Link>}
              />
            ))}
          </ul>
        ) : <p className="cal-explica">Nenhuma em {ano}.</p>}
        <Legenda tipos={["ferias", "feriado", "fds"]} />
      </section>

      <section aria-labelledby="cal-meses" className="cal-seccao">
        <TituloSeccao base="" id="cal-meses">
          Mês a mês
          <Info sobre="um dia útil"><Ler>Cada quadro é um mês. Os fins de semana estão a cinzento, os feriados têm contorno e o dia de hoje está marcado. O número em cima são os dias de trabalho.</Ler>Dias úteis de cada mês: de segunda a sexta-feira, sem os feriados{local.municipal ? " (com o municipal)" : ""}{e.comCarnaval ? " e o Carnaval" : ""}.
          </Info>
        </TituloSeccao>
        <ol className="cal-meses">
          {uteis.map((m) => (
            <li key={m.mes} className="cal-mes">
              <p className="cal-mes-cabeca">
                <span className="cal-mes-nome">{MESES[m.mes - 1]}</span>
                <span className="cal-mes-uteis"><strong>{m.uteis}</strong> dias úteis</span>
              </p>
              <MesMini ano={ano} mes={m.mes} tipo={tipoDia} nome={nomeDia} hoje={hoje} />
            </li>
          ))}
        </ol>
        <div className="cal-meses-pe">
          <Legenda tipos={e.comCarnaval ? ["feriado", "fds"] : ["feriado", "facultativo", "fds"]} />
          <p className="cal-total">Total: <strong>{total}</strong> dias úteis em {ano}.</p>
        </div>
      </section>
    </div>
  );
}
