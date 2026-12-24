/**
 * As peças visuais comuns às páginas do calendário: o tipo de cada dia (férias, feriado, fim de
 * semana, dia útil), a legenda, a faixa de dias seguidos, o calendário por semanas de uma opção do
 * planeador, o mês em miniatura e o quadrado com a data.
 *
 * Os feriados têm um padrão de azulejo (um quadriculado em diagonal) e não só uma cor, para se
 * distinguirem das férias também em impressão e para quem não distingue bem as cores.
 */
import { dataExtenso, DIAS_SEMANA, diaDaSemana, MESES, MESES_CURTOS, segundaDaSemana, somar } from "@/lib/calendario";

export type TipoDia = "ferias" | "feriado" | "fds" | "util" | "facultativo";

const NOME_TIPO: Record<TipoDia, string> = {
  ferias: "dia de férias",
  feriado: "feriado",
  fds: "fim de semana",
  util: "dia útil",
  facultativo: "Carnaval (facultativo)",
};

export const INICIAIS = ["S", "T", "Q", "Q", "S", "S", "D"];

function descricao(d: string, tipo: TipoDia, nome?: string): string {
  const base = dataExtenso(d);
  return `${base[0].toUpperCase()}${base.slice(1)}: ${nome ?? NOME_TIPO[tipo]}`;
}

/** A legenda dos tipos de dia (só os que se pedem). */
export function Legenda({ tipos = ["ferias", "feriado", "fds"] }: { tipos?: TipoDia[] }) {
  return (
    <ul className="cal-legenda" aria-label="Legenda">
      {tipos.map((t) => (
        <li key={t}>
          <span className={`cal-amostra cal-t-${t}`} aria-hidden="true" />
          {NOME_TIPO[t]}
        </li>
      ))}
    </ul>
  );
}

/** Dias seguidos numa só fila (fins de semana prolongados e pontes). */
export function Faixa({ dias, tipo, nome }: { dias: string[]; tipo: (d: string) => TipoDia; nome?: (d: string) => string | undefined }) {
  return (
    <ol className="cal-faixa" aria-hidden="true">
      {dias.map((d) => {
        const t = tipo(d);
        return (
          <li key={d} className={`cal-celula cal-t-${t}`} title={descricao(d, t, nome?.(d))}>
            <span className="cal-celula-sem">{DIAS_SEMANA[diaDaSemana(d)].slice(0, 3)}</span>
            <span className="cal-celula-num">{Number(d.slice(8))}</span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Um período em calendário, semana a semana (de segunda a domingo). Os dias antes e depois do
 * período ficam esbatidos; o primeiro dia de cada mês leva o nome do mês.
 */
export function Semanas({ inicio, fim, tipo, nome }: {
  inicio: string;
  fim: string;
  tipo: (d: string) => TipoDia;
  nome?: (d: string) => string | undefined;
}) {
  const semanas: string[][] = [];
  for (let s = segundaDaSemana(inicio); s <= fim; s = somar(s, 7)) semanas.push(Array.from({ length: 7 }, (_, k) => somar(s, k)));
  return (
    <div className="cal-semanas" aria-hidden="true">
      <div className="cal-semanas-cabeca">
        <span />
        {INICIAIS.map((x, k) => <span key={k}>{x}</span>)}
      </div>
      {semanas.map((s) => {
        // O nome do mês na margem, na semana em que o período começa e nas semanas em que começa um mês
        const novo = s.find((d) => d >= inicio && d <= fim && (d === inicio || d.endsWith("-01")));
        return (
          <div key={s[0]} className="cal-semanas-linha">
            <span className="cal-semanas-mes">{novo ? MESES_CURTOS[Number(novo.slice(5, 7)) - 1].replace(".", "") : ""}</span>
            {s.map((d) => {
              const dentro = d >= inicio && d <= fim;
              const t = tipo(d);
              return (
                <span key={d} className={`cal-celula ${dentro ? `cal-t-${t}` : "cal-fora"}`} title={dentro ? descricao(d, t, nome?.(d)) : undefined}>
                  {dentro && <span className="cal-celula-num">{Number(d.slice(8))}</span>}
                  {dentro && d.endsWith("-01") && d !== inicio && <span className="cal-celula-mes">{MESES_CURTOS[Number(d.slice(5, 7)) - 1].replace(".", "")}</span>}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/** Um mês em miniatura, com os feriados, os fins de semana e o dia de hoje. */
export function MesMini({ ano, mes, tipo, nome, hoje }: {
  ano: number;
  mes: number;
  tipo: (d: string) => TipoDia;
  nome?: (d: string) => string | undefined;
  hoje: string | null;
}) {
  const primeiro = `${ano}-${String(mes).padStart(2, "0")}-01`;
  const vazios = (diaDaSemana(primeiro) + 6) % 7;
  const dias: string[] = [];
  for (let d = primeiro; d.startsWith(primeiro.slice(0, 8)); d = somar(d, 1)) dias.push(d);
  return (
    <div className="cal-mes-grelha" aria-hidden="true">
      {INICIAIS.map((x, k) => <span key={`c${k}`} className="cal-mes-inicial">{x}</span>)}
      {Array.from({ length: vazios }, (_, k) => <span key={`v${k}`} />)}
      {dias.map((d) => {
        const t = tipo(d);
        return (
          <span
            key={d}
            className={`cal-mes-dia cal-t-${t}${hoje && d < hoje ? " cal-passado" : ""}${d === hoje ? " cal-hoje" : ""}`}
            title={t === "util" ? undefined : descricao(d, t, nome?.(d))}
          >
            {Number(d.slice(8))}
          </span>
        );
      })}
    </div>
  );
}

/** O quadrado com o dia e o mês (lista de feriados, próximo feriado). */
export function QuadradoData({ data, grande = false }: { data: string; grande?: boolean }) {
  const [, m, d] = data.split("-").map(Number);
  return (
    <span className={`cal-quadrado${grande ? " cal-quadrado-grande" : ""}`} aria-hidden="true">
      <span className="cal-quadrado-mes">{MESES_CURTOS[m - 1].replace(".", "")}</span>
      <span className="cal-quadrado-dia">{d}</span>
    </span>
  );
}

/** Texto em que as palavras com hífen (segunda-feira) nunca se partem no fim da linha. */
export function SemCorte({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(/(\S+-\S+)/).map((p, k) => (k % 2 ? <span key={k} className="cal-inteira">{p}</span> : p))}
    </>
  );
}

export { MESES };
