// O mapa «Em movimento»: junta o mapa de fundo, os veículos em direto, o painel e os itinerários.
import * as maplibre from "maplibre-gl/dist/maplibre-gl-csp";
import { $, LETRA, NBSP, botaoFechar, el, lim, semAcentos, svg } from "./dom.js";
import { BASE, abreIndice, json, motor, posicoes } from "./ligacao.js";
import { DETALHE, TRES_D, estilo, protocolos, quais } from "./mapa.js";
import { plano } from "./plano.js";
import * as R from "./relogio.js";
import { Camada, EMPRESAS, descodifica, entre, latDe, lonDe } from "./veiculos.js";
import { Frota, chaveDe } from "./vivo.js";

const ml = maplibre.default ?? maplibre;
/** Segundos entre dois pedidos de posições: com uma zona à vista e com o país inteiro. */
const RITMO = 15,
  RITMO_PAIS = 30;
/** Sem ninguém a mexer no mapa durante este tempo, deixam de se pedir posições até alguém voltar a tocar-lhe. */
const PAUSA = 20 * 60;
/** Zonas com posições em direto: latitude, longitude e meio lado, em graus. */
const ZONAS = { lx: [38.73, -9.14, 0.42], po: [41.16, -8.62, 0.42], ma: [32.72, -16.95, 0.5], at: [41.6, -7.56, 0.42] };
/** As empresas de cada zona. A CP passa em todas menos na Madeira. */
const DA_ZONA = { lx: ["ML", "FT", "CA", "CM", "MC", "TB", "TT", "CP"], po: ["MP", "ST", "UN", "CP"], ma: ["HF", "CAM", "SI"], at: ["FL"], "": ["CP"] };
const ORDEM = ["ML", "MP", "CP", "FT", "CA", "CAe", "CM", "MC", "ST", "UN", "TT", "HF", "CAM", "SI", "FL"];
const GESTOS = ["dragPan", "scrollZoom", "touchZoomRotate", "dragRotate", "touchPitch", "doubleClickZoom", "keyboard", "boxZoom"];
const INCLINA = 56,
  NENHUNS = { metro: "metros", comboio: "comboios", bus: "autocarros", eletrico: "elétricos", barco: "barcos" },
  NOMES_FONTE = { GO: "plataforma GO da TML", Carris: "Carris", STCP: "STCP" };

