"use client";

/**
 * As riscas do calor: uma risca por ano desde 1980, do azul (pouco calor) ao vermelho (muito calor), e por baixo cada mês de
 * cada ano. Mede-se em graus-dia, que somam quanto e durante quanto tempo a temperatura passou de um limiar. A escala é a da
 * própria região: as nove cores dividem os seus anos do menos ao mais quente.
 */
import { useMemo, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import type { RegiaoClima } from "@/lib/clima";

import "@/components/graficos/graficos.css";
import "./clima.css";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: v < 10 ? 1 : 0 });

export function RiscasCalor({ anos, regioes, inicial }: { anos: string[]; regioes: RegiaoClima[]; inicial?: string }) {
  const [codigo, setCodigo] = useState(inicial ?? regioes[0].codigo);
  const [medida, setMedida] = useState<"calor" | "frio">("calor");
  const [foco, setFoco] = useState<{ i: number; m: number | null }>({ i: anos.length - 1, m: null });
  const r = regioes.find((x) => x.codigo === codigo) ?? regioes[0];
  const serie = r[medida];
  const { ano, lugar, classeAno, classeMes } = useMemo(() => {
    const ano = anos.map((_, i) => { const m = serie.slice(i * 12, i * 12 + 12); return m.some((v) => v === null) ? null : m.reduce<number>((t, v) => t + (v ?? 0), 0); });
    const validos = ano.filter((v): v is number => v !== null).sort((a, b) => a - b);
    const meses = serie.filter((v): v is number => v !== null && v > 0).sort((a, b) => a - b);
    // No calor, mais graus-dia é mais vermelho; no frio, mais graus-dia é mais azul
    const cor = (q: number) => { const c = Math.min(8, Math.floor(q * 9)); return medida === "calor" ? c : 8 - c; };
    return {
      ano,
      lugar: (v: number) => validos.length - validos.filter((x) => x <= v).length + 1,
      classeAno: (v: number | null) => (v === null ? "x" : cor(validos.filter((x) => x < v).length / validos.length)),
      classeMes: (v: number | null) => (v === null ? "x" : v === 0 ? "z" : Math.min(4, Math.floor((meses.filter((x) => x < v).length / meses.length) * 5))),
    };
  }, [serie, anos, medida]);
  const v = foco.m === null ? ano[foco.i] : serie[foco.i * 12 + foco.m];
  const l = foco.m === null && v !== null ? lugar(v) : null;
  const total = ano.filter((x) => x !== null).length;
  return (
    <div className={`rc rc-${medida}`}>
      <div className="rc-topo">
        {regioes.length > 1 && <ListaPendente rotulo="Região" valor={codigo} procurar onMudar={setCodigo} opcoes={regioes.map((x) => ({ valor: x.codigo, rotulo: x.nome }))} />}
        <Seletor legenda="Ver" valor={medida} opcoes={[{ valor: "calor", rotulo: "Calor" }, { valor: "frio", rotulo: "Frio" }]} onMudar={(x) => setMedida(x as "calor" | "frio")} />
      </div>
      <p className="mc-quadro" aria-live="polite">
        <b>{foco.m === null ? anos[foco.i] : `${MESES[foco.m]} de ${anos[foco.i]}`.replace(/^./, (c) => c.toUpperCase())}</b>
        <span>{v === null ? "sem valor" : `${n(v)} graus-dia de ${medida}`}{l !== null && `, ${l === 1 ? `o ano com mais ${medida}` : l === total ? `o ano com menos ${medida}` : `o ${l}.º com mais ${medida}`} dos ${total}`}</span>
      </p>
      <div className="rc-riscas" role="img" aria-label={`Graus-dia de ${medida} por ano, de ${anos[0]} a ${anos[anos.length - 1]}, ${r.nome}`} onPointerLeave={() => setFoco({ i: anos.length - 1, m: null })}>
        {ano.map((x, i) => <span key={anos[i]} className={`rc-r${classeAno(x)}${i === foco.i ? " ativa" : ""}`} onPointerEnter={() => setFoco({ i, m: null })} onPointerDown={() => setFoco({ i, m: null })} />)}
      </div>
      <div className="rc-anos" aria-hidden="true">{anos.map((a, i) => (Number(a) % 10 === 0 || i === anos.length - 1 ? <span key={a} data-perto={i > anos.length - 7 && i < anos.length - 1 ? "" : undefined} style={{ left: `${((i + 0.5) / anos.length) * 100}%` }}>{a}</span> : null))}</div>
      <p className="mc-legenda"><span>Os anos com menos {medida}</span>{(medida === "calor" ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1, 0]).map((c) => <i key={c} className={`rc-r${c}`} />)}<span>os anos com mais {medida}</span></p>
      <div className="rc-meses" role="img" aria-label={`Graus-dia de ${medida} em cada mês`}>
        {MESES.map((nome, m) => (
          <div key={nome} className="rc-mes">
            <span className="rc-mes-nome">{nome.slice(0, 3)}.</span>
            <span className="rc-mes-linha" onPointerLeave={() => setFoco({ i: anos.length - 1, m: null })}>
              {anos.map((a, i) => <i key={a} className={`rc-m${classeMes(serie[i * 12 + m])}${foco.i === i && foco.m === m ? " ativa" : ""}`} onPointerEnter={() => setFoco({ i, m })} onPointerDown={() => setFoco({ i, m })} />)}
            </span>
          </div>
        ))}
      </div>
      <p className="mc-legenda"><span>Meses sem {medida}</span><i className="rc-mz" />{[0, 1, 2, 3, 4].map((c) => <i key={c} className={`rc-m${c}`} />)}<span>meses com mais {medida}</span></p>
    </div>
  );
}
