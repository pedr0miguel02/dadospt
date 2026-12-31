"use client";

/**
 * O continente em blocos, por região ou por concelho: a altura é o número de pessoas em situação de sem-abrigo. Nas regiões, as pessoas sem casa
 * ficam em baixo e as pessoas sem teto por cima; nos concelhos, em que muitas vezes só se conhece o total, a cor muda com o número. Projeção
 * paralela, sem ponto de fuga, para as alturas se compararem em qualquer sítio. Arrasta-se para rodar e carrega-se num bloco para o escolher. Só se desenha quando alguma coisa muda; a biblioteca 3D só se carrega perto do ecrã.
 */
import { useEffect, useRef, useState } from "react";

import { amaciar, centro, poligonos, simplificar } from "@/lib/contornoBloco";

export interface Regiao { id: string; nome: string; /** O nome num ecrã pequeno. */ curto: string; d: string; /** O número mais alto de todos os anos. */ maior: number }
/** `tapado`: a fonte não divulga o número; `falta`: não há valor. */
export interface Altura { casa: number; teto: number; estado?: "tapado" | "falta" }
/* eslint-disable @typescript-eslint/no-explicit-any -- a biblioteca 3D não traz tipos */
interface Vivo { ir: (a: Altura[], escolhida: number | null) => void; larga: () => void }

const MEIO: [number, number] = [281, 291], ESCALA = 1 / 238, BORDA = 0.011;
const suave = (t: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 4);

