/**
 * Desenha uma maquete a três dimensões numa tela (WebGL 2), sem bibliotecas: o edifício com as suas imagens, a luz do Sol fixa, a
 * sombra dele próprio e a do chão. Os ficheiros estão em public/maquetes e são feitos por scripts/preparar-maquetes.py: por canto,
 * a posição (três inteiros de 16 bits, multiplicados pela escala em metros), a normal (três de 8 bits) e o ponto da imagem.
 */
export interface GrupoMaquete { imagem: string; n: number; uv: number; repete: boolean }
export interface DadosMaquete { escala: number; grupos: GrupoMaquete[]; medidas: number[] }
export interface Vista { /** De que lado se vê, em graus. */ az: number; /** Inclinação, em graus. */ el: number; /** Mais perto (menor) ou mais longe. */ perto?: number }
interface Pronta { d: DadosMaquete; vao: WebGLVertexArrayObject; vbo: WebGLBuffer; tex: WebGLTexture[]; raio: number; meio: number; n: number }

const VIDRO: Record<string, number> = { vidro: 0.46, vidrofaixa: 0.2, lamelas: 0.16, madeira: 0.14, mercado: 0.08 };
const SOL_EL = (44 * Math.PI) / 180, SOMBRA = 2048;
const VS = `#version 300 es
layout(location=0) in vec3 a;layout(location=1) in vec3 n;layout(location=2) in vec2 t;uniform mat4 M,S;uniform float e,uv,sobe;out vec3 P,N;out vec2 T;out vec4 Q;
void main(){P=a*e;P.z*=sobe;N=n;T=t*uv;Q=S*vec4(P+N*.25,1.);gl_Position=M*vec4(P,1.);}`;
const FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 P,N;in vec2 T;in vec4 Q;uniform sampler2D img;uniform sampler2DShadow som;uniform vec3 L,V;uniform float vidro,foto;out vec4 o;
float luz(){vec3 q=Q.xyz*.5+.5;float s=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)s+=texture(som,vec3(q.xy+vec2(x,y)/${SOMBRA}.*1.2,q.z-.0012));return s/9.;}
void main(){vec3 v=normalize(V-P),n=normalize(N);if(dot(n,v)<0.)n=-n;vec3 c=pow(texture(img,T).rgb,vec3(2.2));float nl=max(dot(n,L),0.),s=luz();
vec3 amb=mix(vec3(.36,.39,.46),vec3(.66,.72,.82),n.z*.5+.5)*mix(.8,1.,smoothstep(0.,14.,P.z));vec3 k=mix(amb+vec3(1.55,1.41,1.2)*nl*s,amb*1.32+vec3(1.02,.93,.8)*nl*s+.06,foto);c*=k;
if(vidro>0.){vec3 r=reflect(-v,n);float f=vidro*(.22+.78*pow(1.-max(dot(n,v),0.),2.5));c=mix(c,mix(vec3(.5,.57,.66),vec3(.3,.52,.92),clamp(r.z*1.3+.25,0.,1.))*(.42+.42*s),f);}
c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}`;
const VC = `#version 300 es
uniform mat4 M,S;uniform float R;out vec2 p;out vec4 Q;void main(){p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec4 P=vec4(p*R,-.04,1.);Q=S*P;gl_Position=M*P;}`;
const FC = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec2 p;in vec4 Q;uniform sampler2DShadow som;uniform vec4 cor;out vec4 o;
void main(){vec3 q=Q.xyz*.5+.5;float s=0.;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)s=1.;else{for(int x=-2;x<3;x++)for(int y=-2;y<3;y++)s+=texture(som,vec3(q.xy+vec2(x,y)/${SOMBRA}.*2.,q.z-.0008));s/=25.;}float a=cor.a*(1.-s)*(1.-smoothstep(.55,1.,length(p)));o=vec4(cor.rgb*a,a);}`;
const VP = `#version 300 es
layout(location=0) in vec3 a;uniform mat4 S;uniform float e,sobe;void main(){vec3 P=a*e;P.z*=sobe;gl_Position=S*vec4(P,1.);}`;
const FP = `#version 300 es
precision mediump float;void main(){}`;

