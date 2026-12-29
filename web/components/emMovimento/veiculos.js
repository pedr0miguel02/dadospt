// Os veículos no mapa: marcas planas ao longe e modelos em 3D ao perto, na mesma camada do mapa.
import * as T from "three";
import { MODELOS } from "./modelos.js";
const R = 6378137,
  RAD = Math.PI / 180;
export const mx = (lo) => lo * RAD * R,
  my = (la) => Math.log(Math.tan(Math.PI / 4 + (la * RAD) / 2)) * R,
  lonDe = (x) => x / R / RAD,
  latDe = (y) => (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) / RAD;
const PERIM = 2 * Math.PI * R;
/** Empresas: nome, cor, cor do texto por cima, grupo e modelo. */
// Uma cor por empresa. As linhas de metro têm a cor oficial de cada linha.
export const EMPRESAS = {
  ML: ["Metro de Lisboa", null, null, "metro", "metro"],
  MP: ["Metro do Porto", null, null, "metro", "lig"],
  CP: ["CP", "#00794a", "#fff", "comboio", "com"],
  FT: ["Fertagus", "#7a4fc4", "#fff", "comboio", "alt"],
  CA: ["Carris", "#f5ad00", "#0a1626", "bus", "bus"],
  CAe: ["Elétricos da Carris", "#8f4a1a", "#fff", "eletrico", "eletrico"],
  CM: ["Carris Metropolitana", "#2f74ff", "#fff", "bus", "busC"],
  MC: ["MobiCascais", "#5b9c0a", "#fff", "bus", "busS"],
  TB: ["TCB", "#d6336c", "#fff", "bus", "busS"],
  TT: ["Transtejo Soflusa", "#0b8ca3", "#fff", "barco", "barco"],
  ST: ["STCP", "#173f8a", "#fff", "bus", "busS"],
  UN: ["UNIR", "#c0308a", "#fff", "bus", "busS"],
  HF: ["Horários do Funchal", "#e4572e", "#fff", "bus", "bus"],
  CAM: ["CAM", "#0b7a75", "#fff", "bus", "busS"],
  SI: ["SIGA Rodoeste", "#8e44ad", "#fff", "bus", "busS"],
  FL: ["Flaviamobil", "#d97706", "#fff", "bus", "busS"],
};
export const FONTE = ["Posição por GPS", "Posição em direto, estimada pela empresa", "Posição segundo o horário"];
export const hexa = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/** Um percurso: pontos [lon, lat], guardados em metros da projeção, e distâncias em metros verdadeiros (como em motor.js). */
export class Caminho {
  constructor(g) {
    this.g = g;
    this.x = null;
  }
  abre() {
    if (this.x) return;
    const g = this.g,
      n = g.length,
      RT = 6371008.8,
      k = Math.cos(g[n >> 1][1] * RAD) * RT * RAD;
    this.x = new Float64Array(n);
    this.y = new Float64Array(n);
    this.d = new Float64Array(n);
    g.forEach(([a, b], i) => {
      this.x[i] = mx(a);
      this.y[i] = my(b);
      if (i) this.d[i] = this.d[i - 1] + Math.hypot((a - g[i - 1][0]) * k, (b - g[i - 1][1]) * RT * RAD);
    });
    this.L = this.d[n - 1];
    this.g = null;
  }
  em(s, o) {
    this.abre();
    const d = this.d,
      n = d.length;
    let a = 0,
      b = n - 1;
    const t = s < 0 ? 0 : s > this.L ? this.L : s;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (d[m] <= t) a = m;
      else b = m;
    }
    const l = d[b] - d[a] || 1,
      f = (s - d[a]) / l;
    o[0] = this.x[a] + (this.x[b] - this.x[a]) * f;
    o[1] = this.y[a] + (this.y[b] - this.y[a]) * f;
    return o;
  }
  /** O ponto do percurso mais próximo: [distância no percurso, metros até lá]. */
  encosta(px, py) {
    this.abre();
    let m = [0, Infinity];
    const e = Math.cos(latDe(py) * RAD);
    for (let i = 1; i < this.x.length; i++) {
      const ux = this.x[i] - this.x[i - 1],
        uy = this.y[i] - this.y[i - 1],
        l2 = ux * ux + uy * uy;
      if (!l2) continue;
      const f = Math.min(1, Math.max(0, ((px - this.x[i - 1]) * ux + (py - this.y[i - 1]) * uy) / l2)),
        q = Math.hypot(this.x[i - 1] + ux * f - px, this.y[i - 1] + uy * f - py) * e;
      if (q < m[1]) m = [this.d[i - 1] + (this.d[i] - this.d[i - 1]) * f, q];
    }
    return m;
  }
  coords() {
    this.abre();
    return Array.from(this.x, (x, i) => [lonDe(x), latDe(this.y[i])]);
  }
}
/** Um traço guardado em «encoded polyline», com seis casas decimais. */
export function descodifica(s) {
  const g = [];
  let i = 0,
    a = 0,
    b = 0;
  while (i < s.length) {
    for (let k = 0; k < 2; k++) {
      let r = 0,
        h = 0,
        c;
      do {
        c = s.charCodeAt(i++) - 63;
        r |= (c & 31) << h;
        h += 5;
      } while (c >= 32);
      const v = r & 1 ? ~(r >> 1) : r >> 1;
      if (k) b += v;
      else a += v;
    }
    g.push([a / 1e6, b / 1e6]);
  }
  return g;
}
export const luminancia = (h) => {
  const [r, g, b] = hexa(h);
  return r * 0.299 + g * 0.587 + b * 0.114;
};

