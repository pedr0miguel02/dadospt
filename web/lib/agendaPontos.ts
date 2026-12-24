/** Os pontos da ordem do dia do Plenário (agenda da AR), arrumados para mostrar. Corre no servidor e no navegador. */

/** Os pontos do Plenário, com o número do documento ("Projeto de Resolução n.º 1361/XVII/2.ª (CH)") por cima do título. */
const REF = /^(\d+\s*[-–]\s*)?(Projetos?|Propostas?|Petição|Petições|Interpelação|Apreciação|Voto|Relatório|Inquérito|Deliberação|Requerimento)\b.*\d+\/[XVI]+/i;
const NUMERADO = /^\d+\s*[-–]\s*/;
export interface Ponto { ref?: string; titulo: string; secao?: boolean }
export function pontosAgrupados(linhas: string[]): Ponto[] {
  const res: Ponto[] = [];
  for (let k = 0; k < linhas.length; k++) {
    const l = linhas[k];
    const seguinte = linhas[k + 1];
    if (REF.test(l) && seguinte && !REF.test(seguinte) && !NUMERADO.test(seguinte)) {
      res.push({ ref: l.replace(NUMERADO, ""), titulo: seguinte, secao: NUMERADO.test(l) });
      k++;
    } else {
      res.push({ titulo: l.replace(NUMERADO, ""), secao: NUMERADO.test(l) });
    }
  }
  return res;
}

