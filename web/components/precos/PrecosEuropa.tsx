"use client";

/**
 * Quanto custam as mesmas coisas em cada país: a lista dos produtos (a bandeira de Portugal e a de outro país numa régua com a média da
 * União ao meio) escolhe o que se vê no mapa e na fila de bandeiras; carregar num país troca o país da comparação em toda a página.
 */
import { useMemo, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info, Ler } from "@/components/Info";
import { MapaZoom } from "@/components/MapaZoom";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { EUROPA_ALTURA, EUROPA_LARGURA, PAISES_MAPA } from "@/lib/mapaEuropa";
import { type DadosPrecos, GRUPOS_PRODUTOS, type PaisPrecos, type Produto, PRODUTOS } from "@/lib/precosEuropaTipos";
import { useLargura } from "@/lib/useLargura";
import { ListaEscolha } from "@/components/ListaEscolha";

const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const DE = 50, ATE = 150;
const regua = (v: number) => `${((Math.min(ATE, Math.max(DE, v)) - DE) / (ATE - DE)) * 100}%`;
/** Do mais claro, na média da União, ao mais escuro, em quem mais se afasta dela para cada lado. */
const cor = (v: number) => (v >= 100 ? `color-mix(in oklab, #8f2f12 ${Math.min(100, (v - 100) * 1.7 + 6)}%, #eceae4)` : `color-mix(in oklab, #0a4f66 ${Math.min(100, (100 - v) * 2.1 + 6)}%, #eceae4)`);
const contra = (v: number) => (Math.abs(v - 100) < 0.05 ? "o mesmo que na média da União" : `${v > 100 ? "mais" : "menos"} ${n1(Math.abs(v - 100))} % do que na média da União`);

