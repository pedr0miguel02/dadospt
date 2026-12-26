"use client";

/**
 * Onde ardeu, ano a ano: um círculo por distrito, com a área proporcional à área ardida e a mesma escala em todos os anos, para
 * se ver o fogo mudar de sítio e de tamanho. A fita de cima escolhe o ano; o botão percorre-os todos.
 */
import { MapaZoom } from "@/components/MapaZoom";
import { useEffect, useState } from "react";

import { numero } from "@/lib/formato";

export interface DistritoFogo { nome: string; slug: string | null; d: string; x: number; y: number; ha: Record<string, number>; n: Record<string, number> }

export function MapaFogo({ anos, distritos, vista }: { anos: { ano: string; mil_ha: number }[]; distritos: DistritoFogo[]; vista: readonly number[] }) {
  const [k, setK] = useState(anos.length - 1);
  const [ativo, setAtivo] = useState<string | null>(null);
  const [anda, setAnda] = useState(false);
  useEffect(() => {
    if (!anda) return;
    const t = setInterval(() => setK((x) => (x >= anos.length - 1 ? 0 : x + 1)), 700);
    return () => clearInterval(t);
  }, [anda, anos.length]);
  const ano = anos[k].ano;
  const max = Math.max(...distritos.flatMap((d) => Object.values(d.ha)));
  const maxAno = Math.max(...anos.map((a) => a.mil_ha));
  const raio = (ha: number) => Math.sqrt(ha / max) * 62;
  const ordem = [...distritos].sort((a, b) => (b.ha[ano] ?? 0) - (a.ha[ano] ?? 0));
  const total = ordem.reduce((t, d) => t + (d.ha[ano] ?? 0), 0);
  const a = distritos.find((d) => d.nome === ativo);
  const escolher = (i: number) => { setAnda(false); setK(i); };
  return (
    <div className="mf">
      <div className="mf-fita" role="group" aria-label="Ano">
        <button type="button" className="mf-play" onClick={() => setAnda(!anda)} aria-label={anda ? "Parar" : "Percorrer os anos"} data-sem-imagem="">
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">{anda ? <path d="M5 4h3.4v12H5zM11.6 4H15v12h-3.4z" /> : <path d="M6 3.6v12.8L16.4 10z" />}</svg>
        </button>
        {anos.map((x, i) => (
          <button key={x.ano} type="button" aria-pressed={i === k} aria-label={`’${x.ano.slice(2)} (${x.ano}): ${numero(x.mil_ha, 1)} mil hectares`} onClick={() => escolher(i)}>
            <span><i style={{ width: `${Math.sqrt(x.mil_ha / maxAno) * 100}%` }} /></span>
            <small>’{x.ano.slice(2)}</small>
          </button>
        ))}
      </div>
      <div className="mf-corpo">
        <MapaZoom className="mf-mapa" vista={vista.join(" ")} max={5} role="img" aria-label={`Área ardida em ${ano} por distrito: ${ordem.slice(0, 5).map((d) => `${d.nome}, ${numero(d.ha[ano] ?? 0, 0)} hectares`).join("; ")}.`}>
          {distritos.map((d) => <path key={d.nome} d={d.d} className={`mf-terra${d.nome === ativo ? " ativa" : ""}`} data-dica={`${d.nome}, ${ano}: ${numero(d.ha[ano] ?? 0, 0)} hectares${d.n[ano] !== undefined ? ` em ${numero(d.n[ano], 0)} incêndios` : ""}`} onPointerEnter={() => setAtivo(d.nome)} onPointerLeave={() => setAtivo(null)} />)}
          {[...ordem].map((d) => <circle key={d.nome} cx={d.x} cy={d.y} r={Math.max(raio(d.ha[ano] ?? 0), 0.8)} className={`mf-fogo${d.nome === ativo ? " ativo" : ""}`} data-dica={`${d.nome}, ${ano}: ${numero(d.ha[ano] ?? 0, 0)} hectares${d.n[ano] !== undefined ? ` em ${numero(d.n[ano], 0)} incêndios` : ""}`} />)}
        </MapaZoom>
        <div className="mf-lado">
          <p className="mf-ano" aria-live="polite"><b>{ano}</b><span>{numero(anos[k].mil_ha, 1)} mil hectares{a && <><br /><strong>{a.nome}</strong>: {numero(a.ha[ano] ?? 0, 0)} ha{a.n[ano] !== undefined && ` em ${numero(a.n[ano], 0)} incêndios`}</>}</span></p>
          <table className="mf-lista">
            <thead><tr><th scope="col">Distrito</th><th scope="col">Hectares</th><th scope="col">Do total</th><th scope="col">Incêndios</th></tr></thead>
            <tbody>
              {ordem.slice(0, 9).map((d) => (
                <tr key={d.nome} onPointerEnter={() => setAtivo(d.nome)} onPointerLeave={() => setAtivo(null)}>
                  <th scope="row">{d.slug ? <a href={`/distritos/${d.slug}`}>{d.nome}</a> : d.nome}</th>
                  <td>{numero(d.ha[ano] ?? 0, 0)}</td>
                  <td>{total ? `${numero(((d.ha[ano] ?? 0) / total) * 100, 0)}\u00a0%` : "–"}</td>
                  <td>{d.n[ano] !== undefined ? numero(d.n[ano], 0) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mf-nota">Os nove distritos com mais área ardida em {ano}. O tamanho dos círculos tem a mesma escala em todos os anos.</p>
        </div>
      </div>
    </div>
  );
}
