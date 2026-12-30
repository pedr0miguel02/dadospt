/** Os números de cada rede, com a ligação para onde foram publicados. */
import { BandeiraPais } from "@/components/BandeiraPais";
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { escrito, PAISES_METRO, type Rede } from "@/lib/metros";

export function Quadro({ redes }: { redes: Rede[] }) {
  const ordem = redes.toSorted((a, b) => PAISES_METRO[a.pais].localeCompare(PAISES_METRO[b.pais], "pt") || a.cidade.localeCompare(b.cidade, "pt"));
  return (
    <section className="me-quadro" aria-labelledby="fontes-redes">
      <TituloSeccao id="fontes-redes">Números e fontes de cada rede</TituloSeccao>
      <div className="me-rolo" tabIndex={0} role="region" aria-label="Quadro com os números de cada rede">
        <table>
          <thead><tr><th scope="col">Rede</th><th scope="col">País</th><th scope="col">Abertura</th><th scope="col">Linhas</th><th scope="col">Extensão</th><th scope="col">Estações</th><th scope="col">Passageiros</th><th scope="col">Fontes</th></tr></thead>
          <tbody>{ordem.map((r) => (
            <tr key={r.id} data-pt={r.pais === "PT" ? "" : undefined}>
              <th scope="row"><BandeiraPais pais={r.pais} largura={20} redonda /><span>{r.cidade}{r.nota && <Info sobre={`a rede de ${r.cidade}`}>{r.nota}</Info>}<small lang={r.pais.toLowerCase()}>{r.nome}</small></span></th>
              <td>{PAISES_METRO[r.pais]}</td><td>{r.abriu}</td><td>{r.linhas}</td><td>{escrito(r, "km")}</td><td>{escrito(r, "estacoes")}{r.contagem === "l" && "*"}</td>
              <td>{escrito(r, "passageiros")}{r.ano && <small>{r.ano}</small>}</td>
              <td>{r.fontes.map(([nome, url], i) => <span key={url}>{i > 0 && ", "}<a href={url}>{nome}</a></span>)}</td>
            </tr>))}</tbody>
        </table>
      </div>
      <p className="org-fonte">* Uma estação de correspondência conta uma vez por cada linha. O traço indica que o número não está publicado pela empresa ou pela cidade. Consulta: dezembro de 2026.</p>
    </section>
  );
}
