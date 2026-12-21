/** O preço contratado (círculo aberto) e o que se acabou por pagar (círculo cheio), contrato a contrato. Desenhado no servidor. */
import { euros, percentagem } from "@/lib/euros";
import { urlBase, type Acima } from "@/lib/lupaTipos";

export function Halteres({ contratos }: { contratos: Acima[] }) {
  const max = Math.max(...contratos.map((c) => c.efetivo));
  return (
    <ol className="ha">
      {contratos.map((c) => (
        <li key={c.id}>
          <div className="ha-texto"><a href={urlBase(c.id)} rel="noopener">{c.objeto}</a><small>{c.entidade.nome}{c.empresa && <> e {c.empresa.nome}</>}{c.causa && <>{(c.empresa ?? c.entidade).nome.endsWith(".") ? "" : "."} Razão registada: «{c.causa}»</>}</small></div>
          <div className="ha-pista" aria-hidden="true"><i className="ha-fio" style={{ left: `${(c.contratado / max) * 100}%`, width: `${((c.efetivo - c.contratado) / max) * 100}%` }} /><i className="ha-antes" style={{ left: `${(c.contratado / max) * 100}%` }} /><i className="ha-depois" style={{ left: `${(c.efetivo / max) * 100}%` }} /></div>
          <div className="ha-valor"><b>+{percentagem((c.efetivo / c.contratado - 1) * 100)}</b><small>de {euros(c.contratado)} para {euros(c.efetivo)}</small></div>
        </li>
      ))}
    </ol>
  );
}
