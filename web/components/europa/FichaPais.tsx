/**
 * A ficha de cada Estado-membro (sítio oficial da UE), com desenhos em vez de só texto: a população e a
 * superfície ao lado das de Portugal, o território à mesma escala que Portugal, os lugares no Parlamento
 * Europeu num hemiciclo e as presidências do Conselho da UE numa linha do tempo.
 */
import { IconeTema } from "@/components/IconeTema";
import { numero } from "@/lib/formato";
import type { FichaPais as Ficha, NumeroPais } from "@/lib/paises";
import { MAPAS_PAISES, PORTUGAL_CAIXA, PORTUGAL_ESCALA } from "@/lib/mapasPaises";
import type { PaisUE } from "@/lib/paisesUE";
import { TituloSeccao } from "@/components/TituloSeccao";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Os 720 lugares do Parlamento Europeu em 12 filas de meio círculo; os do país, juntos, a meio. */
function hemiciclo(lugares: number): { dele: string; outros: string; raio: number } {
  const TOTAL = 720;
  const FILAS = 12;
  const r0 = 42;
  const r1 = 96;
  const raios = Array.from({ length: FILAS }, (_, i) => r0 + ((r1 - r0) * i) / (FILAS - 1));
  const soma = raios.reduce((a, b) => a + b, 0);
  const porFila = raios.map((r) => Math.round((TOTAL * r) / soma));
  porFila[FILAS - 1] += TOTAL - porFila.reduce((a, b) => a + b, 0);
  const todos: { a: number; x: number; y: number }[] = [];
  raios.forEach((r, i) => {
    const k = porFila[i];
    for (let j = 0; j < k; j++) {
      const a = Math.PI - (Math.PI * j) / (k - 1);
      todos.push({ a, x: 100 + r * Math.cos(a), y: 100 - r * Math.sin(a) });
    }
  });
  todos.sort((p, q) => q.a - p.a);
  const inicio = Math.floor((TOTAL - lugares) / 2);
  const ponto = (p: { x: number; y: number }) => `M${p.x.toFixed(1)} ${p.y.toFixed(1)}h0`;
  return {
    dele: todos.slice(inicio, inicio + lugares).map(ponto).join(""),
    outros: [...todos.slice(0, inicio), ...todos.slice(inicio + lugares)].map(ponto).join(""),
    raio: ((r1 - r0) / (FILAS - 1)) * 0.3,
  };
}

/** "2.º semestre de 2027" -> 2027,5 */
function quando(p: string): number {
  const m = p.match(/(\d)\.º semestre de (\d{4})/);
  return m ? Number(m[2]) + (m[1] === "2" ? 0.5 : 0) : NaN;
}

function Presidencias({ lista, desde }: { lista: string[]; desde: number }) {
  const agora = new Date().getFullYear() + new Date().getMonth() / 12;
  const pontos = lista.map((p) => ({ p, t: quando(p) })).filter((x) => !Number.isNaN(x.t));
  if (!pontos.length) return null;
  const ini = Math.min(desde, ...pontos.map((x) => x.t));
  const fim = Math.max(agora + 1, ...pontos.map((x) => x.t + 0.5));
  const x = (t: number) => ((t - ini) / (fim - ini)) * 100;
  const decadas = [];
  for (let a = Math.ceil(ini / 10) * 10; a <= fim; a += 10) decadas.push(a);
  const futuras = pontos.filter((q) => q.t > agora);
  const passadas = pontos.filter((q) => q.t <= agora);
  return (
    <div className="pp-pres">
      <p className="pp-pres-frase">
        {passadas.length === 0 ? "Ainda sem presidência." : passadas.length === 1 ? <>Uma presidência, no {passadas[0].p}.</> : <><b>{passadas.length}</b> presidências; a última no {passadas[passadas.length - 1].p}.</>}
        {futuras.length > 0 && <> Prevista: {futuras.map((f) => f.p).join(", ")}.</>}
      </p>
      <div className="pp-pres-eixo" aria-hidden="true">
        <span className="pp-pres-linha" />
        <span className="pp-pres-hoje" style={{ left: `${x(agora)}%` }}><small>hoje</small></span>
        {pontos.map((q, k) => (
          <span key={q.p} className={`pp-pres-marca${q.t > agora ? " futura" : ""}`} style={{ left: `${x(q.t + 0.25)}%`, "--k": k } as React.CSSProperties} title={q.p} />
        ))}
        {decadas.map((a) => (
          <span key={a} className="pp-pres-ano" style={{ left: `${x(a)}%` }}>{a}</span>
        ))}
      </div>
      <ol className="sr-only">
        {pontos.map((q) => <li key={q.p}>{q.p}{q.t > agora ? " (prevista)" : ""}</li>)}
      </ol>
    </div>
  );
}

