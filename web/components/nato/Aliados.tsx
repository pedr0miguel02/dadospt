"use client";

/** Os aliados com forças armadas, de 1971 até hoje, cada um num mastro com a altura do que gasta em defesa (% do PIB). Ao mudar de ano, as bandeiras sobem, descem e trocam de lugar. No telemóvel, os mastros deitam-se. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { enderecoBandeira } from "@/lib/bandeirasImagem";
import { NOMES_NATO } from "@/lib/nato";

const pct = (v: number, ano: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: ano < 2008 ? 1 : 2, maximumFractionDigits: ano < 2008 ? 1 : 2 }), MAX = 7.6, METAS = [[2, "2 %, meta de 2014"], [3.5, "3,5 %, meta para 2035"]] as const, iso = (c: string) => (c === "EL" ? "gr" : c === "UK" ? "gb" : c);

export function Aliados({ anos, estimados, pib, fonte }: { anos: number[]; estimados: number[]; pib: Record<string, (number | null)[]>; fonte: React.ReactNode }) {
  const [k, setK] = useState(anos.length - 1), [quem, setQuem] = useState("PT"), [anda, setAnda] = useState(false), [visto, setVisto] = useState(false), caixa = useRef<HTMLDivElement>(null), paises = useMemo(() => Object.keys(pib).filter((c) => c.length === 2), [pib]);
  useEffect(() => { const c = caixa.current; if (!c) return; const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setVisto(true); io.disconnect(); } }, { threshold: 0.2 }); io.observe(c); return () => io.disconnect(); }, []);
  useEffect(() => { if (!anda) return; if (k >= anos.length - 1) { setAnda(false); return; } const h = setTimeout(() => setK(k + 1), 480); return () => clearTimeout(h); }, [anda, k, anos.length]);
  const ordem = useMemo(() => paises.filter((c) => pib[c][k] !== null).sort((a, b) => pib[b][k]! - pib[a][k]! || (a === "PT" ? -1 : b === "PT" ? 1 : 0)), [paises, pib, k]), acima = ordem.filter((c) => pib[c][k]! >= 2).length, v = pib[quem][k], agora = k === anos.length - 1;
  return (
    <section className="nt-aliados" data-fundo="marinho" aria-labelledby="aliados">
      <TituloSeccao id="aliados">Despesa em defesa de cada país<Info sobre="as metas"><Ler>Cada barra é um país e a altura é a despesa em defesa em percentagem do PIB, por ordem decrescente. As linhas são as metas acordadas pelos aliados. Mova a barra para mudar o ano.</Ler>Em 2014, os aliados acordaram atingir 2 % do PIB em dez anos. Em 2025, na Haia, passaram a meta para 5 % até 2035: 3,5 % em defesa, valor apresentado no gráfico, e até 1,5 % em áreas ligadas, como infraestruturas críticas, redes e proteção civil. A Islândia não tem forças armadas e não está incluída. Até 2013, estão incluídos apenas os países que já eram membros; desde 2014, a NATO publica também os que aderiram depois. Entre 2003 e 2004 mudou a definição de despesa em defesa.</Info></TituloSeccao>
      <p className="org-abre" aria-live="polite">Em {anos[k]}{estimados.includes(anos[k]) ? ", pelas estimativas da NATO," : ","} {acima === 1 ? "só um país" : acima === ordem.length ? "todos os países" : `${acima} dos ${ordem.length} países`} {acima === 1 ? "gastou" : agora ? "gastam" : "gastaram"} 2 % do PIB ou mais. {v !== null && <><b>{NOMES_NATO[quem]}</b>: {pct(v, anos[k])} %, em {ordem.indexOf(quem) + 1}.º lugar.</>}</p>
      <div className="nt-mastros-caixa">
      <div className="nt-tempo" data-sem-imagem="">
        <button type="button" className="nt-andar" onClick={() => { if (anda) { setAnda(false); return; } if (agora) setK(0); setAnda(true); }} aria-label={anda ? "Parar" : "Ver em cada ano"}><svg viewBox="0 0 24 24" aria-hidden="true">{anda ? <path d="M7 6h3.4v12H7zM13.6 6H17v12h-3.4z" /> : <path d="M8 5.2v13.6a.7.7 0 0 0 1.07.6l10.7-6.8a.7.7 0 0 0 0-1.2L9.07 4.6A.7.7 0 0 0 8 5.2z" />}</svg></button>
        <label><span className="sr-only">Ano</span><input type="range" min={0} max={anos.length - 1} value={k} onChange={(e) => { setAnda(false); setK(+e.target.value); }} aria-valuetext={String(anos[k])} style={{ "--p": k / (anos.length - 1) } as React.CSSProperties} /></label><output>{anos[k]}</output>
      </div>
      <div className="nt-mastros" ref={caixa} data-visto={visto ? "" : undefined} data-poucos={ordem.length < 20 ? "" : undefined} style={{ "--n": ordem.length } as React.CSSProperties}>
        {METAS.map(([m, nome]) => <p key={m} className="nt-meta" data-fora={anos[k] < 2014 ? "" : undefined} style={{ "--v": m / MAX } as React.CSSProperties}><span>{nome}</span></p>)}
        {ordem.length > 0 && paises.map((c) => { const p = ordem.indexOf(c), x = pib[c][k]; return x !== null && <button key={c} type="button" className="nt-mastro" data-pt={c === "PT" ? "" : undefined} data-aqui={c === quem ? "" : undefined} aria-label={`${NOMES_NATO[c]}: ${pct(x, anos[k])} %`} onClick={() => setQuem(c)} style={{ "--p": p, "--v": x / MAX } as React.CSSProperties}>
          <span className="nt-pau"><i />{/* eslint-disable-next-line @next/next/no-img-element */}<img src={enderecoBandeira(iso(c))} width={40} height={30} alt="" loading="lazy" /><small>{pct(x, anos[k])}</small></span><b>{NOMES_NATO[c]}</b>
        </button>; })}
      </div></div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
