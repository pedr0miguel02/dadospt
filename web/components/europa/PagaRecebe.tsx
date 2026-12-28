"use client";

/**
 * Quem paga e quem recebe do orçamento da União Europeia: as bandeiras numa corda, à esquerda quem paga mais do que recebe e à
 * direita quem recebe mais do que paga. Uma régua muda o ano e as bandeiras deslizam. Escolher um país mostra o que ele paga e o que
 * recebe desde 2000 e, desde 2021, de onde vem e para onde vai o dinheiro.
 */
import { useEffect, useMemo, useState } from "react";

import { Seletor } from "@/components/Seletor";
import { CampoCaixa, CampoEscolha } from "@/components/filtros/Filtros";
import { useFiltros } from "@/components/filtros/useFiltros";
import { ficheiroBandeira, larguraBandeira } from "@/lib/bandeiras";
import { marcasEixo } from "@/lib/desenho";
import { AREAS_UE, milhoes, ORIGENS_UE, saldo, type AnosOrcamento, type PaisOrcamento } from "@/lib/orcamentoUETipos";
import { PAISES_UE } from "@/lib/paisesUE";

import "@/components/graficos/graficos.css";
import { porExtenso } from "@/lib/euros";

const NOME = new Map(PAISES_UE.map((p) => [p.codigo, p]));
const INICIO = { ano: "", medida: "euros", pais: "PT", ngeu: "" };
const LINHA = 31;
const pct = (v: number) => `${Math.abs(v).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;

function Bandeira({ c, a = 20 }: { c: string; a?: number }) {
  return <img src={ficheiroBandeira(c)!} width={larguraBandeira(c, a)} height={a} alt="" />;
}

/** O que o país paga e o que recebe, ano a ano: a mancha entre as duas linhas é o saldo. */
function AoLongoDosAnos({ anos, d, pais, ano, aoMudar }: { anos: string[]; d: AnosOrcamento; pais: string; ano: string; aoMudar: (a: string) => void }) {
  const L = 640, A = 300, e = 78, b = 28, t = 12;
  const v = anos.filter((a) => d[a][pais]).map((a) => ({ a, r: d[a][pais].r, p: d[a][pais].p }));
  const marcas = marcasEixo(Math.max(...v.flatMap((x) => [x.r, x.p])));
  const max = marcas.at(-1)!;
  const x = (a: string) => e + ((Number(a) - Number(anos[0])) / (anos.length - 1)) * (L - e - 10);
  const y = (n: number) => t + (1 - n / max) * (A - t - b);
  const linha = (k: "r" | "p") => `M${v.map((q) => `${x(q.a).toFixed(1)} ${y(q[k]).toFixed(1)}`).join("L")}`;
  // A mancha muda de cor quando as linhas se cruzam
  const manchas: { d: string; bom: boolean }[] = [];
  for (let i = 1; i < v.length; i++) {
    const [m, n] = [v[i - 1], v[i]];
    const [s1, s2] = [m.r - m.p, n.r - n.p];
    const [x1, x2] = [x(m.a), x(n.a)];
    if (s1 * s2 < 0) {
      const k = s1 / (s1 - s2);
      const [xc, yc] = [x1 + k * (x2 - x1), y(m.r + k * (n.r - m.r))];
      manchas.push({ d: `M${x1} ${y(m.r)}L${xc} ${yc}L${x1} ${y(m.p)}Z`, bom: s1 > 0 }, { d: `M${x2} ${y(n.r)}L${xc} ${yc}L${x2} ${y(n.p)}Z`, bom: s2 > 0 });
    } else manchas.push({ d: `M${x1} ${y(m.r)}L${x2} ${y(n.r)}L${x2} ${y(n.p)}L${x1} ${y(m.p)}Z`, bom: s1 + s2 >= 0 });
  }
  const q = v.find((z) => z.a === ano);
  const fim = v.at(-1)!;
  const mexer = (ev: React.PointerEvent<SVGSVGElement>) => { const r = ev.currentTarget.getBoundingClientRect(); const k = Math.round((((ev.clientX - r.left) / r.width) * L - e) / (L - e - 10) * (anos.length - 1)); const a = anos[Math.max(0, Math.min(anos.length - 1, k))]; if (d[a][pais]) aoMudar(a); };
  return (
    <svg className="oue-anos" viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`${NOME.get(pais)!.nome}: em ${fim.a} recebeu ${milhoes(fim.r)} e pagou ${milhoes(fim.p)}; em ${v[0].a} recebeu ${milhoes(v[0].r)} e pagou ${milhoes(v[0].p)}.`} onPointerDown={mexer} onPointerMove={(ev) => { if (ev.pointerType === "mouse") mexer(ev); }}>
      {[0, ...marcas].map((n) => <g key={n}><line x1={e} x2={L} y1={y(n)} y2={y(n)} className="oue-grelha" /><text x={e - 8} y={y(n) + 4} textAnchor="end" className="oue-eixo">{n === 0 ? "0" : milhoes(n)}</text></g>)}
      {manchas.map((m, i) => <path key={i} d={m.d} className={m.bom ? "oue-mais" : "oue-menos"} />)}
      <path d={linha("r")} className="oue-recebe" /><path d={linha("p")} className="oue-paga" />
      {anos.filter((a) => Number(a) % 5 === 0).map((a) => <text key={a} x={x(a)} y={A - 7} textAnchor={a === anos[0] ? "start" : a === anos.at(-1) ? "end" : "middle"} className="oue-eixo">{a}</text>)}
      {q && <><line x1={x(ano)} x2={x(ano)} y1={t} y2={A - b} className="oue-regua" /><circle cx={x(ano)} cy={y(q.r)} r={6} className="oue-ponto r" /><circle cx={x(ano)} cy={y(q.p)} r={6} className="oue-ponto p" /></>}
    </svg>
  );
}

/** De onde vem o que o país entrega e para onde vai o que recebe: fitas com a grossura do dinheiro. */
function Fitas({ x, nome }: { x: PaisOrcamento; nome: string }) {
  const L = 820, meio = 26, folga = 8;
  const entra = ORIGENS_UE.map((o) => ({ ...o, v: x.c![o.chave] ?? 0 })).filter((o) => o.v > 0.5);
  const desconto = Math.max(-(x.c!.ajustes ?? 0), 0);
  const sai: { chave: string; nome: string; cor: number; v: number; ngeu?: boolean }[] = AREAS_UE.map((a) => ({ ...a, v: x.a![a.chave] ?? 0 })).filter((a) => a.v > 0).sort((a, b) => b.v - a.v);
  const total = Math.max(x.r + (x.n ?? 0), x.p);
  const pequenas = sai.filter((a) => a.v < total * 0.012);
  const grandes: typeof sai = sai.filter((a) => a.v >= total * 0.012);
  if (pequenas.length) grandes.push({ chave: "resto", nome: pequenas.length === 1 ? pequenas[0].nome : "Outras áreas", cor: 0, v: pequenas.reduce((t, a) => t + a.v, 0) });
  if (x.n) grandes.push({ chave: "ngeu", nome: "NextGenerationEU", cor: 5, v: x.n, ngeu: true });
  const linhas = Math.max(entra.length, grandes.length);
  const util = 300;
  const k = util / total;
  const A = util + linhas * 24 + 30;
  // Cada fita ocupa a sua grossura; os rótulos precisam de espaço, por isso as finas afastam-se
  const coluna = (itens: { v: number }[]) => { let y = 26; return itens.map((i) => { const h = i.v * k; const lugar = { y, h }; y += Math.max(h, 40) + folga; return lugar; }); };
  const [ce, cs] = [coluna(entra), coluna(grandes)];
  const alto = Math.max(ce.at(-1)!.y + ce.at(-1)!.h, cs.at(-1)!.y + cs.at(-1)!.h) + 24;
  const x1 = 330, x2 = L - 236, xm = (x1 + x2) / 2 - meio / 2;
  const soma = entra.reduce((t, i) => t + i.v, 0) * k, somaS = grandes.reduce((t, i) => t + i.v, 0) * k;
  let y0 = (alto - soma) / 2, y9 = (alto - somaS) / 2;
  const fita = (xa: number, ya: number, xb: number, yb: number, h: number) => { const c = (xa + xb) / 2; return `M${xa} ${ya}C${c} ${ya} ${c} ${yb} ${xb} ${yb}V${yb + h}C${c} ${yb + h} ${c} ${ya + h} ${xa} ${ya + h}Z`; };
  const linha = (xa: number, ya: number, xb: number, yb: number) => { const c = (xa + xb) / 2; return `M${xa} ${ya}C${c} ${ya} ${c} ${yb} ${xb} ${yb}`; };
  const lista = (itens: { chave: string; nome: string; v: number; cor?: number }[], paga: boolean) => <ul>{itens.map((i) => <li key={i.chave} className={paga ? "paga" : `gc-${i.cor}`}><i style={{ width: `${Math.max(Math.sqrt(i.v / total) * 46, 4)}px` }} /><span>{i.nome}</span><b>{milhoes(i.v)}</b></li>)}</ul>;
  return (
    <>
    <div className="oue-listas"><p>Entrega {milhoes(x.p)}</p>{lista(entra, true)}<p>Recebe {milhoes(x.r)}{x.n ? `, mais ${milhoes(x.n)} do NextGenerationEU` : ""}</p>{lista(grandes, false)}</div>
    <svg className="oue-fitas" viewBox={`0 0 ${L} ${Math.min(A, alto + 10)}`} role="img" aria-label={`${nome} entrega ${milhoes(x.p)}: ${entra.map((i) => `${i.nome}, ${milhoes(i.v)}`).join("; ")}. Recebe ${milhoes(x.r)}: ${grandes.map((i) => `${i.nome}, ${milhoes(i.v)}`).join("; ")}.`}>
      <text x={x1} y={14} textAnchor="end" className="oue-lado">Entrega {milhoes(x.p)}</text><text x={x2} y={14} className="oue-lado">Recebe {milhoes(x.r)}</text>
      {entra.map((i, j) => { const h = i.v * k; const p = fita(x1 + 8, ce[j].y, xm, y0, h); y0 += h; return <g key={i.chave}><path d={p} className="oue-fita paga" />{h > 3 && <path d={linha(x1 + 8, ce[j].y + h / 2, xm, y0 - h / 2)} className="oue-corrente" strokeWidth={Math.min(h * 0.3, 7)} />}<text x={x1} y={ce[j].y + h / 2 + 1} textAnchor="end" className="oue-nome">{i.nome}<tspan x={x1} dy={17} className="oue-valor">{milhoes(i.v)}</tspan></text></g>; })}
      {grandes.map((i, j) => { const h = i.v * k; const p = fita(xm + meio, y9, x2 - 8, cs[j].y, h); y9 += h; return <g key={i.chave}><path d={p} className={`oue-fita gc-${i.cor}${i.ngeu ? " ngeu" : ""}`} />{h > 3 && <path d={linha(xm + meio, y9 - h / 2, x2 - 8, cs[j].y + h / 2)} className="oue-corrente" strokeWidth={Math.min(h * 0.3, 7)} />}<text x={x2} y={cs[j].y + h / 2 + 1} className="oue-nome">{i.nome}<tspan x={x2} dy={17} className="oue-valor">{milhoes(i.v)}</tspan></text></g>; })}
      <rect x={xm} y={(alto - Math.max(soma, somaS)) / 2} width={meio} height={Math.max(soma, somaS)} rx={5} className="oue-ue" />
      {desconto > 0 && <text x={x1} y={alto + 4} textAnchor="end" className="oue-eixo">Com o desconto de {milhoes(desconto)}</text>}
    </svg>
    </>
  );
}

export function PagaRecebe({ d }: { d: AnosOrcamento }) {
  const anos = useMemo(() => Object.keys(d), [d]);
  const ultimo = anos.at(-1)!;
  const { f, mudar } = useFiltros(INICIO);
  const ano = anos.includes(f.ano) ? f.ano : ultimo;
  const pais = NOME.has(f.pais) ? f.pais : "PT";
  const temNGEU = Number(ano) >= 2021;
  const ngeu = temNGEU && !!f.ngeu;
  const rnb = f.medida === "rnb";
  const [toca, setToca] = useState(false);
  useEffect(() => {
    if (!toca) return;
    const id = window.setInterval(() => mudar({ ano: anos[(anos.indexOf(ano) + 1) % anos.length] }), 1100);
    if (ano === ultimo) { window.clearInterval(id); setToca(false); }
    return () => window.clearInterval(id);
  }, [toca, ano, anos, ultimo, mudar]);
  const valor = (x: PaisOrcamento) => (rnb ? (saldo(x, ngeu) / x.y) * 100 : saldo(x, ngeu));
  const ordem = Object.entries(d[ano]).map(([c, x]) => ({ c, v: valor(x) })).sort((a, b) => a.v - b.v);
  const posto = new Map(ordem.map((o, i) => [o.c, i]));
  // A escala é a mesma em todos os anos, para se poder comparar; em euros é por raiz quadrada, senão só se via a Alemanha
  const topo = useMemo(() => Math.max(...Object.values(d).flatMap((x) => Object.values(x).map((v) => Math.abs(rnb ? (saldo(v, false) / v.y) * 100 : saldo(v, false))))), [d, rnb]);
  const pos = (v: number) => Math.sign(v) * Math.min(rnb ? Math.abs(v) / topo : Math.sqrt(Math.abs(v) / topo), 1);
  const x = d[ano][pais];
  const s = x ? saldo(x, ngeu) : 0;
  const p = NOME.get(pais)!;
  const texto = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${rnb ? pct(v) : milhoes(v)}`;
  return (
    <div className="oue">
      <div className="oue-comandos" data-sem-imagem="">
        <Seletor legenda="Ver" valor={f.medida} opcoes={[{ valor: "euros", rotulo: "Em euros" }, { valor: "rnb", rotulo: "Em % do rendimento nacional" }]} onMudar={(medida) => mudar({ medida })} />
        <div className="fl oue-caixa"><CampoCaixa rotulo="Incluir o NextGenerationEU" valor={ngeu} aoMudar={(v) => mudar({ ngeu: v ? "1" : "", ...(v && !temNGEU ? { ano: ultimo } : {}) })} /></div>
      </div>
      <div className="oue-ano" data-sem-imagem="">
        <button type="button" onClick={() => { if (!toca && ano === ultimo) mudar({ ano: anos[0] }); setToca(!toca); }} aria-label={toca ? "Parar" : "Ver em cada ano"}>
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">{toca ? <path d="M5 4h3.5v12H5zM11.5 4H15v12h-3.5z" fill="currentColor" /> : <path d="M6 3.5v13l10-6.5z" fill="currentColor" />}</svg>
        </button>
        <b>{ano}</b>
        <input type="range" min={0} max={anos.length - 1} value={anos.indexOf(ano)} aria-label="Ano" aria-valuetext={ano} onChange={(e) => { setToca(false); mudar({ ano: anos[Number(e.target.value)] }); }} />
      </div>
      <div className="oue-corpo">
        <div className="oue-corda">
          <p className="oue-titulos" aria-hidden="true"><span>Contribui mais do que recebe</span><span>Recebe mais do que contribui</span></p>
          <ol style={{ height: Object.keys(d[ultimo]).length * LINHA }}>
            {PAISES_UE.filter((q) => posto.has(q.codigo)).map((q) => {
              const i = posto.get(q.codigo)!;
              const v = ordem[i].v;
              const z = pos(v);
              return (
                <li key={q.codigo} style={{ transform: `translateY(${i * LINHA}px)`, order: i }} className={q.codigo === pais ? "escolhido" : q.codigo === "PT" ? "pt" : undefined}>
                  <button type="button" aria-pressed={q.codigo === pais} onClick={() => mudar({ pais: q.codigo })}>
                    <i className={v >= 0 ? "oue-fio recebe" : "oue-fio paga"} style={{ left: `calc(50% + ${Math.min(z, 0).toFixed(4)} * var(--corda))`, width: `calc(${Math.abs(z).toFixed(4)} * var(--corda))` }} />
                    <span className="oue-bandeira" style={{ left: `calc(50% + ${z.toFixed(4)} * var(--corda))` }}><Bandeira c={q.codigo} a={19} /></span>
                    {/* O nome afasta-se do eixo quando a bandeira está em cima dele */}
                    <span className={`oue-rotulo ${v >= 0 ? "esq" : "dir"}`} style={{ [v >= 0 ? "right" : "left"]: `calc(50% + max(12px, 24px - ${Math.abs(z).toFixed(4)} * var(--corda)))` }}>{q.nome}</span>
                    <span className={`oue-numero ${v >= 0 ? "dir" : "esq"}`} style={v >= 0 ? { left: `calc(50% + ${z.toFixed(4)} * var(--corda) + 25px)` } : { right: `calc(50% + ${(-z).toFixed(4)} * var(--corda) + 25px)` }}>{texto(v)}<span className="sr-only">, {v >= 0 ? "recebe mais do que paga" : "paga mais do que recebe"}</span></span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        <div className="oue-lado-pais">
          <div className="fl" data-sem-imagem=""><CampoEscolha rotulo="País" valor={pais} opcoes={PAISES_UE.map((q) => ({ valor: q.codigo, rotulo: q.nome }))} aoMudar={(c) => mudar({ pais: c })} /></div>
          {x ? <p className="oue-frase" aria-live="polite">Em {ano}, <b>{p.sujeito}</b> {p.plural ? "receberam" : "recebeu"} <b className="r">{porExtenso(milhoes(x.r + (ngeu ? x.n ?? 0 : 0)))}</b> e {p.plural ? "entregaram" : "entregou"} <b className="p">{porExtenso(milhoes(x.p))}</b>. A diferença, de <b>{porExtenso(milhoes(Math.abs(s)))}</b>, é {s >= 0 ? "positiva" : "negativa"} e corresponde a {pct(Math.abs(s / x.y) * 100)} do rendimento nacional.</p> : <p className="oue-frase">{p.sujeito.replace(/^./, (c) => c.toUpperCase())} ainda não {p.plural ? "estavam" : "estava"} na União em {ano}.</p>}
          <AoLongoDosAnos anos={anos} d={d} pais={pais} ano={ano} aoMudar={(a) => { setToca(false); mudar({ ano: a }); }} />
          <ul className="oue-legenda"><li><i className="r" />Fundos recebidos</li><li><i className="p" />Contribuição</li></ul>
          {x?.a && x.c && (
            <div className="oue-fitas-caixa">
              <h3>Contribuição e fundos recebidos, em {ano}</h3>
              <Fitas x={x} nome={p.nome} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
