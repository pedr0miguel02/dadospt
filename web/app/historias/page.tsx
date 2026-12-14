import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { historias, type PontoH } from "@/lib/historias";

import "../parlamento/parlamento.css";
import "./historias.css";

import { cartaoHistorias } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Histórias com dados",
  description: "Histórias sobre Portugal contadas com os dados oficiais: a crise da dívida, o envelhecimento, a eletricidade renovável e o turismo.",
  alternates: { canonical: "/historias" },
};

/** Uma linha pequena com a série do primeiro passo de cada história. */
function Miniatura({ pontos }: { pontos: PontoH[] }) {
  const xs = pontos.map((p) => p.x), vs = pontos.map((p) => p.v);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), v0 = Math.min(...vs), v1 = Math.max(...vs);
  const d = pontos.map((p, i) => `${i ? "L" : "M"}${(((p.x - x0) / (x1 - x0 || 1)) * 236 + 2).toFixed(1)},${(78 - ((p.v - v0) / (v1 - v0 || 1)) * 72).toFixed(1)}`).join("");
  return (
    <svg className="hi-mini" viewBox="0 0 240 82" preserveAspectRatio="none" aria-hidden="true">
      <path className="hi-mini-area" d={`${d}L238,82L2,82Z`} />
      <path className="hi-mini-linha" d={d} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function Historias() {
  const lista = historias();
  const cartao = cartaoHistorias(lista);
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-historias">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="historias" tamanho={56} classe="tema-icone" />
          <h1>Histórias com dados</h1>
          <p className="tema-resumo">
            Temas de Portugal contados passo a passo com os dados oficiais do site: lê-se a descer e o gráfico muda a cada passo. Os
            números atualizam-se sozinhos quando as fontes publicam valores novos.
          </p>
        </header>
        <ul className="hi-indice">
          {lista.map((h) => (
            <li key={h.slug}>
              <Link href={`/historias/${h.slug}`} className="hi-indice-cartao">
                <Miniatura pontos={h.miniatura} />
                <span className="hi-indice-texto">
                  <strong>{h.titulo}</strong>
                  <span>{h.subtitulo}</span>
                  <small>{h.passos.length} passos</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Pagina>
  );
}
