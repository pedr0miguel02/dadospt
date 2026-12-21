/** Há quanto tempo um indicador não estava tão alto (ou tão baixo): a posição do último valor na própria série. */
import "server-only";

import type { Pagina } from "./dados";
import { casasPadrao, valorComUnidade } from "./formato";
import { emPeriodo, periodoLongo, POR_ANO } from "./periodos";
import type { Frequencia } from "./tipos";

export interface Recorde { slug: string; nome: string; alto: boolean; /** Anos sem um valor assim. */ anos: number; total: boolean; texto: string; destaque: string }

export function recorde(p: Pagina): Recorde | null {
  const f = p.ficheiro;
  const freq = f.frequencia as Frequencia;
  const obs = f.observacoes.filter((o): o is typeof o & { valor: number } => o.valor !== null);
  const k = obs.length - 1;
  if (k < 12 || (f.quebras ?? []).length) return null;
  const v = obs[k].valor;
  if (v === obs[k - 1].valor) return null;
  const alto = v > obs[k - 1].valor;
  let j = k - 1;
  while (j >= 0 && (alto ? obs[j].valor < v : obs[j].valor > v)) j--;
  const n = j < 0 ? k : k - j;
  const anos = n / POR_ANO[freq];
  const total = j < 0;
  if (anos < 2) return null;
  const desde = (x: string) => `${freq === "trimestral" || freq === "semestral" || freq === "letivo" ? "o " : ""}${periodoLongo(x, freq)}`;
  const quando = total ? `, ${alto ? "o mais alto" : "o mais baixo"} de toda a série, que começa ${emPeriodo(obs[0].periodo, freq)}` : `, o valor ${alto ? "mais alto" : "mais baixo"} desde ${desde(obs[j].periodo)}`;
  return { slug: p.slug, nome: f.nome, alto, anos, total, destaque: total ? (alto ? "Máximo" : "Mínimo") : `${Math.floor(anos)} anos`, texto: `**${f.nome}**: ${valorComUnidade(v, f.unidade, casasPadrao(f.unidade, f.tipo_valor, f.casas))} ${emPeriodo(obs[k].periodo, freq)}${quando}.` };
}
