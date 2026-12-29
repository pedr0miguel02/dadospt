"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import "./emMovimento.css";

import { useEffect, useRef } from "react";

const X = "M6 6l12 12M18 6L6 18";
function Traco({ d, id }: { d: string; id?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" id={id}><path d={d} /></svg>;
}

/**
 * O mapa «Em movimento». O React só desenha a estrutura: o mapa, os veículos e os resultados são postos por nucleo.js, que só
 * é pedido depois de a página abrir (traz o MapLibre e o Three.js).
 */
export function EmMovimento({ notas }: { notas: React.ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let desmonta: (() => void) | null = null, saiu = false;
    import("./nucleo.js").then((m) => { if (!saiu && raiz.current) desmonta = m.monta(raiz.current); }).catch(() => {
      const t = document.getElementById("emv-e-txt");
      if (t) t.textContent = "Não foi possível abrir o mapa. Recarregue a página.";
    });
    return () => { saiu = true; desmonta?.(); };
  }, []);
  return (
    <div className="emv" id="emv" ref={raiz} data-vista="mapa" data-direto="nao">
      <div id="emv-palco">
        <div id="emv-mapa" role="region" aria-label="Mapa dos transportes em circulação" />
        <canvas id="emv-etiq" aria-hidden="true" />
        <div id="emv-balao" aria-hidden="true" />
        <p id="emv-recado" role="status" hidden />
        <a id="emv-cred" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenMapTiles © OpenStreetMap</a>
        <div id="emv-filtro" hidden>
          <i id="emv-f-cor" /><div><b id="emv-f-nome" /> <span id="emv-f-emp" /></div>
          <button type="button" className="emv-fecha" id="emv-f-x" aria-label="Mostrar todas as linhas"><Traco d={X} /></button>
        </div>
        <div id="emv-regua" role="group" aria-label="Comandos do mapa">
          <button type="button" id="emv-b-3d" aria-pressed="true" aria-label="Prédios em 3D ao aproximar">3D</button>
          <button type="button" id="emv-b-eu" aria-label="Ir para onde estou"><Traco d="M12 3v3M12 18v3M3 12h3M18 12h3M12 7.500a4.500 4.500 0 1 0 0 9a4.500 4.500 0 1 0 0-9" /></button>
          <button type="button" id="emv-b-norte" aria-label="Virar para norte">
            <svg viewBox="0 0 24 24" id="emv-ag" aria-hidden="true"><path d="M12 2.500l4.600 9.500H7.400z" fill="#e5484d" stroke="none" /><path d="M12 21.500l4.600-9.500H7.400z" fill="currentColor" stroke="none" opacity=".4" /></svg>
          </button>
          <button type="button" id="emv-b-mais" aria-label="Aproximar"><Traco d="M12 5v14M5 12h14" /></button>
          <button type="button" id="emv-b-menos" aria-label="Afastar"><Traco d="M5 12h14" /></button>
        </div>
        <div id="emv-espera"><div><p id="emv-e-txt">A preparar o mapa</p><div className="emv-e-calha"><i id="emv-e-bar" /></div></div></div>
      </div>
      <aside id="emv-painel" aria-label="Itinerários e transportes">
        <button type="button" id="emv-pega" aria-label="Abrir ou fechar o painel" />
        <header id="emv-cab"><h1>Em movimento</h1><time id="emv-hora" aria-label="Hora de Lisboa">{"\u00a0"}</time></header>
        <form id="emv-rota" autoComplete="off" action="#">
          <span id="emv-traco" aria-hidden="true" />
          <div className="emv-campo" id="emv-c-de">
            <label htmlFor="emv-de">De</label>
            <input id="emv-de" type="search" placeholder="Rua, sítio ou estação" enterKeyHint="search" autoComplete="off" />
            <button type="button" className="emv-tira" data-c="de" aria-label="Apagar o ponto de partida" hidden><Traco d={X} /></button>
          </div>
          <div className="emv-campo" id="emv-c-para">
            <label htmlFor="emv-para">Para</label>
            <input id="emv-para" type="search" placeholder="Para onde quer ir?" enterKeyHint="search" autoComplete="off" />
            <button type="button" className="emv-tira" data-c="para" aria-label="Apagar o destino" hidden><Traco d={X} /></button>
          </div>
          <button type="button" id="emv-troca" aria-label="Trocar partida e destino"><Traco d="M8 4v15M4.500 15.500L8 19l3.500-3.500M16 20V5M12.500 8.500L16 5l3.500 3.500" /></button>
        </form>
        <div id="emv-corpo">
          <section id="emv-v-lista" aria-label="Sítios encontrados" />
          <section id="emv-v-rota" aria-label="Itinerários">
            <div id="emv-quando">
              <div className="emv-abas" role="group" aria-label="Quando">
                <button type="button" data-q="agora" aria-pressed="true">Sair agora</button>
                <button type="button" data-q="sair" aria-pressed="false">Sair às</button>
                <button type="button" data-q="chegar" aria-pressed="false">Chegar até</button>
              </div>
              <div className="emv-hora-dia"><select id="emv-dq" aria-label="Dia" hidden /><input type="time" id="emv-hq" aria-label="Hora" hidden /></div>
            </div>
            <div id="emv-modos" role="group" aria-label="Transportes a usar" />
            <div id="emv-opcoes" aria-live="polite" />
          </section>
          <section id="emv-v-passos" aria-label="Passos do itinerário" />
          <section id="emv-v-mapa" aria-label="Transportes no mapa">
            <div className="emv-abas" id="emv-zonas" role="group" aria-label="Zona">
              <button type="button" data-v="lx">Lisboa</button><button type="button" data-v="po">Porto</button><button type="button" data-v="ma">Madeira</button><button type="button" data-v="at">Alto Tâmega</button><button type="button" data-v="pt">País</button>
            </div>
            <div id="emv-proc"><Traco d="M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M16.500 16.500L21 21" /><input id="emv-q" type="search" placeholder="Procurar linha ou estação" autoComplete="off" aria-label="Procurar linha ou estação" /></div>
            <div id="emv-res" hidden />
            <h2>A circular nesta vista</h2>
            <div id="emv-grupos" role="group" aria-label="Empresas no mapa: tocar para esconder ou mostrar" />
            <p id="emv-estado" />
            <button id="emv-b-avisos" type="button" hidden><b /><span /><Traco d="M9 5l7 7-7 7" /></button>
            <details id="emv-notas"><summary>Fontes e notas</summary>{notas}</details>
          </section>
          <section id="emv-v-avisos" aria-label="Avisos das empresas" />
          <section id="emv-ficha" aria-label="Estação" />
          <section id="emv-cartao" aria-label="Veículo" />
        </div>
      </aside>
    </div>
  );
}
