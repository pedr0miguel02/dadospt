// De onde e para onde: pesquisa de sítios, opções e passos. O cálculo corre em motor.js, neste aparelho.
import { $, NBSP, el, svg } from "./dom.js";
import * as hora from "./relogio.js";
import { EMPRESAS, luminancia } from "./veiculos.js";
const IC = {
  alvo: "M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8",
  mapa: "M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21zM12 7.500v0",
  rua: "M8 4L5 20M16 4l3 16M12 5v2M12 11v2M12 17v2",
  sitio: "M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21zM12 9.500v.01",
  volta: "M15 5l-7 7 7 7",
  certo: "M5 12.500l4.500 4.500L19 7.500",
};
const TIPOS = {
    h: "Saúde",
    c: "Cultura e visita",
    d: "Desporto",
    e: "Ensino",
    s: "Serviço público",
    i: "Religião",
    j: "Jardim ou praia",
    l: "Compras",
    t: "Alojamento",
    f: "Farmácia",
    a: "Aeroporto",
    z: "Localidade",
    r: "Rua",
    b: "Cais",
    p: "Terminal rodoviário",
    metro: "Estação de metro",
    comboio: "Estação de comboios",
    barco: "Cais",
  },
  MODOS = [
    ["metro", "Metro"],
    ["comboio", "Comboio"],
    ["bus", "Autocarro"],
    ["eletrico", "Elétrico"],
    ["barco", "Barco"],
  ];
const ZONAS = { lx: "de Lisboa", po: "do Porto", ma: "da Madeira", at: "do Alto Tâmega" },
  frase = (L) => `${L.slice(0, -1).join(", ")} e ${L.at(-1)}`;
