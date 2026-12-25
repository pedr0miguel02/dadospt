"use client";

/**
 * O país num indicador, concelho a concelho: em agulhas (MapaAgulhas) ou no mapa de cores, com a frase do concelho que tem o
 * valor mais alto. O indicador escolhe-se na lista e, enquanto ninguém mexe, vai mudando sozinho.
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { MapaZoom } from "@/components/MapaZoom";
import { Seletor } from "@/components/Seletor";
import { classesMapa } from "@/lib/escalaMapa";
import { numero } from "@/lib/formato";
import { geometria, type Geometria } from "@/lib/mapaTerritorio";

import { MapaAgulhas } from "./MapaAgulhas";

export interface MedidaMapa { slug: string; nome: string; curto: string; unidade: string; casas: number; periodo: string; fonte: string; valores: (number | null)[] }

const DURACAO = 9000;
const NB = "\u00a0";

/** A frase do concelho com o valor mais alto, por indicador. */
function frase(m: MedidaMapa, nome: string, valor: string): [string, string, string] {
  switch (m.curto) {
    case "Preço das casas": return [`Em ${nome}, o metro quadrado custa`, valor, ""];
    case "Envelhecimento": return [`Em ${nome} há`, valor, "idosos por cada 100 jovens"];
    case "Salários": return [`Em ${nome}, o salário médio é de`, valor, ""];
    case "Médicos": return [`${nome} tem`, valor, "médicos por mil habitantes"];
    case "Turismo": return [`Em ${nome} houve`, valor, "dormidas por cada 100 habitantes"];
    default: return [`${nome}:`, valor, m.nome.toLowerCase()];
  }
}

export function Pais({ medidas, codigos, slugs }: { medidas: MedidaMapa[]; codigos: string[]; slugs: string[] }) {
  const [geo, setGeo] = useState<Geometria | null>(null);
  const [k, setK] = useState(0);
  const [modo, setModo] = useState("agulhas");
  const [parado, setParado] = useState(false);
  const [visivel, setVisivel] = useState(false);
  const [reduzido, setReduzido] = useState(true);
  const raiz = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    setReduzido(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const perto = new IntersectionObserver(([e]) => { if (e.isIntersecting) { perto.disconnect(); geometria("concelho", null, false).then(setGeo); } }, { rootMargin: "700px 0px" });
    const obs = new IntersectionObserver(([e]) => setVisivel(e.isIntersecting), { threshold: 0.35 });
    if (raiz.current) { perto.observe(raiz.current); obs.observe(raiz.current); }
    return () => { perto.disconnect(); obs.disconnect(); };
  }, []);
  const anda = !!geo && visivel && !parado && !reduzido;
  useEffect(() => {
    if (!anda) return;
    const t = window.setTimeout(() => setK((x) => (x + 1) % medidas.length), DURACAO);
    return () => window.clearTimeout(t);
  }, [anda, k, medidas.length]);

  const m = medidas[k];
  const dizer = useCallback((v: number) => { const u = m.unidade === "euros por m²" || m.unidade === "€/m²" ? "€" : m.unidade.startsWith("euros") || m.unidade.startsWith("€") ? "€" : m.unidade === "%" ? "%" : ""; return `${numero(v, u === "€" ? 0 : m.casas).replace(/\s/g, NB)}${u ? NB + u : ""}`; }, [m]);
  const { porValor, valores, porCodigo } = useMemo(() => {
    const l = codigos.flatMap((codigo, i) => (m.valores[i] === null ? [] : [{ codigo, valor: m.valores[i] as number }]));
    return { porValor: [...l].sort((a, b) => b.valor - a.valor), valores: new Map(l.map((x) => [x.codigo, x.valor])), porCodigo: classesMapa(l).porCodigo };
  }, [m, codigos]);
  const nomes = useMemo(() => new Map((geo?.formas ?? []).map((f) => [f.codigo, f.nome])), [geo]);
  const abrir = useCallback((c: string) => { const i = codigos.indexOf(c); if (i >= 0) router.push(`/concelhos/${slugs[i]}`); }, [codigos, slugs, router]);
  const nomeDe = (c: string) => nomes.get(c) ?? slugs[codigos.indexOf(c)].split("-").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ");
  const alto = porValor[0], baixo = porValor[porValor.length - 1];
  const [antes, valor, depois] = frase(m, nomeDe(alto.codigo), dizer(alto.valor));

  return (
    <div className="inicio-duas" ref={raiz} onPointerDown={() => setParado(true)}>
      <div className="pais-texto">
        <div className="pais-frase" key={m.slug}>
          <h2 id="pais">{antes} <b>{valor}</b>{depois && ` ${depois}`}<Info rotulo="Como se lê este gráfico"><Ler>Cada agulha é um concelho: quanto mais alta e mais escura, maior é o valor. Escolha outro assunto nos botões, ou veja o mesmo num mapa pintado, e toque num concelho para saber o número dele.</Ler></Info></h2>
          <p><Link href={`/indicadores/${m.slug}`}>{m.nome}</Link>, {m.periodo}. Do outro lado está {nomeDe(baixo.codigo)}, com {dizer(baixo.valor)}. Fonte: {m.fonte}.</p>
        </div>
        <div className="pais-escolha" role="group" aria-label="O que o mapa mostra">
          {medidas.map((x, i) => <button key={x.slug} type="button" aria-pressed={i === k} data-anda={(i === k && anda) || undefined} onClick={() => { setK(i); setParado(true); }}>{x.curto}</button>)}
        </div>
        <Seletor legenda="" valor={modo} onMudar={setModo} opcoes={[{ valor: "agulhas", rotulo: "Agulhas" }, { valor: "mapa", rotulo: "Mapa" }]} />
      </div>
      <div className="pais-mapa" data-modo={modo}>
        {geo && modo === "agulhas" && <MapaAgulhas geo={geo} valores={valores} dizer={dizer} destaque={alto.codigo} aoAbrir={abrir} />}
        {geo && modo === "mapa" && (
          <MapaZoom vista={geo.vista} max={7} role="group" aria-label={`Mapa dos concelhos: ${m.nome}`}>
            {geo.formas.map((f) => {
              const v = valores.get(f.codigo), c = porCodigo.get(f.codigo);
              return <path key={f.codigo} d={f.d} fillRule="evenodd" className={`mvi-area ${c === undefined ? "vazia" : `mapa-${c + 1}`}`} data-dica={`${f.nome}: ${v === undefined ? "sem valor publicado" : dizer(v)}`} onClick={() => abrir(f.codigo)} />;
            })}
          </MapaZoom>
        )}
      </div>
    </div>
  );
}
