/** As frases da página do relevo, escritas por regras a partir de data/relevo/relevo.json. */
import type { Achado } from "@/components/Analise";

import type { DadosRelevo } from "./relevo";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }).replace(/\s/g, "\u00a0"), n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 });

export function analiseRelevo(d: DadosRelevo, nomes: Map<string, { nome: string }>): Achado[] {
  const r: Achado[] = [], nome = (c: string) => nomes.get(c)?.nome ?? c, metade = d.hipso.findIndex((p) => p < 50) * 10, porMedia = [...d.concelhos].sort((a, b) => b[3] - a[3]);
  const pico = [...d.ilhas].sort((a, b) => b.h - a.h)[0], torre = Math.max(...d.serras.map((s) => s.h)), mil = d.concelhos.filter((c) => c[1][0] >= 1000).length, baixos = d.concelhos.filter((c) => c[1][0] < 100).map((c) => nome(c[0]));
  r.push({ destaque: `${n0(metade)} m`, texto: `Metade do continente fica **abaixo dos ${n0(metade)} metros** e metade acima. A altitude média é de ${n0(d.media)} metros.` });
  r.push({ destaque: `${n1(d.hipso[70])} %`, texto: `Percentagem do continente **acima dos 700 metros**. Acima dos mil metros, a percentagem é de ${n1(d.hipso[100])} %.` });
  r.push({ destaque: `${n0(pico.h - torre)} m`, texto: `O ponto mais alto de Portugal não está no continente: a montanha do **Pico**, nos Açores, tem uma altitude superior à da Torre, na serra da Estrela, em **${n0(pico.h - torre)} metros**.` });
  r.push({ destaque: nome(porMedia[0][0]), texto: `Concelho mais alto do continente, com **${n0(porMedia[0][3])} metros** de altitude média. Seguem-se ${nome(porMedia[1][0])}, com ${n0(porMedia[1][3])}, e ${nome(porMedia[2][0])}, com ${n0(porMedia[2][3])}.` });
  r.push({ destaque: String(mil), texto: `concelhos do continente têm **terreno a mil metros ou mais**, ${n0((mil / d.concelhos.length) * 100)} % de todos.` });
  if (baixos.length) r.push({ destaque: String(baixos.length), texto: `Concelhos **totalmente abaixo dos cem metros**: ${baixos.length > 1 ? `${baixos.slice(0, -1).join(", ")} e ${baixos[baixos.length - 1]}` : baixos[0]}.` });
  return r;
}
