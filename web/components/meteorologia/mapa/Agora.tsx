"use client";

/** O mapa do tempo e o tempo do lugar escolhido, ligados: carregar no mapa muda o lugar, e mudar o lugar põe a marca no mapa. */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { LugarTempo } from "./LugarTempo";
import { MapaMeteo, type PontoMapa } from "./MapaMeteo";
import { estacoesDoMapa } from "@/lib/estacoes";
import { useObservacoes } from "@/lib/estacoesVivas";
import type { DadosObservacoes } from "@/lib/observacoesTipos";

const CHAVE = "lusometro:tempo-lugar";
const LISBOA: PontoMapa = { nome: "Lisboa", lat: 38.72, lon: -9.14 };
/** As ligações antigas para as partes da página única. */
const ANTIGAS: Record<string, string> = { "#mt-avisos": "avisos", "#mt-incendio": "avisos#mt-incendio", "#mt-uv": "previsao#mt-uv", "#mt-mar": "mar", "#mt-chuva": "clima", "#mt-analise": "clima#mt-analise", "#mt-clima": "clima#mt-clima", "#mt-lua": "lua", "#mt-sismos": "sismos" };

export function Agora({ obs, children }: { obs: DadosObservacoes | null; children?: React.ReactNode }) {
  const vivas = useObservacoes(obs);
  const estacoes = useMemo(() => estacoesDoMapa(vivas), [vivas]);
  const [ponto, setPonto] = useState<PontoMapa>(LISBOA);
  const quadro = useRef<HTMLElement>(null);
  const router = useRouter();
  useEffect(() => {
    const nova = ANTIGAS[window.location.hash];
    if (nova) { router.replace(`/meteorologia/${nova}`); return; }
    try { const g = JSON.parse(localStorage.getItem(CHAVE) ?? "null") as PontoMapa | null; if (g && Number.isFinite(g.lat) && Number.isFinite(g.lon)) setPonto(g); } catch { /* sem memória do navegador */ }
  }, [router]);
  const escolher = useCallback((p: PontoMapa) => {
    setPonto(p);
    try { localStorage.setItem(CHAVE, JSON.stringify(p)); } catch { /* sem memória do navegador */ }
  }, []);
  const doMapa = useCallback((p: PontoMapa) => {
    escolher(p);
    const el = quadro.current;
    if (el && el.getBoundingClientRect().top > window.innerHeight - 90) el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }, [escolher]);
  return (
    <>
      <MapaMeteo estacoes={estacoes} ponto={ponto} onPonto={doMapa} />
      <div className="ceu-corpo">
        {children}
        <section className="ceu-lugar" ref={quadro} aria-label="O tempo no lugar escolhido">
          <LugarTempo ponto={ponto} onPonto={escolher} />
        </section>
      </div>
    </>
  );
}
