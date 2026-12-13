"use client";

/**
 * Precipitação diária por concelho do continente (IPMA). Por cima do mapa, uma linha com os dias
 * guardados: a altura de cada barra é o número de concelhos com 1 mm ou mais nesse dia; escolher
 * uma barra mostra esse dia no mapa.
 */
import { useEffect, useRef, useState } from "react";

import { MapaTerritorio } from "@/components/MapaTerritorio";
import type { ClasseMapa } from "@/lib/escalaMapa";
import { geometria as carregar, type Geometria } from "@/lib/mapaTerritorio";

/** Classes fixas, iguais em todos os dias, para os dias se poderem comparar (muitos concelhos sem chuva). */
const LIMITES = [1, 5, 10, 20];
const ROTULOS = ["Menos de 1", "1 a 5", "5 a 10", "10 a 20", "20 ou mais"];
function escala(linhas: { codigo: string; valor: number }[]): { porCodigo: Map<string, number>; classes: ClasseMapa[] } {
  const porCodigo = new Map(linhas.map((l) => [l.codigo, LIMITES.filter((x) => l.valor >= x).length]));
  return { porCodigo, classes: ROTULOS.map((rotulo, indice) => ({ indice, rotulo })) };
}

const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "short", day: "numeric", month: "long" });
const MES = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", month: "short" });
const data = (d: string) => new Date(`${d}T12:00:00Z`);
const dia = (d: string) => DIA.format(data(d)).replace(/\./g, "");
const DIA_LONGO = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const diaLongo = (d: string) => DIA_LONGO.format(data(d)).replace(/^./, (c) => c.toUpperCase());

export function Precipitacao({ datas, valores, url }: { datas: string[]; valores: Record<string, Record<string, number>>; url: string }) {
  const [geo, setGeo] = useState<Geometria | null>(null);
  // No telemóvel as barras deslizam para o lado (cada uma tem pelo menos 24 px, para se tocar sem
  // errar o dia): começa nos dias mais recentes, à direita.
  const barras = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = barras.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);
  // Abre no dia mais recente com chuva em algum concelho (um dia seco daria um mapa vazio); sem nenhum, o último
  const [periodo, setPeriodo] = useState(() => [...datas].reverse().find((d) => Object.values(valores[d] ?? {}).some((v) => v >= 1)) ?? datas[datas.length - 1]);
  useEffect(() => {
    let vivo = true;
    carregar("concelho", null, true).then((g) => { if (vivo) setGeo(g); });
    return () => { vivo = false; };
  }, []);
  const comChuva = datas.map((d) => ({ d, n: Object.values(valores[d] ?? {}).filter((v) => v >= 1).length, total: Object.keys(valores[d] ?? {}).length }));
  const max = Math.max(...comChuva.map((x) => x.n), 1);
  const escolhido = comChuva.find((x) => x.d === periodo);
  return (
    <>
      <div className="mt-dias">
        <div className="mt-dias-cabeca">
          <p className="mt-dias-titulo">Quantos concelhos tiveram chuva em cada dia</p>
          {escolhido && (
            <p className="mt-dias-escolhido" aria-live="polite">
              <span className="mt-dias-dia">{diaLongo(escolhido.d)}</span>
              <span><b>{escolhido.n}</b> de {escolhido.total} concelhos com 1{"\u00a0"}mm ou mais</span>
            </p>
          )}
        </div>
        <p className="mt-dias-ajuda">Cada barra é um dia: quanto mais alta, mais concelhos tiveram chuva. Escolha um dia para o ver no mapa.</p>
        <ol className="mt-dias-barras" ref={barras}>
          {comChuva.map((x, k) => {
            const primeiroDoMes = k === 0 || x.d.slice(8) === "01";
            return (
              <li key={x.d}>
                <button
                  type="button"
                  aria-pressed={x.d === periodo}
                  aria-label={`${dia(x.d)}: ${x.n} concelhos com 1 mm ou mais`}
                  title={`${dia(x.d)}: ${x.n} concelhos`}
                  onClick={() => setPeriodo(x.d)}
                >
                  <span className="mt-dias-barra" style={{ height: `${Math.max((x.n / max) * 100, 3)}%`, "--k": k } as React.CSSProperties} />
                </button>
                <span className="mt-dias-rotulo" aria-hidden="true">
                  {Number(x.d.slice(8))}
                  {primeiroDoMes ? <small>{MES.format(data(x.d)).replace(".", "")}</small> : null}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <MapaTerritorio
        nome="Precipitação acumulada no dia"
        nivel="concelho"
        geometria={geo}
        periodo={periodo}
        onPeriodo={setPeriodo}
        semSeletorPeriodo
        dados={{ periodos: datas, frequencia: "diaria", unidade: "milímetros", casas: 1, continente: true, valores, total: {}, fonte: "IPMA", url }}
        escala={escala}
        textos={{
          porNivel: "por concelho",
          ficheiro: "concelhos",
          todos: "todos os concelhos",
          descricao: "Concelhos do continente. Média da precipitação acumulada das 0 às 24 horas na área de cada concelho.",
          rotuloTotal: () => "",
          fonteImagem: "Fonte: IPMA.",
        }}
      />
    </>
  );
}