const COMP = { metro: [6, 16.6], lig: [4, 8.75], com: [4, 24.6], alt: [4, 24.6] },
  UNICO = { bus: 12, busC: 12, busS: 12, eletrico: 8.6, barco: 49 },
  LARG = { metro: 2.8, lig: 2.65, com: 2.9, alt: 2.9, bus: 2.55, busC: 2.55, busS: 2.55, eletrico: 2.4, barco: 11 };
const MAX = 1400;
const VS = `attribute vec3 cor; attribute float tipo; attribute vec4 iPos,iDir,iCor; varying vec3 vC,vL,vN2,vW; varying float vS; varying vec4 vT; varying float vSeg; void main(){ vSeg = iPos.w; vec2 f=iDir.xy; vec3 F=vec3(f,0.), L=vec3(-f.y,f.x,0.); vec3 p=position*iDir.z; vec3 w=iPos.xyz+F*p.x+L*p.y+vec3(0.,0.,p.z+.12*iDir.z); vW=w; vC=cor; vS=tipo; vT=iCor; vL=position; gl_Position=projectionMatrix*vec4(w,1.); }`;
const FS = `precision highp float; varying vec3 vC,vL,vW; varying float vS; varying vec4 vT; uniform float uDia; uniform vec3 uCam;
void main(){ vec3 n=normalize(cross(dFdx(vW),dFdy(vW))), V=normalize(uCam-vW); if(dot(n,V)<0.) n=-n; int s=int(vS+.5); vec3 c=s==4?vT.rgb:vC; vec3 sol=normalize(vec3(-.45,-.62,.72)); float nd=max(dot(n,sol),0.), fr=.04+.55*pow(1.-max(dot(n,V),0.),4.); vec3 h=normalize(sol+V); float es=pow(max(dot(n,h),0.),70.);
  vec3 r=reflect(-V,n), ceu=mix(vec3(.70,.76,.83),vec3(.93,.96,.99),clamp(r.z,0.,1.)); if(r.z<0.) ceu=vec3(.55,.57,.60);
  vec3 dia=c*(vec3(.60,.63,.68)*(.72+.28*n.z)+vec3(.62,.58,.52)*nd); vec3 noite=c*(vec3(.22,.26,.36)*(.72+.28*n.z)+vec3(.20,.17,.13)*(.5+.5*n.z));
  if(s==1||s==6){ dia=mix(vec3(.085,.105,.135),ceu,fr+.12)+es*.4; noite=s==1?mix(vec3(1.,.87,.64),vec3(1.,.95,.86),clamp((vL.z-1.)*.6,0.,1.))*(.74+.2*step(.5,fract(vL.x*.9))):mix(vec3(.05,.07,.11),vec3(.32,.36,.46),fr); } else if(s!=5){ dia=mix(dia,ceu,fr*.25)+es*.25; noite+=c*(s==4?.20:.05); }
  if(s==2){ dia=vec3(1.); noite=vec3(1.,1.,.93); } if(s==3) noite=vec3(1.,.12,.07); if(s==7){ float t=step(.35,fract(vL.y*4.)); dia=vec3(.17,.12,.04)+vec3(.9,.52,.08)*t*.6; noite=vec3(1.,.62,.12)*(.35+.65*t); }
  float a=vT.a; gl_FragColor=vec4(mix(noite,dia,uDia)*a,a); }`;
