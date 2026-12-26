"use client";

/** A sala dos retratos: quem governou Portugal, em quadros pendurados por dinastia. O escolhido fica ao lado, em grande, com o que ficou do seu governo. */
import { useEffect, useState } from "react";

import { Info } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { FOTOS } from "@/lib/fotos";
import { anosDe, ANTONIO, type Governante, HOJE, retrato, RETRATOS } from "@/lib/historia";

import { iniciais, rosto } from "./Moedas";

const GRUPOS: [number, string][] = [[1, "Primeira dinastia"], [2, "Dinastia de Avis"], [3, "Dinastia filipina"], [4, "Dinastia de Bragança"], [5, "Primeira República"], [6, "Ditadura"], [7, "Democracia"]];
const chaveDe = (g: Governante) => `${g.n}${g.de}`, anos = (g: Governante) => (g.de === g.ate ? `${g.de}` : `${g.de}\u2011${g.ate > HOJE ? "hoje" : g.ate}`);
const commons = (f: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f.replace(/ /g, "_"))}`;
/** O quadro: a moldura dourada e o retrato ou, à falta dele, as iniciais. */
function Quadro({ g, grande = false }: { g: Governante; grande?: boolean }) {
  const r = retrato(g), f = FOTOS[g.n], src = f ? `/fotos/pessoas/${f.ficheiro}.webp` : r ? `/historia/retratos/${r}${grande ? "-g" : ""}.webp` : null, [a, b] = iniciais(g.n);
  // eslint-disable-next-line @next/next/no-img-element
  return <span className="hg-quadro">{src ? <img src={src} alt={grande ? `Retrato: ${g.n}` : ""} loading="lazy" width={grande ? 720 : 270} height={grande ? 960 : 360} style={f ? { objectPosition: `${Math.round((rosto(g.n) - 0.375) * 400)}% 0` } : undefined} /> : <span className="hg-sem"><b>{a}{b && ` ${b}`}</b></span>}</span>;
}
export function SalaDosReis({ governantes }: { governantes: Governante[] }) {
  const [q, setQ] = useState<"reis" | "presidentes">("reis"), reis = q === "reis", base = governantes.filter((g) => reis === g.d <= 4), corte = base.findIndex((g) => g.d === 3), l = reis ? [...base.slice(0, corte), ANTONIO, ...base.slice(corte)] : base;
  const [i, setI] = useState(0), [anda, setAnda] = useState(false), g = l[Math.min(i, l.length - 1)], dur = anosDe(g), ordem = [...base].sort((a, b) => anosDe(b) - anosDe(a)), lugar = ordem.indexOf(g) + 1, r = retrato(g), c = FOTOS[g.n] ? null : r ? RETRATOS[r] : null, foto = FOTOS[g.n];
  useEffect(() => { if (!anda) return; const t = setTimeout(() => { if (i >= l.length - 1) setAnda(false); else setI(i + 1); }, 2600); return () => clearTimeout(t); }, [anda, i, l.length]);
  return (
    <section className="hg" data-fundo="marinho" aria-labelledby="hg-titulo">
      <TituloSeccao id="hg-titulo" fonte={reis ? "Wikimedia Commons, pinturas em domínio público" : "Museu da Presidência da República e Wikimedia Commons"}>{reis ? "A sala dos reis" : "A sala dos presidentes"}<Info sobre="os retratos">São 34 os reis e rainhas que governaram Portugal; com D. António, prior do Crato, aclamado em 1580 e vencido dois meses depois, algumas contagens indicam 35. A lista inclui todos. D. Maria II e D. Miguel disputaram a coroa entre 1828 e 1834, por isso os anos sobrepõem-se. D. Pedro III e D. Fernando II usaram o título de rei por serem maridos das rainhas, mas não governaram por direito próprio. Os retratos são pinturas em domínio público, das mais usadas para representar cada um, com o autor indicado por baixo de cada quadro grande. Não existem retratos em vida dos reis da Idade Média, com a possível exceção de D. João I: os que se conhecem foram imaginados séculos depois. Os dos presidentes desde 1974 são fotografias com licença livre. As pessoas sem retrato com licença livre são identificadas pelas iniciais.</Info></TituloSeccao>
      <div className="hg-comandos" data-sem-imagem><Seletor legenda="Ver" valor={q} onMudar={(v) => { setQ(v as "reis" | "presidentes"); setI(0); setAnda(false); }} opcoes={[{ valor: "reis", rotulo: "Reis e rainhas" }, { valor: "presidentes", rotulo: "Presidentes" }]} /><button type="button" onClick={() => { if (anda) setAnda(false); else { if (i >= l.length - 1) setI(0); setAnda(true); } }}>{anda ? "Parar" : `Ver os ${l.length}, um a um`}</button></div>
      <div className="hg-corpo">
        <div className="hg-escolhido" aria-live={anda ? "off" : "polite"}>
          <div className="hg-luz" key={chaveDe(g)}><Quadro g={g} grande /></div>
          <div className="hg-placa"><p className="hg-anos">{anos(g)}</p><h3>{g.n}</h3><p className="hg-cognome">{g.c}</p><p className="hg-texto">{g.q}</p>
            <p className="hg-tempo"><b>{g.t ? g.t : `${dur} ${dur === 1 ? "ano" : "anos"}`}</b>{lugar === 1 ? (reis ? ", o reinado mais longo" : ", o tempo mais longo") : lugar > 1 && lugar <= 5 && !g.t ? `, o ${lugar}.º mais longo` : ""}</p>
            {c ? <p className="hg-credito">Retrato: <a href={commons(c.f)}>{c.a}{c.q ? `, ${c.q}` : ""}</a>{c.lic ? ` (${c.lic})` : ""}</p> : foto ? <p className="hg-credito">Fotografia: <a href={foto.origem}>{foto.autor}, {foto.licenca}</a></p> : null}</div>
        </div>
        <div className="hg-parede">{GRUPOS.filter(([d]) => l.some((x) => x.d === d)).map(([d, nome]) => { const n = l.filter((x) => x.d === d); return (
          <div key={d}><h3>{nome}<span>{n.length}</span></h3><ol>{n.map((x) => { const k = l.indexOf(x); return (
            <li key={chaveDe(x)} style={{ "--j": k } as React.CSSProperties}><button type="button" aria-pressed={x === g} onClick={() => { setAnda(false); setI(k); }} data-dica={`${x.n}\n${x.c}`}><Quadro g={x} /><strong>{x.n}</strong><small>{anos(x)}</small></button></li>); })}</ol></div>); })}</div>
      </div>
    </section>
  );
}
