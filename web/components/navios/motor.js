// Os dois mapas da página «Navios em direto», em MapLibre: as embarcações em direto (com o mapa de fundo de «Em movimento») e as rotas do ano.
import * as maplibre from "maplibre-gl/dist/maplibre-gl-csp";

import { BASE, abreIndice } from "../emMovimento/ligacao.js";
import { TONS, estilo, protocolos } from "../emMovimento/mapa.js";
import { GRUPOS, anda, casco, nomeDe } from "./frota";
import { MAR, RAMPA } from "./rampa";

const ml = maplibre.default ?? maplibre;
const NADA = { type: "FeatureCollection", features: [] }, REDES = { metro: NADA, metro1: NADA, est: NADA, cp: NADA };
const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches, escuro = () => document.documentElement.getAttribute("data-theme") === "dark";
const FALAS = {
  "CooperativeGesturesHandler.WindowsHelpText": "Para aproximar, use Ctrl e a roda do rato",
  "CooperativeGesturesHandler.MacHelpText": "Para aproximar, use ⌘ e a roda do rato",
  "CooperativeGesturesHandler.MobileHelpText": "Use dois dedos para mover o mapa",
};

/** A costa e os países à volta (Eurostat), para onde o mapa de fundo não chega. */
let terra = null;
function abreTerra() {
  terra ??= fetch("/mapas/espaco-aereo.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then((d) => ({
    type: "FeatureCollection",
    features: d.terra.map(([pais, f, aneis]) => ({
      type: "Feature", properties: { pais },
      geometry: { type: "MultiPolygon", coordinates: aneis.map((a) => { let x = 0, y = 0; const p = []; for (let i = 0; i < a.length; i += 2) p.push([(x += a[i]) / f, (y += a[i + 1]) / f]); p.push(p[0]); return [p]; }) },
    })),
  })).catch((e) => { terra = null; throw e; });
  return terra;
}
async function preparar() {
  const [indice, costa] = await Promise.all([abreIndice(), abreTerra()]);
  ml.setWorkerUrl(`${BASE}gerado/${indice.programas}/leitor.js`);
  protocolos(ml, indice);
  return costa;
}
const mapaNovo = (caixa, mais) => new ml.Map({
  container: caixa, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, renderWorldCopies: false, refreshExpiredTiles: false, cooperativeGestures: true, locale: FALAS,
  canvasContextAttributes: { antialias: true, preserveDrawingBuffer: true }, ...mais,
});

/* ---------- embarcações em direto ---------- */
const LIMITES = { lisboa: [[-9.52, 38.535], [-9.0, 38.765]], madeira: [[-17.32, 32.36], [-16.2, 33.14]], continente: [[-10.6, 36.7], [-7.3, 42]], acores: [[-31.5, 36.8], [-24.8, 39.8]] };
const FC = (features) => ({ type: "FeatureCollection", features });
/** Metros por píxel do mapa. */
const escala = (z, lat) => (78271.517 * Math.cos((lat * Math.PI) / 180)) / 2 ** z;

/** O desenho de uma embarcação vista de cima, com a proa para norte; parada e sem proa conhecida, um círculo. */
function imagem(cor, borda, forma) {
  const D = 3, T = 30, c = document.createElement("canvas"); c.width = c.height = T * D;
  const x = c.getContext("2d"); x.scale(D, D); x.translate(T / 2, T / 2); x.fillStyle = cor; x.strokeStyle = borda; x.lineWidth = 2; x.lineJoin = "round"; x.beginPath();
  if (forma === "ponto") x.arc(0, 0, 5.2, 0, 7);
  else { const a = forma === "anda" ? [-12.5, 5.2, 10.5] : [-9.5, 4, 8]; x.moveTo(0, a[0]); x.bezierCurveTo(a[1] * 0.75, a[0] * 0.52, a[1], a[0] * 0.3, a[1], 0); x.lineTo(a[1] * 0.82, a[2]); x.lineTo(-a[1] * 0.82, a[2]); x.lineTo(-a[1], 0); x.bezierCurveTo(-a[1], a[0] * 0.3, -a[1] * 0.75, a[0] * 0.52, 0, a[0]); x.closePath(); }
  x.stroke(); x.fill();
  if (forma === "anda") { x.fillStyle = borda; x.globalAlpha = 0.9; x.beginPath(); x.moveTo(0, -7.2); x.lineTo(2.3, -0.8); x.lineTo(-2.3, -0.8); x.fill(); }
  return { data: x.getImageData(0, 0, T * D, T * D), razao: D };
}

