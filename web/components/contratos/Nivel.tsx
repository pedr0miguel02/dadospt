/**
 * Que contratos mostra cada página: os de todo o país, só os das câmaras municipais ou os de uma entidade ou empresa de cada vez. São três
 * níveis com páginas próprias. `NiveisContratos` fica no topo de todas as páginas dos contratos, com o nível em que se está; `Ambito` repete-o
 * em cada secção, para se saber sempre de quem são os números que se estão a ver.
 */
import Link from "@/components/Ligacao";

import "./nivel.css";

export type Nivel = "pais" | "camaras" | "uma";
/** Nas páginas dos concelhos há ainda os contratos de todas as entidades com execução no concelho. */
type Lugar = Nivel | "concelho";
const NIVEIS: { id: Nivel; nome: string; href: string }[] = [
  { id: "pais", nome: "Todo o país", href: "/contratos" },
  { id: "camaras", nome: "Só as câmaras", href: "/contratos/camaras" },
  { id: "uma", nome: "Uma entidade ou empresa", href: "/contratos/entidades" },
];
const OMISSAO: Record<Lugar, string> = { pais: "Todo o país, todas as entidades públicas", camaras: "Só as 308 câmaras municipais", uma: "Uma entidade ou empresa de cada vez", concelho: "Todas as entidades públicas, só neste concelho" };
const PORTUGAL = "M8.7 2.7L9.4 2.1L10.9 1.6L11.0 2.9L11.8 2.7L14.3 2.6L16.0 2.4L17.3 3.9L15.7 5.4L15.0 6.1L15.4 6.8L15.2 9.2L14.7 9.5L15.2 10.2L14.8 11.5L13.0 11.6L13.8 12.4L14.8 14.0L14.6 14.8L13.7 16.4L14.4 17.5L14.9 17.4L14.6 18.2L13.3 19.2L13.1 20.0L13.5 21.5L11.8 22.3L10.9 21.9L9.4 21.7L8.4 22.1L8.9 20.4L8.9 18.4L8.8 16.6L7.6 16.5L7.5 15.5L6.7 15.3L7.0 14.0L7.1 12.8L8.1 11.8L8.7 9.4L9.2 7.4L9.4 5.8L9.0 4.2Z";

/** O sinal de cada nível: o país, uma câmara com a bandeira, um só edifício e um lugar no mapa. */
export function SinalNivel({ nivel }: { nivel: Lugar }) {
  return (
    <svg className="nvc-sinal" data-nivel={nivel} viewBox="0 0 24 24" aria-hidden="true">
      {nivel === "pais" ? <path d={PORTUGAL} /> : nivel === "concelho" ? <path fillRule="evenodd" d="M12 1.8a8 8 0 0 1 8 8c0 5.400-8 12.400-8 12.400S4 15.200 4 9.800a8 8 0 0 1 8-8Zm0 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" /> : nivel === "camaras"
        ? <><path d="M12 1.5v5M12 1.9h4.4l-1.2 1.5 1.2 1.5H12" className="nvc-traco" /><path d="M12 5.8 2.6 11v1.8h18.8V11ZM4.4 14.2h2.7v5H4.4Zm6.2 0h2.8v5h-2.8Zm6.3 0h2.7v5h-2.7ZM2.6 20.4h18.8v2.1H2.6Z" /></>
        : <path fillRule="evenodd" d="M5.6 2.5h12.8a1 1 0 0 1 1 1v19h-5v-4.6H9.6v4.6h-5v-19a1 1 0 0 1 1-1ZM8 5.8v2.6h2.6V5.8Zm5.4 0v2.6H16V5.8ZM8 11v2.6h2.6V11Zm5.4 0v2.6H16V11Z" />}
    </svg>
  );
}

export function NiveisContratos({ ativo, children }: { ativo: Nivel; children: React.ReactNode }) {
  return (
    <div className="nvc" data-nivel={ativo}>
      <nav aria-label="De quem são os contratos">
        {NIVEIS.map((x) => <Link key={x.id} href={x.href} data-nivel={x.id} aria-current={x.id === ativo ? "true" : undefined}><SinalNivel nivel={x.id} /><span>{x.nome}</span></Link>)}
      </nav>
      <p>{children}</p>
    </div>
  );
}

/** A linha por baixo do título de uma secção. Sem texto, diz o que o nível tem sempre. */
export function Ambito({ nivel, children }: { nivel: Lugar; children?: React.ReactNode }) {
  return <p className="nvc-ambito" data-nivel={nivel}><SinalNivel nivel={nivel} /><span>{children ?? OMISSAO[nivel]}</span></p>;
}