export function PrecosEuropa({ dados, paises, frases }: { dados: DadosPrecos; paises: PaisPrecos[]; frases: React.ReactNode }) {
  const k = dados.anos.length - 1, ano = dados.anos[k];
  const [id, setId] = useState("A0101");
  const [com, setCom] = useState("ES");
  const [ordem, setOrdem] = useState<"tipo" | "preco">("tipo");
  const produto = PRODUTOS.find((p) => p.id === id)!;
  const outro = paises.find((p) => p.codigo === com)!;
  const valor = (p: string, g: string) => dados.produtos[p]?.[g]?.[k] ?? null;
  const grupos = useMemo(() => {
    const ha = (p: Produto) => dados.produtos[p.id]?.PT?.[k] !== null && dados.produtos[p.id] !== undefined;
    if (ordem === "tipo") return GRUPOS_PRODUTOS.map((g) => ({ nome: g.nome, produtos: g.produtos.filter(ha) }));
    return [{ nome: "Do mais caro ao mais barato, face à média da União", produtos: PRODUTOS.filter(ha).sort((a, b) => dados.produtos[b.id].PT[k]! - dados.produtos[a.id].PT[k]!) }];
  }, [ordem, dados, k]);
  const daUE = paises.filter((p) => p.ue && valor(id, p.codigo) !== null).sort((a, b) => valor(id, b.codigo)! - valor(id, a.codigo)!);
  const lugar = daUE.findIndex((p) => p.codigo === "PT") + 1;
  const [pt, ou] = [valor(id, "PT")!, valor(id, com)];

  return (
    <div className="prc">
      <div className="prc-comandos">
        <label className="so-estreito">Produto <ListaEscolha rotulo="Produto" valor={id} onEscolher={setId} opcoes={GRUPOS_PRODUTOS.flatMap((g) => g.produtos.map((p) => ({ valor: p.id, rotulo: p.nome, grupo: g.nome })))} /></label>
        <label>Comparar Portugal com <ListaEscolha rotulo="Comparar Portugal com" valor={com} onEscolher={setCom} opcoes={paises.filter((p) => p.codigo !== "PT").map((p) => ({ valor: p.codigo, rotulo: p.nome }))} /></label>
        <Seletor legenda="Ordenar" valor={ordem} onMudar={(v) => setOrdem(v as "tipo" | "preco")} opcoes={[{ valor: "tipo", rotulo: "Por tipo" }, { valor: "preco", rotulo: "Do mais caro" }]} />
      </div>
      <div className="prc-cima">
        <section aria-labelledby="prc-produtos" className="prc-lista">
          <TituloSeccao id="prc-produtos">Preços por produto, em {ano}<Info sobre="a régua"><Ler>Cada linha é um produto. A linha do meio é a média da União Europeia: à direita, custa mais; à esquerda, custa menos. As bandeiras são Portugal e o país com que se compara.</Ler>A linha do meio é a média da União. À direita, custa mais do que na média; à esquerda, custa menos. Escolha um produto para o ver no mapa.</Info></TituloSeccao>
          <p className="prc-cabeca" aria-hidden="true"><span>até 50</span><span>mais barato</span><span>UE 100</span><span>mais caro</span><span>150+</span></p>
          {grupos.map((g) => (
            <div key={g.nome} className="prc-grupo">
              <h3>{g.nome}</h3>
              <ul>
                {g.produtos.map((p) => {
                  const a = valor(p.id, "PT")!, b = valor(p.id, com);
                  return (
                    <li key={p.id}>
                      <button type="button" aria-pressed={p.id === id} onClick={() => setId(p.id)} data-dica={`${p.nome}\nPortugal: ${n1(a)}${b !== null ? `\n${outro.nome}: ${n1(b)}` : ""}\nMédia da União: 100`}>
                        <span>{p.nome}</span>
                        <i className="prc-pista" aria-hidden="true">
                          <em style={{ left: regua(Math.min(a, 100)), right: `calc(100% - ${regua(Math.max(a, 100))})`, background: cor(a > 100 ? 135 : 68) }} />
                          {b !== null && <u className="outro" style={{ left: regua(b) }}><BandeiraPais pais={com} largura={18} redonda /></u>}
                          <u style={{ left: regua(a) }}><BandeiraPais pais="PT" largura={22} redonda /></u>
                        </i>
                        <b>{n1(a)}</b>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>

        <div className="prc-lado">
        <section aria-labelledby="prc-mapa">
          <TituloSeccao id="prc-mapa" ler={<>A média da União é 100. Os países mais baratos estão a azul e os mais caros a vermelho: quanto mais forte a cor, maior a diferença.</>}>{produto.nome} em cada país</TituloSeccao>
          <p className="prc-frase" aria-live="polite">
            Um conjunto de bens que custa 100 € na média da União custa <b>{n1(pt)} €</b> em Portugal{ou !== null && <> e <b>{n1(ou)} €</b> {outro.em}</>}. Portugal é o {lugar > 1 ? `${lugar}.º ` : ""}mais caro dos {daUE.length}.
          </p>
          <div className="prc-mapa">
            <MapaZoom vista={`0 0 ${EUROPA_LARGURA} ${EUROPA_ALTURA}`} max={6} role="group" aria-label={`${produto.nome}: nível de preços em cada país`}>
              {PAISES_MAPA.map((m) => {
                const p = paises.find((x) => x.numerico === m.id), v = p ? valor(id, p.codigo) : null;
                if (!p || v === null) return <path key={m.id} d={m.d} className="fora" />;
                return <path key={m.id} d={m.d} className={p.codigo === "PT" ? "pt" : p.codigo === com ? "com" : undefined} style={{ fill: cor(v) }} data-dica={`${p.nome}: ${n1(v)}\n${contra(v)}`} onClick={() => { if (p.codigo !== "PT") setCom(p.codigo); }} />;
              })}
            </MapaZoom>
            <p className="prc-escala" aria-hidden="true"><span>50</span><i /><span>100</span><i /><span>150 ou mais</span></p>
          </div>
        </section>
        <Fila dados={dados} produto={produto} paises={paises} com={com} aoEscolher={setCom} k={k} />
        </div>
      </div>
      {frases}
      <Longa dados={dados} paises={paises} com={com} aoEscolher={setCom} />
    </div>
  );
}

/** As bandeiras de todos os países numa régua de preços: mudam de lugar quando se muda de produto. */
function Fila({ dados, produto, paises, com, aoEscolher, k }: { dados: DadosPrecos; produto: Produto; paises: PaisPrecos[]; com: string; aoEscolher: (g: string) => void; k: number }) {
  const [caixa, L] = useLargura<HTMLDivElement>(552);
  const l = paises.map((p) => ({ ...p, v: dados.produtos[produto.id][p.codigo]?.[k] ?? null })).filter((p): p is PaisPrecos & { v: number } => p.v !== null).sort((a, b) => a.v - b.v);
  const lo = Math.floor(Math.min(...l.map((p) => p.v)) / 10) * 10, hi = Math.ceil(Math.max(...l.map((p) => p.v)) / 10) * 10;
  const tam = L < 480 ? 24 : 28, x = (v: number) => tam / 2 + ((v - lo) / (hi - lo)) * (L - tam);
  const postos: { x: number; a: number }[] = [];
  const marcas = l.map((p) => { const px = x(p.v); let a = 0; while (postos.some((q) => q.a === a && Math.abs(q.x - px) < tam + 2)) a++; postos.push({ x: px, a }); return { ...p, px, a }; });
  const andares = Math.max(...postos.map((p) => p.a)) + 1;
  const passo = hi - lo > 160 ? 50 : hi - lo > 60 ? 25 : 10, ticks: number[] = [];
  for (let t = Math.ceil(lo / passo) * passo; t <= hi; t += passo) ticks.push(t);
  const [barato, caro] = [l[0], l[l.length - 1]];
  return (
    <section aria-labelledby="prc-fila">
      <TituloSeccao id="prc-fila" ler={<>Cada bandeira está no nível de preços do país: à esquerda os mais baratos e à direita os mais caros. A linha preta marca os 100, a média da União. As bandeiras empilhadas têm preços semelhantes.</>}>{produto.nome}: do mais barato ao mais caro</TituloSeccao>
      <p className="prc-frase">{produto.plural ? "Custam" : "Custa"} menos {barato.em} ({n1(barato.v)}) e mais {caro.em} ({n1(caro.v)}), com a média da União em 100.<span data-sem-imagem> Escolha uma bandeira para comparar esse país com Portugal.</span></p>
      <div ref={caixa} className="prc-fila" style={{ height: andares * (tam + 4) + 34 }}>
        {ticks.map((t) => <span key={t} className={`prc-tick${t === 100 ? " ue" : ""}`} style={{ left: x(t) }}><small>{t === 100 ? "UE 100" : t}</small></span>)}
        {paises.map((p) => {
          const m = marcas.find((q) => q.codigo === p.codigo);
          if (!m) return null;
          return (
            <button key={p.codigo} type="button" className={p.codigo === "PT" ? "pt" : p.codigo === com ? "com" : undefined} style={{ width: tam, height: tam, transform: `translate(${m.px - tam / 2}px, ${-m.a * (tam + 4)}px)` }}
              data-dica={`${p.nome}: ${n1(m.v)}\n${contra(m.v)}`} aria-label={`${p.nome}: ${n1(m.v)}`} onClick={() => { if (p.codigo !== "PT") aoEscolher(p.codigo); }}>
              <BandeiraPais pais={p.codigo} largura={tam} redonda />
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Consumo total das famílias, desde 1995: uma linha por país. */
function Longa({ dados, paises, com, aoEscolher }: { dados: DadosPrecos; paises: PaisPrecos[]; com: string; aoEscolher: (g: string) => void }) {
  const [caixa, L] = useLargura<HTMLDivElement>(1160);
  const { anos, valores } = dados.conjunto, n = anos.length;
  const [k, setK] = useState(n - 1);
  const A = L < 640 ? 320 : 400, D = L < 640 ? 8 : 130, vs = Object.values(valores).flat().filter((v): v is number => v !== null);
  const lo = Math.floor(Math.min(...vs) / 20) * 20, hi = Math.ceil(Math.max(...vs) / 20) * 20;
  const E = 38, x = (i: number) => E + (i / (n - 1)) * (L - D - E), y = (v: number) => A - ((v - lo) / (hi - lo)) * A;
  const linha = (g: string) => { let d = ""; valores[g]?.forEach((v, i) => { if (v !== null) d += `${d && valores[g][i - 1] !== null ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; }); return d; };
  const outro = paises.find((p) => p.codigo === com)!;
  const [a, b] = [valores.PT[k], valores[com]?.[k] ?? null];
  // Os nomes no fim das linhas, sem ficarem um por cima do outro
  const fim = [["PT", "Portugal", valores.PT[n - 1]], [com, outro.nome, valores[com]?.[n - 1] ?? null], ["EU", "Média da UE", 100]] as [string, string, number | null][];
  const nomes = fim.filter((f): f is [string, string, number] => f[2] !== null).sort((p, q) => q[2] - p[2]).map(([g, nome, v]) => ({ g, nome, v, y: y(v) }));
  for (let i = 1; i < nomes.length; i++) nomes[i].y = Math.max(nomes[i].y, nomes[i - 1].y + 20);
  return (
    <section aria-labelledby="prc-longa">
      <TituloSeccao id="prc-longa" ler={<>Cada linha é um país e a média da União é a linha dos 100. Os países acima da linha são mais caros do que a média e os países abaixo são mais baratos.</>}>Consumo total das famílias, desde {anos[0]}</TituloSeccao>
      <p className="prc-frase" aria-live="polite">Em {anos[k]}, {a !== null && <>Portugal estava em <b>{n1(a)}</b></>}{b !== null && <> e {outro.nome} em <b>{n1(b)}</b></>}, com a média da União em 100.</p>
      <div ref={caixa} className="prc-longa">
        <svg data-denso data-sem-dica width={L} height={A + 26} viewBox={`0 0 ${L} ${A + 26}`} role="img" aria-label={`Nível de preços de ${anos[0]} a ${anos[n - 1]}`}
          onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setK(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left - E) / (L - D - E)) * (n - 1))))); }}>
          {Array.from({ length: (hi - lo) / 20 + 1 }, (_, i) => lo + i * 20).map((t) => <g key={t} className={t === 100 ? "ue" : "tick"}><line x1={E} x2={L - D} y1={y(t)} y2={y(t)} /><text x={E - 9} y={Math.max(y(t) + 4, 10)} textAnchor="end">{t}</text></g>)}
          {paises.filter((p) => p.codigo !== "PT" && p.codigo !== com).map((p) => <path key={p.codigo} d={linha(p.codigo)} className="outro" onClick={() => aoEscolher(p.codigo)} />)}
          <path d={linha(com)} className="com" /><path d={linha("PT")} className="pt" />
          <line x1={x(k)} x2={x(k)} y1={0} y2={A} className="cursor" />
          {b !== null && <circle cx={x(k)} cy={y(b)} r={5} className="com" />}{a !== null && <circle cx={x(k)} cy={y(a)} r={6} className="pt" />}
          {anos.map((t, i) => (i % 5 === 0 || i === k ? <text key={t} x={Math.min(Math.max(x(i), 14), D > 20 ? L - D : L - 17)} y={A + 20} textAnchor="middle" className={i === k ? "ativo" : "ano"} display={i !== k && Math.abs(i - k) < 2 ? "none" : undefined}>{t}</text> : null))}
          {D > 20 && nomes.map((q) => <text key={q.g} x={L - D + 10} y={q.y + 5} className={`nome ${q.g === "PT" ? "pt" : q.g === com ? "com" : "ue"}`}>{q.nome}</text>)}
        </svg>
      </div>
      <ul className="prc-chave"><li className="pt"><i />Portugal</li><li className="com"><i />{outro.nome}</li><li><i />Outros países</li></ul>
    </section>
  );
}
