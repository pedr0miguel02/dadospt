"use client";

/** Os órgãos de uma empresa, em lista e por tipo: o logótipo do canal, o visor com a frequência da rádio ou a folha do jornal, e ao lado o nome e o que é. */
import { useState } from "react";

import { LogoCanal, temLogo } from "@/components/LogoCanal";
import { mhz, num, type Orgao, type TipoOrgao } from "@/lib/comunicacaoSocial";

const GRUPOS: { t: TipoOrgao; nome: string }[] = [{ t: 2, nome: "Televisão" }, { t: 1, nome: "Rádio" }, { t: 0, nome: "Imprensa e publicações online" }, { t: 3, nome: "Rádios e televisões na internet" }, { t: 4, nome: "Agências de notícias" }];
const CABEM = 12, minusculas = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** «Semanal, em papel e online, Lisboa». */
function detalhe(o: Orgao, concelho?: string): string {
  const conteudo = o.k?.replace(/^Temático\s*[-–]?\s*/, "").replace(/\s*\/\s*/g, " e ").toLowerCase(), suporte = o.s === "Papel" ? "em papel" : o.s === "Online" ? "só online" : o.s ? "em papel e online" : "";
  const l = o.t === 0 ? [o.r ?? "", conteudo ?? "", suporte, concelho ?? ""] : o.t === 1 ? [o.a ? `Âmbito ${minusculas(o.a)}` : "", concelho ?? ""] : [o.a ? `Âmbito ${minusculas(o.a)}` : "", conteudo ?? "", o.t === 3 ? concelho ?? "" : ""];
  return l.filter(Boolean).map((x, i) => (i && x !== concelho ? minusculas(x) : x.charAt(0).toUpperCase() + x.slice(1))).join(", ");
}

function Sinal({ o }: { o: Orgao }) {
  if (temLogo(o.n) && o.t !== 0) return <LogoCanal canal={o.n} alt="" area={1500} largura={92} altura={34} />;
  if (o.t === 1 || o.t === 3) { const f = mhz(o.r); return <span className="cso-visor" data-larga={f ? undefined : ""}>{f ? num(f, 1) : o.t === 3 ? "web" : "FM"}{f ? <small>MHz</small> : null}</span>; }
  if (o.t === 2) return <svg className="cso-sinal" viewBox="0 0 40 34" aria-hidden="true"><path d="M20 9 12 1M20 9l7-7" /><rect x="3" y="9" width="34" height="22" rx="5" /></svg>;
  return <svg className="cso-sinal" viewBox="0 0 40 34" aria-hidden="true">{o.s !== "Online" && <g><path d="M8 2h18v30H8z" /><path d="M12 8h10M12 13h10M12 18h10M12 23h6" /></g>}{o.s !== "Papel" && <g transform={o.s === "Online" ? "translate(-7 -4)" : "translate(0 2)"}><rect x="16" y="13" width="23" height="17" rx="2.5" className="cso-janela" /><path d="M16 18.500h23" /></g>}</svg>;
}

export function Orgaos({ l, nomes }: { l: Orgao[]; nomes: Record<string, string> }) {
  const [tudo, setTudo] = useState(false), grupos = GRUPOS.map((g) => ({ ...g, l: l.filter((o) => o.t === g.t).sort((a, b) => Number(b.a === "Nacional") - Number(a.a === "Nacional") || a.n.localeCompare(b.n, "pt", { numeric: true })) })).filter((g) => g.l.length), mais = grupos.some((g) => g.l.length > CABEM);
  return (
    <div className="cso-orgaos">
      <h3 className="cso-sub">Órgãos registados por esta empresa</h3>
      {grupos.map((g) => (
        <section key={g.t} aria-label={g.nome}>
          <h4>{g.nome} <small>{num(g.l.length)}</small></h4>
          <ul>{(tudo ? g.l : g.l.slice(0, CABEM)).map((o, k) => <li key={`${o.n}${k}`}><span className="cso-marca"><Sinal o={o} /></span><p><b>{o.n}</b><small>{detalhe(o, o.c ? nomes[o.c] : undefined)}</small></p></li>)}</ul>
        </section>
      ))}
      {mais && <button type="button" className="cso-mais" data-sem-imagem="" onClick={() => setTudo(!tudo)}>{tudo ? "Mostrar menos" : `Mostrar os ${num(l.length)}`}</button>}
    </div>
  );
}
