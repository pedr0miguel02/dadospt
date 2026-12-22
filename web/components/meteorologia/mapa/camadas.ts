/** As camadas do mapa do tempo: o que mostram, a unidade e a escala de cores (mais escuro é sempre mais extremo). */
export type IdCamada = "ar" | "terra" | "mar" | "vento" | "rajada" | "nuvens" | "chuva" | "pressao" | "ondas" | "satelite";

export interface Camada {
  id: IdCamada;
  nome: string;
  /** O campo do modelo (o vento junta duas componentes). */
  campo: string | null;
  fator: number;
  unidade: string;
  casas: number;
  /** Valores (na unidade mostrada) e cores; entre dois valores a cor passa de uma à outra. */
  escala: [number, string][];
  marcas: number[];
  /** Tapa a terra (só interessa o mar) ou o mar (só interessa a terra). */
  tapa?: "terra" | "mar";
  explica: string;
}

const TEMPERATURA: [number, string][] = [
  [-10, "#150f52"], [-5, "#24318a"], [0, "#3a68bd"], [5, "#76a9dd"], [10, "#b4d3ea"], [14, "#e6ecea"], [18, "#f6e0cb"], [22, "#f2bd92"],
  [26, "#e58b5c"], [30, "#d0533c"], [35, "#a12730"], [40, "#690f2b"], [46, "#38051d"],
];
const VENTO: [number, string][] = [
  [0, "#eaf2f3"], [10, "#c9e1e4"], [20, "#97c7cf"], [30, "#5fa3b9"], [42, "#3f77a4"], [55, "#3d5095"], [70, "#4a2f7d"], [90, "#471459"], [130, "#210930"],
];

export const CAMADAS: Camada[] = [
  { id: "ar", nome: "Ar", campo: "ar", fator: 1, unidade: "°C", casas: 0, escala: TEMPERATURA, marcas: [-10, 0, 10, 20, 30, 40], explica: "Temperatura do ar a dois metros do chão." },
  { id: "terra", nome: "Solo", campo: "solo", fator: 1, unidade: "°C", casas: 0, escala: TEMPERATURA, marcas: [-10, 0, 10, 20, 30, 40], tapa: "mar", explica: "Temperatura da superfície do solo: ao sol aquece mais do que o ar, e de noite arrefece mais." },
  { id: "mar", nome: "Mar", campo: "solo", fator: 1, unidade: "°C", casas: 1, tapa: "terra", marcas: [10, 13, 16, 19, 22, 25],
    escala: [[9, "#152a63"], [12, "#2f62ab"], [14.5, "#74a7d8"], [16.5, "#b9d5ea"], [18, "#e6ecea"], [19.5, "#f5dcc3"], [21.5, "#efb083"], [24, "#d6704d"], [27, "#a53236"], [30, "#650f2a"]],
    explica: "Temperatura da água à superfície do mar." },
  { id: "vento", nome: "Vento", campo: "vento", fator: 3.6, unidade: "km/h", casas: 0, escala: VENTO, marcas: [0, 20, 40, 60, 80, 100], explica: "Velocidade do vento a dez metros do chão. Os traços andam para onde o vento sopra." },
  { id: "rajada", nome: "Rajadas", campo: "rajada", fator: 3.6, unidade: "km/h", casas: 0, escala: VENTO, marcas: [0, 20, 40, 60, 80, 100], explica: "A rajada mais forte das três horas anteriores." },
  { id: "chuva", nome: "Chuva", campo: "chuva", fator: 1, unidade: "mm", casas: 1, marcas: [0.1, 1, 5, 10, 20, 40],
    escala: [[0, "#d5e6f300"], [0.08, "#d5e6f300"], [0.2, "#cfe2f3e0"], [0.6, "#a5caeb"], [1.5, "#78abdf"], [3, "#4c88cd"], [6, "#2e60b1"], [12, "#263f90"], [22, "#3d2a7e"], [42, "#4d1564"], [80, "#270935"]],
    explica: "Chuva acumulada nas três horas anteriores (um milímetro é um litro por metro quadrado)." },
  { id: "nuvens", nome: "Nuvens", campo: "nuvens", fator: 1, unidade: "%", casas: 0, marcas: [0, 25, 50, 75, 100],
    escala: [[0, "#ffffff00"], [12, "#eef1f460"], [35, "#cdd4dbb8"], [60, "#a3adb8e0"], [85, "#737f8cf0"], [100, "#515d6af6"]], explica: "Parte do céu coberta por nuvens." },
  { id: "pressao", nome: "Pressão", campo: "pressao", fator: 1, unidade: "hPa", casas: 0, marcas: [980, 1000, 1015, 1030],
    escala: [[960, "#280547"], [980, "#5a3795"], [995, "#9283c4"], [1007, "#cdc7e2"], [1015, "#efece8"], [1021, "#ecd6b8"], [1028, "#d5a167"], [1036, "#a5652e"], [1048, "#5b2d0e"]],
    explica: "Pressão ao nível do mar. As linhas unem pontos com a mesma pressão; A é um anticiclone e B uma depressão." },
  { id: "ondas", nome: "Ondas", campo: "ondas", fator: 1, unidade: "m", casas: 1, marcas: [0, 2, 4, 6, 8, 10], tapa: "terra",
    escala: [[0, "#e8f3f4"], [1, "#bedde5"], [2, "#85bdd2"], [3, "#4d95bf"], [4.5, "#3068a7"], [6, "#2b408a"], [8, "#3a2371"], [11, "#3f0f4f"], [16, "#1d0522"]],
    explica: "Altura significativa das ondas (a média do terço mais alto). Os traços andam para onde a ondulação vai." },
  { id: "satelite", nome: "Satélite", campo: null, fator: 1, unidade: "", casas: 0, escala: [], marcas: [], explica: "As nuvens vistas do espaço pelo satélite europeu Meteosat, de meia em meia hora: a cores durante o dia e em infravermelho durante a noite, com as luzes das cidades." },
];