export async function abrirVivo(caixa, frota, diz) {
  const costa = await preparar(), folga = () => (caixa.clientWidth < 560 ? 18 : 44);
  let tom = escuro() ? "noite" : "dia", eleito = null, passos = null, vista = "lisboa", mudo = 0, ultimo = 0, quadro = 0, morto = false;
  const map = mapaNovo(caixa, { style: estilo(tom, REDES), bounds: LIMITES.lisboa, fitBoundsOptions: { padding: folga() }, minZoom: 4.6, maxZoom: 17.5, maxBounds: [[-36, 28], [-3, 45.5]] });
  map.on("error", (e) => console.warn("mapa:", e.error?.message || e));
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();

  function camadas() {
    const c = TONS[tom], ponto = ["match", ["get", "g"], ...Object.entries(GRUPOS).flatMap(([k, g]) => [k, g[tom]]), "#888"];
    // A costa dos Açores e dos países à volta, por baixo do mapa de fundo, que só tem o continente e a Madeira
    const primeira = map.getStyle().layers.find((l) => l["source-layer"])?.id;
    map.addSource("nau-terra", { type: "geojson", data: costa });
    map.addLayer({ id: "nau-terra", type: "fill", source: "nau-terra", paint: { "fill-color": c.terra } }, primeira);
    for (const id of ["nau-rasto", "nau-cascos", "nau-navios", "nau-eleito"]) map.addSource(id, { type: "geojson", data: NADA });
    for (const [k, g] of Object.entries(GRUPOS)) for (const forma of ["anda", "para", "ponto"]) { const i = imagem(g[tom], tom === "dia" ? "#ffffff" : "#071326", forma); map.addImage(`nau-${k}-${forma}`, i.data, { pixelRatio: i.razao }); }
    map.addLayer({ id: "nau-rasto-b", type: "line", source: "nau-rasto", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": c.caso, "line-width": 5.5, "line-opacity": 0.8 } });
    map.addLayer({ id: "nau-rasto", type: "line", source: "nau-rasto", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "cor"], "line-width": 2.6 } });
    map.addLayer({ id: "nau-eleito", type: "circle", source: "nau-eleito", paint: { "circle-radius": ["get", "r"], "circle-color": ["get", "cor"], "circle-opacity": 0.16, "circle-stroke-color": ["get", "cor"], "circle-stroke-width": 2 } });
    map.addLayer({ id: "nau-cascos-b", type: "line", source: "nau-cascos", layout: { "line-join": "round" }, paint: { "line-color": tom === "dia" ? "#ffffff" : "#071326", "line-width": 3.2 } });
    map.addLayer({ id: "nau-cascos", type: "fill", source: "nau-cascos", paint: { "fill-color": ponto } });
    map.addLayer({
      id: "nau-navios", type: "symbol", source: "nau-navios",
      layout: { "icon-image": ["concat", "nau-", ["get", "g"], "-", ["get", "f"]], "icon-rotate": ["get", "p"], "icon-rotation-alignment": "map", "icon-allow-overlap": true, "icon-ignore-placement": true, "symbol-sort-key": ["get", "o"], "icon-size": ["interpolate", ["linear"], ["zoom"], 5, ["*", 0.55, ["get", "t"]], 10, ["*", 0.85, ["get", "t"]], 14, ["*", 1.1, ["get", "t"]]] },
    });
    map.addLayer({
      id: "nau-nomes", type: "symbol", source: "nau-navios", minzoom: 8, filter: ["all", ["!=", ["get", "n"], ""], ["any", [">", ["zoom"], 12.6], [">", ["get", "o"], 60]]],
      layout: { "text-field": ["get", "n"], "text-font": ["Forte"], "text-size": 12.5, "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": ["get", "d"], "text-justify": "auto", "text-max-width": 12, "text-padding": 3, "symbol-sort-key": ["-", 0, ["get", "o"]] },
      paint: { "text-color": c.texto, "text-halo-color": c.halo, "text-halo-width": 1.8 },
    });
    desenhar(performance.now(), true); mostrarPassos();
  }
  function desenhar(agora) {
    if (morto || !map.getSource("nau-navios")) return;
    ultimo = agora; frota.avancar(agora);
    const z = map.getZoom(), pontos = [], cascos = [];
    let e = null;
    for (const n of frota.navios.values()) {
      const cor = GRUPOS[n.grupo][tom], mexe = anda(n), proa = n.proa ?? (mexe ? n.rumo : null), real = proa !== null && n.comprimento && n.boca && n.comprimento / escala(z, n.lat) > 26, L = n.comprimento ?? 12;
      const p = { id: n.id, g: n.grupo, f: proa === null ? "ponto" : mexe ? "anda" : "para", p: proa ?? 0, n: n.nome ? nomeDe(n) : "", o: L + (mexe ? 400 : 0), d: real ? n.comprimento / escala(z, n.lat) / 25 + 0.7 : 1.15, t: L < 25 ? 0.72 : L < 70 ? 0.86 : L < 150 ? 1 : 1.16 };
      if (real) cascos.push({ type: "Feature", properties: { id: n.id, g: n.grupo }, geometry: { type: "Polygon", coordinates: [casco(n, proa)] } });
      // Com o casco desenhado à medida, o símbolo sai e fica só o nome
      pontos.push({ type: "Feature", properties: real ? { ...p, t: 0.001 } : p, geometry: { type: "Point", coordinates: [n.lon, n.lat] } });
      if (n.id === eleito) e = { type: "Feature", properties: { cor, r: real ? Math.max(20, n.comprimento / escala(z, n.lat) / 2 + 9) : 19 }, geometry: { type: "Point", coordinates: [n.lon, n.lat] } };
    }
    map.getSource("nau-navios").setData(FC(pontos)); map.getSource("nau-cascos").setData(FC(cascos)); map.getSource("nau-eleito").setData(e ? FC([e]) : NADA);
  }
  function mostrarPassos() {
    const f = map.getSource("nau-rasto"), n = eleito && frota.navios.get(eleito);
    f?.setData(passos && n ? { type: "Feature", properties: { cor: GRUPOS[n.grupo][tom] }, geometry: { type: "LineString", coordinates: [...passos.map(([x, y]) => [x / 1e5, y / 1e5]), [n.lon0, n.lat0]] } } : NADA);
  }
  const vazio = () => { const b = map.getBounds(); diz.vazio(frota.navios.size > 0 && ![...frota.navios.values()].some((n) => b.contains([n.lon, n.lat]))); };
  /** De perto, a embarcação anda dez vezes por segundo; de longe, uma: não se nota e poupa a bateria. */
  function passo(agora) { quadro = requestAnimationFrame(passo); if (!document.hidden && agora - ultimo > (calmo() ? 2_000 : map.getZoom() > 13 ? 100 : 900)) desenhar(agora); }
  map.on("style.load", camadas);
  map.on("moveend", () => { vazio(); if (vista && performance.now() > mudo) diz.vista((vista = null)); });
  map.on("zoom", () => { if (performance.now() - ultimo > 60) desenhar(performance.now()); });
  map.on("click", (e) => {
    const p = e.point, r = 16, f = map.queryRenderedFeatures([[p.x - r, p.y - r], [p.x + r, p.y + r]], { layers: ["nau-navios", "nau-cascos"] }).map((x) => frota.navios.get(x.properties.id)).filter(Boolean)
      .map((n) => { const q = map.project([n.lon, n.lat]); return [Math.hypot(q.x - p.x, q.y - p.y), n.id]; }).sort((a, b) => a[0] - b[0]);
    diz.eleito(f[0]?.[1] ?? null);
  });
  map.on("mousemove", (e) => { map.getCanvas().style.cursor = map.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], { layers: ["nau-navios", "nau-cascos"].filter((l) => map.getLayer(l)) }).length ? "pointer" : ""; });
  const tema = new MutationObserver(() => { const t = escuro() ? "noite" : "dia"; if (t !== tom) { tom = t; map.setStyle(estilo(tom, REDES), { diff: false }); } });
  tema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  quadro = requestAnimationFrame(passo);
  await new Promise((k) => map.once("load", k));
  vazio();
  return {
    ver(v) { mudo = performance.now() + 1_900; diz.vista((vista = v)); map.fitBounds(LIMITES[v], { padding: folga(), duration: calmo() ? 0 : 1_300, essential: true }); },
    eleger(id, ir) {
      if (id !== eleito) passos = null;
      eleito = id; desenhar(performance.now()); mostrarPassos();
      const n = id && frota.navios.get(id);
      if (n && ir) map.flyTo({ center: [n.lon, n.lat], zoom: anda(n) ? Math.max(Math.min(map.getZoom(), 13), 11.4) : Math.max(map.getZoom(), n.comprimento > 60 ? 13.8 : 14.6), duration: calmo() ? 0 : 1_500, essential: true });
    },
    rasto(c) { passos = c; mostrarPassos(); },
    aproximar(z) { map.easeTo({ zoom: map.getZoom() + z, duration: calmo() ? 0 : 300 }); },
    largar(sim) { map.cooperativeGestures[sim ? "disable" : "enable"](); setTimeout(() => map.resize(), 60); },
    fechar() { morto = true; cancelAnimationFrame(quadro); tema.disconnect(); map.remove(); },
  };
}