const FX = `precision highp float; varying vec4 vT; varying float vSeg; uniform float uDia; void main(){ float a=mix(.34,.78,vSeg)*vT.a; gl_FragColor=vec4(mix(vT.rgb,vec3(1.),mix(.35,.12,vSeg))*a,a); }`;
class Lote {
  constructor(geo, un) {
    this.g = geo;
    this.n = 0;
    for (const k of ["iPos", "iDir", "iCor"]) {
      const a = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
      a.setUsage(T.DynamicDrawUsage);
      geo.setAttribute(k, a);
      this[k] = a;
    }
    const mat = (f, x) =>
      new T.ShaderMaterial({
        uniforms: un,
        vertexShader: VS,
        fragmentShader: f,
        side: T.DoubleSide,
        transparent: true,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        blendEquation: T.AddEquation,
        ...x,
      });
    this.x = new T.Mesh(geo, mat(FX, { depthWrite: false, depthFunc: T.GreaterDepth }));
    this.x.renderOrder = 3;
    this.m = new T.Mesh(geo, mat(FS, { depthWrite: true }));
    this.m.renderOrder = 4;
    this.x.frustumCulled = this.m.frustumCulled = false;
  }
  poe(x, y, z, fx, fy, e, c, a, seg = 0) {
    if (this.n >= MAX) return;
    const i = this.n++;
    this.iPos.setXYZW(i, x, y, z, seg);
    this.iDir.setXYZW(i, fx, fy, e, 0);
    this.iCor.setXYZW(i, c[0], c[1], c[2], a);
  }
  fim() {
    this.g.instanceCount = this.n;
    this.x.visible = this.m.visible = this.n > 0;
    if (this.n)
      for (const k of ["iPos", "iDir", "iCor"]) {
        this[k].clearUpdateRanges();
        this[k].addUpdateRange(0, this.n * 4);
        this[k].needsUpdate = true;
      }
  }
}
/** Marcas planas e sombras: retângulos deitados no chão, com a forma desenhada no sombreador. */
class Marcas {
  constructor(un, sombra) {
    const g = (this.g = new T.InstancedBufferGeometry());
    g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.n = 0;
    const M = 4200;
    this.M = M;
    for (const k of ["a", "b", "c"]) {
      this[k] = new T.InstancedBufferAttribute(new Float32Array(M * 4), 4);
      this[k].setUsage(T.DynamicDrawUsage);
      g.setAttribute("i" + k, this[k]);
    }
    this.m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: un,
        transparent: true,
        depthWrite: false,
        depthTest: !!sombra,
        side: T.DoubleSide,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        blendEquation: T.AddEquation,
        vertexShader: `attribute vec4 ia,ib,ic; varying vec2 vQ; varying vec4 vC; varying vec4 vB; uniform float uPx; void main(){ vec2 f=ia.zw; float mg=${sombra ? "1.5" : "2.2*uPx"}; vec2 h=ib.xy+mg; vQ=position.xy*h; vC=ic; vB=ib; vec2 w=ia.xy+f*vQ.x+vec2(-f.y,f.x)*vQ.y; gl_Position=projectionMatrix*vec4(w,${sombra ? ".05" : ".1"},1.); }`,
        fragmentShader: sombra
          ? `precision highp float; varying vec2 vQ; varying vec4 vC,vB; uniform float uDia; void main(){ vec2 d=abs(vQ)-vB.xy+.5; float s=1.-smoothstep(-.6,1.5,length(max(d,0.))+min(max(d.x,d.y),0.)); float a=s*mix(.42,.26,uDia)*vC.a; gl_FragColor=vec4(vec3(.03,.05,.10)*a,a); }`
          : `precision highp float; varying vec2 vQ; varying vec4 vC,vB; uniform float uPx,uDia; void main(){ float q=vB.z, r=vB.y; float d;
          vec2 p=vQ; if(q<.5){ d=length(vec2(max(abs(p.x)-(vB.x-r),0.),p.y))-r; } else if(q<1.5){ float x=p.x/vB.x; float w=vB.y*(x>0.?1.-.62*x*x:1.); vec2 e=abs(vec2(p.x,p.y))-vec2(vB.x,w); d=max(e.x,e.y); d=max(d,length(vec2(max(abs(p.x)-(vB.x-r*.55),0.),max(abs(p.y)-(w-r*.55),0.)))-r*.55); } else { float x=clamp(p.x/vB.x,-1.,1.); float w=vB.y*(x>0.?sqrt(max(0.,1.-x*x*.98)):1.-.22*x*x); d=max(abs(p.y)-w,abs(p.x)-vB.x); }
          d/=uPx; float in_=1.-smoothstep(-.6,.6,d), bo=1.-smoothstep(.9,2.0,d); vec3 b=mix(vec3(.05,.08,.13),vec3(1.),uDia), c=vC.rgb; float luz=.0; if(vB.w>.5&&p.x>0.){ vec2 k=vec2(p.x-(vB.x-r*1.05),p.y); float t=1.-smoothstep(r*.30-.4*uPx,r*.30+.4*uPx,length(k)); c=mix(c,vec3(1.),t*.95); }
          vec3 o=mix(b,c,in_); float a=bo*vC.a; if(a<.01) discard; gl_FragColor=vec4(o*a,a); }`,
      }),
    );
    this.m.frustumCulled = false;
    this.m.renderOrder = sombra ? 1 : 6;
  }
  poe(x, y, fx, fy, c, l, forma, ponta, cor, a) {
    if (this.n >= this.M) return;
    const i = this.n++;
    this.a.setXYZW(i, x, y, fx, fy);
    this.b.setXYZW(i, c, l, forma, ponta);
    this.c.setXYZW(i, cor[0], cor[1], cor[2], a);
  }
  fim() {
    this.g.instanceCount = this.n;
    this.m.visible = this.n > 0;
    if (this.n)
      for (const k of ["a", "b", "c"]) {
        this[k].clearUpdateRanges();
        this[k].addUpdateRange(0, this.n * 4);
        this[k].needsUpdate = true;
      }
  }
}
export const entre = (a, b, x) => {
  const f = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return f * f * (3 - 2 * f);
};
/** A camada do mapa. */
export class Camada {
  constructor(frota) {
    this.id = "veiculos";
    this.type = "custom";
    this.renderingMode = "3d";
    this.f = frota;
    this.un = { uDia: { value: 1 }, uPx: { value: 1 }, uCam: { value: new T.Vector3() } };
  }
  onAdd(map, gl) {
    this.map = map;
    if (!this.cena) {
      this.cam = new T.Camera();
      this.cena = new T.Scene();
      this.lotes = {};
      for (const k in MODELOS) {
        const l = new Lote(MODELOS[k](), this.un);
        this.lotes[k] = l;
        this.cena.add(l.x, l.m);
      }
      this.marcas = new Marcas(this.un, false);
      this.sombras = new Marcas(this.un, true);
      this.cena.add(this.sombras.m, this.marcas.m);
    }
    this.r = new T.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
    this.r.autoClear = false;
    this.r.outputColorSpace = T.LinearSRGBColorSpace;
  }
  onRemove() {
    this.r = null;
  }
  render(gl, args) {
    const map = this.map,
      c = map.getCenter(),
      z = map.getZoom(),
      ox = mx(c.lng),
      oy = my(c.lat),
      k = Math.cos(c.lat * RAD),
      mpp = (78271.516964 * k) / 2 ** z,
      F = this.f;
    const M = new T.Matrix4().fromArray(args.defaultProjectionData?.mainMatrix ?? args.modelViewProjectionMatrix ?? args),
      e = 1 / k / PERIM; // metros verdadeiros → projeção de 0 a 1
    M.multiply(new T.Matrix4().makeTranslation(0.5 + ox / PERIM, 0.5 - oy / PERIM, 0)).multiply(new T.Matrix4().makeScale(e, -e, e));
    this.cam.projectionMatrix.copy(M);
    // onde está a câmara, em metros à volta do centro
    {
      const m = M.elements,
        A = [
          [m[0], m[4], m[8], -m[12]],
          [m[1], m[5], m[9], -m[13]],
          [m[3], m[7], m[11], -m[15]],
        ],
        D3 = (a, b, q) =>
          A[0][a] * (A[1][b] * A[2][q] - A[1][q] * A[2][b]) -
          A[0][b] * (A[1][a] * A[2][q] - A[1][q] * A[2][a]) +
          A[0][q] * (A[1][a] * A[2][b] - A[1][b] * A[2][a]),
        d = D3(0, 1, 2) || 1e-9;
      this.un.uCam.value.set(D3(3, 1, 2) / d, D3(0, 3, 2) / d, D3(0, 1, 3) / d);
    }
    this.un.uPx.value = mpp;
    this.un.uDia.value = F.dia;
    const L = this.lotes;
    for (const q in L) L[q].n = 0;
    this.marcas.n = this.sombras.n = 0;
    const tres = F.plano ? 0 : entre(14.55, 15.25, z),
      duas = 1 - entre(14.8, 15.2, z) * (F.plano ? 0 : 1),
      alc = 1.9 * Math.max(map.transform.width, map.transform.height) * mpp * (1 + (2.2 * Math.max(0, map.getPitch() - 20)) / 40),
      a = [0, 0],
      b = [0, 0],
      g = [0, 0];
    const grande = (min) => Math.max(1, min * mpp);
    for (const v of F.todos) {
      if (!v.vis) continue;
      const x = (v.p[0] - ox) * k,
        y = (v.p[1] - oy) * k;
      if (Math.abs(x) > alc || Math.abs(y) > alc) continue;
      const alfa = v.alfa,
        [dx, dy] = v.d,
        metro = v.grupo === "metro",
        comb = v.grupo === "comboio",
        lado = metro ? 1.95 : v.grupo === "bus" ? 1.6 : 0;
      if (tres > 0.01 && alfa > 0.02) {
        const mod = v.modelo,
          cp = COMP[mod],
          seg = v === F.segue,
          px = cp ? (seg ? 26 : 16) : mod === "barco" ? (seg ? 80 : 46) : seg ? 60 : 30,
          comp = cp ? cp[1] : UNICO[mod],
          s = Math.min(cp ? 2.6 : seg ? 2.6 : 3.4, grande(px / comp)) * (0.55 + 0.45 * tres),
          al = tres * alfa;
        if (cp) {
          const [n, pas] = cp,
            c_ = pas * s,
            tot = n * c_;
          for (let i = 0; i < n; i++) {
            const w = v.dist + tot / 2 - c_ * (i + 0.5);
            v.cam.em(w - c_ * 0.31, a);
            v.cam.em(w + c_ * 0.31, b);
            let fx = b[0] - a[0],
              fy = b[1] - a[1];
            const q = Math.hypot(fx, fy) || 1;
            fx /= q;
            fy /= q;
            const X = ((a[0] + b[0]) / 2 - ox) * k + fy * lado,
              Y = ((a[1] + b[1]) / 2 - oy) * k - fx * lado,
              ult = i === n - 1;
            L[mod + (i === 0 || ult ? "F" : "M")].poe(X, Y, 0, ult ? -fx : fx, ult ? -fy : fy, s, v.rgb, al, seg ? 1 : 0);
            this.sombras.poe(X, Y, fx, fy, c_ / 2, (LARG[mod] / 2) * s, 0, 0, v.rgb, al);
          }
        } else {
          const h = comp * s * 0.3;
          v.cam.em(v.dist - h, a);
          v.cam.em(v.dist + h, b);
          let fx = b[0] - a[0],
            fy = b[1] - a[1];
          const q = Math.hypot(fx, fy);
          if (q > 0.5) {
            fx /= q;
            fy /= q;
          } else {
            fx = dx;
            fy = dy;
          }
          const X = ((a[0] + b[0]) / 2 - ox) * k + fy * lado * Math.min(s, 1.8),
            Y = ((a[1] + b[1]) / 2 - oy) * k - fx * lado * Math.min(s, 1.8);
          L[mod].poe(X, Y, 0, fx, fy, s, v.rgb, al, seg ? 1 : 0);
          this.sombras.poe(X, Y, fx, fy, (comp / 2) * s, (LARG[mod] / 2) * s, 0, 0, v.rgb, al);
        }
      }
      if (duas > 0.01) {
        const w = entre(6, 14, z),
          [c0, l0, f0] = metro
            ? [3.2 + 9.3 * w, 2.4 + 3.0 * w, 0]
            : comb
              ? [4.2 + 9.8 * w, 2.0 + 2.9 * w, 0]
              : v.grupo === "barco"
                ? [3.4 + 7.6 * w, 2.0 + 2.9 * w, 2]
                : [1.5 + 6.3 * w, 1.5 + 2.6 * w, 1];
        g[0] = x;
        g[1] = y;
        this.marcas.poe(x, y, dx, dy, c0 * mpp, l0 * mpp, f0, (metro || comb) && z > 11.5 ? 1 : 0, v.rgb, duas * alfa);
      }
    }
    for (const q in L) L[q].fim();
    this.marcas.fim();
    this.sombras.fim();
    this.r.resetState();
    this.r.render(this.cena, this.cam);
  }
}
