"use client";

/** As rotas do ano, da EMSA: o mapa (motor.js), a escolha do tipo de navio e os sítios mais atravessados. */
import { useEffect, useRef, useState } from "react";

import { TituloSeccao } from "@/components/TituloSeccao";

import type { Rotas, Zona } from "./motor";
import { MAR, RAMPA } from "./rampa";

export interface Pico { chave: string; tipo: string; nome: string; frase: string; n: number; lon: number; lat: number }
const NB = "\u00a0", mil = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\u00a0|\s/g, NB);
const TIPOS: [string, string][] = [["tudo", "Todos"], ["carga", "Carga"], ["tanque", "Navios-tanque"], ["passageiros", "Passageiros"], ["pesca", "Pesca"], ["outros", "Outros"]];
const ZONAS: [Zona, string][] = [["tudo", "Todo o mar"], ["continente", "Continente"], ["acores", "Açores"], ["madeira", "Madeira"]];
const Traco = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

/** A faixa de cores da legenda: a tabela do mapa por cima da cor da água. */
const FAIXA = `linear-gradient(90deg, ${RAMPA.map(([p, [r, g, b, a]]) => `rgb(${[r, g, b].map((v, i) => Math.round(v * (a / 255) + MAR[i] * (1 - a / 255))).join(" ")}) ${p * 100}%`).join(", ")})`;

export function RotasDoAno({ ano, teto, caixa, picos }: { ano: number; teto: number; caixa: number[]; picos: Pico[] }) {
  const div = useRef<HTMLDivElement>(null), motor = useRef<Rotas | null>(null), [tipo, setTipo] = useState("tudo"), [zona, setZona] = useState<Zona | null>("tudo"), [fase, setFase] = useState<"espera" | "pronto" | "falha">("espera");
  useEffect(() => {
    let morto = false;
    const olha = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      olha.disconnect();
      import("./motor.js").then((m) => m.abrirRotas(div.current!, { ano, teto, caixa, tipo: "tudo", zona: setZona, picos: picos.map((p) => ({ n: p.nome, tipo: p.tipo, lon: p.lon, lat: p.lat, texto: `${p.nome}: ${mil(p.n)}` })) }))
        .then((m) => { if (morto) m.fechar(); else { motor.current = m; setFase("pronto"); } }).catch(() => { if (!morto) setFase("falha"); });
    }, { rootMargin: "400px" });
    if (div.current) olha.observe(div.current);
    return () => { morto = true; olha.disconnect(); motor.current?.fechar(); motor.current = null; };
  }, [ano, teto, caixa, picos]);
  const escolher = (k: string) => { setTipo(k); motor.current?.tipo(k).catch(() => setFase("falha")); };
  return (
    <section className="nau-rotas" data-fundo="marinho" aria-labelledby="nau-rotas">
      <TituloSeccao id="nau-rotas" fonte={`Fonte: Agência Europeia da Segurança Marítima (EMSA), através da EMODnet, ${ano}`} ler={<>O mar está dividido em quadrados com um quilómetro de lado. Quanto mais claro, mais vezes os percursos dos navios atravessaram esse quadrado durante o ano de {ano}. A escala é logarítmica: cada marca vale dez vezes a anterior. Os percursos são refeitos pela EMSA com as posições que os navios emitem. Um navio que passe todos os dias conta de todas as vezes, e os barcos pequenos, que não são obrigados a emitir a posição, quase não aparecem.</>}>As rotas mais usadas em {ano}</TituloSeccao>
      <div className="nau-abas" role="group" aria-label="Tipo de navio" data-sem-imagem="">{TIPOS.map(([k, n]) => <button key={k} type="button" aria-pressed={tipo === k} onClick={() => escolher(k)}>{n}</button>)}</div>
      <div className="nau-carta">
        <div ref={div} className="nau-mapa" role="region" aria-label={`Mapa das rotas dos navios no mar português em ${ano}. As maiores linhas seguem ao longo da costa do continente, do cabo Finisterra ao estreito de Gibraltar.`} />
        <div className="nau-vistas" role="group" aria-label="Zona do mapa" data-sem-imagem="">{ZONAS.map(([z, n]) => <button key={z} type="button" aria-pressed={zona === z} onClick={() => motor.current?.ver(z)}>{n}</button>)}</div>
        <div className="nau-regua" role="group" aria-label="Comandos do mapa" data-sem-imagem=""><button type="button" onClick={() => motor.current?.aproximar(1)} aria-label="Aproximar"><Traco d="M12 5v14M5 12h14" /></button><button type="button" onClick={() => motor.current?.aproximar(-1)} aria-label="Afastar"><Traco d="M5 12h14" /></button></div>
        {fase !== "pronto" && <p className="nau-recado" role="status">{fase === "espera" ? "A abrir o mapa…" : "O mapa não abriu. Recarregue a página para voltar a tentar."}</p>}
      </div>
      <div className="nau-escala-rotas" aria-label="Vezes que cada quadrado de um quilómetro foi atravessado"><i style={{ background: FAIXA }} aria-hidden="true" /><ol>{[1, 10, 100, 1_000, 10_000].map((v) => <li key={v} style={{ "--p": Math.log1p(v) / Math.log1p(teto) } as React.CSSProperties}>{mil(v)}</li>)}</ol><p>travessias de cada quilómetro quadrado durante o ano</p></div>
      <ol className="nau-picos">{picos.map((p) => <li key={p.chave}><b>{mil(p.n)}</b><h3>{p.nome}</h3><p>{p.frase}</p></li>)}</ol>
    </section>
  );
}
