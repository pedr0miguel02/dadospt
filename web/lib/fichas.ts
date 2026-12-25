/**
 * As cem fichas da página do jogo online: em que monte está cada uma e quando se mexe. Cada ficha é um euro e a altura é proporcional: as que
 * se dividem entre dois montes (os cêntimos) ficam mais finas. Tudo é função do tempo, para se poder parar em cada passo.
 */
export type Lugar = "jogadores" | "casas" | "estado";
export interface Peca { h: number; vai: Lugar; /** Fundo da ficha nos montes dos jogadores e da mesa, de 0 a 100. */ de: number; /** Fundo no monte do que se perde e no monte final. */ resto: number; fim: number; ordem: number; volta: number }

/** Os momentos de cada passo, em segundos: apostar, receber os prémios, perder o resto. */
export const PASSOS = [[0.2, 1.7], [3.4, 5.4], [7.2, 8.8]] as const;
export const FIM: number = PASSOS[2][1];

export function montar(perde: number, estado: number): Peca[] {
  const cortes = [...new Set([...Array.from({ length: 101 }, (_, i) => i), 100 - perde, 100 - estado])].sort((a, b) => a - b), pecas: Peca[] = [];
  for (let i = 1; i < cortes.length; i++) {
    const de = cortes[i - 1], ate = cortes[i], h = ate - de, meio = (de + ate) / 2;
    if (h > 1e-6) pecas.push({ h, de, vai: meio < 100 - perde ? "jogadores" : meio < 100 - estado ? "casas" : "estado", resto: 0, fim: de, ordem: 0, volta: ((i * 137.5) % 60) * (Math.PI / 180) });
  }
  // O que se perde: as fichas inteiras por baixo e as finas por cima; sai primeiro a que está em cima do monte da mesa
  const perdidas = (["casas", "estado"] as const).flatMap((v) => { let c = 0; return pecas.filter((p) => p.vai === v).sort((a, b) => b.h - a.h).map((p) => { p.fim = c; c += p.h; return p; }); });
  let c = 0;
  perdidas.forEach((p, i) => { p.ordem = i / Math.max(1, perdidas.length); });
  [...perdidas].reverse().forEach((p) => { p.resto = c; c += p.h; });
  return pecas;
}

const suave = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; };
/** Quanto andou cada ficha em cada passo (0 a 1), no instante t. */
export function andou(p: Peca, t: number): [number, number, number] {
  const monte = Math.floor((p.de + p.h / 2) / 10), nivel = p.de - monte * 10;
  return [
    suave((t - PASSOS[0][0] - monte * 0.06 - nivel * 0.012) / 0.78),
    p.vai === "jogadores" ? suave((t - PASSOS[1][0] - (9 - monte) * 0.07 - nivel * 0.012) / 0.85) : suave((t - PASSOS[1][0] - 1.05 - p.ordem * 0.15) / 0.6),
    p.vai === "jogadores" ? 0 : suave((t - PASSOS[2][0] - p.ordem * 0.85) / 0.7),
  ];
}
/** O saldo de cada lado no instante t, em euros: a soma dos três, com o que está na mesa, é sempre zero. */
export function saldos(pecas: Peca[], t: number): Record<Lugar | "mesa", number> {
  const s = { jogadores: 0, casas: 0, estado: 0, mesa: 0 };
  for (const p of pecas) {
    const [a, b, c] = andou(p, t), volta = p.vai === "jogadores" ? b : 0;
    s.jogadores -= p.h * (a - volta); s[p.vai] += p.vai === "jogadores" ? 0 : p.h * c; s.mesa += p.h * (a - volta - c);
  }
  return s;
}
