/**
 * Três lugares de cada país (monumentos e paisagens) em postais: fotografias do Wikimedia Commons com licença
 * livre, em papel, inclinadas umas sobre as outras, com o selo da bandeira e um carimbo com o nome do sítio.
 * Ao passar o rato (ou ao tocar), o postal endireita-se e vem para a frente. Por baixo, o autor e a licença de
 * cada fotografia. Dados em lib/fotosPaises.ts (scripts/fotos-paises.py).
 */
import { ficheiroBandeira, larguraBandeira } from "@/lib/bandeiras";
import { FOTOS_PAISES } from "@/lib/fotosPaises";
import type { PaisUE } from "@/lib/paisesUE";

/** O carimbo dos correios: dois círculos, o nome do sítio à volta e as ondas ao lado. */
function Carimbo({ texto, id }: { texto: string; id: string }) {
  return (
    <svg className="lug-carimbo" viewBox="0 0 120 64" aria-hidden="true">
      <defs>
        <path id={id} d="M32 32m-22 0a22 22 0 1 1 44 0a22 22 0 1 1 -44 0" />
      </defs>
      <circle cx="32" cy="32" r="29" />
      <circle cx="32" cy="32" r="16" />
      <text><textPath href={`#${id}`} startOffset="2%">{texto}</textPath></text>
      <path d="M64 22q7 -5 14 0t14 0t14 0t12 0M64 32q7 -5 14 0t14 0t14 0t12 0M64 42q7 -5 14 0t14 0t14 0t12 0" />
    </svg>
  );
}

export function LugaresPais({ pais }: { pais: PaisUE }) {
  const fotos = FOTOS_PAISES[pais.codigo] ?? [];
  if (fotos.length === 0) return null;
  const bandeira = ficheiroBandeira(pais.codigo);
  return (
    <section className="lug" aria-labelledby="lug-titulo">
      <h2 id="lug-titulo" className="titulo-seccao">Postais {pais.de}</h2>
      <ul className="lug-postais" data-n={fotos.length}>
        {fotos.map((f, k) => (
          <li key={f.ficheiro} className="lug-postal" tabIndex={0} style={{ "--k": k } as React.CSSProperties}>
            <figure>
              <div className="lug-imagem">
                <img src={`/europa/fotos/${f.ficheiro}`} width={f.largura} height={f.altura} alt={`${f.nome}, ${f.onde}`} loading="lazy" decoding="async" />
                {bandeira && (
                  <span className="lug-selo" aria-hidden="true">
                    <img src={bandeira} width={larguraBandeira(pais.codigo, 30)} height={30} alt="" loading="lazy" />
                  </span>
                )}
                <Carimbo texto={`${f.onde} · ${pais.nome} ·`.toUpperCase()} id={`carimbo-${f.ficheiro.replace(/\W/g, "")}`} />
              </div>
              <figcaption>
                <strong>{f.nome}</strong>
                <span>{f.onde}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <p className="lug-creditos">
        Fotografias do Wikimedia Commons:{" "}
        {fotos.map((f, k) => (
          <span key={f.ficheiro}>
            {k > 0 && "; "}
            <a href={f.pagina} rel="noopener">{f.nome}</a>, {f.autor ? `de ${f.autor}` : "autor na página da fotografia"} (
            {f.urlLicenca ? <a href={f.urlLicenca} rel="noopener license">{f.licenca}</a> : f.licenca})
          </span>
        ))}
        . Reduzidas para o site.
      </p>
    </section>
  );
}