type M4 = Float32Array;
const mult = (a: M4, b: M4): M4 => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) r[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k]; return r; };
const menos = (a: number[], b: number[]) => a.map((x, i) => x - b[i]), cruz = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uni = (a: number[]) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, ponto = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const olhar = (de: number[], para: number[]): M4 => { const z = uni(menos(de, para)), x = uni(cruz([0, 0, 1], z)), y = cruz(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -ponto(x, de), -ponto(y, de), -ponto(z, de), 1]); };
const perspetiva = (f: number, a: number, n: number, l: number): M4 => new Float32Array([f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (l + n) / (n - l), -1, 0, 0, (2 * l * n) / (n - l), 0]);
const paralela = (r: number, n: number, l: number): M4 => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, 2 / (n - l), 0, 0, 0, (l + n) / (n - l), 1]);

export interface Desenhador {
  /** Carrega (uma vez) os ficheiros de um edifício. */
  carregar: (id: string, d: DadosMaquete) => Promise<void>;
  /** `sobe` vai de 0 a 1 enquanto o edifício cresce do chão; `metros` fixa a escala (metros por meia altura da tela), para os desenhar todos à mesma. */
  desenhar: (id: string, v: Vista, o?: { sobe?: number; solAz?: number; metros?: number; sombra?: [number, number, number, number] }) => void;
  medir: (l: number, a: number) => void;
  largar: () => void;
}

