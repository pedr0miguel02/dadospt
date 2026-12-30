/** As embarcações do mapa: leitura das linhas de /fonte/navios.json, tipos, cores e o avanço de cada uma entre duas posições. Sem nada do mapa. */
export type Linha = [mmsi: string, nome: string, imo: string | null, tipo: number | null, comprimento: number | null, boca: number | null, bandeira: string | null, lon: number, lat: number,
  nos: number | null, rumo: number | null, proa: number | null, estado: number | null, destino: [string, string] | string | null, eta: string | null, calado: number | null, idade: number];

export type Grupo = "carga" | "tanque" | "passageiros" | "pesca" | "recreio" | "servico";
/** O nome de cada grupo e a cor no mapa claro e no escuro. */
export const GRUPOS: Record<Grupo, { nome: string; dia: string; noite: string }> = {
  passageiros: { nome: "Passageiros", dia: "#b0238c", noite: "#ea6cc6" },
  carga: { nome: "Carga", dia: "#1f5fd0", noite: "#6aa0ff" },
  tanque: { nome: "Navios-tanque", dia: "#c8400f", noite: "#ff8351" },
  pesca: { nome: "Pesca", dia: "#0b8a63", noite: "#38c796" },
  recreio: { nome: "Vela e recreio", dia: "#b57a00", noite: "#eab03c" },
  servico: { nome: "Serviço e outros", dia: "#5b6675", noite: "#9aa8bb" },
};
export const ORDEM = Object.keys(GRUPOS) as Grupo[];

const TIPOS: Record<number, string> = {
  30: "Embarcação de pesca", 31: "Rebocador", 32: "Rebocador", 33: "Draga", 34: "Apoio a mergulho", 35: "Navio militar", 36: "Veleiro", 37: "Embarcação de recreio", 50: "Embarcação de pilotos", 51: "Busca e salvamento",
  52: "Rebocador", 53: "Apoio portuário", 54: "Combate à poluição", 55: "Embarcação de uma autoridade", 58: "Transporte médico",
};
/** O nome do tipo que a embarcação emite (código do AIS). */
export function tipoDe(t: number | null): string {
  if (t === null || t === 0) return "Tipo não emitido";
  if (TIPOS[t]) return TIPOS[t];
  if (t >= 40 && t < 50) return "Embarcação de alta velocidade";
  if (t >= 60 && t < 70) return "Navio de passageiros";
  if (t >= 70 && t < 80) return "Navio de carga";
  if (t >= 80 && t < 90) return "Navio-tanque";
  return "Outro tipo de embarcação";
}
export function grupoDe(t: number | null): Grupo {
  if (t === null) return "servico";
  if (t === 30) return "pesca";
  if (t === 36 || t === 37) return "recreio";
  if ((t >= 60 && t < 70) || (t >= 40 && t < 50)) return "passageiros";
  if (t >= 70 && t < 80) return "carga";
  if (t >= 80 && t < 90) return "tanque";
  return "servico";
}

