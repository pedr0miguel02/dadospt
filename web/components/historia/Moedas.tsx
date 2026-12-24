"use client";

/** Quem governou, como moedas numa mesa: o tamanho de cada uma é o tempo que durou no poder e o metal é o da época. */
import { useState } from "react";

import { Info } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { anosDe, type Governante, HOJE } from "@/lib/historia";

const GRUPOS: [number, string][] = [[1, "Primeira dinastia"], [2, "Dinastia de Avis"], [3, "Dinastia filipina"], [4, "Dinastia de Bragança"], [5, "Primeira República"], [6, "Ditadura"], [7, "Democracia"]];
const ROMANOS = /\s(I|II|III|IV|V|VI)$/;
/** Quem é conhecido por dois apelidos leva as iniciais deles. */
const CONHECIDOS: Record<string, string> = { "Manuel Teixeira Gomes": "TG", "Francisco da Costa Gomes": "CG", "António Ramalho Eanes": "RE", "Aníbal Cavaco Silva": "CS" };
/** As iniciais que vão ao meio da moeda: «J II», «AH». */
function marca(n: string) { if (CONHECIDOS[n]) return [CONHECIDOS[n], ""]; const s = n.replace(/^D\. /, ""), r = s.match(ROMANOS)?.[1], l = s.replace(ROMANOS, "").split(" ").filter((x) => /^[A-ZÀ-Ý]/.test(x)); return [r ? l[0][0] : l.length > 1 ? l[0][0] + l[l.length - 1][0] : l[0][0], r ?? ""]; }

export function Moedas({ governantes }: { governantes: Governante[] }) {
  const [q, setQ] = useState<"reis" | "presidentes">("reis"), l = governantes.filter((g) => (q === "reis") === g.d <= 4), [sel, setSel] = useState("D. Dinis"), g = l.find((x) => `${x.n}${x.de}`.startsWith(sel)) ?? l[0], max = Math.max(...l.map(anosDe));
  const dur = anosDe(g), ordem = [...l].sort((a, b) => anosDe(b) - anosDe(a)), lugar = ordem.indexOf(g) + 1;
  return (
    <section className="hh-seccao" aria-labelledby="hh-moedas">
      <TituloSeccao id="hh-moedas">Quem mandou, em moedas<Info sobre="estas moedas">O tamanho de cada moeda é o número de anos no trono ou na Presidência. Contam-se 34 reis e rainhas: D. Maria II e D. Miguel disputaram a coroa entre 1828 e 1834, por isso os anos sobrepõem-se. As moedas são inventadas, com as iniciais de cada um.</Info></TituloSeccao>
      <Seletor legenda="Ver" valor={q} onMudar={(v) => { setQ(v as "reis" | "presidentes"); setSel(v === "reis" ? "D. Dinis" : "Óscar Carmona"); }} opcoes={[{ valor: "reis", rotulo: "Reis e rainhas" }, { valor: "presidentes", rotulo: "Presidentes" }]} />
      <div className="hh-moedas-grelha">
        <div className="hh-moedas">{GRUPOS.filter(([d]) => l.some((x) => x.d === d)).map(([d, nome]) => <div key={d} data-d={d}><h3>{nome}</h3><div>{l.filter((x) => x.d === d).map((x) => { const [a, b] = marca(x.n), k = `${x.n}${x.de}`; return (
          <button key={k} type="button" aria-pressed={x === g} onClick={() => setSel(k)} style={{ "--s": Math.sqrt(anosDe(x) / max).toFixed(3) } as React.CSSProperties} data-dica={`${x.n}\n${x.c}\n${x.de === x.ate ? x.de : `${x.de} a ${x.ate > HOJE ? "hoje" : x.ate}`}`} aria-label={`${x.n}, ${x.c}`}>
            <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" className="hh-borda" /><circle cx="50" cy="50" r="42" className="hh-face" /><circle cx="50" cy="50" r="38" className="hh-pontos" /><text x="50" y={b ? 57 : 63} textAnchor="middle" fontSize={a.length > 1 ? 34 : 40}>{a}</text>{b && <text x="50" y="78" textAnchor="middle" fontSize="17">{b}</text>}<path d="M20 34A34 34 0 0 1 42 17" className="hh-luz" /></svg></button>); })}</div></div>)}</div>
        <div className="hh-quem" key={`${g.n}${g.de}`} aria-live="polite" data-d={g.d}>
          <p className="hh-quem-anos">{g.de === g.ate ? g.de : `${g.de} a ${g.ate > HOJE ? "hoje" : g.ate}`}</p><h3>{g.n}</h3><p className="hh-quem-cognome">{g.c}</p><p>{g.q}</p>
          <p className="hh-quem-tempo"><b>{g.t ? g.t : `${dur} ${dur === 1 ? "ano" : "anos"}`}</b>{lugar === 1 ? ", o mais longo de todos" : lugar <= 5 && !g.t ? `, o ${lugar}.º mais longo` : ""}.</p>
        </div>
      </div>
    </section>
  );
}