/* ---------- rotas do ano ---------- */
function tabela() {
  const t = new Uint8ClampedArray(1024);
  for (let i = 0; i < 256; i++) {
    const v = i / 255, k = Math.max(1, RAMPA.findIndex(([p]) => p >= v)), [a, ca] = RAMPA[k - 1], [b, cb] = RAMPA[k], f = (v - a) / (b - a);
    for (let n = 0; n < 4; n++) t[i * 4 + n] = ca[n] + (cb[n] - ca[n]) * f;
  }
  return t;
}
const LUGARES = [["Lisboa", -9.14, 38.74, 0], ["Porto", -8.6, 41.16, 0], ["Sines", -8.86, 37.95, 1], ["Faro", -7.92, 37.03, 1], ["Funchal", -16.93, 32.7, 0], ["Porto Santo", -16.35, 33.08, 1], ["Ponta Delgada", -25.67, 37.78, 0], ["Horta", -28.7, 38.58, 1], ["Angra do Heroísmo", -27.22, 38.7, 1], ["Flores", -31.2, 39.45, 1], ["Aveiro", -8.63, 40.64, 1], ["Setúbal", -8.87, 38.54, 1], ["Gibraltar", -5.6, 36.15, 1], ["Vigo", -8.65, 42.24, 1], ["Las Palmas", -15.45, 28.1, 1], ["Casablanca", -7.55, 33.5, 1], ["Peniche", -9.33, 39.36, 2], ["Viana do Castelo", -8.8, 41.7, 2], ["Portimão", -8.52, 37.16, 2], ["Figueira da Foz", -8.83, 40.15, 2]];
const ZONAS = { tudo: [[-32.6, 31.6], [-6.6, 42.6]], continente: [[-11.4, 36.2], [-7.2, 42]], acores: [[-31.9, 36.4], [-24.4, 40.1]], madeira: [[-17.9, 32.1], [-15.9, 33.4]] };

