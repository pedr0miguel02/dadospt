"use client";

/** Cada porto no mapa, com o tamanho do que lá se descarrega, e o que chega ao porto escolhido. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Especie, milhoes, num, type Porto, toneladas } from "@/lib/mar";
import { desenho } from "@/lib/peixes";

/** Cada parte do país roda sobre si, para o norte ficar para cima: [x, y, largura, altura], [graus, centro]. */
const VISTAS = { continente: [942, -662, 330, 612], acores: [-918, -362, 600, 370], madeira: [336, 408, 122, 98] } as const, RODA = { continente: "rotate(7.8 1110 -350)", acores: "rotate(-4.2 -610 -200)", madeira: "rotate(2.4 396 455)" } as const;
/** As ilhas aparecem maiores do que o continente: os círculos encolhem para ficarem todos à mesma medida no ecrã. */
export function Portos({ portos, anos, especies, portugal }: { portos: Porto[]; anos: number[]; especies: Especie[]; portugal: string }) {
  const u = anos.length - 1, [m, setM] = useState<"t" | "e">("t"), [sel, setSel] = useState("Matosinhos"), p = portos.find((x) => x.n === sel) ?? portos[0], nomes = new Map(especies.map((e) => [e.c, e.n]));
  const max = Math.max(...portos.map((x) => x[m][u])), R = (x: Porto) => Math.sqrt(x[m][u] / max) * 34 + 3, lista = [...portos].sort((a, b) => b[m][u] - a[m][u]), lugar = lista.indexOf(p) + 1;
  const esp = [...p.esp].filter(([c]) => nomes.has(c) && !nomes.get(c)!.startsWith("Diversos")).sort((a, b) => (m === "t" ? b[1] - a[1] : b[2] - a[2])).slice(0, 6), topo = Math.max(1, ...esp.map((e) => (m === "t" ? e[1] : e[2])));
  const serie = p[m], ms = Math.max(1, ...serie), linha = serie.map((v, i) => `${((i / (serie.length - 1)) * 300).toFixed(1)} ${(66 - (v / ms) * 60).toFixed(1)}`).join("L");
  const mapa = (g: keyof typeof VISTAS, w: number) => { const [x, y, a, h] = VISTAS[g], f = a / w; return (
    <svg viewBox={`${x} ${y} ${a} ${h}`} className="oce-costa" data-g={g} role="group" aria-label={g === "continente" ? "Portos do continente" : "Portos das ilhas"}>
      <g transform={RODA[g]}><path d={portugal} />
      {lista.filter((q) => q.g === g).map((q) => <g key={q.n} className="oce-porto" role="button" tabIndex={0} aria-pressed={q === p} aria-label={`${q.n}, ${m === "t" ? toneladas(q.t[u]) : milhoes(q.e[u])}`} onClick={() => setSel(q.n)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(q.n); } }} data-dica={`${q.n}\n${toneladas(q.t[u])}\n${milhoes(q.e[u])}`}><circle cx={q.x} cy={q.y} r={Math.max(9, R(q)) * f} className="oce-alvo" /><circle cx={q.x} cy={q.y} r={R(q) * f} /></g>)}</g>
    </svg>); };
  return (
    <section className="oce-seccao" aria-labelledby="oce-portos">
      <TituloSeccao id="oce-portos">Pescado em cada porto<Info sobre="os portos"><Ler>Cada círculo é um porto e o tamanho é proporcional ao pescado descarregado. Escolha um porto para ver as principais espécies e a evolução desde 1995.</Ler>Pescado descarregado em cada porto em {anos[u]}. O INE agrega os portos mais pequenos próximos; nas ilhas, publica um valor por ilha. O peixe pode ter sido pescado longe do porto onde é vendido.</Info></TituloSeccao>
      <Seletor legenda="Medir em" valor={m} onMudar={(v) => setM(v as "t" | "e")} opcoes={[{ valor: "t", rotulo: "Toneladas" }, { valor: "e", rotulo: "Euros" }]} />
      <div className="oce-portos">
        <div className="oce-portos-mapa"><div className="oce-ilhas">{mapa("acores", 300)}{mapa("madeira", 170)}</div>{mapa("continente", 330)}</div>
        <div className="oce-porto-lado" key={p.n} aria-live="polite">
          <h3>{p.n}</h3>
          <p className="oce-porto-numero"><Rolo texto={m === "t" ? num(p.t[u]) : num(p.e[u] / 1000, 1)} sempre /> <small>{m === "t" ? "toneladas" : "milhões de euros"}</small></p>
          <p className="oce-porto-lugar">{lugar === 1 ? "O primeiro" : `O ${lugar}.º`} de {portos.length} em {m === "t" ? "peso" : "valor"}, em {anos[u]}. {m === "t" ? `Rendeu ${milhoes(p.e[u])}.` : `São ${toneladas(p.t[u])}.`}</p>
          <ol className="oce-porto-especies">{esp.map(([c, t, e]) => <li key={c}><svg viewBox="0 0 200 100" aria-hidden="true" dangerouslySetInnerHTML={{ __html: desenho(c) }} /><span>{nomes.get(c)}</span><i style={{ width: `${((m === "t" ? t : e) / topo) * 100}%` }} /><b>{m === "t" ? toneladas(t) : milhoes(e)}</b></li>)}</ol>
          <figure className="oce-porto-serie"><svg viewBox="0 0 300 68" preserveAspectRatio="none" aria-hidden="true"><path d={`M0 68L${linha}L300 68Z`} /><path d={`M${linha}`} /></svg>{serie.map((v, i) => <i key={i} style={{ left: `${(i / serie.length) * 100}%`, width: `${100 / serie.length}%` }} data-dica={`${anos[i]}\n${m === "t" ? toneladas(v) : milhoes(v)}`} />)}<figcaption><span>{anos[0]}</span><span>{anos[u]}</span></figcaption></figure>
        </div>
      </div>
    </section>
  );
}
