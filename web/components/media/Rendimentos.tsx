import { curto, type EmpresaMin, euros } from "@/lib/comunicacaoSocial";

/** As contas declaradas por uma empresa: uma barra por ano e o último por palavras. */
export function Rendimentos({ e, titulo = "Rendimentos da empresa" }: { e?: EmpresaMin; titulo?: string }) {
  const l = Object.entries(e?.c ?? {}).filter((x): x is [string, [number, number, number, number]] => x[1][0] !== "c").sort(([a], [b]) => a.localeCompare(b)), max = Math.max(1, ...l.map(([, c]) => c[0])), u = l.at(-1);
  if (!u) return null;
  return (
    <>
      <h4>{titulo}</h4>
      <ol>{l.map(([a, c]) => <li key={a} data-dica={`${a}\nRendimentos: ${euros(c[0])}\nResultado líquido: ${euros(c[1])}`}><i style={{ height: `${Math.max(2, (c[0] / max) * 100)}%` }} /><span>{a.slice(2)}</span></li>)}</ol>
      <p>Em {u[0]}: <b>{curto(u[1][0])}</b> de rendimentos e {u[1][1] === 0 ? "resultado nulo" : <>{u[1][1] < 0 ? "prejuízo" : "lucro"} de <b>{curto(Math.abs(u[1][1]))}</b></>}.{e?.m === 0 && " A comunicação social não é a atividade principal desta empresa."}</p>
    </>
  );
}
