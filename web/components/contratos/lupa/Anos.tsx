"use client";

/** Os contratos de uma entidade ou de uma empresa em cada ano, desde o primeiro em que aparece no BASE (2012 ou depois). */
import { useState } from "react";

import { ComoLer } from "@/components/Info";
import { euros } from "@/lib/euros";
import type { AnoFicha } from "@/lib/lupaTipos";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });

export function Anos({ anos, empresa, ate }: { anos: AnoFicha[]; empresa: boolean; ate: string | null }) {
  const [k, setK] = useState(anos.length - 1);
  if (anos.length < 4) return null;
  const maior = Math.max(...anos.map((a) => a[2]), 1), a = anos[k], topo = anos.reduce((x, y) => (y[2] > x[2] ? y : x));
  return (
    <section className="gv" aria-label="Contratos por ano">
      <div className="sn-cabeca">
        <h4>Contratos por ano<ComoLer>Cada barra é um ano e a altura é o valor dos contratos assinados. Passe o rato ou toque numa barra para ver o valor e o número.</ComoLer></h4>
        <p aria-live="polite"><b>{a[0]}</b>{k === anos.length - 1 && ate && <> (publicados até {ate})</>}: {a[1] ? <>{euros(a[2])} em {n(a[1])} {a[1] === 1 ? "contrato" : "contratos"}</> : "sem contratos"}.{k === anos.length - 1 && topo[0] !== a[0] && <> O ano com mais valor foi {topo[0]}, com {euros(topo[2])}.</>}</p>
      </div>
      <div className="gv-campo">
        <div className="gv-barras gv-baixas" role="group" aria-label="Escolher o ano">
          {anos.map(([ano, c, v], i) => (
            <button key={ano} type="button" aria-pressed={i === k} aria-label={`${ano}: ${euros(v)}, ${n(c)} contratos`} onClick={() => setK(i)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setK(i); }}>
              <span style={{ height: `${v ? Math.max((v / maior) * 100, 1.5) : 0}%`, "--i": i } as React.CSSProperties}><i style={{ height: i === k ? "100%" : "0%" }} /></span>
            </button>
          ))}
        </div>
        <div className="gv-anos" aria-hidden="true">{anos.map(([ano], i) => <span key={ano} className={i === k ? "este" : undefined}>{String(ano).slice(2)}</span>)}</div>
      </div>
      <p className="gv-nota">{empresa ? "São considerados os contratos em que foi a única empresa vencedora." : "São considerados todos os contratos registados no BASE com o NIF da entidade."} Os registos anteriores a 2012 não estão incluídos.</p>
    </section>
  );
}
