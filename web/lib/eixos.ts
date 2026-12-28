/**
 * Marcas do eixo do tempo, comuns ao gráfico da página e à imagem para partilhar.
 *
 * Cada rótulo fica no meio do período a que se refere, que é onde estão o ponto da linha e o
 * centro da barra: o rótulo "2020" fica debaixo da barra de 2020 (e, numa série mensal, no meio
 * dos doze meses de 2020), não na fronteira entre 2019 e 2020.
 *
 * Até dois anos e meio à vista, marcam-se os meses (de três em três), os trimestres ou os
 * semestres, conforme a frequência; depois, os anos, de 1 em 1, de 2 em 2, de 5 em 5, de 10 em
 * 10, de 20 em 20 ou de 50 em 50, conforme o espaço. Nas séries anuais marcam-se sempre os anos.
 */
import type { Frequencia } from "./tipos";

const ANO = 365.25 * 864e5;
const MESES_MARCA = ["", "", "", "abr.", "", "", "jul.", "", "", "out."];

/** Meio do mês m (0–11) do ano a. */
function meioMes(a: number, m: number): number {
  return (Date.UTC(a, m, 1) + Date.UTC(a, m + 1, 1)) / 2;
}

/** Meio do ano a. */
function meioAno(a: number): number {
  return (Date.UTC(a, 0, 1) + Date.UTC(a + 1, 0, 1)) / 2;
}

export function marcasTempo(x0: number, x1: number, estreito: boolean, freq?: Frequencia): { t: number; texto: string }[] {
  const anos = (x1 - x0) / ANO;
  const ini = new Date(x0).getUTCFullYear();
  const fim = new Date(x1).getUTCFullYear();
  const res: { t: number; texto: string }[] = [];
  const anual = freq === "anual" || freq === "letivo";
  const junta = (t: number, texto: string) => { if (t >= x0 && t <= x1) res.push({ t, texto }); };

  if (anos <= 2.5 && !anual) {
    if (freq === "trimestral" || freq === "semestral") {
      const n = freq === "trimestral" ? 4 : 2;
      const meses = 12 / n;
      for (let a = ini; a <= fim; a++) for (let k = 0; k < n; k++) {
        const t = (Date.UTC(a, k * meses, 1) + Date.UTC(a, (k + 1) * meses, 1)) / 2;
        // Em ecrãs estreitos, só o ano (no primeiro período), para os rótulos não se tocarem.
        if (k === 0) junta(t, String(a));
        else if (!estreito) junta(t, freq === "trimestral" ? `${k + 1}.º trim.` : "2.º sem.");
      }
      return res;
    }
    // Mensal (e diária ou semanal): de três em três meses, no meio do mês nas séries mensais;
    // nas diárias e semanais, no primeiro dia do mês (onde está o ponto desse dia).
    for (let a = ini; a <= fim; a++) for (const m of [0, 3, 6, 9]) {
      const t = freq === "mensal" ? meioMes(a, m) : Date.UTC(a, m, 1);
      junta(t, m === 0 ? String(a) : MESES_MARCA[m]);
    }
    return res;
  }

  const passo = anos <= (estreito ? 5 : 9) ? 1 : anos <= (estreito ? 10 : 20) ? 2 : anos <= (estreito ? 32 : 45) ? 5 : anos <= (estreito ? 85 : 200) ? 10 : anos <= (estreito ? 170 : 400) ? 20 : 50;
  for (let a = Math.ceil(ini / passo) * passo; a <= fim; a += passo) junta(meioAno(a), String(a));
  // Com só um ou dois anos à vista e passo 1, garantir pelo menos um rótulo.
  if (!res.length) junta(meioAno(ini), String(ini));
  return res;
}
