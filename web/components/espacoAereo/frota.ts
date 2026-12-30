/** Os aviões do mapa: o que chegou da fonte e onde está cada um agora, entre duas posições recebidas. */
import { companhiaDoVoo, MODELOS, paisDoEndereco } from "@/lib/avioes";

import { distancia } from "@/lib/rotaVoo.mjs";

import { avancar, dentro, type Mapa, type Ponto } from "./geo";

export type Linha = [string, string, string, string, number | null, number | null, number | null, number | null, number, number, number, string, number, string?];
/** Um aeroporto da resposta: cidade, país, código IATA, longitude e latitude. */
export type NoAeroporto = [string, string, string, number, number];
export interface Rota { de: NoAeroporto; para: NoAeroporto }
export type Regiao = "lisboa" | "santaMaria" | null;
export const PE = 0.3048, NO = 1.852;
/** Sem posição nova ao fim deste tempo, o avião sai do mapa: deixou de ser captado ou aterrou. */
const SOME = 75_000, SUAVE = 1600;

export interface Aviao {
  id: string; voo: string; matricula: string; modelo: string; companhia: string | null; pais: string | null; reservado: boolean;
  forma: "jato" | "grande" | "helice" | "heli";
  /** A última posição recebida e a hora dela (relógio da página). */
  lon0: number; lat0: number; t0: number; alt0: number | null; nos: number | null; rumo0: number | null; sobe: number | null;
  /** O que se vê: a posição prevista e o que falta corrigir desde a anterior. */
  lon: number; lat: number; alt: number | null; rumo: number; ex: number; ey: number; ea: number; te: number;
  /** De onde vem e para onde vai, quando a rota do voo combina com a posição e o rumo. */
  rota: Rota | null;
  regiao: Regiao; nasceu: number; saiu: number | null; rasto: number[];
}

const HELICE = /^(AT[4-7]|DH8|C1[357]0|C30J|C[12]\d\d$|C295|CN35|P28|PA[34]|SR2|S22|DA[46]|DV2|TB[2M]|B190|B350|BE[2359]|PC12|DR4|P208|P06T|P3$|A400|AT8)/;
function forma(modelo: string, cat: string): Aviao["forma"] {
  if (cat === "A7" || /^(A139|A119|EH10|EC\d\d|AS[35]\d|B4\d\d|H60|S92|R[24]\d|KA32)$/.test(modelo)) return "heli";
  if (HELICE.test(modelo) || (!modelo && (cat === "A1" || cat.startsWith("B")))) return "helice";
  return cat === "A5" || /^(A3[3-8]|A35|B7[4-8]|MD11|A124|C17|C5M)/.test(modelo) ? "grande" : "jato";
}

const volta = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;

export class Frota {
  readonly todos = new Map<string, Aviao>();
  constructor(private readonly mapa: Mapa) {}

  private regiaoDe(lon: number, lat: number): Regiao {
    if (dentro(this.mapa.regioes.lisboa.pontos, lon, lat)) return "lisboa";
    return dentro(this.mapa.regioes.santaMaria.pontos, lon, lat) ? "santaMaria" : null;
  }