/** Põe o mapa a funcionar dentro de `raiz` (components/emMovimento/EmMovimento.tsx). Devolve a função que o desliga. */
export function monta(raiz) {
  const fim = new AbortController(),
    ouve = (alvo, nome, fn, o = {}) => alvo.addEventListener(nome, fn, { signal: fim.signal, ...o });
  const calmo = matchMedia("(prefers-reduced-motion:reduce)").matches,
    estreito = () => innerWidth < 760,
    palco = $("palco");
  const temaEscuro = () => document.documentElement.getAttribute("data-theme") === "dark";
  let map,
    frota,
    redes,
    cores = {},
    rota = null,
    M = null,
    tom = temaEscuro() ? "noite" : "dia",
    avisos = [],
    greves = [],
    faixa = "",
    horarios = null,
    ruas = null,
    volta = 0,
    morto = false;

  /* ---------- vistas do painel ---------- */
  let base = "mapa";
  function vista(n) {
    if (n === "mapa" || n === "rota" || n === "passos") base = n;
    raiz.dataset.vista = n;
    raiz.classList.remove("emv-aberto", "emv-baixo");
    $("corpo").scrollTop = 0;
  }
  const recua = () => vista(base === "mapa" && rota?.ativo ? "rota" : base);
  const margens = () => {
    if (!estreito()) return { top: 70, bottom: 70, left: 70, right: 90 };
    const h = palco.clientHeight,
      f = { mapa: $("b-greve").hidden ? 212 : 266, rota: 0.64, passos: 0.54, ficha: 0.58, avisos: 0.58 }[raiz.dataset.vista] ?? 0.4,
      b = f > 1 ? f : h * f;
    return { top: 58, left: 34, right: 62, bottom: Math.min(h - 150, b + 26) };
  };
  const recado = (t) => {
    $("recado").hidden = !t;
    $("recado").textContent = t ?? "";
  };

  /* ---------- arranque ---------- */
  const passoDaBarra = (f) => {
    $("e-bar").style.transform = `scaleX(${f})`;
  };
  async function arranca() {
    passoDaBarra(0.12);
    const [indice, r] = await Promise.all([abreIndice(), json(`${BASE}redes.json`)]);
    if (morto) return;
    passoDaBarra(0.4);
    ml.setWorkerUrl(`${BASE}gerado/${indice.programas}/leitor.js`);
    protocolos(ml, indice);
    M = motor(indice.programas);
    ruas = { pasta: `${BASE}gerado/${indice.mosaicos}/`, ruas: indice.ruas };
    for (const m of r.metros) for (const [n, c] of m.linhas) cores[(m.id === "lx" ? "ML" : "MP") + n] = c;
    redes = prepara(r);
    frota = new Frota(cores);
    frota.dia = tom === "dia" ? 1 : 0;
    auto.pitch = pitchDe(VISTAS().lx.zoom);
    map = new ml.Map({
      container: $("mapa"),
      style: estilo(tom, redes),
      ...VISTAS().lx,
      bearing: 0,
      pitch: auto.pitch,
      minZoom: 5.2,
      maxZoom: 19.4,
      maxPitch: 72,
      maxBounds: [
        [-19.5, 31.5],
        [-2.5, 43.8],
      ],
      attributionControl: false,
      fadeDuration: 260,
      canvasContextAttributes: { antialias: true, powerPreference: "high-performance" },
      transformCameraUpdate: camaraAuto,
      dragRotate: true,
      pitchWithRotate: true,
      refreshExpiredTiles: false,
      renderWorldCopies: false,
    });
    map.on("error", (e) => console.warn("mapa:", e.error?.message || e));
    map.touchZoomRotate.enableRotation();
    const camada = new Camada(frota);
    map.on("style.load", () => {
      map.addLayer(camada, "n-agua");
      poePercurso();
      metroVe();
      if (auto.plano) semRelevo();
      rota?.redesenha();
    });
    gestos();
    interface_();
    comHorarios = abreHorarios();
    rota = plano({
      ml,
      map: () => map,
      pede: M.pede,
      calmo,
      cores,
      noite: () => tom === "noite",
      vista,
      solta: () => {
        solta(false);
        largaLinha();
        fechaFicha(false);
      },
      centro: () => map.getCenter().toArray(),
      recado,
      horarios: () => comHorarios,
      realce: (f) => {
        // Um itinerário junta vários transportes: os botões por tipo voltam a mostrar todos
        if (f && frota.modo) escolheModo(null);
        frota.realce = f;
      },
      enquadra: (b) => {
        auto.desvio = 0;
        map.fitBounds(b, { padding: margens(), maxZoom: 16.2, bearing: 0, duration: calmo ? 0 : 1300, essential: true });
      },
      avisos: (e, l) => avisos.filter((a) => a.e === e && !a.fora && a.l.includes(l) && a.a < R.agora() + 86400),
      // As greves que mexem nas viagens desse dia
      greves: (d) =>
        greves.filter((g) => {
          const [a, b] = g.fora.length ? [g.fora[0][0], g.fora.at(-1)[1]] : [g.ini ?? g.a, g.b];
          return a < R.zero(R.maisDias(d, 1)) && b > R.zero(d) + 4 * 3600;
        }),
    });
    json("/fonte/avisos.json")
      .then((d) => {
        avisos = [...greves, ...d.v];
        faixa = "";
      })
      .catch(() => {});
    volta = requestAnimationFrame(quadro);
    await new Promise((k) => map.once("load", k));
    if (morto) return;
    passoDaBarra(1);
    $("espera").classList.add("emv-fora");
  }
  const desc = (s) => descodifica(s),
    FC = (features) => ({ type: "FeatureCollection", features }),
    linha = (coordinates, properties = {}) => ({ type: "Feature", properties, geometry: { type: "LineString", coordinates } }),
    ponto = (coordinates, properties = {}) => ({ type: "Feature", properties, geometry: { type: "Point", coordinates } });
  function prepara(r) {
    const metro = [],
      metro1 = [],
      est = [],
      lista = [],
      vistos = new Set();
    for (const m of r.metros) {
      for (const [cor, o, n, s] of m.tr) {
        const c = desc(s);
        metro.push(linha(c, { cor, o, n }));
        if (n === 1) metro1.push(linha(c));
        else if (!vistos.has(s)) {
          vistos.add(s);
          metro1.push(linha(c));
        }
      }
      for (const e of m.est) {
        const i = lista.push({ t: "m", rede: m, n: e[0].replace(" / ", "-"), c: [e[1], e[2]], cores: e[3] }) - 1;
        est.push(ponto(lista[i].c, { t: "m", n: lista[i].n, i, p: e[3].length + 2 }));
      }
    }
    for (const e of r.cp.est) {
      const i = lista.push({ t: "cp", n: e[0], c: [e[1], e[2]] }) - 1;
      est.push(ponto(lista[i].c, { t: "cp", n: e[0], i, p: 1 }));
    }
    return { metro: FC(metro), metro1: FC(metro1), est: FC(est), cp: FC(r.cp.tr.map((s) => linha(desc(s)))), lista, metros: r.metros };
  }
  const VISTAS = () => {
    const p = estreito();
    return {
      pt: { center: p ? [-8.2, 38.95] : [-8.2, 39.55], zoom: lim(Math.log2(((palco.clientHeight - (p ? 160 : 30)) * 0.77 * 360) / 512 / 5.5), 5.3, 7) },
      lx: { center: p ? [-9.146, 38.722] : [-9.146, 38.7285], zoom: p ? 12.1 : 12.9 },
      po: { center: p ? [-8.622, 41.155] : [-8.622, 41.1605], zoom: p ? 12.1 : 12.9 },
      ma: { center: [-16.95, 32.72], zoom: p ? 9.3 : 10.5 },
      at: { center: [-7.56, 41.6], zoom: p ? 9.1 : 10.1 },
    };
  };

  /* ---------- posições em direto e horários ---------- */
  let comHorarios = null,
    dia = R.dia(),
    semMotor = false,
    mexeu = performance.now(),
    parado = false,
    ultimoHorario = -1e9,
    tentou = 0;
  const Z = Object.fromEntries(
    Object.keys(ZONAS).map((z) => [
      z,
      { pedido: -1e9, pendente: false, t: 0, falhas: [], erro: false, lido: 0, dados: null, aberta: null, aAbrir: false, falhou: 0 },
    ]),
  );
  /** Os horários de hoje do metro, dos comboios e dos barcos. Sem eles o mapa continua, só com as posições. */
  async function abreHorarios() {
    try {
      horarios = await M.pede({ f: "carrega", dia, ...ruas });
      // As greves vêm com os horários: nos períodos em que o horário não se aplica, as viagens já vêm de fora
      avisos = [...horarios.greves, ...avisos.filter((a) => !a.fora)];
      greves = horarios.greves;
      faixa = "";
      indexaLinhas(await M.pede({ f: "linhas" }));
      ultimoHorario = -1e9;
      semMotor = false;
      return horarios;
    } catch (e) {
      if (!morto) console.warn("horários:", e.message);
      semMotor = true;
      tentou = performance.now();
      return null;
    }
  }
  const aoPerto = () => map.getZoom() >= 8;
  /** Os horários dos autocarros e dos elétricos de uma zona: só quando ela está à vista, e não se o mapa mostra só outro tipo de transporte. */
  async function abreZona(z) {
    const e = Z[z],
      d = dia;
    e.aAbrir = true;
    try {
      await comHorarios;
      if (semMotor || morto) return;
      await M.pede({ f: "abre", zonas: [z] });
      e.aberta = d;
      e.falhou = 0;
    } catch (x) {
      e.falhou = performance.now();
      if (!morto) console.warn("horários:", z, x.message);
    } finally {
      e.aAbrir = false;
    }
    if (e.dados && !morto) await entrega(z).catch(() => {});
  }
  /** Encosta as posições de uma zona aos percursos. Enquanto os horários da zona não chegam, só as do metro, dos comboios e dos barcos. */
  async function entrega(z) {
    const e = Z[z],
      d = e.dados,
      r = semMotor
        ? {
            novos: {},
            v: d.v.map(([id, op, l, , , lo, la, rumo, idade]) => [id, op, op === "CA" ? "" : l, null, d.t / 1000 - idade, lo / 1e5, la / 1e5, rumo]),
          }
        : await M.pede({ f: "situa", v: d.v, t: d.t, soBase: aoPerto() && e.aberta !== dia && !e.falhou });
    if (!morto) frota.recebe(r, R.agora());
  }
  async function pedePosicoes(z) {
    const e = Z[z];
    e.pendente = true;
    e.pedido = performance.now();
    try {
      const d = await posicoes(z);
      if (morto) return;
      R.acerta(d.t, d.guardada);
      e.falhas = d.falhas;
      e.erro = false;
      e.lido = R.agora();
      if (d.t === e.t) return;
      e.t = d.t;
      e.dados = d;
      await comHorarios;
      if (!morto) await entrega(z);
    } catch (x) {
      e.erro = true;
      e.falhas = [];
      if (!morto) console.warn(z, x.message);
    } finally {
      e.pendente = false;
      if (z === "lx" && !e.feito) {
        e.feito = true;
        ultimoHorario = -1e9;
      }
    }
  }
  /** Comboios da CP e Metro do Porto não publicam posições: circulam pelo horário. O Metro de Lisboa e a Fertagus também, se as posições faltarem. */
  let edicao = 0;
  async function pedeHorario() {
    ultimoHorario = performance.now();
    if (!horarios || semMotor) return;
    const faltam = Z.lx.lido || Z.lx.erro ? ["ML", "FT"].filter((e) => !frota.todos.some((v) => v.op === e && v.fonte === 1 && !v.perdido)) : [],
      ha = ["ML", "FT"].filter((e) => !faltam.includes(e));
    try {
      const r = await M.pede({ f: "horario", emps: ["CP", "MP", ...faltam], t: R.doDia(), base: R.zero(dia) });
      if (morto) return;
      // Com horários novos, os percursos têm outros números: os veículos do horário entram de novo
      frota.semHorario(r.G === edicao ? ha : ["ML", "MP", "CP", "FT"]);
      edicao = r.G;
      frota.horario(r);
    } catch (e) {
      if (!morto) console.warn("horário:", e.message);
    }
  }
  function zonasAVista() {
    const z = map.getZoom();
    if (z < 8) return Object.keys(ZONAS);
    const b = map.getBounds();
    return Object.keys(ZONAS).filter((k) => {
      const [a, o, d] = ZONAS[k];
      return b.getSouth() < a + d && b.getNorth() > a - d && b.getWest() < o + d * 1.25 && b.getEast() > o - d * 1.25;
    });
  }
  function recolhe(agora) {
    if (document.hidden) return;
    const pausa = agora - mexeu > PAUSA * 1000;
    if (pausa !== parado) {
      parado = pausa;
      recado(pausa ? "Em pausa. Toque no mapa para continuar em direto." : null);
    }
    if (pausa) return;
    const hoje = R.dia();
    if ((hoje !== dia && !semMotor && horarios) || (semMotor && agora - tentou > 60e3)) {
      dia = hoje;
      tentou = agora;
      comHorarios = abreHorarios();
    }
    const L = zonasAVista(),
      ritmo = (map.getZoom() < 8 ? RITMO_PAIS : RITMO) * 1000;
    for (const z of L) {
      const e = Z[z];
      if (!e.pendente && agora - e.pedido > (e.erro ? ritmo * 2 : ritmo)) pedePosicoes(z);
      if (
        aoPerto() &&
        (!frota.modo || frota.modo === "bus" || frota.modo === "eletrico") &&
        e.aberta !== dia &&
        !e.aAbrir &&
        !semMotor &&
        (!e.falhou || agora - e.falhou > 60e3)
      )
        abreZona(z);
    }
    if (horarios && agora - ultimoHorario > 40e3) pedeHorario();
  }
  function estado() {
    const L = zonasAVista().map((z) => Z[z]),
      lidos = L.filter((z) => z.lido),
      n = Math.max(0, Math.round(R.agora() - Math.max(0, ...lidos.map((z) => z.lido)))),
      mau = [...new Set(L.flatMap((z) => z.falhas))].map((f) => NOMES_FONTE[f] ?? f),
      erro = L.length && L.every((z) => z.erro);
    raiz.dataset.direto = lidos.length && n < 60 && !erro ? "sim" : "nao";
    let t = "";
    if (parado) t = "Em pausa.";
    else if (erro) t = "Sem resposta das empresas. Nova tentativa dentro de momentos.";
    else if (!L.length) t = "Nesta zona só há comboios da CP, pelo horário.";
    else if (!lidos.length) t = "A receber as posições.";
    else t = `Posições recebidas há ${n}${NBSP}s.`;
    if (mau.length && !erro) t += ` Sem resposta: ${mau.join(" e ")}.`;
    if (semMotor) t += " Os horários não abriram: faltam a CP e o Metro do Porto.";
    else if (L.some((z) => z.falhou && z.aberta !== dia)) t += " Os horários dos autocarros não abriram. Nova tentativa dentro de momentos.";
    if ($("estado").textContent !== t) $("estado").textContent = t;
  }

  /* ---------- câmara: plana ao longe, inclinada ao perto ---------- */
  const auto = { pitch: 0, desvio: 0, gesto: false, livre: false, plano: false },
    pitchDe = (z) => INCLINA * entre(TRES_D.nasce - 0.15, TRES_D.cheio + 0.35, z);
  function camaraAuto({ zoom, pitch }) {
    if (auto.livre) return {};
    if (auto.plano) return { pitch: 0 };
    const b = pitchDe(zoom);
    if (auto.gesto) {
      auto.desvio = pitch - b;
      return {};
    }
    return { pitch: lim(b + auto.desvio * entre(TRES_D.nasce - 1.2, TRES_D.nasce + 0.2, zoom), 0, 72) };
  }
  function vai(o) {
    solta(false);
    map.stop();
    map.flyTo({ essential: true, ...(calmo ? { duration: 0 } : {}), speed: 1.35, curve: 1.45, maxDuration: 4200, ...o });
  }

  /* ---------- seguir um veículo ---------- */
  const S = { v: null, giro: 0, z: 17, i: 60, t0: 0, b: 0, todas: false, pedi: "" };
  let ultimoCartao = "";
  /** Fora das zonas com ruas desenhadas ao pormenor, segue-se de mais alto. */
  const comRuas = (v) => {
    const x = lonDe(v.p[0]),
      y = latDe(v.p[1]);
    return DETALHE.some((b) => x > b[0] && x < b[2] && y > b[1] && y < b[3]);
  };
  function segue(v) {
    if (!v || frota.segue === v) return;
    fechaFicha(false);
    S.v = frota.segue = v;
    S.t0 = performance.now();
    S.todas = false;
    S.pedi = "";
    S.de = { z: map.getZoom(), p: map.getPitch(), b: map.getBearing(), c: map.getCenter() };
    S.giro = 0;
    S.z = (!comRuas(v) ? 15.1 : v.grupo === "metro" || v.grupo === "comboio" ? 17.1 : v.grupo === "barco" ? 16.3 : 18) - (estreito() ? 0.25 : 0);
    S.i = 61;
    S.b = S.de.b;
    auto.livre = true;
    map.stop();
    for (const h of GESTOS) map[h].disable();
    ultimoCartao = "";
    vista("segue");
    percurso(v);
    cartao();
  }
  function solta(volta = true) {
    if (!S.v) return;
    S.v = frota.segue = null;
    auto.livre = false;
    auto.desvio = map.getPitch() - pitchDe(map.getZoom());
    for (const h of GESTOS) map[h].enable();
    if (raiz.dataset.vista === "segue") recua();
    $("balao").style.opacity = 0;
    if (!escolhida) percurso(null);
    if (volta) {
      auto.desvio = 0;
      map.easeTo({ zoom: Math.min(map.getZoom(), 15.4), duration: calmo ? 0 : 900, essential: true });
    }
  }
  const dif = (a, b) => ((b - a + 540) % 360) - 180,
    mola = (t) => 1 - (1 - t) ** 3;
  function camaraSegue(dt) {
    const v = S.v;
    if (!v.ativo() || v.alfa < 0.02) {
      solta();
      return;
    }
    const f = mola(lim((performance.now() - S.t0) / (calmo ? 1 : 1700), 0, 1)),
      alvo = auto.plano ? 0 : (Math.atan2(v.d[0], v.d[1]) * 180) / Math.PI + 24 + S.giro;
    S.b += dif(S.b, alvo) * (1 - Math.exp(-dt * (f < 1 ? 2.6 : 1.5)));
    const lng = lonDe(v.p[0]),
      la = latDe(v.p[1]),
      z = S.de.z + (S.z - S.de.z) * f,
      p = S.de.p + ((auto.plano ? 0 : S.i) - S.de.p) * f,
      c = S.de.c,
      g = mola(lim(f * 1.25, 0, 1));
    map.jumpTo({
      center: [c.lng + (lng - c.lng) * g, c.lat + (la - c.lat) * g],
      zoom: z,
      bearing: S.b,
      pitch: lim(p, 0, 72),
      padding: { top: 0, left: 0, right: 0, bottom: estreito() ? Math.min(330, $("painel").offsetHeight) * 0.8 : 0 },
    });
    if (f >= 1) S.de.z = S.z;
  }
  function gestos() {
    const m = map,
      cv = map.getCanvasContainer();
    for (const n of ["rotatestart", "pitchstart"])
      m.on(n, (e) => {
        if (e.originalEvent) auto.gesto = true;
      });
    for (const n of ["rotateend", "pitchend"])
      m.on(n, () => {
        auto.gesto = false;
      });
    m.on("click", (e) => {
      if (S.v && arrasto > 8) return;
      if (rota?.toque(e.lngLat.toArray())) return;
      if (raiz.classList.contains("emv-aberto")) {
        raiz.classList.remove("emv-aberto");
        return;
      }
      const v = perto(e.point);
      if (v) {
        segue(v);
        return;
      }
      const f = m.queryRenderedFeatures(
        [
          [e.point.x - 14, e.point.y - 14],
          [e.point.x + 14, e.point.y + 14],
        ],
        { layers: ["est-m", "est-cp", "n-est-m", "n-est-cp"] },
      )[0];
      if (f) {
        ficha(f.properties.i);
        return;
      }
      if (S.v) solta();
      else {
        fechaFicha();
        largaLinha();
        if (estreito() && rota?.ativo && /rota|passos/.test(raiz.dataset.vista)) raiz.classList.toggle("emv-baixo");
      }
    });
    // Enquanto se segue um veículo: um dedo roda à volta dele, dois aproximam
    const D = new Map();
    let g0 = null,
      arrasto = 0;
    const dois = () => {
      const [a, b] = [...D.values()];
      return b ? { d: Math.hypot(a.x - b.x, a.y - b.y), y: (a.y + b.y) / 2 } : null;
    };
    ouve(cv, "pointerdown", (e) => {
      arrasto = 0;
      if (!S.v) return;
      D.set(e.pointerId, { x: e.clientX, y: e.clientY });
      g0 = dois();
    });
    ouve(window, "pointermove", (e) => {
      const d = D.get(e.pointerId);
      if (!d || !S.v) return;
      const dx = e.clientX - d.x,
        dy = e.clientY - d.y;
      d.x = e.clientX;
      d.y = e.clientY;
      arrasto += Math.hypot(dx, dy);
      if (D.size === 1) {
        S.giro -= dx * 0.32;
        S.b -= dx * 0.32;
        S.i = lim(S.i - dy * 0.16, 0, 72);
      } else {
        const g = dois();
        if (g && g0) {
          S.z = lim(S.z + Math.log2(g.d / Math.max(g0.d, 1)), 14, 19.3);
          S.i = lim(S.i - (g.y - g0.y) * 0.2, 0, 72);
        }
        g0 = g;
      }
    });
    for (const n of ["pointerup", "pointercancel"])
      ouve(window, n, (e) => {
        D.delete(e.pointerId);
        g0 = dois();
      });
    ouve(
      cv,
      "wheel",
      (e) => {
        if (S.v) {
          e.preventDefault();
          S.z = lim(S.z - e.deltaY * 0.0022, 14, 19.3);
        }
      },
      { passive: false },
    );
    ouve(raiz, "keydown", (e) => {
      if (e.target.tagName === "INPUT" || e.key !== "Escape") return;
      if (rota?.larga()) return;
      solta();
      fechaFicha();
      largaLinha();
    });
    for (const n of ["pointerdown", "wheel", "keydown", "touchstart"])
      ouve(
        window,
        n,
        () => {
          mexeu = performance.now();
        },
        { passive: true },
      );
  }
  function perto(p) {
    let m = null,
      d0 = 26;
    for (const v of frota.todos) {
      if (v.alfa < 0.5) continue;
      const q = map.project([lonDe(v.p[0]), latDe(v.p[1])]),
        d = Math.hypot(q.x - p.x, q.y - p.y) - (v.grupo === "metro" ? 6 : v.grupo === "comboio" ? 5 : 0);
      if (d < d0) {
        d0 = d;
        m = v;
      }
    }
    return m;
  }

  /* ---------- linha escolhida ---------- */
  let perc = FC([]),
    escolhida = null;
  function poePercurso() {
    map.getSource("perc")?.setData(perc);
  }
  function percurso(v) {
    perc = FC(v && v.grupo !== "metro" && v.est ? [linha(v.cam.coords(), { cor: v.cor })] : []);
    poePercurso();
  }
  async function escolheLinha(l) {
    solta(false);
    fechaFicha();
    if (frota.modo && EMPRESAS[chaveDe(l.op, l.l)][3] !== frota.modo) escolheModo(null);
    escolhida = l;
    if (estreito()) raiz.classList.remove("emv-aberto");
    frota.realce = (v) => v.op === l.op && v.l === l.l;
    $("filtro").hidden = false;
    $("f-nome").textContent = l.nome;
    $("f-emp").textContent = l.empresa;
    $("f-cor").style.background = l.cor;
    contaVista();
    let G = [];
    try {
      G = await M.pede({ f: "tracado", emp: l.op, linha: l.l });
    } catch {
      /* fica só o destaque dos veículos */
    }
    if (escolhida !== l) return;
    perc = FC(l.metro ? [] : G.map((g) => linha(g, { cor: l.cor })));
    poePercurso();
    const b = new ml.LngLatBounds();
    for (const g of G) for (const c of g) b.extend(c);
    if (!b.isEmpty()) map.fitBounds(b, { padding: margens(), maxZoom: 14.2, duration: calmo ? 0 : 1600, essential: true });
  }
  function largaLinha() {
    if (!escolhida) return;
    escolhida = null;
    frota.realce = null;
    $("filtro").hidden = true;
    contaVista();
    if (!S.v) percurso(null);
    rota?.redesenha();
  }

  /* ---------- cartões ---------- */
  const longe = (m) => (m < 950 ? `${Math.round(m / 10) * 10}${NBSP}m` : `${(m / 1000).toFixed(1).replace(".", ",")}${NBSP}km`);
  const curta = (v) =>
    v.op === "ML"
      ? ({ Amarela: "Am", Azul: "Az", Verde: "Vd", Vermelha: "Vm" }[v.l] ?? v.l)
      : v.op === "FT"
        ? "F"
        : v.grupo === "comboio"
          ? ({ "Alfa Pendular": "AP", Intercidades: "IC", InterRegional: "IR", Regional: "R", Urbano: "U" }[v.l] ?? v.l)
          : v.l;
  const titulo = (v) => {
    const para = v.dest ? ` para ${v.dest}` : "";
    return v.grupo === "metro"
      ? `Linha ${v.l}${para}`
      : v.op === "FT"
        ? `Fertagus${para}`
        : v.grupo === "comboio"
          ? `${v.l}${para}`
          : v.grupo === "barco"
            ? `Barco${para}`
            : `${v.grupo === "eletrico" ? "Elétrico" : "Autocarro"}${v.l ? ` ${v.l}` : ""}${para}`;
  };
  const avisosDe = (v) => avisos.filter((a) => a.e === v.op && (a.fora || a.l.includes(v.l)) && a.a < R.agora() + 86400 && (!a.b || a.b > R.agora())).slice(0, 2);
  const idade = (v) => {
    const s = Math.max(5, Math.round(v.atraso / 5) * 5);
    return v.fonte === 2 ? "pelo horário" : `${v.fonte ? "posição estimada pela empresa" : "posição por GPS"}, de há ${s}${NBSP}s`;
  };
  /** As horas de chegada, pedidas uma vez por cada posição nova. */
  async function pedeHoras(v) {
    if (!v.est || v.percurso === null || semMotor) return;
    const ch = `${v.i}|${v.percurso}|${v.ultima}`;
    if (S.pedi === ch) return;
    S.pedi = ch;
    try {
      const p = v.percurso,
        h = await M.pede({ f: "horas", veiculo: v.id, p, q: v.ultima, s: v.s[v.s.length - 1], base: R.zero(dia), partida: v.partida });
      if (v.percurso === p) v.chega = h;
    } catch {
      /* ficam só as distâncias */
    }
  }
  function cartao() {
    const v = S.v,
      prox = v.proximas(S.todas ? 200 : estreito() ? 3 : 5),
      faltam = v.est ? v.est.length - (prox[0]?.[2] ?? v.est.length) : 0,
      kmh = Math.round(v.velocidade() * 3.6),
      n0 = prox[0],
      quieto = kmh < 2 && !v.espera,
      na = n0 && n0[1] < 20 && quieto,
      ch = [v.i, v.dest, prox.map((x) => x[0]).join(), na, S.todas, v.fonte].join("|"),
      c = $("cartao");
    if (ch !== ultimoCartao) {
      ultimoCartao = ch;
      c.textContent = "";
      const t = el("div", "topo"),
        pl = el("div", "placa", curta(v)),
        tx = el("div");
      pl.style.cssText = `background:${v.cor};color:${v.tinta}`;
      pl.hidden = !curta(v);
      tx.append(el("strong", "", titulo(v)), el("span", "sub"));
      t.append(
        pl,
        tx,
        botaoFechar("Deixar de seguir", () => solta()),
      );
      c.append(t);
      if (prox.length) {
        const u = el("ol", "prox");
        u.style.setProperty("--cor", v.cor);
        prox.forEach(([n], i) => {
          const li = el("li", i ? "" : "ja");
          li.append(el("i"), el("b", "", n), el("em"), el("time"));
          u.append(li);
        });
        c.append(u);
        if (faltam > prox.length || S.todas) {
          const b = el("button", "mais", S.todas ? "Mostrar menos paragens" : `Ver as ${faltam} paragens até ao fim`);
          b.type = "button";
          b.setAttribute("aria-expanded", String(S.todas));
          b.onclick = () => {
            S.todas = !S.todas;
            cartao();
          };
          c.append(b);
        }
        c.append(el("p", "nota horas"));
      }
      for (const a of avisosDe(v)) c.append(el("p", "aviso", a.t));
    }
    const anda = v.espera ? "à espera da próxima posição" : quieto ? (na ? "na paragem" : "parado") : v.fonte ? "em andamento" : `${kmh}${NBSP}km/h`;
    c.querySelector(".emv-sub").textContent = `${v.empresa}, ${anda}, ${idade(v)}`;
    pedeHoras(v);
    const D = c.querySelectorAll(".emv-prox em"),
      H = c.querySelectorAll(".emv-prox time");
    let comHoras = false;
    prox.forEach(([, m, i], j) => {
      const h = v.horaEm(i),
        // O veículo aparece com o atraso da posição: uma hora prevista que já passou é uma chegada que está a acontecer
        aqui = j === 0 && na,
        ja = aqui || (h !== null && v.fonte !== 2 && h < R.agora() - 20);
      comHoras ||= h !== null;
      D[j].textContent = aqui ? "" : longe(m);
      // As previstas arredondam ao minuto; as do horário mostram-se como estão publicadas
      H[j].textContent = ja ? "agora" : h === null ? "" : R.hm(v.fonte === 2 ? h : Math.round(h / 60) * 60);
    });
    const nota = c.querySelector(".emv-horas");
    if (nota) {
      const t = !comHoras
        ? ""
        : v.fonte === 2
          ? "Horas do horário oficial, sem contar atrasos."
          : "Horas previstas: a última posição recebida mais o tempo de viagem do horário oficial.";
      if (nota.textContent !== t) nota.textContent = t;
    }
    const b = $("balao"),
      bt = n0 ? [n0[0], na ? "na paragem" : `a ${longe(n0[1])}`] : [v.grupo === "barco" && v.dest ? v.dest : curta(v), anda];
    b.style.background = v.cor;
    b.style.color = v.tinta;
    if (b.dataset.t !== bt.join("|")) {
      b.dataset.t = bt.join("|");
      b.textContent = "";
      b.append(el("b", "", bt[0]), el("small", "", bt[1]));
    }
  }
  let fichaI = null,
    vezFicha = 0;
  function ficha(i) {
    solta(false);
    vista("ficha");
    fichaI = i;
    const e = redes.lista[i],
      c = $("ficha");
    c.textContent = "";
    const t = el("div", "topo"),
      tx = el("div"),
      s = el("span", "sub");
    tx.append(el("strong", "", e.n));
    if (e.t === "m") {
      const g = el("span", "cores");
      for (const k of e.cores) {
        const q = el("i");
        q.style.background = k;
        g.append(q);
      }
      s.append(g, e.rede.nome);
    } else s.textContent = "Estação de comboios";
    tx.append(s);
    t.append(
      tx,
      botaoFechar("Fechar", () => fechaFicha()),
    );
    c.append(t);
    const at = el("div", "abas");
    for (const [k, tt] of [
      ["de", "Sair daqui"],
      ["para", "Ir para aqui"],
    ]) {
      const b = el("button", "liga", tt);
      b.type = "button";
      b.onclick = () => {
        fechaFicha(false);
        rota.poe(k, { n: e.n, c: e.c, l: null });
      };
      at.append(b);
    }
    c.append(at, el("div", "lista"));
    partidas();
    map.easeTo({
      center: e.c,
      bearing: 0,
      zoom: Math.max(map.getZoom(), e.t === "m" ? 14.9 : 13.2),
      duration: calmo ? 0 : 900,
      essential: true,
      offset: [0, estreito() ? -palco.clientHeight * 0.27 : 0],
    });
  }
  async function partidas() {
    if (fichaI == null) return;
    const eu = ++vezFicha,
      e = redes.lista[fichaI],
      l = $("ficha").querySelector(".emv-lista");
    if (!l.childNodes.length) l.append(el("p", "vazio", "A abrir os horários."));
    await comHorarios;
    let G = null;
    if (horarios && !semMotor)
      try {
        G = await M.pede({ f: "partidas", c: e.c, emps: e.t === "m" ? [e.rede.id === "lx" ? "ML" : "MP"] : ["CP", "FT"], t: R.doDia() });
      } catch {
        /* tratado a seguir */
      }
    if (eu !== vezFicha || fichaI == null || morto) return;
    const t = R.doDia(),
      z = R.zero(dia),
      ch = JSON.stringify(G?.map((g) => [g.l, g.d, ...g.h.slice(0, 3).map((h) => Math.floor((h - t) / 60))]) ?? null);
    if (l.dataset.c === ch) return;
    l.dataset.c = ch;
    l.textContent = "";
    if (!G) {
      l.append(el("p", "vazio", "Os horários não abriram. Verifique a ligação e recarregue a página."));
      return;
    }
    const daqui = e.t === "m" ? [e.rede.id === "lx" ? "ML" : "MP"] : ["CP", "FT"];
    for (const g of greves) if (daqui.includes(g.e) && (g.ini ?? g.a) < R.agora() + 86400 && g.b > R.agora()) l.append(el("p", "aviso", `${g.t}.`));
    if (!G.length) {
      l.append(el("p", "vazio", "Sem partidas nas próximas duas horas, segundo o horário oficial."));
      return;
    }
    for (const g of G.slice(0, 10)) {
      const r = el("div", "part"),
        p = el("i"),
        m = el("span", "min"),
        d = el("div"),
        x = g.h.slice(0, 3).map((h) => Math.floor((h - t) / 60));
      p.style.background = cores[g.e + g.l] ?? EMPRESAS[g.e][1] ?? "#888";
      m.textContent = e.t === "m" && x[0] < 60 ? x.map((q) => (q < 1 ? "agora" : q)).join(", ") + (x.at(-1) >= 1 ? `${NBSP}min` : "") : R.hm(z + g.h[0]);
      d.append(el("b", "", g.d), el("small", "", e.t === "m" ? `Linha ${g.l}` : g.l));
      r.append(p, d, m);
      l.append(r);
    }
    l.append(el("p", "nota", "Pelo horário oficial, sem contar atrasos nem supressões."));
  }
  function fechaFicha(v = true) {
    if (fichaI == null) return;
    fichaI = null;
    if (v && raiz.dataset.vista === "ficha") recua();
  }

  /* ---------- botões, procura e filtros ---------- */
  const comMetro = () => (!frota.modo || frota.modo === "metro") && !(frota.fora.has("ML") && frota.fora.has("MP"));
  function metroVe() {
    const l = comMetro(),
      c = !frota.modo || frota.modo === "comboio";
    for (const x of [...quais(map, "metro"), "est-m", "n-est-m"]) map.setLayoutProperty(x, "visibility", l ? "visible" : "none");
    for (const x of ["cp", "est-cp", "n-est-cp"]) map.setLayoutProperty(x, "visibility", c ? "visible" : "none");
    if (l && auto.plano) semRelevo();
  }
  function semRelevo() {
    for (const x of ["predio", ...quais(map, "metroc-")]) map.setLayoutProperty(x, "visibility", auto.plano ? "none" : "visible");
    map.setLayerZoomRange("predio-plano", 13.2, auto.plano ? 22 : 15);
    map.setPaintProperty("predio-plano", "fill-opacity", auto.plano ? 0.85 : ["interpolate", ["linear"], ["zoom"], 13.2, 0, 13.9, 0.85, 14.5, 0.85, 14.95, 0]);
  }
  /** Um só tipo de transporte no mapa, ou todos. Tocar outra vez no mesmo botão volta a mostrar todos. */
  function escolheModo(m) {
    const velho = frota.modo;
    frota.modo = m && m !== velho ? m : null;
    if (S.v && !frota.mostra(S.v)) solta();
    if (escolhida && frota.modo && EMPRESAS[chaveDe(escolhida.op, escolhida.l)][3] !== frota.modo) largaLinha();
    raiz.querySelectorAll("[data-m]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === (frota.modo ?? ""))));
    metroVe();
    contaVista();
  }
  const indice = [];
  let indexado = false;
  function indexaLinhas(L) {
    if (indexado) return;
    indexado = true;
    const vistas = new Set();
    for (const [op, l] of L) {
      if (op === "CP" || op === "FT" || !EMPRESAS[op] || vistas.has(op + l)) continue;
      vistas.add(op + l);
      const chave = chaveDe(op, l),
        E = EMPRESAS[chave],
        metro = E[3] === "metro",
        nome = (metro ? "Linha " : op === "TT" ? "Barco " : "") + l,
        x = { op, l, cor: E[1] ?? cores[op + l] ?? "#888888", empresa: E[0], metro, nome };
      indice.push({ n: nome, s: E[0], k: semAcentos(`${l} ${E[0]}`), p: metro ? 4 : 1, f: () => escolheLinha(x), cor: x.cor });
    }
  }
  /** A greve anunciada, numa faixa por baixo das zonas, e o botão com os avisos das empresas da zona que está à vista. */
  function faixas(aqui) {
    const t = R.agora(),
      nova = [aqui, Math.floor(t / 60), avisos.length].join("|");
    if (nova === faixa) return;
    faixa = nova;
    const L = avisos.filter((a) => (!a.b || a.b > t) && (aqui === "pt" || DA_ZONA[aqui]?.includes(a.e))),
      n = L.filter((a) => a.a < t).length,
      b = $("b-avisos"),
      g = L.filter((a) => a.fora && a.a < t),
      f = $("b-greve");
    b.children[0].textContent = n;
    b.children[1].textContent = n === 1 ? "aviso das empresas em vigor" : "avisos das empresas em vigor";
    b.hidden = !n;
    b.onclick = () => abreAvisos(L);
    f.hidden = !g.length;
    raiz.style.setProperty("--emv-greve", g.length ? "54px" : "0px");
    if (!g.length) return;
    // Primeiro as empresas em greve hoje, depois as que a têm marcada: «Greve: CP; amanhã, Metro de Lisboa»
    const hoje = R.dia(),
      quando = new Map();
    for (const a of [...g].sort((x, y) => (x.ini ?? x.a) - (y.ini ?? y.a))) {
      const d = R.dia(Math.max(a.ini ?? a.fora[0]?.[0] ?? a.a, t)),
        nome = EMPRESAS[a.e][0];
      if (![...quando.values()].some((n) => n.includes(nome))) quando.set(d, [...(quando.get(d) ?? []), nome]);
    }
    f.children[1].textContent = [...quando]
      .sort()
      .map(([d, n], k) => {
        const q = d === hoje ? "" : d === R.maisDias(hoje, 1) ? "amanhã" : `a partir de ${R.diaMes(R.zero(d) + 43200)}`,
          onde = n.length > 1 ? `${n.slice(0, -1).join(", ")} e ${n.at(-1)}` : n[0];
        return k ? `${q}, ${onde}` : `Greve${q && ` ${q}`}: ${onde}`;
      })
      .join("; ");
    f.onclick = () => abreAvisos(L);
  }
  function abreAvisos(L) {
    const V = $("v-avisos"),
      z = el("button", "volta");
    V.textContent = "";
    z.type = "button";
    z.append(svg("M15 5l-7 7 7 7"), "Voltar");
    z.onclick = recua;
    V.append(z, el("strong", "", "Avisos das empresas"));
    for (const a of L) {
      const d = el("div", "av"),
        q = a.a > R.agora() ? `A partir de ${R.diaMes(a.a)}` : a.b && a.b - R.agora() < 60 * 86400 ? `Até ${R.diaMes(a.b)}` : `Desde ${R.diaMes(a.a)}`;
      d.append(el("span", "q", a.fora ? EMPRESAS[a.e][0] : `${EMPRESAS[a.e]?.[0] ?? ""}, ${q[0].toLowerCase()}${q.slice(1)}`), el("h3", "", a.t), el("p", "", a.d));
      if (a.u) {
        const u = el("a", "", a.o === "tribunal-arbitral" ? "Ver a decisão do Tribunal Arbitral" : "Ver o aviso da empresa");
        u.href = a.u;
        u.target = "_blank";
        u.rel = "noopener noreferrer";
        d.append(u);
      }
      V.append(d);
    }
    vista("avisos");
  }
  function interface_() {
    raiz.querySelectorAll("[data-v]").forEach((b) => {
      b.onclick = () => {
        largaLinha();
        fechaFicha();
        auto.desvio = 0;
        raiz.classList.remove("emv-aberto");
        vai({ ...VISTAS()[b.dataset.v], bearing: 0 });
      };
    });
    raiz.querySelectorAll("[data-m]").forEach((b) => {
      b.onclick = () => escolheModo(b.dataset.m || null);
    });
    for (const k of ORDEM) {
      const E = EMPRESAS[k],
        b = el("button", "emp"),
        t = el("span", "tr");
      b.type = "button";
      b.dataset.g = k;
      b.hidden = true;
      b.setAttribute("aria-pressed", "true");
      for (const c of E[1] ? [E[1]] : [...new Set(redes.metros.find((m) => m.id === (k === "ML" ? "lx" : "po")).linhas.map((l) => l[1]))]) {
        const i = el("i");
        i.style.background = c;
        t.append(i);
      }
      b.append(t, el("span", "", E[0]), el("b", "", "0"));
      b.onclick = () => {
        const fora = frota.fora.has(k);
        if (fora) frota.fora.delete(k);
        else frota.fora.add(k);
        b.setAttribute("aria-pressed", String(fora));
        if (S.v?.chave === k && !fora) solta();
        if (k === "ML" || k === "MP") metroVe();
        contaVista();
      };
      $("grupos").append(b);
    }
    $("pega").onclick = () => {
      const v = raiz.dataset.vista;
      if (v === "mapa") raiz.classList.toggle("emv-aberto");
      else if (v === "rota" || v === "passos") raiz.classList.toggle("emv-baixo");
      else if (v === "lista") vista(rota.ativo ? "rota" : "mapa");
      else if (v === "ficha") fechaFicha();
      else if (v === "segue") solta();
      else recua();
    };
    {
      let y0 = null;
      ouve($("painel"), "pointerdown", (e) => {
        y0 = e.target.closest("#emv-pega,#emv-rota") && !e.target.closest("input,.emv-tira,#emv-troca") ? e.clientY : null;
      });
      ouve(window, "pointerup", (e) => {
        if (y0 == null || !estreito()) return;
        const d = e.clientY - y0,
          v = raiz.dataset.vista;
        y0 = null;
        if (Math.abs(d) < 26) return;
        if (v === "mapa") raiz.classList.toggle("emv-aberto", d < 0);
        else if (v === "rota" || v === "passos") raiz.classList.toggle("emv-baixo", d > 0);
      });
    }
    $("b-3d").onclick = () => {
      auto.plano = frota.plano = !auto.plano;
      $("b-3d").setAttribute("aria-pressed", String(!auto.plano));
      auto.desvio = 0;
      semRelevo();
      if (!S.v) {
        auto.livre = true;
        map.easeTo({ pitch: auto.plano ? 0 : pitchDe(map.getZoom()), duration: calmo ? 0 : 700, essential: true });
        map.once("moveend", () => {
          if (!S.v) auto.livre = false;
        });
      }
    };
    $("b-norte").onclick = () => {
      if (S.v) S.giro = -((Math.atan2(S.v.d[0], S.v.d[1]) * 180) / Math.PI + 24);
      else map.easeTo({ bearing: 0, duration: calmo ? 0 : 600, essential: true });
    };
    $("b-mais").onclick = () => (S.v ? (S.z = lim(S.z + 0.8, 14, 19.3)) : map.zoomIn({ essential: true }));
    $("b-menos").onclick = () => (S.v ? (S.z = lim(S.z - 0.8, 14, 19.3)) : map.zoomOut({ essential: true }));
    $("f-x").onclick = largaLinha;
    let eu = null;
    $("b-eu").onclick = () => {
      const nao = () => {
        recado("Não foi possível obter a localização.");
        setTimeout(() => {
          if ($("recado")?.textContent.startsWith("Não foi")) recado(null);
        }, 4000);
      };
      if (!navigator.geolocation) {
        nao();
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (p) => {
          if (morto) return;
          const c = [p.coords.longitude, p.coords.latitude];
          eu ??= new ml.Marker({ element: el("div", "eu") });
          eu.setLngLat(c).addTo(map);
          vai({ center: c, zoom: 15.2, bearing: 0 });
        },
        nao,
        { enableHighAccuracy: true, timeout: 9000 },
      );
    };
    redes.lista.forEach((e, i) =>
      indice.push({
        n: e.n,
        s: e.t === "m" ? e.rede.nome : "Estação de comboios",
        k: semAcentos(e.n),
        p: e.t === "m" ? 3 : 2,
        f: () => {
          largaLinha();
          ficha(i);
        },
        cor: e.t === "m" ? e.cores[0] : EMPRESAS.CP[1],
        r: true,
      }),
    );
    const q = $("q"),
      L = $("res");
    let at = -1;
    const pinta = () => {
      const t = semAcentos(q.value.trim());
      L.textContent = "";
      at = -1;
      if (!t) {
        L.hidden = true;
        return;
      }
      const A = indice
        .map((x) => ({ x, o: x.k === t ? 9 : x.k.startsWith(t) ? 6 : x.k.includes(" " + t) ? 3 : x.k.includes(t) ? 1 : 0 }))
        .filter((r) => r.o)
        .sort((a, b) => b.o + b.x.p * 0.4 - a.o - a.x.p * 0.4 || a.x.n.length - b.x.n.length)
        .slice(0, 7);
      L.hidden = false;
      if (!A.length) L.append(el("p", "vazio", "Nada encontrado. Escreva uma estação ou o número de uma linha. Para ruas, use o campo «Para»."));
      for (const { x } of A) {
        const b = el("button", "r"),
          i = el("i", x.r ? "no" : ""),
          d = el("span");
        b.type = "button";
        i.style[x.r ? "borderColor" : "background"] = x.cor;
        d.append(el("b", "", x.n), el("small", "", x.s));
        b.append(i, d);
        b.onclick = () => {
          q.value = "";
          pinta();
          q.blur();
          x.f();
        };
        L.append(b);
      }
    };
    q.oninput = pinta;
    q.onfocus = pinta;
    q.onblur = () =>
      setTimeout(() => {
        if (!L.contains(document.activeElement)) L.hidden = true;
      }, 160);
    q.onkeydown = (e) => {
      const B = [...L.querySelectorAll("button")];
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        at = (at + (e.key === "ArrowDown" ? 1 : -1) + B.length) % Math.max(1, B.length);
        B.forEach((b, i) => b.classList.toggle("emv-sobre", i === at));
      } else if (e.key === "Enter") {
        e.preventDefault();
        (B[at] ?? B[0])?.click();
      } else if (e.key === "Escape") {
        q.value = "";
        pinta();
        q.blur();
      }
    };
  }

  /* ---------- etiquetas com o número da linha ---------- */
  const cvE = $("etiq"),
    cx = cvE.getContext("2d"),
    selos = new Map(),
    persist = new Map();
  let dpr = 1,
    W = 0,
    H = 0;
  function tamanho() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = palco.clientWidth;
    H = palco.clientHeight;
    cvE.width = W * dpr;
    cvE.height = H * dpr;
    selos.clear();
  }
  function selo(t, cor, tinta) {
    const k = t + cor + tom;
    let s = selos.get(k);
    if (!s) {
      const c = document.createElement("canvas"),
        x = c.getContext("2d"),
        f = `${t.length > 4 ? 620 : 680} ${11.5 * dpr}px ${LETRA}, sans-serif`;
      x.font = f;
      const w = Math.max(20 * dpr, x.measureText(t).width + 10 * dpr),
        h = 18 * dpr;
      c.width = Math.ceil(w + 4 * dpr);
      c.height = Math.ceil(h + 4 * dpr);
      x.font = f;
      x.fillStyle = tom === "dia" ? "#fff" : "#0b1320";
      x.beginPath();
      x.roundRect(0, 0, c.width, c.height, h);
      x.fill();
      x.fillStyle = cor;
      x.beginPath();
      x.roundRect(2 * dpr - 0.5, 2 * dpr - 0.5, w + 1, h + 1, h);
      x.fill();
      x.fillStyle = tinta;
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillText(t, c.width / 2, c.height / 2 + 0.6 * dpr);
      s = c;
      selos.set(k, s);
    }
    return s;
  }
  function etiquetas(dt) {
    cx.clearRect(0, 0, cvE.width, cvE.height);
    const z = map.getZoom(),
      fm = entre(12.6, 12.85, z),
      fb = entre(13.9, 14.1, z);
    if (fm <= 0 && fb <= 0) return;
    const cel = new Set(),
      L = [],
      b = map.getBounds(),
      w = b.getWest(),
      e = b.getEast(),
      s = b.getSouth(),
      n = b.getNorth(),
      tres = frota.plano ? 0 : entre(14.6, 15.3, z);
    for (const v of frota.todos) {
      if (v.alfa < 0.3 || v === S.v || !v.l) continue;
      const gr = v.grupo === "metro" || v.grupo === "comboio",
        f = gr ? fm : fb;
      if (f <= 0) continue;
      const lo = lonDe(v.p[0]),
        la = latDe(v.p[1]);
      if (lo < w || lo > e || la < s || la > n) continue;
      L.push([v, lo, la, f, gr ? 1 : 0]);
    }
    L.sort((a, c) => c[4] - a[4] || (persist.get(c[0].i) ?? 0) - (persist.get(a[0].i) ?? 0) || a[0].i - c[0].i);
    if (z > 12.1 && comMetro())
      for (const q of redes.lista) {
        if (q.t !== "m" || q.c[0] < w || q.c[0] > e || q.c[1] < s || q.c[1] > n) continue;
        const p = map.project(q.c),
          lg = 10 + q.n.length * (z > 14 ? 7.6 : 6.6),
          i1 = Math.floor((p.x + lg) / 14),
          j1 = Math.floor((p.y + 8) / 10);
        for (let i = Math.floor((p.x - 9) / 14); i <= i1; i++) for (let j = Math.floor((p.y - 9) / 10); j <= j1; j++) cel.add(i * 4096 + j);
      }
    for (const [v, lo, la, f] of L) {
      const p = map.project([lo, la]);
      if (p.x < -30 || p.y < 4 || p.x > W + 30 || p.y > H + 20) continue;
      const im = selo(curta(v), v.cor, v.tinta),
        iw = im.width / dpr,
        ih = im.height / dpr,
        mpp = (78271.517 * Math.cos((la * Math.PI) / 180)) / 2 ** z,
        alto = 8 + tres * Math.min(30, (4.6 / mpp) * 0.9 + 7),
        x = p.x - iw / 2,
        y = p.y - ih - alto;
      let livre = true;
      const x0 = Math.floor(x / 14),
        x1 = Math.floor((x + iw) / 14),
        y0 = Math.floor(y / 10),
        y1 = Math.floor((y + ih) / 10);
      for (let i = x0; i <= x1 && livre; i++)
        for (let j = y0; j <= y1; j++)
          if (cel.has(i * 4096 + j)) {
            livre = false;
            break;
          }
      let o = persist.get(v.i) ?? 0;
      const q = livre ? 1 : 0;
      o += Math.sign(q - o) * Math.min(Math.abs(q - o), dt * 5);
      persist.set(v.i, o);
      if (livre) for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) cel.add(i * 4096 + j);
      if (o < 0.02) continue;
      cx.globalAlpha = o * f * v.alfa;
      cx.drawImage(im, Math.round(x * dpr), Math.round(y * dpr));
    }
    cx.globalAlpha = 1;
  }
  function contaVista() {
    const b = map.getBounds(),
      w = b.getWest(),
      e = b.getEast(),
      s = b.getSouth(),
      n = b.getNorth(),
      c = {};
    let quantos = 0;
    for (const v of frota.todos) {
      if (!v.ativo() || (frota.modo && v.grupo !== frota.modo) || (escolhida && !(v.op === escolhida.op && v.l === escolhida.l))) continue;
      const lo = lonDe(v.p[0]),
        la = latDe(v.p[1]);
      if (v.p[0] && (lo < w || lo > e || la < s || la > n)) continue;
      c[v.chave] = (c[v.chave] ?? 0) + 1;
      quantos++;
    }
    // Um tipo de transporte que não há nesta zona: diz-se, para o mapa não parecer avariado
    const L = zonasAVista(),
      vazio = frota.modo && !quantos && !rota?.apanha && !parado && horarios && L.every((k) => Z[k].lido && !Z[k].aAbrir);
    if (vazio) recado(`Não há ${NENHUNS[frota.modo]} a circular nesta vista.`);
    else if ($("recado").textContent.startsWith("Não há ")) recado(null);
    for (const x of $("grupos").children) {
      const q = c[x.dataset.g] ?? 0,
        fora = frota.fora.has(x.dataset.g);
      x.hidden = (!q && !fora) || (frota.modo !== null && EMPRESAS[x.dataset.g][3] !== frota.modo);
      x.lastChild.textContent = fora ? "escondido" : q.toLocaleString("pt-PT", { useGrouping: "always" });
    }
  }

  /* ---------- quadro a quadro ---------- */
  let antes = 0,
    segundo = 0,
    ultC = 0,
    ultP = 0;
  function quadro(agora) {
    volta = requestAnimationFrame(quadro);
    const passou = agora - antes;
    // Com a câmara parada, trinta imagens por segundo chegam e poupam a bateria
    if (!S.v && passou < 30 && !map.isMoving()) return;
    const dt = Math.min(0.1, passou / 1000 || 0.016);
    antes = agora;
    frota.passo(R.agora(), dt);
    if (S.v) {
      camaraSegue(dt);
      if (S.v && agora > ultC) {
        ultC = agora + 160;
        cartao();
      }
    }
    map.triggerRepaint();
    etiquetas(dt);
    if (S.v) {
      const b = $("balao"),
        p = map.project([lonDe(S.v.p[0]), latDe(S.v.p[1])]),
        mpp = (78271.517 * 0.77) / 2 ** map.getZoom();
      b.style.opacity = 1;
      b.style.transform = `translate(${(p.x - b.offsetWidth / 2).toFixed(1)}px,${(p.y - b.offsetHeight - 14 - Math.min(46, (5.2 / mpp) * Math.sin((map.getPitch() * Math.PI) / 180) + 6)).toFixed(1)}px)`;
    }
    $("ag").style.transform = `rotate(${-map.getBearing()}deg)`;
    if (agora > segundo) {
      segundo = agora + 1000 - (Date.now() % 1000) * 0.2;
      $("hora").textContent = R.hms();
      recolhe(agora);
      contaVista();
      estado();
      if (agora > ultP) {
        ultP = agora + 10e3;
        partidas();
      }
      const z = map.getZoom(),
        c = map.getCenter(),
        aqui = z < 8 ? "pt" : (Object.keys(ZONAS).find((k) => Math.hypot(ZONAS[k][0] - c.lat, (ZONAS[k][1] - c.lng) * 0.77) < ZONAS[k][2]) ?? "");
      faixas(aqui);
      raiz.querySelectorAll("[data-v]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === aqui)));
    }
  }

  /* ---------- ligar e desligar ---------- */
  const tamanhos = new ResizeObserver(tamanho);
  tamanhos.observe(palco);
  tamanho();
  const temas = new MutationObserver(() => {
    const n = temaEscuro() ? "noite" : "dia";
    if (n === tom || !map) return;
    tom = n;
    frota.dia = tom === "dia" ? 1 : 0;
    map.setStyle(estilo(tom, redes), { diff: false });
  });
  temas.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  ouve(document, "visibilitychange", () => {
    if (!document.hidden) mexeu = performance.now();
  });
  arranca().catch((e) => {
    if (morto) return;
    console.error(e);
    $("e-txt").textContent = "Não foi possível abrir o mapa. Recarregue a página.";
    $("espera").classList.add("emv-erro");
  });
  // Para os testes automáticos
  raiz.emv = {
    get map() {
      return map;
    },
    get frota() {
      return frota;
    },
    get rota() {
      return rota;
    },
    get redes() {
      return redes;
    },
    get zonas() {
      return Z;
    },
    segue,
    solta,
    ficha,
    escolheLinha,
    escolheModo,
    vista,
  };
  return () => {
    morto = true;
    fim.abort();
    cancelAnimationFrame(volta);
    tamanhos.disconnect();
    temas.disconnect();
    rota?.fecha();
    M?.fecha();
    map?.remove();
  };
}
