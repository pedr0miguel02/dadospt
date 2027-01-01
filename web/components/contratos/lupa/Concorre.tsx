"use client";

/** Com quem uma empresa concorre mais vezes, e quem ganha: cada ponto é um concurso ou uma consulta prévia em que estiveram as duas. */
import { ComoLer } from "@/components/Info";
import type { Concorrente } from "@/lib/lupaTipos";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });

export function Concorre({ lista, desde, onAbrir }: { lista: Concorrente[]; desde: string; onAbrir: (t: "e" | "m", k: string) => void }) {
  if (!lista.length) return null;
  const maior = lista[0][2];
  return (
    <section className="gv" aria-label="Com quem concorre">
      <div className="sn-cabeca">
        <h4>Com quem concorre<ComoLer>Cada linha é outra empresa. O comprimento é o número de vezes que as duas concorreram ao mesmo procedimento. A parte azul são as vezes em que ganhou esta empresa, a laranja as vezes em que ganhou a outra e a cinzenta as restantes.</ComoLer></h4>
        <p>As empresas que mais vezes estiveram ao lado desta nos concursos públicos e nas consultas prévias desde {desde}.</p>
      </div>
      <ol className="cq">
        {lista.map(([nif, nome, q, a, b], i) => {
          // Num concurso com lotes podem ganhar as duas: a parte comum conta para as duas e a barra nunca passa do total
          const ambas = Math.max(a + b - q, 0), resto = Math.max(q - a - b, 0);
          return (
            <li key={nif ?? nome}>
              <span>{nif ? <button type="button" onClick={() => onAbrir("m", nif)}>{nome}</button> : nome}</span>
              <span className="cq-barra" aria-hidden="true" style={{ width: `${Math.max((q / maior) * 100, 4)}%`, "--i": i } as React.CSSProperties}><i className="cq-esta" style={{ flexGrow: a - ambas / 2 }} /><i className="cq-outra" style={{ flexGrow: b - ambas / 2 }} /><i className="cq-resto" style={{ flexGrow: resto }} /></span>
              <small><b>{n(q)}</b> {q === 1 ? "vez" : "vezes"}: esta ganhou {n(a)}, a outra {n(b)}</small>
            </li>
          );
        })}
      </ol>
      <ul className="cq-legenda" aria-hidden="true"><li><i className="cq-esta" />Ganhou esta empresa</li><li><i className="cq-outra" />Ganhou a outra</li><li><i className="cq-resto" />Ganhou uma terceira</li></ul>
    </section>
  );
}