export async function abrirRotas(caixa, o) {
  const costa = await preparar(), [oe, su, es, no] = o.caixa, cores = tabela(), prontas = new Map(), folga = () => (caixa.clientWidth < 560 ? 6 : 20);
  const tela = document.createElement("canvas"); tela.width = 2; tela.height = 2;
  /** @param {string} k */
  const pintar = async (k) => {
    if (!prontas.has(k)) {
      const r = await fetch(`/dados/navios/rotas/${o.ano}-${k}.webp`);
      if (!r.ok) throw new Error(`rotas ${k}: ${r.status}`);
      prontas.set(k, await createImageBitmap(await r.blob()));
    }
    const b = prontas.get(k); tela.width = b.width; tela.height = b.height;
    const x = tela.getContext("2d", { willReadFrequently: true }); x.drawImage(b, 0, 0);
    const im = x.getImageData(0, 0, b.width, b.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const v = d[i] * 4; d[i] = cores[v]; d[i + 1] = cores[v + 1]; d[i + 2] = cores[v + 2]; d[i + 3] = cores[v + 3]; }
    x.putImageData(im, 0, 0);
  };
  await pintar(o.tipo);
  const letra = { "text-font": ["Forte"], "text-size": ["interpolate", ["linear"], ["zoom"], 3, 11.5, 7, 14], "text-padding": 4, "text-max-width": 9 };
  const map = mapaNovo(caixa, {
    bounds: ZONAS.tudo, fitBoundsOptions: { padding: folga() }, minZoom: 2.6, maxZoom: 9.5, maxBounds: [[-40, 26], [0, 47]],
    style: {
      version: 8, glyphs: "letras://{fontstack}/{range}",
      sources: {
        rotas: { type: "canvas", canvas: tela, animate: false, coordinates: [[oe, no], [es, no], [es, su], [oe, su]] },
        terra: { type: "geojson", data: costa },
        lugares: { type: "geojson", data: FC(LUGARES.map(([n, x, y, k]) => ({ type: "Feature", properties: { n, k }, geometry: { type: "Point", coordinates: [x, y] } }))) },
        picos: { type: "geojson", data: FC(o.picos.map((p) => ({ type: "Feature", properties: { n: p.n, texto: p.texto, tipo: p.tipo }, geometry: { type: "Point", coordinates: [p.lon, p.lat] } }))) },
      },
      layers: [
        { id: "mar", type: "background", paint: { "background-color": `rgb(${MAR.join(",")})` } },
        { id: "rotas", type: "raster", source: "rotas", paint: { "raster-fade-duration": 0, "raster-opacity": 1, "raster-opacity-transition": { duration: calmo() ? 0 : 260 } } },
        { id: "terra", type: "fill", source: "terra", paint: { "fill-color": ["case", ["==", ["get", "pais"], "PT"], "#2b4a80", "#152c56"] } },
        { id: "terra-b", type: "line", source: "terra", paint: { "line-color": ["case", ["==", ["get", "pais"], "PT"], "#8fb2ec", "#34548c"], "line-width": 0.8 } },
        ...[[0, 0], [1, 5.2], [2, 6.6]].map(([k, z]) => ({ id: `lugar-${k}`, type: "symbol", source: "lugares", minzoom: z, filter: ["==", ["get", "k"], k], layout: { ...letra, "text-field": ["get", "n"], "text-anchor": "left" }, paint: { "text-color": "#e6eefc", "text-halo-color": "#0b1f45", "text-halo-width": 1.6 } })),
        { id: "picos", type: "circle", source: "picos", minzoom: 5.4, paint: { "circle-radius": 6, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#ffb347", "circle-stroke-width": 2 } },
        { id: "picos-n", type: "symbol", source: "picos", minzoom: 5.4, layout: { ...letra, "text-field": ["get", "n"], "text-size": 12.5, "text-variable-anchor": ["left", "right", "bottom", "top"], "text-radial-offset": 0.9, "text-justify": "auto", "text-max-width": 11 }, paint: { "text-color": "#ffd9a3", "text-halo-color": "#0b1f45", "text-halo-width": 1.8 } },
      ],
    },
  });
  map.on("error", (e) => console.warn("mapa:", e.error?.message || e));
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
  let zona = "tudo", mudo = performance.now() + 1_500, vez = 0;
  map.on("moveend", () => { if (zona && performance.now() > mudo) o.zona((zona = null)); });
  await new Promise((k) => map.once("load", k));
  const mostrar = () => { const s = map.getSource("rotas"); s.play(); map.once("render", () => s.pause()); map.triggerRepaint(); };
  mostrar();
  return {
    async tipo(k) {
      const v = ++vez; map.setPaintProperty("rotas", "raster-opacity", 0);
      await Promise.all([new Promise((r) => setTimeout(r, calmo() ? 0 : 260)), prontas.has(k) ? null : fetch(`/dados/navios/rotas/${o.ano}-${k}.webp`)]);
      if (v !== vez) return;
      await pintar(k); mostrar();
      // O número de cada sítio é o de um tipo de navio: só aparece no mapa desse tipo
      for (const l of ["picos", "picos-n"]) map.setFilter(l, k === "tudo" ? null : ["==", ["get", "tipo"], k]);
      map.setLayoutProperty("picos-n", "text-field", ["get", k === "tudo" ? "n" : "texto"]); map.setPaintProperty("rotas", "raster-opacity", 1);
    },
    ver(z) { mudo = performance.now() + 2_000; o.zona((zona = z)); map.fitBounds(ZONAS[z], { padding: folga(), duration: calmo() ? 0 : 1_400, essential: true }); },
    aproximar(z) { map.easeTo({ zoom: map.getZoom() + z, duration: calmo() ? 0 : 300 }); },
    fechar() { map.remove(); },
  };
}
