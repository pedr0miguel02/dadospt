"use client";

/**
 * As redes de metro da UE por extensão, estações, passageiros ou linhas. Ao lado da lista, a rede escolhida desenhada ao pé da de Lisboa (ou da do Porto),
 * na mesma escala. Quando muda a medida, cada linha da lista desliza para o seu novo lugar.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Desenhos, escrito, lugar, type Medida, MEDIDAS, ordenadas, type Rede } from "@/lib/metros";

const CALMO = "(prefers-reduced-motion: reduce)";

function Tracado({ d, x, y, s }: { d: Desenhos["redes"][string]; x: number; y: number; s: number }) {
  return <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(5)})`}>{d.l.map(([cor, p], i) => <path key={i} className="me-traco" d={p} pathLength={1} stroke={cor} strokeWidth={3.4 / s} style={{ "--i": i } as React.CSSProperties} />)}</g>;
}

export function Redes({ redes, desenhos, fonte }: { redes: Rede[]; desenhos: Desenhos; fonte: React.ReactNode }) {
  const [medida, setMedida] = useState<Medida>("km"), [casa, setCasa] = useState("lisboa"), [outra, setOutra] = useState("madrid"), [w, setW] = useState(560), [visto, setVisto] = useState(false);
  const palco = useRef<HTMLDivElement>(null), lista = useRef<HTMLOListElement>(null), antes = useRef(new Map<string, number>());
  useEffect(() => { const c = palco.current; if (!c) return; const ro = new ResizeObserver(() => setW(c.clientWidth)), io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisto(true); io.disconnect(); } }, { threshold: 0.25 }); ro.observe(c); io.observe(c); return () => { ro.disconnect(); io.disconnect(); }; }, []);
  // Cada linha parte do lugar onde estava e desliza até ao novo
  useLayoutEffect(() => {
    const novo = new Map<string, number>(), calmo = matchMedia(CALMO).matches;
    lista.current?.querySelectorAll<HTMLElement>("li").forEach((li) => { const id = li.dataset.id!, y = li.offsetTop, a = antes.current.get(id); novo.set(id, y); if (a !== undefined && a !== y && !calmo) li.animate([{ transform: `translateY(${a - y}px)` }, { transform: "none" }], { duration: 620, easing: "cubic-bezier(0.2, 0, 0, 1)" }); });
    antes.current = novo;
  }, [medida]);
  const ordem = ordenadas(redes, medida), maior = ordem[0][medida] ?? 1, A = redes.find((r) => r.id === casa)!, B = redes.find((r) => r.id === outra)!, com = redes.filter((r) => r[medida] !== null).length;
  const da = desenhos.redes[casa], db = desenhos.redes[outra], peq = w < 480, h = peq ? 226 : 380, topo = peq ? 42 : 0, m = 14, vao = peq ? 26 : 44, s = Math.min((w - 2 * m - vao) / (da.w + db.w), (h - topo - 2 * m - 18) / Math.max(da.h, db.h)), sobra = w - 2 * m - vao - (da.w + db.w) * s, xa = m + sobra / 3, xb = xa + da.w * s + vao + sobra / 3, meio = topo + (h - topo - 18) / 2, dez = (10000 / desenhos.unidade) * s, barra = dez > w * 0.4 ? 5 : 10;
  const [ln, pn] = (["lisboa", "porto"] as const).map((id) => lugar(redes, id, medida)!), frase = ln < pn ? `Lisboa está em ${ln}.º e o Porto em ${pn}.º` : `o Porto está em ${pn}.º e Lisboa em ${ln}.º`;
  const curto = (r: Rede) => (medida === "passageiros" ? escrito(r, medida).replace(/\s?milhões/, "") : escrito(r, medida));
  return (
    <section className="me-redes" aria-labelledby="redes">
      <TituloSeccao id="redes">Comparação das redes<Info sobre="as redes"><Ler>Cada linha da lista é uma rede e o comprimento da barra é o valor da medida escolhida. Escolha uma rede para a ver desenhada ao lado da de Lisboa ou da do Porto, na mesma escala.</Ler>Os números são os que cada empresa ou entidade pública divulga e as definições variam. O asterisco nas estações indica que uma estação de correspondência conta uma vez por cada linha: é assim que Lisboa chega às 56. Nas outras, cada estação conta só uma vez. Os passageiros são os de 2025 ou, quando ainda não há, os de 2024. O traço indica que a entidade não publica esse número.</Info></TituloSeccao>
      <div className="me-corpo">
        <div className="me-lado">
          <div className="me-quem" role="group" aria-label="Rede portuguesa a comparar">{(["lisboa", "porto"] as const).map((id) => <button key={id} type="button" aria-pressed={casa === id} onClick={() => setCasa(id)}>{id === "lisboa" ? "Lisboa" : "Porto"}</button>)}</div>
          <div className="me-palco" ref={palco} data-visto={visto ? "" : undefined}>
            <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`As redes de ${A.cidade} e de ${B.cidade}, na mesma escala`}>
              <Tracado key={casa} d={da} x={xa} y={meio - (da.h * s) / 2 + 2} s={s} /><Tracado key={`b-${outra}`} d={db} x={xb} y={meio - (db.h * s) / 2 + 2} s={s} />
              <g className="me-escala"><path d={`M${m} ${h - 14}v6h${(dez * barra) / 10}v-6`} /><text x={m + (dez * barra) / 10 + 8} y={h - 7}>{barra} km</text></g>
            </svg>
          </div>
          <table className="me-par"><caption className="sr-only">Comparação entre {A.cidade} e {B.cidade}</caption>
            <thead><tr><td /><th scope="col"><BandeiraPais pais={A.pais} largura={20} redonda />{A.cidade}</th><th scope="col"><BandeiraPais pais={B.pais} largura={20} redonda />{B.cidade}</th></tr></thead>
            <tbody>
              <tr><th scope="row">Abertura</th><td>{A.abriu}</td><td>{B.abriu}</td></tr>
              {MEDIDAS.map((x) => <tr key={x.valor} data-sel={x.valor === medida ? "" : undefined}><th scope="row">{x.rotulo}</th><td>{escrito(A, x.valor)}{x.valor === "estacoes" && A.contagem === "l" && "*"}</td><td>{escrito(B, x.valor)}{x.valor === "estacoes" && B.contagem === "l" && "*"}</td></tr>)}
            </tbody>
          </table>
          {B.nota && <p className="me-nota">{B.cidade}. {B.nota}</p>}
        </div>
        <div className="me-lista">
          <Seletor legenda="" opcoes={MEDIDAS} valor={medida} onMudar={(v) => setMedida(v as Medida)} />
          <p className="me-lugares" aria-live="polite">{medida === "passageiros" && "Milhões de passageiros por ano. "}Entre {com} redes, {frase} lugar.</p>
          <ol ref={lista}>{ordem.map((r) => { const v = r[medida]; return (
            <li key={r.id} data-id={r.id} data-pt={r.pais === "PT" ? "" : undefined} data-sel={r.id === outra || r.id === casa ? "" : undefined}>
              <button type="button" aria-pressed={r.id === outra || r.id === casa} onClick={() => (r.pais === "PT" ? setCasa(r.id) : setOutra(r.id))}>
                <BandeiraPais pais={r.pais} largura={22} redonda /><span>{r.cidade}</span>
                <i aria-hidden="true">{v !== null && <u style={{ width: `${Math.max(0.8, (v / maior) * 100)}%` }} />}</i>
                <b>{curto(r)}{medida === "estacoes" && r.contagem === "l" && "*"}{medida === "passageiros" && r.ano === 2024 && <small>2024</small>}</b>
              </button>
            </li>); })}</ol>
        </div>
      </div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