export function criarDesenhador(tela: HTMLCanvasElement, base = "/maquetes/"): Desenhador | null {
  const g = tela.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); if (!g) return null;
  const programa = (vs: string, fs: string) => { const p = g.createProgram()!; for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]] as const) { const x = g.createShader(t)!; g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); g.deleteShader(x); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) ?? "programa"); return p; };
  let casa: WebGLProgram, chao: WebGLProgram, prof: WebGLProgram; try { casa = programa(VS, FS); chao = programa(VC, FC); prof = programa(VP, FP); } catch { return null; }
  const u = (p: WebGLProgram, n: string) => g.getUniformLocation(p, n), aniso = g.getExtension("EXT_texture_filter_anisotropic");
  const mapa = g.createTexture()!; g.bindTexture(g.TEXTURE_2D, mapa); g.texImage2D(g.TEXTURE_2D, 0, g.DEPTH_COMPONENT24, SOMBRA, SOMBRA, 0, g.DEPTH_COMPONENT, g.UNSIGNED_INT, null);
  for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_COMPARE_FUNC, g.LEQUAL]]) g.texParameteri(g.TEXTURE_2D, k, v);
  const fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, mapa, 0); g.drawBuffers([g.NONE]); g.readBuffer(g.NONE); g.bindFramebuffer(g.FRAMEBUFFER, null);
  const vazio = g.createVertexArray(), prontas = new Map<string, Promise<Pronta>>(), feitas = new Map<string, Pronta>(); let L = 1, A = 1, sombraDe = "";
  const imagem = async (nome: string, repete: boolean): Promise<WebGLTexture> => {
    const i = new Image(); i.decoding = "async"; i.src = `${base}${nome}.webp`; await i.decode(); const t = g.createTexture()!; g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGB8, g.RGB, g.UNSIGNED_BYTE, i); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); const w = repete ? g.REPEAT : g.CLAMP_TO_EDGE; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, w); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, w);
    if (aniso) g.texParameterf(g.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, g.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number)); return t;
  };
  const buscar = async (id: string, d: DadosMaquete): Promise<Pronta> => {
    const [b, tex] = await Promise.all([fetch(`${base}${id}.bin`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(id)))), Promise.all(d.grupos.map((x) => imagem(x.imagem === "telhado" ? `${id}-telhado` : x.imagem === "foto" ? id : x.imagem, x.repete)))]);
    const vao = g.createVertexArray()!, vbo = g.createBuffer()!; g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, vbo); g.bufferData(g.ARRAY_BUFFER, b, g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.SHORT, false, 14, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 3, g.BYTE, true, 14, 6); g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 2, g.SHORT, false, 14, 10); g.bindVertexArray(null);
    const p = { d, vao, vbo, tex, raio: Math.hypot(...d.medidas) / 2, meio: d.medidas[2] / 2, n: b.byteLength / 14 }; feitas.set(id, p); return p;
  };
  return {
    carregar: async (id, d) => { let p = prontas.get(id); if (!p) { p = buscar(id, d); prontas.set(id, p); p.catch(() => prontas.delete(id)); } await p; },
    medir: (l, a) => { L = Math.max(1, Math.round(l)); A = Math.max(1, Math.round(a)); if (tela.width !== L || tela.height !== A) { tela.width = L; tela.height = A; } },
    desenhar: (id, v, { sobe = 1, solAz = 0, metros, sombra = [0.02, 0.05, 0.16, 0.42] } = {}) => {
      const p = feitas.get(id); if (!p) return; const R = p.raio, sa = (solAz * Math.PI) / 180, sol = [Math.sin(sa) * Math.cos(SOL_EL), -Math.cos(sa) * Math.cos(SOL_EL), Math.sin(SOL_EL)], alvo = [0, 0, p.meio * 0.92], S = mult(paralela(R * 1.12, 1, R * 5), olhar(alvo.map((x, i) => x + sol[i] * R * 2.6), alvo));
      g.enable(g.DEPTH_TEST); g.disable(g.CULL_FACE);
      const chave = `${id}|${sobe.toFixed(3)}|${solAz}`; if (chave !== sombraDe) { sombraDe = chave; g.bindFramebuffer(g.FRAMEBUFFER, fb); g.viewport(0, 0, SOMBRA, SOMBRA); g.clear(g.DEPTH_BUFFER_BIT); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.5, 3); g.useProgram(prof); g.uniformMatrix4fv(u(prof, "S"), false, S); g.uniform1f(u(prof, "e"), p.d.escala); g.uniform1f(u(prof, "sobe"), sobe); g.bindVertexArray(p.vao); g.drawArrays(g.TRIANGLES, 0, p.n); g.disable(g.POLYGON_OFFSET_FILL); g.bindFramebuffer(g.FRAMEBUFFER, null); }
      const az = (v.az * Math.PI) / 180, el = (v.el * Math.PI) / 180, meia = 0.226893, razao = L / A;
      // Cabe sempre: a esfera à volta do edifício entra na altura e na largura da tela
      const fora = metros ? metros / Math.tan(meia) : (R * (v.perto ?? 1)) / Math.sin(Math.atan(Math.tan(meia) * Math.min(1, razao))), olho = [alvo[0] + Math.sin(az) * Math.cos(el) * fora, alvo[1] - Math.cos(az) * Math.cos(el) * fora, alvo[2] + Math.sin(el) * fora], M = mult(perspetiva(1 / Math.tan(meia), razao, fora * 0.05, fora * 6), olhar(olho, alvo));
      g.viewport(0, 0, L, A); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, mapa);
      g.useProgram(casa); g.uniformMatrix4fv(u(casa, "M"), false, M); g.uniformMatrix4fv(u(casa, "S"), false, S); g.uniform1f(u(casa, "e"), p.d.escala); g.uniform1f(u(casa, "sobe"), sobe); g.uniform3fv(u(casa, "L"), sol); g.uniform3fv(u(casa, "V"), olho); g.uniform1i(u(casa, "som"), 1); g.uniform1i(u(casa, "img"), 0); g.activeTexture(g.TEXTURE0); g.bindVertexArray(p.vao);
      let i = 0; p.d.grupos.forEach((x, k) => { g.bindTexture(g.TEXTURE_2D, p.tex[k]); g.uniform1f(u(casa, "uv"), x.uv); g.uniform1f(u(casa, "vidro"), VIDRO[x.imagem] ?? 0); g.uniform1f(u(casa, "foto"), x.repete ? 0 : 1); g.drawArrays(g.TRIANGLES, i, x.n); i += x.n; });
      g.useProgram(chao); g.uniformMatrix4fv(u(chao, "M"), false, M); g.uniformMatrix4fv(u(chao, "S"), false, S); g.uniform1f(u(chao, "R"), R * 2.6); g.uniform1i(u(chao, "som"), 1); g.uniform4fv(u(chao, "cor"), sombra); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); g.bindVertexArray(vazio); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.depthMask(true); g.disable(g.BLEND); g.bindVertexArray(null);
    },
    largar: () => { for (const p of feitas.values()) { p.tex.forEach((t) => g.deleteTexture(t)); g.deleteBuffer(p.vbo); g.deleteVertexArray(p.vao); } feitas.clear(); prontas.clear(); g.deleteTexture(mapa); g.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