export interface Navio {
  id: string; nome: string; imo: string | null; tipo: number | null; grupo: Grupo; comprimento: number | null; boca: number | null; bandeira: string | null;
  nos: number | null; rumo: number | null; proa: number | null; estado: number | null; destino: [string, string] | string | null; eta: string | null; calado: number | null;
  /** Posição recebida e o instante dela (relógio da página, em milissegundos). */
  lon0: number; lat0: number; t0: number;
  /** Onde está desenhado e a distância que ainda falta corrigir desde a última posição. */
  lon: number; lat: number; ex: number; ey: number; te: number;
}
const LEGIVEL = (s: string) => s.toLowerCase().replace(/(^|[\s./'-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()).replace(/\b(Msc|Cma|Cgm|Nrp|Mv|Ms|Hms|Uss|Ii|Iii|Iv|Vii|Viii)\b/g, (x) => x.toUpperCase()).replace(/ (Da|De|Do|Das|Dos|E|Of|The|And|Del|Van|Der)(?= )/g, (x) => x.toLowerCase());
export const nomeDe = (n: { nome: string; id?: string }) => (n.nome ? LEGIVEL(n.nome) : "Sem nome emitido");
export const anda = (n: Navio) => (n.nos ?? 0) >= 0.5;
export function estadoDe(n: Navio): string {
  if (anda(n)) return n.estado === 7 ? "A pescar" : "A navegar";
  return n.estado === 1 ? "Fundeado" : n.estado === 5 ? "Atracado" : "Parado";
}
const RUMOS = ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"];
export const rumoDe = (g: number) => RUMOS[Math.round((((g % 360) + 360) % 360) / 45) % 8];

/** Depois disto sem posição nova, a embarcação deixa de avançar no mapa. */
const AVANCA = 180_000, ACERTO = 1_500, GRAU = 111_320;

export class Frota {
  readonly navios = new Map<string, Navio>();
  /** `idade` é o tempo, em segundos, que a resposta esteve guardada antes de chegar aqui. */
  receber(v: Linha[], idade: number, agora: number): void {
    const vistos = new Set<string>();
    for (const [id, nome, imo, tipo, comprimento, boca, bandeira, x, y, nos, rumo, proa, estado, destino, eta, calado, s] of v) {
      vistos.add(id);
      const t0 = agora - (s + idade) * 1000, a = this.navios.get(id), lon0 = x / 1e5, lat0 = y / 1e5;
      if (a) avancar(a, agora);
      const n: Navio = { id, nome, imo, tipo, grupo: grupoDe(tipo), comprimento, boca, bandeira, nos, rumo, proa, estado, destino, eta, calado, lon0, lat0, t0, lon: lon0, lat: lat0, ex: 0, ey: 0, te: agora };
      const antes = a && { lon: a.lon, lat: a.lat };
      avancar(n, agora);
      // Passa da posição antiga para a nova sem saltar; se a diferença for grande, salta mesmo
      if (antes && Math.hypot(antes.lon - n.lon, antes.lat - n.lat) < 0.02) { n.ex = antes.lon - n.lon; n.ey = antes.lat - n.lat; n.lon = antes.lon; n.lat = antes.lat; }
      this.navios.set(id, n);
    }
    for (const id of this.navios.keys()) if (!vistos.has(id)) this.navios.delete(id);
  }
  avancar(agora: number): void { for (const n of this.navios.values()) avancar(n, agora); }
}
export function avancar(n: Navio, agora: number): void {
  let lon = n.lon0, lat = n.lat0;
  if (anda(n) && n.rumo !== null) {
    const m = (n.nos! * 1852 * Math.min(AVANCA, Math.max(0, agora - n.t0))) / 3_600_000, g = (n.rumo * Math.PI) / 180;
    lat += (m * Math.cos(g)) / GRAU; lon += (m * Math.sin(g)) / (GRAU * Math.cos((lat * Math.PI) / 180));
  }
  const f = Math.exp(-(agora - n.te) / ACERTO), k = f < 0.01 ? 0 : f;
  n.lon = lon + n.ex * k; n.lat = lat + n.ey * k;
}

/** O contorno do casco à medida verdadeira, em longitude e latitude, com a proa para `g` graus. */
export function casco(n: { lon: number; lat: number; comprimento: number; boca: number }, g: number): [number, number][] {
  const L = n.comprimento / 2, B = n.boca / 2, r = (g * Math.PI) / 180, s = Math.sin(r), c = Math.cos(r), kx = 1 / (GRAU * Math.cos((n.lat * Math.PI) / 180)), ky = 1 / GRAU;
  const p: [number, number][] = [[0, L], [B * 0.62, L * 0.82], [B, L * 0.58], [B, -L * 0.9], [B * 0.8, -L], [-B * 0.8, -L], [-B, -L * 0.9], [-B, L * 0.58], [-B * 0.62, L * 0.82], [0, L]];
  return p.map(([x, y]) => [n.lon + (x * c + y * s) * kx, n.lat + (y * c - x * s) * ky]);
}