const hh = (t) => `${String(Math.floor(t / 3600) % 24).padStart(2, "0")}:${String(Math.floor(t / 60) % 60).padStart(2, "0")}`,
  dura = (s) => {
    const m = Math.max(1, Math.round(s / 60));
    return m < 60 ? `${m}${NBSP}min` : `${Math.floor(m / 60)}${NBSP}h${m % 60 ? `${NBSP}${String(m % 60).padStart(2, "0")}` : ""}`;
  },
  longe = (m) => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)}${NBSP}m` : `${(m / 1000).toFixed(1).replace(".", ",")}${NBSP}km`);

export function plano(A) {
  let vez = 0,
    ops = [],
    esc = -1,
    foco = null,
    apanha = null;
  const pede = A.pede,
    P = { de: null, para: null, q: "agora", h: null, dia: null, sem: new Set() },
    pinos = {};
  const corDe = (p) =>
      p.emp === "ML" || p.emp === "MP" ? (A.cores[p.emp + p.linha] ?? "#46566b") : p.emp === "CA" && p.m === "eletrico" ? EMPRESAS.CAe[1] : EMPRESAS[p.emp][1],
    clara = (c) => luminancia(c) > 0.62;
  const sigla = (p) =>
      p.emp === "ML"
        ? { Amarela: "Am", Azul: "Az", Verde: "Vd", Vermelha: "Vm" }[p.linha]
        : p.m === "comboio"
          ? { "Alfa Pendular": "AP", Intercidades: "IC", InterRegional: "IR", Regional: "R", Urbano: "U", Fertagus: "F" }[p.linha]
          : p.m === "barco"
            ? "Barco"
            : p.linha,
    nomeDe = (p) =>
      p.m === "metro"
        ? `Linha ${p.linha}`
        : p.m === "comboio"
          ? p.linha
          : p.m === "barco"
            ? "Barco"
            : `${p.m === "eletrico" ? "Elétrico" : "Autocarro"} ${p.linha}`;
  const placa = (p) => {
    const c = corDe(p),
      b = el("span", "placa", sigla(p));
    b.style.cssText = `background:${c};color:${clara(c) ? "#0a1626" : "#fff"}`;
    return b;
  };

  /* ---------- escolher os pontos ---------- */
  const raiz = $("rota").closest(".emv"),
    tira = (k) => raiz.querySelector(`.emv-tira[data-c=${k}]`);
  const campo = { de: $("de"), para: $("para") };
  function poe(k, o, segue = true) {
    P[k] = o;
    campo[k].value = o ? o.n : "";
    campo[k].blur();
    tira(k).hidden = !o;
    pinos[k]?.remove();
    delete pinos[k];
    if (o) {
      const e = el("div", "pino" + (k === "para" ? " fim" : ""));
      e.title = k === "de" ? "Partida: arraste para mudar" : "Destino: arraste para mudar";
      const m = (pinos[k] = new A.ml.Marker({ element: e, draggable: true }).setLngLat(o.c).addTo(A.map()));
      m.on("dragend", async () => {
        const { lng, lat } = m.getLngLat();
        await ponto(k, [lng, lat]);
      });
    }
    if (!segue) return;
    if (P.de && P.para) calcula();
    else if (P.de || P.para) {
      const f = P.de ? "para" : "de";
      if (o) A.map().easeTo({ center: o.c, zoom: Math.max(A.map().getZoom(), 13), duration: A.calmo ? 0 : 700 });
      abre(f);
      if (matchMedia("(pointer:fine)").matches) campo[f].focus();
    } else {
      limpa();
      A.vista("mapa");
    }
  }
  async function ponto(k, c) {
    let x = null;
    try {
      x = await pede({ f: "perto", c });
    } catch {}
    poe(k, { n: x ? x.n : "Ponto no mapa", l: x?.l, c });
  }
  function abre(k) {
    foco = k;
    A.solta();
    A.vista("lista");
    lista();
  }
  async function lista(outras = false) {
    const V = $("v-lista"),
      t = campo[foco].value.trim(),
      eu = ++vez,
      dono = foco;
    if (P[foco] && t === P[foco].n) {
      V.textContent = "";
      acoes(V);
      return;
    }
    if (!t) {
      V.textContent = "";
      acoes(V);
      return;
    }
    let achados;
    try {
      achados = await pede({ f: "sitios", q: t, c: A.centro(), outras });
    } catch (e) {
      if (eu === vez) {
        V.textContent = "";
        V.append(el("p", "vazio", "A pesquisa não abriu. Verifique a ligação e tente outra vez."));
      }
      return;
    }
    if (eu !== vez || dono !== foco) return;
    V.textContent = "";
    if (!achados.v.length && outras) V.append(el("p", "vazio", "Nada encontrado nas outras zonas."));
    else if (!achados.v.length)
      V.append(
        el(
          "p",
          "vazio",
          "Nada encontrado. A pesquisa abrange as zonas de Lisboa, do Porto, da Madeira e do Alto Tâmega, e as estações de comboio de todo o país. Experimente só o nome da rua, sem o número da porta, ou escolha no mapa.",
        ),
      );
    for (const r of achados.v) {
      const b = el("button", "r"),
        s = el("span");
      b.type = "button";
      if (r.t.length > 1) {
        const i = el("i", "no");
        i.style.borderColor = r.t === "metro" ? "" : r.t === "barco" ? EMPRESAS.TT[1] : EMPRESAS.CP[1];
        b.append(i);
      } else b.append(svg(r.t === "r" ? IC.rua : IC.sitio));
      s.append(el("b", "", r.n), el("small", "", [TIPOS[r.t], r.l?.[0] === r.n ? r.l?.[1] : r.l?.join(", ")].filter(Boolean).join(" · ")));
      b.append(s);
      b.onclick = () => poe(dono, { n: r.n, l: r.l, c: r.c });
      V.append(b);
    }
    if (achados.mais)
      acao(
        V,
        IC.sitio,
        "Procurar nas outras zonas",
        `Ruas ${frase(
          Object.keys(ZONAS)
            .filter((z) => z !== achados.zona)
            .map((z) => ZONAS[z]),
        )}`,
        () => {
          V.textContent = "";
          V.append(el("p", "vazio", "A procurar nas outras zonas."));
          lista(true);
        },
      );
    if (achados.v.length < 4) acoes(V);
  }
  function acao(V, ic, a, b, fn) {
    const x = el("button", "r acao"),
      s = el("span");
    x.type = "button";
    s.append(el("b", "", a), el("small", "", b));
    x.append(svg(ic), s);
    x.onclick = fn;
    V.append(x);
  }
  function acoes(V) {
    const k = foco;
    acao(V, IC.mapa, "Escolher no mapa", "Toque no sítio exato", () => {
      apanha = k;
      A.recado(k === "de" ? "Toque no mapa: ponto de partida" : "Toque no mapa: destino");
      A.vista("mapa");
      campo[k].blur();
    });
    acao(V, IC.alvo, "Usar a minha localização", "Fica só neste aparelho", () => {
      const nao = () => {
        V.querySelector(".emv-vazio")?.remove();
        V.append(el("p", "vazio", "Não foi possível obter a localização. Escolha no mapa ou escreva a rua."));
      };
      if (!navigator.geolocation) return nao();
      navigator.geolocation.getCurrentPosition((p) => ponto(k, [p.coords.longitude, p.coords.latitude]), nao, { enableHighAccuracy: true, timeout: 9000 });
    });
  }

  /* ---------- opções ---------- */
  let conta = 0;
  /** O dia e a hora do pedido, em segundos desde o início do dia. De madrugada, «hoje às 00:30» é a noite que aí vem. */
  function pedido() {
    const hoje = hora.dia(),
      ja = Math.floor(hora.doDia());
    if (P.q === "agora" || P.h == null) return { dia: hoje, t: ja };
    const dia = P.dia && P.dia > hoje ? P.dia : hoje;
    return { dia, t: dia === hoje && P.h < 18000 && P.h < ja - 7200 ? P.h + 86400 : P.h };
  }
  /** Empresas da zona sem viagens no horário oficial desse dia. */
  const empresasDe = (c) =>
    c[1] < 34
      ? ["HF", "CAM", "SI"]
      : c[0] > -8.05 && c[1] > 41.25
        ? ["FL"]
        : c[1] > 40.8 && c[0] < -8.05
          ? ["CP", "MP", "ST", "UN"]
          : c[1] < 39.2 && c[0] < -8.4
            ? ["CP", "ML", "FT", "CA", "CM", "MC", "TT"]
            : ["CP"];
  function semViagens(h, dia, c) {
    const i = Math.round((Date.parse(dia) - Date.parse(h.de)) / 864e5);
    return empresasDe(c).filter((e) => h.conta[e] && h.conta[e][i] === 0);
  }
  async function calcula() {
    const eu = ++conta,
      V = $("opcoes");
    A.solta();
    A.vista("rota");
    V.textContent = "";
    V.append(el("p", "vazio", "A calcular o caminho mais rápido."));
    desenha(null);
    const { dia: pedida, t } = pedido();
    let dia = pedida,
      r,
      h;
    try {
      h = await A.horarios();
      if (!h) throw new Error("sem horários");
      r = await pede({ f: "planeia", dia, de: P.de.c, para: P.para.c, t, chegar: P.q === "chegar", sem: [...P.sem] });
      // Já não há como ir hoje: ficam as primeiras ligações do dia seguinte
      const amanha = hora.maisDias(dia, 1);
      if (!r.erro && !r.opcoes?.length && P.q !== "chegar" && eu === conta && amanha < hora.maisDias(h.de, h.dias)) {
        const s = await pede({ f: "planeia", dia: amanha, de: P.de.c, para: P.para.c, t: 4 * 3600, chegar: false, sem: [...P.sem] });
        if (s.opcoes?.length) {
          r = s;
          dia = amanha;
        }
      }
    } catch (e) {
      console.error(e);
      if (eu === conta) {
        V.textContent = "";
        V.append(el("p", "vazio", h ? "O cálculo falhou. Tente outra vez." : "Os horários não abriram. Verifique a ligação e recarregue a página."));
      }
      return;
    }
    if (eu !== conta) return;
    const daqui = new Set([...empresasDe(P.de.c), ...empresasDe(P.para.c)]),
      // Só as greves que apanham as horas destas opções, e nunca a de uma empresa que as opções usam
      zero = hora.zero(dia),
      O = r.opcoes ?? [],
      desde = P.q === "chegar" ? Math.min(t - 10800, ...O.map((o) => o.ini)) : dia === pedida ? t : 4 * 3600,
      ate = P.q === "chegar" ? t : Math.max(...(O.length ? O.map((o) => o.fim) : [desde + 10800])),
      usadas = new Set(O.flatMap((o) => o.pernas.map((p) => p.emp))),
      emGreve = A.greves(zero + desde, zero + ate).filter((g) => daqui.has(g.e) && !(g.fora.length && usadas.has(g.e))),
      faltam = semViagens(h, dia, P.de.c).filter((e) => !emGreve.some((g) => g.e === e)),
      nota = () => {
        if (dia !== pedida) V.prepend(el("p", "nota", `Já não há ligação a esta hora. Estas são as primeiras de ${hora.semanaDia(dia)}.`));
        else if (dia !== hora.dia()) V.prepend(el("p", "nota", `Horários de ${hora.semanaDia(dia)}.`));
        if (emGreve.length) V.prepend(el("p", "aviso", emGreve.map((g) => g.i).join("\n")));
        if (faltam.length) V.append(el("p", "nota", `Sem viagens no horário oficial publicado para este dia: ${faltam.map((e) => EMPRESAS[e][0]).join(", ")}.`));
      };
    V.textContent = "";
    ops = r.opcoes ?? [];
    esc = -1;
    if (r.erro === "perto") {
      V.append(el("p", "vazio", "A partida e o destino são o mesmo sítio."));
      return;
    }
    if (!ops.length) {
      V.append(
        el(
          "p",
          "vazio",
          P.sem.size
            ? "Sem ligação com estes transportes a esta hora. Ligue mais transportes ou mude a hora."
            : "Sem ligação a esta hora nos horários oficiais. Experimente outra hora ou um ponto mais perto de uma paragem.",
        ),
      );
      nota();
      enquadra([P.de.c, P.para.c]);
      return;
    }
    const rap = Math.min(...ops.map((o) => o.fim)),
      tarde = Math.max(...ops.map((o) => o.ini)),
      nv = (o) => o.pernas.filter((p) => p.m !== "pe").length,
      mv = Math.min(...ops.map(nv)),
      mp = Math.min(...ops.map((o) => o.ape));
    let jaM = false,
      jaP = false;
    ops.forEach((o, i) => {
      const b = el("button", "op"),
        h = el("div", "h"),
        f = el("div", "fita"),
        v = nv(o),
        T = [];
      b.type = "button";
      b.setAttribute("aria-pressed", "false");
      // Uma saída depois das três da manhã já é a do dia seguinte
      h.append(el("b", "", `${o.ini >= 97200 && t < 86400 ? `${hora.diaCurto(hora.maisDias(dia, 1))}, ` : ""}${hh(o.ini)} – ${hh(o.fim)}`), el("em", "", dura(o.fim - o.ini)));
      const tot = o.fim - o.ini;
      let x0 = o.ini;
      for (const p of o.pernas) {
        if (p.ini - x0 > 45) {
          const e = el("i");
          e.style.flex = `${(p.ini - x0) / tot} 1 0`;
          e.style.minWidth = "0";
          f.append(e);
        }
        const e = el("i", p.m === "pe" ? "pe" : "", p.m === "pe" ? "" : sigla(p));
        e.style.flex = `${Math.max(0.02, (p.fim - p.ini) / tot)} 1 ${p.m === "pe" ? 9 : 26}px`;
        if (p.m !== "pe") {
          const c = corDe(p);
          e.style.background = c;
          e.style.color = clara(c) ? "#0a1626" : "#fff";
        }
        f.append(e);
        x0 = p.fim;
      }
      if (P.q === "chegar" ? o.ini === tarde : o.fim === rap) T.push(P.q === "chegar" ? "Sai mais tarde" : "Chega primeiro");
      if (v && v === mv && !jaM && ops.some((q) => nv(q) > mv)) {
        T.push("Menos mudanças");
        jaM = true;
      }
      if (o.ape === mp && !jaP && v && ops.some((q) => q.ape > mp + 250)) {
        T.push("Anda-se menos");
        jaP = true;
      }
      const s = el("small");
      if (T.length) {
        s.append(el("u", "", T.map((x, i) => (i ? x[0].toLowerCase() + x.slice(1) : x)).join(", ")), " · ");
      }
      s.append(
        v ? `${v === 1 ? "sem mudanças" : v === 2 ? "1 mudança" : `${v - 1} mudanças`}, ${longe(o.ape)}${NBSP}a${NBSP}pé` : `${longe(o.ape)} sempre a${NBSP}pé`,
      );
      b.append(h, f, s);
      b.onclick = () => passos(i);
      b.onpointerenter = (e) => {
        if (e.pointerType === "mouse") mostra(i, false);
      };
      V.append(b);
    });
    V.append(el("p", "nota", "Pelos horários oficiais, sem atrasos. Toque numa opção para ver os passos."));
    nota();
    mostra(0, true);
  }
  function mostra(i, enq) {
    if (i === esc && !enq) return;
    esc = i;
    $("opcoes")
      .querySelectorAll(".emv-op")
      .forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    desenha(ops[i]);
    if (enq) enquadra(ops[i].pernas.flatMap((p) => p.g));
  }
  function passos(i) {
    mostra(i, true);
    const o = ops[i],
      V = $("v-passos");
    V.textContent = "";
    const z = el("button", "volta");
    z.type = "button";
    z.append(svg(IC.volta), "Outras opções");
    z.onclick = () => {
      A.vista("rota");
      enquadra(o.pernas.flatMap((p) => p.g));
    };
    const c = el("div", "topo"),
      d = el("div");
    c.style.paddingTop = 0;
    d.append(el("strong", "", `${hh(o.ini)} – ${hh(o.fim)}`), el("span", "sub", `${dura(o.fim - o.ini)}, ${longe(o.ape)}${NBSP}a${NBSP}pé`));
    c.append(d);
    const L = el("ol", "passos");
    let res = false;
    o.pernas.forEach((p, k) => {
      const li = el("li", p.m === "pe" ? "pe" : ""),
        l = el("div", "lin");
      if (p.m === "pe") {
        const ant = o.pernas[k - 1],
          seg = o.pernas[k + 1];
        l.append(el("span", "", ant ? ant.par.at(-1)[0] : P.de.n), el("time", "", hh(p.ini)));
        li.append(
          l,
          el(
            "p",
            "",
            `${seg ? (ant ? "Mudar a pé" : "Andar") : "Andar"} ${longe(p.metros)}${seg ? ` até ${seg.par[0][0]}` : " até ao destino"}, ${dura(p.fim - p.ini)}`,
          ),
        );
      } else {
        li.style.setProperty("--cor", corDe(p));
        l.append(el("span", "", p.par[0][0]), el("time", "", hh(p.ini)));
        const g = el("div", "vai"),
          nP = p.par.length - 1;
        g.append(placa(p), el("span", "", `${nomeDe(p)} para ${p.dest}`));
        li.append(
          l,
          g,
          el(
            "p",
            "",
            `${EMPRESAS[p.emp][0]}. Sair em ${p.par.at(-1)[0]} às ${hh(p.fim)}, ${dura(p.fim - p.ini)}.${p.seg.length ? ` ${p.seg.length > 1 ? "Partidas seguintes" : "Partida seguinte"}: ${p.seg.map(hh).join(" e ")}.` : ""}`,
          ),
        );
        if (nP > 1) {
          const D = el("details"),
            ol = el("ol");
          D.append(el("summary", "", `Ver ${nP - 1} ${nP === 2 ? "paragem intermédia" : "paragens intermédias"}`));
          p.par.slice(1, -1).forEach(([q, t]) => {
            const x = el("li");
            x.style.padding = "3px 0";
            x.append(el("span", "", q), el("time", "", hh(t)));
            ol.append(x);
          });
          D.append(ol);
          li.append(D);
        }
        for (const a of A.avisos(p.emp, p.linha).slice(0, 2)) {
          const q = el("p", "aviso", a.t);
          li.append(q);
        }
        if (p.linha === "Alfa Pendular" || p.linha === "Intercidades") res = true;
      }
      L.append(li);
    });
    const f = el("li", "fim"),
      l = el("div", "lin");
    l.append(el("span", "", P.para.n), el("time", "", hh(o.fim)));
    f.append(l);
    L.append(f);
    V.append(z, c, L);
    if (res) V.append(el("p", "nota", "Alfa Pendular e Intercidades só com lugar marcado."));
    V.append(el("p", "nota", "Pelos horários oficiais, sem atrasos. O tempo a pé não conta com subidas."));
    A.vista("passos");
    $("corpo").scrollTop = 0;
    setTimeout(() => enquadra(o.pernas.flatMap((p) => p.g)), 30);
  }
  function enquadra(C) {
    const b = new A.ml.LngLatBounds();
    C.forEach((c) => b.extend(c));
    A.enquadra(b);
  }

  /* ---------- no mapa ---------- */
  let atual = null;
  const FC = (f) => ({ type: "FeatureCollection", features: f });
  function desenha(o) {
    atual = o;
    const m = A.map();
    if (!m.getSource("iti")) {
      m.addSource("iti", { type: "geojson", data: FC([]) });
      m.addSource("itip", { type: "geojson", data: FC([]) });
      const n = A.noite(),
        lg = (a, b, c) => ["interpolate", ["linear"], ["zoom"], 9, a, 13, b, 17, c],
        R = { "line-cap": "round", "line-join": "round" };
      const antes = m.getLayer("veiculos") ? "veiculos" : undefined;
      m.addLayer(
        {
          id: "iti-b",
          type: "line",
          source: "iti",
          filter: ["==", ["get", "k"], "v"],
          layout: R,
          paint: { "line-color": n ? "#0b1320" : "#ffffff", "line-width": lg(7, 12, 21) },
        },
        antes,
      );
      m.addLayer(
        {
          id: "iti-v",
          type: "line",
          source: "iti",
          filter: ["==", ["get", "k"], "v"],
          layout: R,
          paint: { "line-color": ["get", "cor"], "line-width": lg(4, 7.5, 14) },
        },
        antes,
      );
      m.addLayer(
        {
          id: "iti-p",
          type: "line",
          source: "iti",
          filter: ["==", ["get", "k"], "p"],
          layout: R,
          paint: { "line-color": n ? "#dfe7f2" : "#0a1626", "line-width": lg(3, 5, 8), "line-dasharray": [0.01, 1.9] },
        },
        antes,
      );
      m.addLayer(
        {
          id: "iti-n",
          type: "circle",
          source: "itip",
          paint: {
            "circle-radius": lg(3, 5.5, 9),
            "circle-color": n ? "#0b1320" : "#ffffff",
            "circle-stroke-color": ["get", "cor"],
            "circle-stroke-width": lg(2, 3, 5),
            "circle-pitch-alignment": "map",
          },
        },
        antes,
      );
    }
    m.getSource("iti").setData(
      FC(
        o
          ? o.pernas.map((p) => ({
              type: "Feature",
              properties: { k: p.m === "pe" ? "p" : "v", cor: p.m === "pe" ? "#000" : corDe(p) },
              geometry: { type: "LineString", coordinates: p.g },
            }))
          : [],
      ),
    );
    m.getSource("itip").setData(
      FC(
        o
          ? o.pernas
              .filter((p) => p.m !== "pe")
              .flatMap((p) =>
                [p.par[0], p.par.at(-1)].map((q) => ({
                  type: "Feature",
                  properties: { cor: corDe(p) },
                  geometry: { type: "Point", coordinates: [q[2], q[3]] },
                })),
              )
          : [],
      ),
    );
    const S = o && new Set(o.pernas.filter((p) => p.m !== "pe").map((p) => p.emp + "|" + p.linha));
    A.realce(o ? (v) => S.has(v.op + "|" + (v.op === "CP" ? v.l.replace(/ \d+$/, "") : v.op === "FT" ? "Fertagus" : v.l)) : null);
  }
  function limpa() {
    ops = [];
    esc = -1;
    conta++;
    if (A.map().getSource("iti")) desenha(null);
    else A.realce(null);
  }

  /* ---------- ligações ---------- */
  for (const k of ["de", "para"]) {
    const c = campo[k];
    c.onfocus = () => {
      c.select();
      abre(k);
    };
    c.oninput = () => {
      tira(k).hidden = !c.value;
      foco = k;
      if (raiz.dataset.vista !== "lista") A.vista("lista");
      lista();
    };
    c.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        $("v-lista").querySelector(".emv-r")?.click();
      } else if (e.key === "Escape") {
        c.blur();
        c.value = P[k]?.n ?? "";
        A.vista(P.de && P.para ? "rota" : "mapa");
      }
    };
    c.onblur = () => {
      if (P[k])
        setTimeout(() => {
          if (raiz.dataset.vista !== "lista") c.value = P[k]?.n ?? c.value;
        }, 200);
    };
  }
  $("rota").onsubmit = (e) => e.preventDefault();
  document.querySelectorAll(".emv-tira").forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.c;
      P[k] = null;
      pinos[k]?.remove();
      delete pinos[k];
      campo[k].value = "";
      b.hidden = true;
      limpa();
      if (!P.de && !P.para) A.vista("mapa");
      else campo[k].focus();
    };
  });
  $("troca").onclick = () => {
    const a = P.de,
      b = P.para;
    poe("de", b, false);
    poe("para", a, false);
    if (a && b) calcula();
  };
  $("quando")
    .querySelectorAll("[data-q]")
    .forEach((b) => {
      b.onclick = () => {
        P.q = b.dataset.q;
        $("quando")
          .querySelectorAll("[data-q]")
          .forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        const h = $("hq");
        h.hidden = $("dq").hidden = P.q === "agora";
        if (P.q !== "agora") {
          enche();
          if (P.h == null) {
            P.h = Math.ceil((hora.doDia() + (P.q === "chegar" ? 3600 : 0)) / 300) * 300;
            h.value = hh(P.h);
          }
        }
        calcula();
      };
    });
  $("hq").onchange = () => {
    const [a, b] = $("hq").value.split(":").map(Number);
    if (Number.isNaN(a)) return;
    P.h = a * 3600 + b * 60;
    calcula();
  };
  $("dq").onchange = () => {
    P.dia = $("dq").value;
    calcula();
  };
  /** Os dias com horário: de hoje até ao último do ficheiro. */
  async function enche() {
    const h = await A.horarios(),
      hoje = hora.dia(),
      D = $("dq");
    if (!h || D.dataset.hoje === hoje) return;
    D.dataset.hoje = hoje;
    D.textContent = "";
    for (let i = 0; i < h.dias; i++) {
      const d = hora.maisDias(h.de, i);
      if (d < hoje) continue;
      const o = document.createElement("option");
      o.value = d;
      o.textContent = d === hoje ? "Hoje" : d === hora.maisDias(hoje, 1) ? "Amanhã" : hora.diaCurto(d);
      D.append(o);
    }
    D.value = P.dia && P.dia >= hoje ? P.dia : hoje;
  }
  // Com «Sair agora», as opções já passadas dão lugar às seguintes
  const ritmo = setInterval(() => {
    if (!document.hidden && raiz.dataset.vista === "rota" && P.q === "agora" && ops.length && Math.min(...ops.map((o) => o.ini)) < hora.doDia() - 90) calcula();
  }, 20000);
  for (const [k, t] of MODOS) {
    const b = el("button"),
      i = el("i");
    b.type = "button";
    i.append(svg(IC.certo));
    b.append(i, t);
    b.setAttribute("aria-pressed", "true");
    b.onclick = () => {
      const s = P.sem.has(k);
      s ? P.sem.delete(k) : P.sem.add(k);
      b.setAttribute("aria-pressed", String(s));
      calcula();
    };
    $("modos").append(b);
  }
  return {
    fecha() {
      clearInterval(ritmo);
    },
    toque(c) {
      if (!apanha) return false;
      const k = apanha;
      apanha = null;
      A.recado(null);
      ponto(k, c);
      return true;
    },
    larga() {
      if (apanha) {
        apanha = null;
        A.recado(null);
        return true;
      }
      return false;
    },
    redesenha() {
      if (P.de && P.para && atual) desenha(atual);
    },
    get ativo() {
      return !!(P.de && P.para);
    },
    /** À espera de um toque no mapa. */
    get apanha() {
      return apanha !== null;
    },
    limpaTudo() {
      for (const k of ["de", "para"]) {
        P[k] = null;
        pinos[k]?.remove();
        delete pinos[k];
        campo[k].value = "";
        tira(k).hidden = true;
      }
      limpa();
    },
    poe,
    passos,
    P,
    get ops() {
      return ops;
    },
  };
}