export function Blocos({ regioes, alturas, max, escolhida, aoEscolher, rotulo, etiqueta, comNome, base, miudos = false, aoFalhar }: {
  regioes: Regiao[]; alturas: Altura[]; /** O número a que corresponde a altura máxima. */ max: number; escolhida: number | null; aoEscolher: (i: number | null) => void; rotulo: string;
  /** O número escrito na etiqueta de cada bloco e os blocos que a têm sempre à vista. */
  etiqueta: (i: number) => string; comNome: number[];
  /** Os contornos da placa que fica por baixo. */
  base: string[];
  /** Muitos blocos pequenos (os concelhos): uma só camada, com a cor a acompanhar o número. */
  miudos?: boolean;
  /** O navegador não consegue desenhar em 3D. */
  aoFalhar?: () => void;
}) {
  const caixa = useRef<HTMLDivElement>(null), vivo = useRef<Vivo | null>(null), nomes = useRef(new Map<number, HTMLButtonElement>()), atual = useRef({ alturas, escolhida, aoEscolher, sobre: null as number | null }), [estado, setEstado] = useState<"" | "pronto" | "falhou">(""), [sobre, setSobre] = useState<number | null>(null);
  atual.current = { alturas, escolhida, aoEscolher, sobre };
  const ALTO = miudos ? 1 : 0.86;

  useEffect(() => {
    const cx = caixa.current; if (!cx) return;
    let morto = false;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      import("three").then((T) => { if (!morto) { vivo.current = montar(T, cx); setEstado("pronto"); } }).catch(() => { if (!morto) { setEstado("falhou"); aoFalhar?.(); } });
    }, { rootMargin: "500px" });
    io.observe(cx);
    return () => { morto = true; io.disconnect(); vivo.current?.larga(); vivo.current = null; };

    function montar(T: any, cx: HTMLDivElement): Vivo {
      const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches || window.frameElement !== null;
      const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: "low-power" });
      r.shadowMap.enabled = true; r.shadowMap.type = T.VSMShadowMap; r.domElement.setAttribute("aria-hidden", "true"); cx.prepend(r.domElement);
      const cena = new T.Scene(), camara = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20), mundo = new T.Group(); cena.add(mundo);
      const ceu = new T.HemisphereLight(0xffffff, 0xdbe6fa, 1.75), sol = new T.DirectionalLight(0xffffff, 2.1), brilho = new T.DirectionalLight(0xdde8ff, 0.7);
      // O sol vem da esquerda e de trás: as faces viradas para sul ficam na penumbra, e as do mar com luz
      sol.position.set(-1.7, 5, -0.7); brilho.position.set(-1.2, 1.2, 3.4); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 9; sol.shadow.blurSamples = 20; sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.012;
      Object.assign(sol.shadow.camera, { left: -1.7, right: 1.7, top: 1.7, bottom: -1.7, near: 0.5, far: 9 }); cena.add(ceu, sol, brilho);

      const chaoDe = (x: number, y: number): [number, number] => [(x - MEIO[0]) * ESCALA, (y - MEIO[1]) * ESCALA];
      // Os limites de cada região, no chão e à maior altura que chega a ter: servem para caber sempre tudo
      const limites = regioes.flatMap((g) => simplificar(poligonos(g.d)[0], 9).map(([x, y]) => [...chaoDe(x, y), (g.maior / max) * ALTO] as [number, number, number]));
      const FOLGA = miudos ? -0.0044 : -0.017, B = miudos ? 0.0034 : BORDA, CHAO = 0.0075;
      const formar = (d: string, tol: number, voltas: number) => poligonos(d).filter((p, i) => i === 0 || p.length > 14).map((p) => new T.Shape(amaciar(simplificar(p, tol), voltas).map(([x, y]) => new T.Vector2((x - MEIO[0]) * ESCALA, -(y - MEIO[1]) * ESCALA))));
      const formas = regioes.map((g) => formar(g.d, miudos ? 0.9 : 2.6, miudos ? 1 : 3));
      const extrude = (f: any[], folga: number, borda: number) => { const g = new T.ExtrudeGeometry(f, { depth: 1, bevelEnabled: true, bevelThickness: borda, bevelSize: borda, bevelOffset: folga, bevelSegments: miudos ? 1 : 4, curveSegments: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, borda, 0); return g; };
      const chao = new T.Mesh(new T.PlaneGeometry(9, 9), new T.ShadowMaterial({ color: 0x0b1e44, opacity: 0.2 })); chao.rotation.x = -Math.PI / 2; chao.position.y = -0.03; chao.receiveShadow = true; cena.add(chao);
      // Uma peça: guarda a altura original de cada ponto, para depois só mexer nos de cima
      const peca = (f: any[], cor: any, folga: number, borda: number) => {
        const g = extrude(f, folga, borda), m = new T.Mesh(g, cor), y = g.attributes.position as any, y0 = Float32Array.from({ length: y.count }, (_, i) => y.getY(i)); m.castShadow = m.receiveShadow = true; mundo.add(m);
        return { m, por: (de: number, h: number) => { const a = Math.max(h, borda * 2); for (let i = 0; i < y.count; i++) y.setY(i, y0[i] > 0.5 ? y0[i] - 1 - borda * 2 + a : y0[i]); y.needsUpdate = true; g.computeBoundingSphere(); m.position.y = de; m.visible = h > 0.0005; } };
      };
      const placa = new T.MeshStandardMaterial({ roughness: 0.95 });
      for (const d of base) peca(formar(d, 2.6, 3), placa, 0.012, 0.006).por(-0.028, 0.024);
      const blocos = formas.map((f, i) => {
        const cc = new T.MeshStandardMaterial({ roughness: 0.62 }), ct = new T.MeshStandardMaterial({ roughness: 0.5 }), c = miudos ? null : peca(f, cc, FOLGA, B), t = peca(f, ct, FOLGA, B), [x, z] = chaoDe(...centro(poligonos(regioes[i].d)[0]));
        if (c) c.m.userData.i = i; t.m.userData.i = i; return { c, t, cc, ct, x, z, h: 0, hc: -1, ht: -1 };
      });
      let cores: Record<string, any> = { casa: new T.Color(), teto: new T.Color(), apagada: new T.Color(), apagada2: new T.Color(), pouco: new T.Color(), muito: new T.Color(), zero: new T.Color(), tapado: new T.Color(), falta: new T.Color() }, L = 0, A = 0, quadro = 0, roda = cx.clientWidth < 620 ? 0.52 : miudos ? 0.8 : 0.98, alvo = roda, vel = 0, visivel = false, comecou = false, t0 = 0, de: Altura[] = regioes.map(() => ({ casa: 0, teto: 0 })), agora: Altura[] = de, para = atual.current.alturas, inicio = 0, foco: number | null = atual.current.escolhida, f = regioes.map(() => (foco === null ? 1 : 0)), arrasto: { x: number; y: number; andou: number } | null = null;
      const pintar = () => {
        const e = getComputedStyle(cx), v = (n: string) => new T.Color(e.getPropertyValue(n).trim() || "#888"), escuro = document.documentElement.getAttribute("data-theme") === "dark";
        cores = { casa: v("--bl-casa"), teto: v("--bl-teto"), apagada: v("--bl-fora"), apagada2: v("--bl-fora-2"), pouco: v("--bl-pouco"), muito: v("--bl-muito"), zero: v("--bl-zero"), tapado: v("--bl-tapado"), falta: v("--bl-falta") }; placa.color = v("--bl-chao"); chao.material.opacity = escuro ? 0.5 : 0.17; ceu.intensity = escuro ? 1.5 : 1.9; sol.intensity = escuro ? 2.2 : 1.9;
      };
      const medir = () => { L = cx.clientWidth; A = cx.clientHeight; r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(L, A); acorda(); };
      const v3 = new T.Vector3(), cor = new T.Color();
      const enquadrar = () => {
        const alto = A > L * 1.02, inc = alto ? 0.8 : 0.7, d = 7, ang = roda; camara.position.set(Math.sin(ang) * Math.cos(inc) * -d, Math.sin(inc) * d, Math.cos(ang) * Math.cos(inc) * d); camara.lookAt(0, 0.1, 0); camara.updateMatrixWorld();
        // Cabe sempre tudo, em qualquer ângulo
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [px, pz, h] of limites) for (const h2 of [-0.03, h]) { v3.set(px, h2, pz).applyMatrix4(camara.matrixWorldInverse); x0 = Math.min(x0, v3.x); x1 = Math.max(x1, v3.x); y0 = Math.min(y0, v3.y); y1 = Math.max(y1, v3.y); }
        const cima = alto ? 62 : 60, baixo = alto ? 8 : 16, lado = alto ? 14 : 40, u = Math.min((L - lado * 2) / (x1 - x0), (A - cima - baixo) / (y1 - y0)), meio = (y0 + y1) / 2 + (cima - baixo) / 2 / u, mx = (x0 + x1) / 2; camara.left = mx - L / 2 / u; camara.right = mx + L / 2 / u; camara.top = meio + A / 2 / u; camara.bottom = meio - A / 2 / u; camara.updateProjectionMatrix();
      };
      const passo = (t: number) => {
        quadro = 0; if (!comecou) { comecou = true; t0 = t; inicio = t; }
        let mexe = false;
        const b = quieto ? 1 : (t - inicio) / 900, entra = quieto ? 9 : (t - t0) / 1000;
        agora = para.map((p, i) => { const q = suave(b - (t0 === inicio ? (i / regioes.length) * 0.6 : 0)); return { casa: de[i].casa + (p.casa - de[i].casa) * q, teto: de[i].teto + (p.teto - de[i].teto) * q }; }); if (b < 1.7) mexe = true;
        blocos.forEach((k, i) => {
          const a = agora[i], hc = (a.casa / max) * ALTO, ht = miudos ? Math.max(CHAO, (a.teto / max) * ALTO) : (a.teto / max) * ALTO; if (Math.abs(hc - k.hc) > 1e-5 || Math.abs(ht - k.ht) > 1e-5) { k.c?.por(0, hc); k.t.por(k.c ? hc + 0.004 : 0, ht); k.hc = hc; k.ht = ht; } k.h = hc + ht;
          const alvoF = foco === null || foco === i ? 1 : 0; if (Math.abs(f[i] - alvoF) > 0.004) { f[i] += (alvoF - f[i]) * (quieto ? 1 : 0.18); mexe = true; } else f[i] = alvoF;
          if (miudos) {
            const e = para[i].estado; cor.copy(e ? cores[e] : cores.zero); if (!e && a.teto > 0.5) cor.copy(cores.pouco).lerp(cores.muito, Math.pow(a.teto / max, 0.42));
            k.ct.color.copy(a.teto > 0.5 ? cores.apagada2 : cores.zero).lerp(cor, f[i]);
          } else { k.cc.color.copy(cores.apagada).lerp(cores.casa, f[i]); k.ct.color.copy(cores.apagada2).lerp(cores.teto, f[i]); }
        });
        if (Math.abs(vel) > 0.0003) { alvo += vel; vel *= 0.93; mexe = true; }
        const falta = alvo - roda; if (Math.abs(falta) > 0.0005) { roda += falta * (quieto ? 1 : 0.14); mexe = true; }
        enquadrar(); r.render(cena, camara);
        // As etiquetas: por cima de cada bloco; se duas se tocarem, a de trás sobe e fica com a haste mais comprida. A do bloco escolhido e a do que
        // está debaixo do rato ficam sempre no sítio, e as outras que lhes tocarem (ou à haste delas) escondem-se.
        const postas: [number, number, number, number][] = [], fixas: [number, number, number, number][] = [], primeiro = (i: number) => (i === atual.current.sobre ? 2 : i === foco ? 1 : 0);
        const toca = (p: [number, number, number, number], ex: number, ey: number, w: number, h: number) => ex < p[2] + 6 && ex + w > p[0] - 6 && ey < p[3] + 5 && ey + h > p[1] - 5;
        [...nomes.current.keys()].map((i) => { const k = blocos[i]; v3.set(k.x, k.h, k.z).project(camara); return { i, x: (v3.x * 0.5 + 0.5) * L, y: (0.5 - v3.y * 0.5) * A }; }).sort((p, q) => (miudos ? primeiro(q.i) - primeiro(p.i) : 0) || q.y - p.y).forEach(({ i, x, y }) => {
          const el = nomes.current.get(i); if (!el) return;
          const w = el.offsetWidth, h = el.offsetHeight, ex = Math.max(0, Math.min(L - w, x - w / 2)), fixa = miudos && primeiro(i) > 0; let ey = y - h - 12;
          if (!fixa) for (let v = 0; v < 6; v++) { const m = postas.find((p) => ex < p[2] + 6 && ex + w > p[0] - 6 && ey < p[3] + 14 && ey + h > p[1] - 5); if (!m) break; ey = m[1] - h - 14; }
          ey = Math.max(0, ey); const tapa = fixas.some((p) => toca(p, ex, ey, w, h) || (x > p[0] - 4 && x < p[2] + 4 && p[1] < y && p[3] > ey + h));
          if (fixa && !tapa) fixas.push([ex, ey, ex + w, ey + h], [x - 3, ey + h, x + 3, y]); else if (!tapa) postas.push([ex, ey, ex + w, ey + h]);
          el.style.transform = `translate(${ex}px, ${ey}px)`; el.style.setProperty("--haste", `${Math.max(9, y - ey - h)}px`); el.style.setProperty("--onde", `${x - ex}px`); el.style.opacity = entra > 0.9 && !tapa ? "" : "0"; el.style.pointerEvents = tapa ? "none" : ""; el.style.zIndex = String(Math.round(y)); el.dataset.fora = f[i] < 0.5 ? "" : "nao";
        });
        if (mexe && visivel) quadro = requestAnimationFrame(passo);
      };
      const acorda = () => { if (!quadro && visivel) quadro = requestAnimationFrame(passo); };
      pintar();
      const ro = new ResizeObserver(medir); ro.observe(cx);
      const ve = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) acorda(); }, { threshold: 0.12 }); ve.observe(cx);
      const repinta = () => { pintar(); if (quadro) cancelAnimationFrame(quadro); quadro = 0; passo(performance.now()); };
      const mo = new MutationObserver(repinta); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      const captura = () => { comecou = true; inicio = -1e9; t0 = -2e9; vel = 0; alvo = roda; f = f.map((_, i) => (foco === null || foco === i ? 1 : 0)); repinta(); }; r.domElement.addEventListener("captura", captura);
      const raio = new T.Raycaster(), quem = (e: PointerEvent): number | null => { const q = cx.getBoundingClientRect(); raio.setFromCamera(new T.Vector2(((e.clientX - q.left) / q.width) * 2 - 1, 1 - ((e.clientY - q.top) / q.height) * 2), camara); const h = raio.intersectObjects(blocos.flatMap((k) => (k.c ? [k.c.m, k.t.m] : [k.t.m])).filter((m) => m.visible))[0]; return h ? (h.object.userData.i as number) : null; };
      const baixo = (e: PointerEvent) => { if ((e.target as Element).closest("button")) return; arrasto = { x: e.clientX, y: e.clientY, andou: 0 }; vel = 0; if (e.pointerType === "mouse") cx.setPointerCapture(e.pointerId); };
      const mover = (e: PointerEvent) => { if (!arrasto) { if (e.pointerType === "mouse" && comecou) { const i = quem(e); cx.style.cursor = i === null ? "grab" : "pointer"; if (miudos) setSobre(i); } return; } const dx = e.clientX - arrasto.x; arrasto.andou += Math.abs(dx) + Math.abs(e.clientY - arrasto.y) * 0.4; if (arrasto.andou > 5) { cx.style.cursor = "grabbing"; alvo -= dx * 0.0075; vel = -dx * 0.0016; acorda(); } arrasto.x = e.clientX; arrasto.y = e.clientY; };
      const cima = (e: PointerEvent) => { const a = arrasto; arrasto = null; if (a && a.andou < 6) { const i = quem(e); atual.current.aoEscolher(i === atual.current.escolhida ? null : i); } }, larga = () => { arrasto = null; }, sai = () => setSobre(null);
      cx.addEventListener("pointerdown", baixo); cx.addEventListener("pointermove", mover); cx.addEventListener("pointerup", cima); cx.addEventListener("pointercancel", larga); cx.addEventListener("pointerleave", sai);
      return {
        ir: (a, e) => { if (a !== para) { de = agora; para = a; inicio = performance.now(); if (comecou) t0 = Math.min(t0, inicio - 1); } foco = e; acorda(); },
        larga: () => { cancelAnimationFrame(quadro); ro.disconnect(); ve.disconnect(); mo.disconnect(); cx.removeEventListener("pointerdown", baixo); cx.removeEventListener("pointermove", mover); cx.removeEventListener("pointerup", cima); cx.removeEventListener("pointercancel", larga); cx.removeEventListener("pointerleave", sai); cena.traverse((m: any) => { m.geometry?.dispose(); if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x: any) => x.dispose()); }); r.dispose(); r.domElement.remove(); },
      };
    }
    // As regiões e o máximo não mudam depois de a página abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const comEtiqueta = [...new Set([...comNome, ...(escolhida === null ? [] : [escolhida]), ...(sobre === null ? [] : [sobre])])];
  useEffect(() => { vivo.current?.ir(alturas, escolhida); }, [alturas, escolhida, estado, comNome, sobre]);

  return (
    <div className="sab-blocos" ref={caixa} role="group" aria-label={rotulo} data-estado={estado || undefined}>
      {comEtiqueta.map((i) => { const g = regioes[i]; return <button key={g.id} ref={(el) => { if (el) nomes.current.set(i, el); else nomes.current.delete(i); }} type="button" aria-pressed={escolhida === i} data-sobre={sobre === i || undefined} onClick={() => aoEscolher(escolhida === i ? null : i)}><span className="sab-nome">{g.nome}</span><span className="sab-curto" aria-hidden="true">{g.curto}</span><b>{etiqueta(i)}</b></button>; })}
    </div>
  );
}
