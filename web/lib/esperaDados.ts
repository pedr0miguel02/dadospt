/** Lê data/temas/espera.json. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { type DadosEspera, ERS, mesLongo, nomeULS, num, pct } from "./espera";
import { type DadosMF, juntar, nomeMF, semMedico } from "./medicoFamilia";

let d: DadosEspera | null | undefined;
export function dadosEspera(): DadosEspera | null {
  if (d === undefined) { const f = path.join(process.cwd(), "..", "data", "temas", "espera.json"); d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosEspera) : null; }
  return d;
}

let mf: DadosMF | null | undefined;
export function dadosMedicoFamilia(): DadosMF | null {
  if (mf === undefined) { const f = path.join(process.cwd(), "..", "data", "temas", "medico-familia.json"); mf = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosMF) : null; }
  return mf;
}

export function analiseMedicoFamilia(m: DadosMF): Achado[] {
  const i = m.depois.meses.length - 1, t = juntar(m.depois, i, "todas"), l = m.uls.map((u) => ({ u, p: semMedico(juntar(u, i, "todas")) })).sort((a, b) => b.p - a.p), a = l[0], b = l[l.length - 1];
  return [
    { destaque: num(t[2]), texto: `Utentes sem médico de família em Portugal continental em ${mesLongo(m.depois.meses[i])}, ${pct(semMedico(t), 1)} dos que têm direito a médico.` },
    { destaque: pct(a.p, 1), texto: `Percentagem de utentes sem médico de família na ${nomeMF(a.u.n)}, a mais alta do continente. A mais baixa é a da ${nomeMF(b.u.n)}, com ${pct(b.p, 2)}.` },
  ];
}

export function analiseEspera(e: DadosEspera): Achado[] {
  const u = e.meses.length - 1, t = e.total[u], fora = t - e.dentro[u], atras = u - 12, uh = e.mesesHospitais.length - 1;
  const parte = (h: DadosEspera["hospitais"][number]) => ((h.t[uh]! - h.d[uh]!) / h.t[uh]!) * 100, l = e.hospitais.filter((h) => h.t[uh]).sort((a, b) => parte(b) - parte(a)), pior = l[0], melhor = l[l.length - 1];
  const inteiros = e.cirurgias.filter((c) => c[1] === 12), f = inteiros[inteiros.length - 1], p = inteiros[0], primeira = e.antes[0], cons = e.consultas.filter((c) => c[1] === 12), cu = cons[cons.length - 1], c0 = cons[0];
  return [
    { destaque: num(t), texto: `Pessoas inscritas para uma cirurgia no SNS em ${mesLongo(e.meses[u])}. Um ano antes eram ${num(e.total[atras])}.` },
    { destaque: pct((fora / t) * 100), texto: `Destas, ${num(fora)} esperam há mais tempo do que o prazo legal para a sua prioridade. Um ano antes eram ${num(e.total[atras] - e.dentro[atras])}.` },
    { destaque: pct((f[2] / p[2] - 1) * 100), texto: `Aumento do número de cirurgias programadas por ano entre ${p[0]} e ${f[0]}. No mesmo período, a lista de inscritos passou de ${num(primeira[1])}, em ${mesLongo(primeira[0])}, para ${num(t)}.` },
    { destaque: pct(parte(pior)), texto: `dos inscritos na ${nomeULS(pior)} têm o prazo ultrapassado, a percentagem mais alta do país. Na ${nomeULS(melhor)} são ${pct(parte(melhor))}.` },
    { destaque: pct((cu[3] / cu[2]) * 100), texto: `das primeiras consultas de ${cu[0]} foram realizadas dentro do prazo. Em ${c0[0]} eram ${pct((c0[3] / c0[2]) * 100)}, com menos ${num(cu[2] - c0[2])} consultas feitas.` },
    { destaque: num(ERS.consultas), texto: `Pessoas em espera pela primeira consulta num hospital, a ${ERS.quando}, segundo a Entidade Reguladora da Saúde. Quase seis em cada dez tinham o prazo ultrapassado.` },
  ];
}