function Escala({ pais }: { pais: PaisUE }) {
  const m = MAPAS_PAISES[pais.codigo];
  if (!m) return null;
  if (pais.codigo === "PT") {
    const [a, b, c, d] = PORTUGAL_CAIXA;
    return (
      <figure className="pp-escala">
        <svg viewBox={`${a - 2} ${b - 2} ${c - a + 4} ${d - b + 4}`} role="img" aria-label="O território de Portugal continental">
          <path className="pp-escala-pais" d={PORTUGAL_ESCALA} />
        </svg>
      </figure>
    );
  }
  const k = m.escala / 1000;
  const [x0, y0, x1, y1] = m.caixa;
  const wc = x1 - x0;
  const hc = y1 - y0;
  const wp = (PORTUGAL_CAIXA[2] - PORTUGAL_CAIXA[0]) * k;
  const hp = (PORTUGAL_CAIXA[3] - PORTUGAL_CAIXA[1]) * k;
  const folga = Math.max(wc, wp) * 0.18 + 8;
  const H = Math.max(hc, hp);
  const W = wc + folga + wp;
  return (
    <figure className="pp-escala">
      <svg viewBox={`-4 -4 ${W + 8} ${H + 8}`} role="img" aria-label={`O território ${pais.de} e o de Portugal continental, à mesma escala`}>
        <g transform={`translate(${-x0} ${H - hc - y0})`}>
          <path className="pp-escala-pais" d={m.pais} />
        </g>
        <g transform={`translate(${wc + folga - PORTUGAL_CAIXA[0] * k} ${H - hp - PORTUGAL_CAIXA[1] * k}) scale(${k})`}>
          <path className="pp-escala-pt" d={PORTUGAL_ESCALA} strokeWidth={1.2 / k} />
        </g>
      </svg>
      <figcaption>
        <span><i className="pp-chave-pais" />{pais.nome}</span>
        <span><i className="pp-chave-pt-escala" />Portugal continental</span>
      </figcaption>
    </figure>
  );
}

/** Como se escreve cada número do Eurostat na ficha. */
const NUMEROS: Record<string, { titulo: string; icone: string; valor: (v: number) => React.ReactNode; texto: (v: NumeroPais) => string }> = {
  idade_mediana: {
    titulo: "Idade mediana", icone: "populacao",
    valor: (v) => <>{numero(v, 1)}<small>anos</small></>,
    texto: (v) => `Metade da população tem mais de ${numero(v.valor, 1)} anos (1 de janeiro de ${v.ano}).`,
  },
  nascimentos: {
    titulo: "Nascimentos", icone: "sexos",
    valor: (v) => <>{numero(v, 0)}<small>bebés</small></>,
    texto: (v) => `Nados-vivos em ${v.ano}.`,
  },
  centenarios: {
    titulo: "Centenários", icone: "saude",
    valor: (v) => <>{numero(v, 0)}<small>pessoas</small></>,
    texto: (v) => `Pessoas com 100 anos ou mais a 1 de janeiro de ${v.ano}.`,
  },
  dormidas_estrangeiros: {
    titulo: "Turistas estrangeiros", icone: "turismo",
    valor: (v) => <>{numero(v / 1e6, 1)}<small>milhões de noites</small></>,
    texto: (v) => `Noites de hóspedes de fora do país em hotéis, alojamento local e parques de campismo, em ${v.ano}.`,
  },
};

