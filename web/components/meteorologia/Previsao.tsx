"use client";

/**
 * A previsão do IPMA para os próximos cinco dias: um mapa com a temperatura máxima de cada distrito e um
 * cartão para cada capital de distrito e cada ilha, com o céu, as temperaturas, a probabilidade de chuva e
 * o vento. Escolhe-se o dia; ao passar o rato num distrito, o quadro do mapa dá a previsão completa.
 */
import { useState } from "react";

import { Seletor } from "@/components/Seletor";
import { ANGULO_RUMO, ceuDoTipo, classeTemperatura, CLASSES_TEMPERATURA, RUMOS, VENTO } from "@/lib/meteoClasses";
import type { DiaPrevisao, LocalTempo } from "@/lib/meteorologia";

import { IconeTempo } from "./IconeTempo";
import { MapaCategorias } from "./MapaCategorias";

const DIA_SEMANA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long" });
const DIA_MES = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "short" });
const CAPITAIS = new Set(["Aveiro", "Beja", "Braga", "Bragança", "Castelo Branco", "Coimbra", "Évora", "Faro", "Guarda", "Leiria", "Lisboa", "Portalegre", "Porto", "Santarém", "Setúbal", "Viana do Castelo", "Vila Real", "Viseu"]);
const t = (v: number | null) => (v === null ? "—" : `${Math.round(v)} °C`);

export function rotuloDia(data: string, k: number): string {
  if (k === 0) return "Hoje";
  if (k === 1) return "Amanhã";
  const d = new Date(`${data}T12:00:00Z`);
  return DIA_SEMANA.format(d).replace(/-feira$/, "").replace(/^./, (c) => c.toUpperCase());
}
const dataCurta = (data: string) => DIA_MES.format(new Date(`${data}T12:00:00Z`)).replace(".", "");

export function DescricaoDia({ d, tipos }: { d: NonNullable<DiaPrevisao>; tipos: Record<string, string> }) {
  const [min, max, prob, tipo, vento, rumo] = d;
  return (
    <>
      {tipos[String(tipo)] ?? ""}. Mínima {t(min)}, máxima {t(max)}.
      {prob !== null && <> Probabilidade de precipitação de {Math.round(prob)}&nbsp;%.</>}
      {VENTO[vento] && <> Vento {VENTO[vento]}{RUMOS[rumo] ? ` de ${RUMOS[rumo]}` : ""}.</>}
    </>
  );
}

export function Previsao({ datas, locais, valores, tipos }: {
  datas: string[];
  locais: LocalTempo[];
  valores: Record<string, DiaPrevisao[]>;
  tipos: Record<string, string>;
}) {
  const [k, setK] = useState(0);
  // Um local por distrito do continente (a capital); nas regiões autónomas, todas as ilhas
  const continente = locais.filter((l) => !["20", "30"].includes(l.regiao)).sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  const madeira = locais.filter((l) => l.regiao === "30");
  const acores = locais.filter((l) => l.regiao === "20");
  // No mapa, cada distrito tem a previsão da sua capital
  const porRegiao: Record<string, LocalTempo> = Object.fromEntries(continente.filter((l) => CAPITAIS.has(l.nome)).map((l) => [l.regiao, l]));
  // As regiões autónomas pintam-se pela capital (Funchal e Ponta Delgada)
  const capitalRegiao = (r: string, nome: string) => locais.find((l) => l.regiao === r && l.nome.includes(nome)) ?? locais.find((l) => l.regiao === r);
  const funchal = capitalRegiao("30", "Funchal");
  const pdl = capitalRegiao("20", "Ponta Delgada");
  if (funchal) porRegiao["30"] = funchal;
  if (pdl) porRegiao["20"] = pdl;
  const cor: Record<string, string> = {};
  for (const [r, l] of Object.entries(porRegiao)) {
    const max = valores[l.id]?.[k]?.[1];
    if (max !== null && max !== undefined) cor[r] = classeTemperatura(max).id;
  }
  const Cartao = ({ l }: { l: LocalTempo }) => {
    const d = valores[l.id]?.[k];
    if (!d) return null;
    const [min, max, prob, tipo, vento, rumo] = d;
    return (
      <li className="pv-cartao">
        <span className="pv-nome">{l.nome}</span>
        <IconeTempo ceu={ceuDoTipo(tipo)} titulo={tipos[String(tipo)]} />
        <span className="pv-temp"><b>{t(max)}</b><span>{t(min)}</span></span>
        <span className="pv-extra">
          {prob !== null && <span title="Probabilidade de precipitação"><i className="pv-gota" aria-hidden="true" />{Math.round(prob)}&nbsp;%</span>}
          {VENTO[vento] && (
            <span title={`Vento ${VENTO[vento]}${RUMOS[rumo] ? ` de ${RUMOS[rumo]}` : ""}`}>
              {/* A seta aponta para onde o vento sopra */}
              {ANGULO_RUMO[rumo] !== undefined && <i className="pv-seta" aria-hidden="true" style={{ rotate: `${ANGULO_RUMO[rumo] + 180}deg` }} />}
              {VENTO[vento]}
            </span>
          )}
        </span>
        <span className="sr-only"><DescricaoDia d={d} tipos={tipos} /></span>
      </li>
    );
  };
  return (
    <div className="pv">
      <Seletor
        legenda="Dia"
        opcoes={datas.map((d, i) => ({ valor: String(i), rotulo: rotuloDia(d, i), ajuda: dataCurta(d) }))}
        valor={String(k)}
        onMudar={(v) => setK(Number(v))}
      />
      <div className="pv-corpo">
        <MapaCategorias
          nivel="distrito"
          continente={false}
          categorias={CLASSES_TEMPERATURA}
          valores={cor}
          titulo={`Temperatura máxima prevista, ${rotuloDia(datas[k], k).toLowerCase()} (${dataCurta(datas[k])})`}
          vazio="Sem previsão"
          rotuloLegenda="Temperatura máxima"
          detalhe={(c) => {
            const l = porRegiao[c];
            const d = l ? valores[l.id]?.[k] : null;
            return l && d ? (
              <span className="pv-detalhe">
                <IconeTempo ceu={ceuDoTipo(d[3])} tamanho={56} />
                <span><b>{l.nome}</b><br /><DescricaoDia d={d} tipos={tipos} /></span>
              </span>
            ) : null;
          }}
        />
        <div className="pv-listas">
          <ul className="pv-grelha">{continente.map((l) => <Cartao key={l.id} l={l} />)}</ul>
          {madeira.length > 0 && (<><p className="pv-regiao">Madeira</p><ul className="pv-grelha">{madeira.map((l) => <Cartao key={l.id} l={l} />)}</ul></>)}
          {acores.length > 0 && (<><p className="pv-regiao">Açores</p><ul className="pv-grelha">{acores.map((l) => <Cartao key={l.id} l={l} />)}</ul></>)}
        </div>
      </div>
    </div>
  );
}
