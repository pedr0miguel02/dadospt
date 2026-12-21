/**
 * Vários ajustes diretos em 30 dias, da mesma entidade à mesma empresa e para o mesmo tipo de compra: cada linha é um caso,
 * cada círculo um contrato no dia em que foi assinado, com a área proporcional ao preço. Desenhado no servidor.
 */
import { euros } from "@/lib/euros";
import { urlBase, type Seguido } from "@/lib/lupaTipos";
import { dataCurta } from "@/lib/periodos";

const data = (d: string) => new Date(`${d}T12:00:00Z`);

export function Seguidos({ casos }: { casos: Seguido[] }) {
  const max = Math.max(...casos.flatMap((c) => c.contratos.map((x) => x[1])));
  return (
    <ol className="sg">
      {casos.map((c) => {
        const d0 = data(c.contratos[0][0]).getTime();
        return (
          <li key={c.contratos[0][2]}>
            <div className="sg-quem"><b>{c.entidade.nome}</b><span>{c.empresa.nome}</span><small>{c.contratos[0][3]}</small></div>
            <div className="sg-pista">
              <span className="sg-fio" aria-hidden="true" />
              {c.contratos.map(([dia, v, id, objeto], k) => {
                const x = ((data(dia).getTime() - d0) / 86400000 / 30) * 100;
                const r = 9 + Math.sqrt(v / max) * 26;
                // Dois contratos no mesmo dia ficam um por cima do outro, desencontrados
                const iguais = c.contratos.slice(0, k).filter((y) => Math.abs(data(y[0]).getTime() - data(dia).getTime()) < 2 * 86400000).length;
                return <a key={id} href={urlBase(id)} rel="noopener" className="sg-bola" style={{ left: `${x}%`, width: r, height: r, translate: `calc(-50% + ${iguais * 7}px) calc(-50% + ${(iguais % 2 ? -1 : 1) * Math.ceil(iguais / 2) * 9}px)` }} title={`${dataCurta(dia)}: ${euros(v)}. ${objeto}`}><span className="sr-only">{`${objeto}, ${euros(v)}, ${dataCurta(dia)}`}</span></a>;
              })}
            </div>
            <div className="sg-soma"><b>{euros(c.valor)}</b><small>{c.contratos.length} contratos desde {dataCurta(c.contratos[0][0])}; limite {euros(c.limite)}</small></div>
          </li>
        );
      })}
    </ol>
  );
}
