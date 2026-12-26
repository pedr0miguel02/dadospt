/** Lê data/temas/alertas-alimentares.json, dá os nomes dos países em português e escreve as frases da página. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { contar, type DadosAlertas, GRUPOS_ALERTA, grupoDe, type Notificacao, num, PERIGOS, perigosDe } from "./alertasTipos";
import { lerDados } from "./estradasDados";

export const dadosAlertas = () => lerDados<DadosAlertas>("temas/alertas-alimentares.json");
/** Só os campos que a página usa: menos peso para o navegador. */
export const magra = ({ id, ref, d, s, cat, cl, r, de, por, pt, p }: Notificacao): Notificacao => ({ id, ref, d, s: s.replace(/\s*\/{2,}\s*/g, " / "), cat, cl, r, de, por, pt, ...(p ? { p } : {}) });
export const umAnoAntes = (d: string) => `${+d.slice(0, 4) - 1}${d.slice(4)}`;
const PROPRIOS: Record<string, string> = { UO: "Origem desconhecida", XI: "Irlanda do Norte", NL: "Países Baixos", CZ: "Chéquia", US: "Estados Unidos", GB: "Reino Unido", HK: "Hong Kong", CI: "Costa do Marfim", MK: "Macedónia do Norte" };
export function nomesPaises(l: Notificacao[]): Record<string, string> {
  const n = new Intl.DisplayNames(["pt-PT"], { type: "region" }), c = new Set(l.flatMap((x) => [...x.de, x.por]).filter(Boolean));
  return Object.fromEntries([...c].map((x) => [x, PROPRIOS[x] ?? (/^[A-Z]{2}$/.test(x) ? n.of(x) ?? x : x)]));
}
export function analiseAlertas(d: DadosAlertas, nomes: Record<string, string>): Achado[] {
  const fim = d.lido.slice(0, 10), ini = umAnoAntes(fim), l = d.notificacoes.filter((n) => n.d > ini && n.pt & 1), antes = d.notificacoes.filter((n) => n.d > umAnoAntes(ini) && n.d <= ini && n.pt & 1), g = contar(l, (n) => [grupoDe(n)]).filter(([k]) => k !== "outros"), p = contar(l, perigosDe).filter(([k]) => k !== "nenhum" && k !== "outro"), o = contar(l, (n) => n.de).filter(([k]) => k !== "UO"), grave = l.filter((n) => n.r === "grave" || n.r === "potencialmente grave").length, pt = d.notificacoes.filter((n) => n.d > ini && n.pt & 2);
  return [
    { destaque: num(l.length), texto: `Notificações de produtos distribuídos em Portugal nos últimos doze meses. Nos doze meses anteriores foram **${num(antes.length)}**.` },
    { destaque: `${Math.round((grave / l.length) * 100)}\u00a0%`, texto: `Destas notificações foram classificadas com risco grave ou potencialmente grave.` },
    { destaque: String(p[0][1]), texto: `Notificações por **${PERIGOS[p[0][0]].nome.toLowerCase()}**, o motivo mais frequente. Seguem‑se ${PERIGOS[p[1][0]].nome.toLowerCase()} (${p[1][1]}) e ${PERIGOS[p[2][0]].nome.toLowerCase()} (${p[2][1]}).` },
    { destaque: String(g[0][1]), texto: `Notificações sobre **${GRUPOS_ALERTA[g[0][0]].nome.toLowerCase()}**, o grupo de produtos com mais casos. A seguir está o grupo ${GRUPOS_ALERTA[g[1][0]].nome.toLowerCase()}, com ${g[1][1]}.` },
    { destaque: String(o[0][1]), texto: `Notificações de produtos com origem em **${nomes[o[0][0]]}**, o país de origem mais frequente. Seguem‑se ${nomes[o[1][0]]} (${o[1][1]}) e ${nomes[o[2][0]]} (${o[2][1]}).` },
    { destaque: String(pt.length), texto: `Notificações de produtos com origem em Portugal, comunicadas por qualquer país da rede.` },
  ];
}
