"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import "./emMovimento.css";

import { useEffect, useRef } from "react";

const X = "M6 6l12 12M18 6L6 18";
function Traco({ d, id }: { d: string; id?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" id={id}><path d={d} /></svg>;
}

/** Os tipos de transporte, com um desenho simples de cada um visto de frente (o barco, de lado). */
const MODOS = [
  ["", "Tudo", "M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z"],
  ["metro", "Metro", "M4 20V11.500a8 8 0 0 1 16 0V20M8.500 16.500V11a3.500 3.500 0 0 1 7 0v5.500zM9.500 20l1-1.500M14.500 20l-1-1.500M8.500 13h7"],
  ["comboio", "Comboio", "M6 13.500V7a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v6.500a3.500 3.500 0 0 1-3.500 3.500h-5A3.500 3.500 0 0 1 6 13.500zM6 10h12M9 17l-3 4M15 17l3 4M9.500 13.500v.01M14.500 13.500v.01"],
  ["bus", "Autocarro", "M5 17.500V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v10.500zM5 12.500h14M8 17.500V20M16 17.500V20M8.500 15v.01M15.500 15v.01M2.500 8.500v3M21.500 8.500v3"],
  ["eletrico", "Elétrico", "M7 18.500l-1-7L7.500 8h9l1.500 3.500-1 7zM6 12.500h12M12 8V4.500M8.500 3l3.500 1.500L15.500 3M12 15.500v.01M9 18.500V21M15 18.500V21"],
  ["barco", "Barco", "M3 14.500h18L18.500 20h-13zM6.500 14.500V10h8l3 4.500M10.500 10V6h3v4"],
] as const;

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
            <button id="emv-b-greve" type="button" hidden><Traco d="M12 4.200L21.300 19.800H2.700zM12 10.200v4.200M12 17.100v.1" /><span /><Traco d="M9 5l7 7-7 7" /></button>
            <div id="emv-tipos" role="group" aria-label="Tipo de transporte no mapa">
              {MODOS.map(([m, nome, d]) => <button type="button" key={nome} data-m={m} aria-pressed={!m}><Traco d={d} /><span>{nome}</span></button>)}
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
