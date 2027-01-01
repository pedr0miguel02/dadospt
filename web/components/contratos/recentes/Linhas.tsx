/** Uma lista de contratos: o que se comprou, quem comprou a quem, quanto, como e onde. Cada um liga ao registo no BASE. */
import { euros } from "@/lib/euros";
import { GRUPOS, urlBase } from "@/lib/lupaTipos";
import type { ContratoRecente, NomeRecente } from "@/lib/recentesTipos";

const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "2-digit", month: "2-digit" });
const DIA_ANO = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
const dia = (d: string, ano = false) => (ano ? DIA_ANO : DIA).format(new Date(`${d}T12:00:00Z`));
/** Os contratos das câmaras ligam à lista completa, na página do município; as outras entidades, à análise. */
const ligacao = (e: NomeRecente, concelhos: Record<string, { slug: string }>) => (e[3] && concelhos[e[3]] ? `/concelhos/${concelhos[e[3]].slug}#contratos-da-camara` : e[2] & 1 ? `/contratos/entidades?nif=${e[0]}` : null);
const valor = (v: number) => (v === 0 ? "sem preço" : v < 100_000 ? `${v.toLocaleString("pt-PT", { useGrouping: "always" })} €` : euros(v));

export function Linhas({ contratos, nomes, concelhos, esconder, semEntidade, anoAtual }: {
  contratos: ContratoRecente[]; nomes: NomeRecente[]; concelhos: Record<string, { nome: string; slug: string }>;
  /** O concelho escolhido, que não vale a pena repetir em cada linha. */
  esconder?: string;
  /** Na lista de uma só entidade, o nome dela não se repete. */
  semEntidade?: boolean;
  /** O ano que não é preciso escrever nas datas. Sem ele, nenhuma data tem ano. */
  anoAtual?: string;
}) {
  const comAno = (d: string) => dia(d, !!anoAtual && d.slice(0, 4) !== anoAtual);
  return (
    <ol className="crc-lista">
      {contratos.map((c, i) => {
        const [id, pub, cel, e, m, v, g, objeto, onde] = c;
        const grupo = GRUPOS.find((x) => x.chave === g) ?? GRUPOS[4];
        const [ent, emp] = [nomes[e], m >= 0 ? nomes[m] : null];
        const sitios = onde.filter((x) => x !== esconder);
        return (
          <li key={id} data-sem-imagem={i > 5 ? "" : undefined}>
            <time dateTime={pub}>{comAno(pub)}</time>
            <div className="crc-texto">
              <a className="crc-objeto" href={urlBase(id)} rel="noopener">{objeto || "Sem descrição"}</a>
              <p className="crc-quem">
                {!semEntidade && (ligacao(ent, concelhos) ? <a href={ligacao(ent, concelhos)!}>{ent[1]}</a> : ent[1])}
                <span className="crc-para">
                  {!semEntidade && <svg viewBox="0 0 16 10" width="16" height="10" role="img" aria-label="contratou"><path d="M0 5h13M9.5 1.5 13 5l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                  <span>{emp ? (emp[2] & 2 ? <a href={`/contratos/entidades?nif=${emp[0]}&empresa=1`}>{emp[1]}</a> : emp[1]) : m === -1 ? "Pessoa singular" : m === -3 ? "Fornecedor de outro país, sem NIF português" : "Várias empresas"}</span>
                </span>
              </p>
              <p className="crc-notas">
                <span><i className={`gc-ponto gc-${grupo.cor}`} />{grupo.nome}</span>
                {esconder && !semEntidade && !onde.includes(esconder) && !sitios.length && <span>da câmara, sem concelho de execução indicado</span>}
                {sitios.length > 0 && <span>{sitios.length > 3 ? `${sitios.length} concelhos` : sitios.map((x, i) => <span key={x}><a href={`/concelhos/${concelhos[x]?.slug}`}>{concelhos[x]?.nome}</a>{i < sitios.length - 1 && ","}</span>)}</span>}
                {cel && cel !== pub && <span>assinado a {dia(cel, cel.slice(0, 4) !== (anoAtual ?? pub.slice(0, 4)))}</span>}
              </p>
            </div>
            <b className="crc-valor">{valor(v)}</b>
          </li>
        );
      })}
    </ol>
  );
}