export function FichaPais({ pais, ficha, fichaPT, numeros = [] }: { pais: PaisUE; ficha: Ficha; fichaPT: Ficha | null; numeros?: NumeroPais[] }) {
  const ehPT = pais.codigo === "PT";
  const linhas: { icone: string; rotulo: string; valor: React.ReactNode; nota?: React.ReactNode }[] = [];
  if (ficha.capital) linhas.push({ icone: "capital", rotulo: "Capital", valor: ficha.capital });
  if (ficha.linguas) linhas.push({ icone: "lingua", rotulo: /,| e /.test(ficha.linguas) ? "Línguas oficiais da UE" : "Língua oficial da UE", valor: maiuscula(ficha.linguas) });
  if (ficha.moeda) linhas.push({ icone: "moeda", rotulo: "Moeda", valor: ficha.moeda, nota: ficha.euro_texto });
  linhas.push({ icone: "zona-euro", rotulo: "Área do euro", valor: ficha.euro ? <>Desde {ficha.euro}</> : "Não" });
  linhas.push({ icone: "schengen", rotulo: "Espaço Schengen", valor: ficha.schengen ? <>Desde {ficha.schengen}</> : ficha.schengen_texto ?? "—" });
  if (ficha.sistema) linhas.push({ icone: "sistema", rotulo: "Sistema político", valor: maiuscula(ficha.sistema) });

  const pop = ficha.populacao;
  const popPT = fichaPT?.populacao ?? null;
  const maxPop = Math.max(pop ?? 0, popPT ?? 0, 1);
  const sup = ficha.superficie;
  const supPT = fichaPT?.superficie ?? null;
  const maxSup = Math.max(sup ?? 0, supPT ?? 0, 1);
  const hemi = ficha.deputados_pe ? hemiciclo(ficha.deputados_pe) : null;
  const adesao = Number(ficha.adesao?.match(/\d{4}/)?.[0] ?? 1958);

  return (
    <section className="pp-ficha" aria-labelledby="pp-ficha-titulo">
      <TituloSeccao id="pp-ficha-titulo">Em números</TituloSeccao>
      <dl className="pp-ficha-linhas">
        {linhas.map((l) => (
          <div key={l.rotulo}>
            <IconeTema tema={l.icone} tamanho={26} classe="pp-ficha-icone" />
            <dt>{l.rotulo}</dt>
            <dd>{l.valor}{l.nota && <small>{l.nota}</small>}</dd>
          </div>
        ))}
      </dl>

      {ficha.sistema_texto && (
        <div className="pp-governo">
          <h3><IconeTema tema="sistema" tamanho={22} classe="sub-icone" />Sistema político e representação</h3>
          <p>{ficha.sistema_texto}</p>
          {(ficha.comissario || ficha.cese) && (
            <ul className="pp-governo-ue">
              {ficha.comissario && (
                <li><b>Comissão Europeia</b><span>{ficha.comissario}{ficha.comissario_pasta ? `, ${ficha.comissario_pasta}` : ""}.</span></li>
              )}
              {ficha.cese && (
                <li><b>Comités consultivos da UE</b><span>{ficha.cese} {ficha.cese === 1 ? "membro" : "membros"} no Comité Económico e Social Europeu{ficha.comite_regioes ? ` e ${ficha.comite_regioes} no Comité das Regiões Europeu` : ""}.</span></li>
              )}
            </ul>
          )}
        </div>
      )}

      <div className="pp-cartoes">
        {pop && (
          <div className="pp-cartao">
            <h3><IconeTema tema="populacao" tamanho={22} classe="sub-icone" />População</h3>
            <p className="pp-cartao-valor">{n(pop)}<small>pessoas{ficha.ano_dados ? `, 1 de janeiro de ${ficha.ano_dados}` : ""}</small></p>
            {!ehPT && popPT && (
              <div className="pp-barras" aria-hidden="true">
                <span className="pp-barra-linha"><i className="pp-barra pais" style={{ width: `${(pop / maxPop) * 100}%` }} /><b>{pais.nome}</b></span>
                <span className="pp-barra-linha"><i className="pp-barra pt" style={{ width: `${(popPT / maxPop) * 100}%` }} /><b>Portugal</b> {n(popPT)}</span>
              </div>
            )}
          </div>
        )}
        {sup && (
          <div className="pp-cartao">
            <h3><IconeTema tema="superficie" tamanho={22} classe="sub-icone" />Superfície</h3>
            <p className="pp-cartao-valor">{n(sup)}{" "}km²</p>
            {ehPT ? (
              <>
                <Escala pais={pais} />
                <p className="pp-cartao-nota">Portugal continental; os Açores e a Madeira estão no mapa acima.</p>
              </>
            ) : supPT ? (
              <>
                <Escala pais={pais} />
                <p className="pp-cartao-nota">Portugal: {n(supPT)}{" "}km², com os Açores e a Madeira.</p>
              </>
            ) : (
              !ehPT && (
                <div className="pp-barras" aria-hidden="true">
                  <span className="pp-barra-linha"><i className="pp-barra pais" style={{ width: `${((sup ?? 0) / maxSup) * 100}%` }} /><b>{pais.nome}</b></span>
                </div>
              )
            )}
          </div>
        )}
        {hemi && ficha.deputados_pe && (
          <div className="pp-cartao">
            <h3><IconeTema tema="parlamento" tamanho={22} classe="sub-icone" />Parlamento Europeu</h3>
            <p className="pp-cartao-valor">{ficha.deputados_pe}<small>dos 720 deputados</small></p>
            <svg className="pp-hemiciclo" viewBox="0 0 200 104" role="img" aria-label={`${ficha.deputados_pe} dos 720 lugares do Parlamento Europeu`}>
              <path className="pp-hemi-outros" d={hemi.outros} strokeWidth={hemi.raio * 2} />
              <path className="pp-hemi-pais" d={hemi.dele} strokeWidth={hemi.raio * 2} />
            </svg>
          </div>
        )}
      </div>

      {numeros.length > 0 && (
        <>
        <div className="pp-numeros">
          {numeros.filter((x) => NUMEROS[x.chave]).map((x) => {
            const f = NUMEROS[x.chave];
            return (
              <div key={x.chave} className="pp-numero">
                <h3><IconeTema tema={f.icone} tamanho={20} classe="sub-icone" />{f.titulo}</h3>
                <p className="pp-cartao-valor">{f.valor(x.valor)}</p>
                <p className="pp-cartao-nota">{f.texto(x)}</p>
                <p className="pp-numero-lugar">
                  <span>{x.lugar}.º</span> de {x.de} na UE
                  {!ehPT && x.pt !== null && <> · Portugal: {x.chave === "dormidas_estrangeiros" ? `${numero(x.pt / 1e6, 1)} milhões` : x.chave === "idade_mediana" ? `${numero(x.pt, 1)} anos` : numero(x.pt, 0)}</>}
                </p>
              </div>
            );
          })}
        </div>
        <p className="pp-numeros-fonte">
          Fonte: Eurostat ({numeros.filter((x) => NUMEROS[x.chave]).map((x, k) => (
            <span key={x.chave}>{k > 0 && ", "}<a href={x.url} rel="noopener">{NUMEROS[x.chave].titulo.toLowerCase()}</a></span>
          ))}). Lugar: do valor mais alto (1.º) para o mais baixo.
        </p>
        </>
      )}

      {ficha.presidencias.length > 0 && (
        <div className="pp-cartao pp-cartao-largo">
          <h3><IconeTema tema="calendario" tamanho={22} classe="sub-icone" />Presidências do Conselho da UE</h3>
          <Presidencias lista={ficha.presidencias} desde={adesao} />
        </div>
      )}
    </section>
  );
}
