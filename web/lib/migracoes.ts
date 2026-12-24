/** Migrações (data/paises/migracoes.json, do Eurostat; ver pipeline/migracoes.py). */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

type Serie = Record<string, number>;
export interface Autorizacoes { ano: string; total: number; motivos: Record<string, number>; serie: Serie; paises: Record<string, Record<string, number>> }
export interface Simples { ano: string; total: number; serie: Serie; paises: Record<string, number> }
export interface DadosMigracoes {
  populacao: { ano: string; total: number | null; estrangeiros: number; ue: number | null; fora_ue: number | null; apatridas: number | null; serie: Serie; paises: Record<string, number> };
  autorizacoes: Autorizacoes;
  primeiras: Autorizacoes;
  nacionalidade: Simples;
  asilo: Simples;
  fluxos: { imigrantes: Serie; emigrantes: Serie };
  fonte: string;
  url: string;
  atualizado: string;
  verificado: string;
}

let cache: DadosMigracoes | null | undefined;
export function dadosMigracoes(): DadosMigracoes | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "paises", "migracoes.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosMigracoes) : null;
  }
  return cache;
}

/** Os motivos das autorizações de residência, como o Eurostat os agrupa. */
export const MOTIVOS: Record<string, { nome: string; cor: string }> = {
  EMP: { nome: "Trabalho", cor: "var(--mg-emp)" },
  FAM: { nome: "Família", cor: "var(--mg-fam)" },
  EDUC: { nome: "Estudo", cor: "var(--mg-educ)" },
  RFG: { nome: "Estatuto de refugiado", cor: "var(--mg-rfg)" },
  SPROT: { nome: "Proteção subsidiária", cor: "var(--mg-sprot)" },
  OTH: { nome: "Outros motivos", cor: "var(--mg-oth)" },
};

/** Eurostat → ISO (os nomes dos países do site estão por código ISO). */
export const isoDe = (c: string) => (c === "EL" ? "GR" : c === "UK" ? "GB" : c);