const hex = (c: string): [number, number, number, number] => [1, 3, 5, 7].map((i) => (i === 7 && c.length < 9 ? 255 : parseInt(c.slice(i, i + 2), 16))) as [number, number, number, number];

/** A cor (rgba) de um valor da escala. */
export function cor(escala: [number, string][], v: number): [number, number, number, number] {
  if (v <= escala[0][0]) return hex(escala[0][1]);
  for (let i = 1; i < escala.length; i++) {
    if (v <= escala[i][0]) {
      const [a, ca] = escala[i - 1], [b, cb] = escala[i], f = (v - a) / (b - a), x = hex(ca), y = hex(cb);
      return [0, 1, 2, 3].map((k) => Math.round(x[k] + (y[k] - x[k]) * f)) as [number, number, number, number];
    }
  }
  return hex(escala[escala.length - 1][1]);
}

const PASSOS = 1024;
/** Tabela de cores (uint32, na ordem do ecrã) e os limites, para pintar cada píxel sem contas. */
export function tabela(c: Camada): { t: Uint32Array; min: number; k: number } {
  const min = c.escala[0][0], max = c.escala[c.escala.length - 1][0], t = new Uint32Array(PASSOS);
  // Na chuva os primeiros milímetros são os que mais mudam: a tabela vai em raiz quadrada
  for (let i = 0; i < PASSOS; i++) {
    const f = i / (PASSOS - 1);
    const [r, g, b, a] = cor(c.escala, min + (max - min) * (c.id === "chuva" ? f * f : f));
    t[i] = (a << 24) | (b << 16) | (g << 8) | r;
  }
  return { t, min, k: (PASSOS - 1) / (max - min) };
}

/** A barra da legenda: a posição de cada valor (de 0 a 1) e o gradiente. */
export function legenda(c: Camada): { fundo: string; marcas: { v: number; x: number }[] } {
  const lo = Math.max(c.escala[0][0], c.marcas[0] - (c.id === "pressao" ? 15 : 0)), hi = Math.min(c.escala[c.escala.length - 1][0], c.marcas[c.marcas.length - 1] * (c.id === "pressao" ? 1.012 : c.id === "nuvens" ? 1 : 1.15));
  const pos = (v: number) => (c.id === "chuva" ? Math.sqrt(Math.max(0, v - lo) / (hi - lo)) : (v - lo) / (hi - lo));
  const cores = Array.from({ length: 15 }, (_, i) => {
    const f = i / 14, v = c.id === "chuva" ? lo + (hi - lo) * f * f : lo + (hi - lo) * f;
    const [r, g, b, a] = cor(c.escala, v);
    return `rgb(${r} ${g} ${b} / ${(a / 255).toFixed(2)}) ${(f * 100).toFixed(1)}%`;
  });
  return { fundo: `linear-gradient(90deg, ${cores.join(", ")})`, marcas: c.marcas.map((v) => ({ v, x: Math.max(0, Math.min(1, pos(v))) })) };
}

const PONTOS = ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"];
/** De onde vem o vento ou a ondulação ("de noroeste"). */
export const deOnde = (graus: number) => `de ${PONTOS[Math.round((((graus % 360) + 360) % 360) / 45) % 8]}`;
