"use client";

/**
 * Uma bandeira ao vento, presa ao mastro: a imagem da bandeira numa malha que ondula (WebGL), com a luz a bater nas pregas. Passar o rato
 * ou o dedo por ela levanta uma rajada. Só se desenha quando está à vista; sem WebGL, ou para quem prefere menos movimento, fica parada.
 */
import { useEffect, useRef, useState } from "react";

import { enderecoBandeira } from "@/lib/bandeirasImagem";

const COLUNAS = 56, LINHAS = 20;
const VERTICE = `attribute vec2 p; uniform float t, a, r; varying vec2 uv; varying float luz;
void main() { uv = p; float u = p.x, f = a * pow(u, 0.8);
  float o1 = u * 7.2 - t * 3.1 + p.y * 0.9, o2 = u * 12.5 - t * 4.7 - p.y * 1.6;
  float z = f * (sin(o1) + 0.36 * sin(o2)), dz = f * (7.2 * cos(o1) + 4.5 * cos(o2));
  luz = -dz * 0.115; float x = u * (1.0 - a * 0.42) + z * 0.05, y = p.y + z * 0.34 - u * a * 0.16 * (1.0 - p.y);
  gl_Position = vec4(-0.985 + x * 1.93, 0.79 - y * 1.58, 0.0, 1.0); }`;
const FRAGMENTO = `precision mediump float; uniform sampler2D s; varying vec2 uv; varying float luz;
void main() { vec4 c = texture2D(s, uv); float l = clamp(luz, -0.5, 0.42); gl_FragColor = vec4(l > 0.0 ? mix(c.rgb, vec3(1.0), l * 0.34) : c.rgb * (1.0 + l * 0.78), 1.0); }`;

export function Pano({ iso, nome, sopro }: { iso: string; nome: string; /** Mais vento, de 0 a 1 (o volume de um hino, por exemplo). */ sopro?: React.RefObject<number> }) {
  const tela = useRef<HTMLCanvasElement>(null), [pronta, setPronta] = useState(false), imagem = enderecoBandeira(iso);
  useEffect(() => {
    const c = tela.current, gl = c?.getContext("webgl", { antialias: true, alpha: true, preserveDrawingBuffer: true }); if (!c || !gl) return;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches; let quadro = 0, visivel = false, vivo = true, t = 0, antes = 0, vento = 0.085, rajada = 0, forca = 0, cheia = false;
    const programa = gl.createProgram()!; for (const [tipo, texto] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, FRAGMENTO]] as const) { const s = gl.createShader(tipo)!; gl.shaderSource(s, texto); gl.compileShader(s); gl.attachShader(programa, s); }
    gl.linkProgram(programa); if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) return; gl.useProgram(programa);
    const pontos: number[] = []; for (let i = 0; i < COLUNAS; i++) for (let j = 0; j < LINHAS; j++) { const x0 = i / COLUNAS, x1 = (i + 1) / COLUNAS, y0 = j / LINHAS, y1 = (j + 1) / LINHAS; pontos.push(x0, y0, x1, y0, x0, y1, x0, y1, x1, y0, x1, y1); }
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pontos), gl.STATIC_DRAW); const p = gl.getAttribLocation(programa, "p"); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const ut = gl.getUniformLocation(programa, "t"), ua = gl.getUniformLocation(programa, "a");
    const desenha = (agora: number) => {
      quadro = 0; if (!cheia) return; const dt = antes ? Math.min(0.05, (agora - antes) / 1000) : 0.016; antes = agora; rajada *= Math.pow(0.32, dt); forca += ((sopro?.current ?? 0) - forca) * Math.min(1, dt * 5); vento = 0.085 + rajada + forca * 0.05; t += dt * (1 + rajada * 9 + forca * 1.5);
      const r = Math.min(2, window.devicePixelRatio || 1), w = Math.round(c.clientWidth * r), h = Math.round(c.clientHeight * r); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(ut, t); gl.uniform1f(ua, vento); gl.drawArrays(gl.TRIANGLES, 0, pontos.length / 2);
      if (visivel && !quieto) quadro = requestAnimationFrame(desenha); else antes = 0;
    };
    const acorda = () => { if (!quadro && visivel) quadro = requestAnimationFrame(desenha); };
    const im = new Image(); im.onload = () => { if (!vivo) return; const q = document.createElement("canvas"); q.width = 1024; q.height = 768; q.getContext("2d")!.drawImage(im, 0, 0, 1024, 768); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v); cheia = true; t = 1.1; desenha(0); setPronta(true); acorda(); }; im.src = imagem;
    const sopra = (e: PointerEvent) => { rajada = Math.min(0.075, rajada + (Math.abs(e.movementX) + Math.abs(e.movementY)) * 0.0006); acorda(); };
    const io = new IntersectionObserver(([x]) => { visivel = x.isIntersecting; if (visivel) acorda(); }); io.observe(c); const ro = new ResizeObserver(() => { if (cheia && !quadro) desenha(0); }); ro.observe(c); c.addEventListener("pointermove", sopra);
    return () => { vivo = false; cancelAnimationFrame(quadro); io.disconnect(); ro.disconnect(); c.removeEventListener("pointermove", sopra); gl.deleteBuffer(b); gl.deleteProgram(programa); };
  }, [imagem, sopro]);
  return (
    <div className="org-mastro" data-pronta={pronta ? "" : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {!pronta && <img src={imagem} width={640} height={480} alt="" />}
      <canvas ref={tela} role="img" aria-label={`Bandeira ${nome}`} />
    </div>
  );
}
