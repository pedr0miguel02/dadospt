"use client";

/** Raparigas e rapazes: um lápis por disciplina, apontado para o lado de quem teve a média mais alta. O comprimento é a diferença. */
import { TituloSeccao } from "@/components/TituloSeccao";
import { curto, n0, NIVEL, type Nivel, type NivelExame, nota, redondo, sinal } from "@/lib/examesTipos";

import { LapisDeitado } from "./Lapis";

export function Sexos({ d, nivel }: { d: Nivel; nivel: NivelExame }) {
  const q = NIVEL[nivel], min = nivel === "s" ? 400 : 1000;
  const l = Object.entries(d.sexo).filter(([c, v]) => d.nomes[c] && v[0] >= min && v[2] >= min).map(([c, v]) => ({ c, f: v[1], m: v[3], nf: v[0], nm: v[2], dif: redondo(v[1], nivel) - redondo(v[3], nivel) })).sort((a, b) => b.dif - a.dif || (b.f - b.m) - (a.f - a.m));
  const teto = Math.max(...l.map((x) => Math.abs(x.dif)), nivel === "s" ? 1 : 4);
  return (
    <section aria-labelledby="exn-sexos">
      <TituloSeccao id="exn-sexos" ler={<>Cada lápis é uma disciplina. Aponta para a esquerda quando a média das raparigas foi mais alta e para a direita quando foi a dos rapazes. Quanto mais comprido, maior a diferença, em {q.unidade}. Os números junto aos lápis são a média de cada grupo. Só entram as disciplinas com {n0(min)} provas ou mais de cada sexo.</>}>Médias de raparigas e rapazes, em {d.anoBase}</TituloSeccao>
      <div className="exn-sexos">
        <div className="cab" aria-hidden="true"><span className="f">Raparigas</span><span className="m">Rapazes</span></div>
        <ul>
          {l.map((x) => {
            const w = `${(Math.abs(x.dif) / teto) * 84}%`, f = x.dif > 0.04, m = x.dif < -0.04;
            return (
              <li key={x.c} data-dica={`${d.nomes[x.c]}, ${d.anoBase}\nRaparigas: ${nota(x.f, nivel)} ${q.unidade} (${n0(x.nf)} provas)\nRapazes: ${nota(x.m, nivel)} ${q.unidade} (${n0(x.nm)} provas)`}>
                <span className="pista f">{f && <><i className="lapis" style={{ width: w, "--c": "var(--mulheres)" } as React.CSSProperties}><LapisDeitado cor="var(--mulheres)" /></i><b>{sinal(x.dif, nivel)}</b></>}</span>
                <em className="f" data-maior={f || undefined}>{nota(x.f, nivel)}</em>
                <strong>{curto(d, x.c)}</strong>
                <em className="m" data-maior={m || undefined}>{nota(x.m, nivel)}</em>
                <span className="pista m">{m && <><i className="lapis" style={{ width: w, "--c": "var(--homens)" } as React.CSSProperties}><LapisDeitado cor="var(--homens)" /></i><b>{sinal(-x.dif, nivel)}</b></>}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