  /** `idade`: há quantos segundos a resposta foi feita (o tempo que esteve guardada na CDN). */
  receber(linhas: Linha[], idade: number, agora: number, aeroportos: Record<string, NoAeroporto> = {}): void {
    for (const [id, voo, matricula, modelo, alt, nos, rumo, sobe, x, y, seg, cat, reservado, rota] of linhas) {
      const lon = x / 1e4, lat = y / 1e4, t0 = agora - (seg + idade) * 1000, velho = this.todos.get(id);
      if (velho && t0 <= velho.t0 + 500) continue;
      const a: Aviao = velho ?? {
        id, voo, matricula, modelo, companhia: null, pais: paisDoEndereco(id), reservado: !!reservado, forma: forma(modelo, cat), lon0: lon, lat0: lat, t0, alt0: alt, nos, rumo0: rumo, sobe,
        lon, lat, alt, rumo: rumo ?? 0, ex: 0, ey: 0, ea: 0, te: agora, rota: null, regiao: null, nasceu: agora, saiu: null, rasto: [],
      };
      if (velho) this.mover(a, agora);
      const antes: Ponto = [a.lon, a.lat], altAntes = a.alt, vooAntes = a.voo;
      Object.assign(a, { voo: voo || a.voo, matricula: matricula || a.matricula, modelo: modelo || a.modelo, lon0: lon, lat0: lat, t0, alt0: alt ?? a.alt0, nos, rumo0: rumo ?? a.rumo0, sobe, saiu: null });
      a.companhia = companhiaDoVoo(a.voo);
      const de = aeroportos[rota?.slice(0, 4) ?? ""], para = aeroportos[rota?.slice(4) ?? ""];
      if (de && para) a.rota = { de, para }; else if (voo && voo !== vooAntes) a.rota = null;
      a.ex = a.ey = a.ea = 0;
      this.mover(a, agora);
      if (velho) {
        a.ex = antes[0] - a.lon; a.ey = antes[1] - a.lat; a.ea = altAntes !== null && a.alt !== null ? altAntes - a.alt : 0;
        if (Math.hypot(a.ex, a.ey) > 0.25) a.ex = a.ey = a.ea = 0;
        a.te = agora;
        this.mover(a, agora);
      }
      a.regiao = this.regiaoDe(lon, lat);
      this.todos.set(id, a);
    }
  }

  private mover(a: Aviao, agora: number): void {
    const s = Math.min(Math.max(0, (agora - a.t0) / 1000), 90), falta = Math.exp(-(agora - a.te) / SUAVE);
    const [lon, lat] = a.nos !== null && a.rumo0 !== null ? avancar(a.lon0, a.lat0, a.rumo0, a.nos, s) : [a.lon0, a.lat0];
    a.lon = lon + a.ex * falta; a.lat = lat + a.ey * falta;
    a.alt = a.alt0 === null ? null : Math.max(0, a.alt0 + ((a.sobe ?? 0) * Math.min(s, 30)) / 60 + a.ea * falta);
  }

  /** Um passo da animação. `dt` em milissegundos. */
  andar(agora: number, dt: number): void {
    for (const a of this.todos.values()) {
      if (!a.saiu && agora - a.t0 > SOME) a.saiu = agora;
      if (a.saiu && agora - a.saiu > 700) { this.todos.delete(a.id); continue; }
      this.mover(a, agora);
      if (a.rumo0 !== null) a.rumo = (a.rumo + volta(a.rumo, a.rumo0) * (1 - Math.exp(-dt / 700)) + 360) % 360;
      const r = a.rasto, n = r.length;
      if (!n || agora - r[n - 1] > 4000) { r.push(a.lon, a.lat, agora); if (r.length > 3 * 240) r.splice(0, 3); }
    }
  }

  /** Os que estão no espaço aéreo português, do mais alto para o mais baixo. */
  lista(): Aviao[] {
    return [...this.todos.values()].filter((a) => a.regiao && !a.saiu).sort((x, y) => (y.alt ?? -1) - (x.alt ?? -1) || x.id.localeCompare(y.id));
  }
}

export const nomeDe = (a: Aviao) => (a.reservado ? "Identificação reservada" : a.voo || a.matricula || "Sem identificação");
export const modeloDe = (a: Aviao) => (a.reservado ? null : MODELOS[a.modelo] ?? (a.modelo ? `Código ${a.modelo}` : null));
const LADOS = ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"];
export const rumoDe = (g: number) => LADOS[Math.round(g / 45) % 8];
/** «a subir», «a descer» ou «em voo nivelado»: 300 pés por minuto separam uma subida das pequenas correções de altitude. */
export const faseDe = (a: Aviao) => (a.sobe === null ? null : a.sobe > 300 ? "a subir" : a.sobe < -300 ? "a descer" : "em voo nivelado");
/** Os quilómetros em linha reta que faltam até ao aeroporto de chegada. */
export const faltaDe = (a: Aviao) => (a.rota ? distancia(a.lon, a.lat, a.rota.para[3], a.rota.para[4]) : null);
/** A parte do caminho já feita, de 0 a 1. */
export const feitoDe = (a: Aviao) => { if (!a.rota) return 0; const d = distancia(a.rota.de[3], a.rota.de[4], a.lon, a.lat); return d / Math.max(1, d + faltaDe(a)!); };
