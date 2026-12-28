"use client";

/** A caixa com o código de barras, o talão que se imprime a cada leitura e o globo com os países: tudo com o mesmo ano, sentido e produto. */
import { useEffect, useMemo, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Globo, type Arco, type Pele } from "@/components/globo/Globo";
import { geoMundo, type Ponto } from "@/components/globo/geo";
import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { TituloSeccao } from "@/components/TituloSeccao";
import { curtos, euros, milhoes, SETORES, type Familia, type PaisComercio, type Sentido } from "@/lib/comercioMundoTipos";

import { CodigoBarras } from "./CodigoBarras";
import { ListaEscolha } from "@/components/ListaEscolha";

const PELE: Pele = { mar: "#eaf1fd", terra: "#e2d3bd", fronteira: "#ffffff", grelha: "rgb(23 100 242 / 0.13)", casa: "#0b2257", carga: "#c08a4e", aro: "#cbdaf5" };
const TONS = ["#dcc19a", "#cfa26b", "#b98147", "#94602c", "#6b4119"];
const COR: Record<Sentido, string> = { exp: "#1764f2", imp: "#f2593d" };
const pct = (v: number) => `${v < 10 ? v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 }) : Math.round(v)}\u00a0%`;
const lista = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} e ${l.at(-1)}` : l[0]);

export function Comercio({ anos, total, familias, paises, fonte, children }: { anos: number[]; total: Record<Sentido, number[]>; familias: Familia[]; paises: Record<string, PaisComercio>; fonte: React.ReactNode; children: React.ReactNode }) {
  const fim = anos.length - 1, [k, setK] = useState(fim), [s, setS] = useState<Sentido>("exp"), [id, setId] = useState("carros"), [anda, setAnda] = useState(false), [soProduto, setSoProduto] = useState(false), [pais, setPais] = useState<string | null>(null);
  useEffect(() => { if (!anda) return; const t = setInterval(() => setK((x) => { if (x >= fim) { setAnda(false); return x; } return x + 1; }), 260); return () => clearInterval(t); }, [anda, fim]);
  const vende = s === "exp", f = familias.find((x) => x.id === id)!, T = total[s][k], v = f[s][k], ordenadas = useMemo(() => [...familias].sort((a, b) => b[s][k] - a[s][k]), [familias, s, k]), lugar = ordenadas.indexOf(f) + 1;
  const barras = useMemo(() => familias.map((x) => ({ id: x.id, nome: x.nome, grupo: x.setor, v: x[s][k] })), [familias, s, k]), grupos = Object.fromEntries(Object.entries(SETORES).map(([a, b]) => [a, b.curto]));
  const quem = (vende ? f.paraOnde : f.deOnde).slice(0, 3).map(([c]) => paises[c]?.nome).filter(Boolean) as string[];

  return (
    <>
      <div className="vc-caixa">
        <header className="vc-cabeca">{children}<svg className="vc-carimbos" viewBox="0 0 330 100" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round"><rect x="4" y="4" width="92" height="92" rx="4" /><path d="M32 74V32m-13 14 13-15 13 15M68 74V32M55 46l13-15 13 15M18 84h64" /><rect x="118" y="4" width="92" height="92" rx="4" /><path d="M144 22h40l-4 26a16 16 0 0 1-32 0zM164 64v18m-14 0h28M170 22l-7 12 9 6-7 12" /><rect x="232" y="4" width="92" height="92" rx="4" /><path d="M246 56a32 30 0 0 1 64 0zM278 26v-6M278 56v20a7 7 0 0 0 14 0M256 74l-3 7M264 82l-3 7M300 74l-3 7" /></g></svg></header>
        <section data-fundo="amarelo" aria-labelledby="vc-leitor">
        <TituloSeccao id="vc-leitor" ler={<>Cada barra é um produto e a sua largura é proporcional ao valor. As barras estão agrupadas por famílias de produtos, com o nome por baixo. Passe o rato ou toque numa barra para ver o detalhe do produto.</>}>{`${vende ? "Exportações" : "Importações"} de bens por produto, em ${anos[k]}`}</TituloSeccao>
        <div className="vc-mesa">
          <div className="vc-etiqueta">
            <div className="vc-de"><p><span>De</span><b key={`d${s}`}>{vende ? "Portugal" : "o mundo"}</b></p><p><span>Para</span><b key={`p${s}`}>{vende ? "o mundo" : "Portugal"}</b></p>
              <div className="vc-sentido" role="radiogroup" aria-label="Sentido" data-sem-imagem=""><button type="button" role="radio" aria-checked={vende} onClick={() => setS("exp")}>Exportações</button><button type="button" role="radio" aria-checked={!vende} onClick={() => setS("imp")}>Importações</button></div></div>
            <CodigoBarras barras={barras} grupos={grupos} escolhida={id} aoEscolher={setId} dizer={(b) => `${b.nome}: ${euros(b.v)}, ${pct((b.v / T) * 100)}`} />
            <p className="vc-digitos"><b>{Math.round(T).toLocaleString("pt-PT", { useGrouping: "always" })}</b> milhões de euros de bens em {anos[k]}</p>
            <div className="vc-tempo" data-sem-imagem=""><button type="button" onClick={() => { if (anda) { setAnda(false); return; } if (k >= fim) setK(0); setAnda(true); }} aria-label={anda ? "Parar" : `Ver de ${anos[0]} até ${anos[fim]}`}><svg viewBox="0 0 24 24" aria-hidden="true">{anda ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}</svg></button>
              <label style={{ "--p": k / fim } as React.CSSProperties}><span className="sr-only">Ano</span><input type="range" min={0} max={fim} value={k} aria-valuetext={String(anos[k])} onChange={(e) => { setAnda(false); setK(+e.target.value); }} /></label><output>{anos[k]}</output></div>
          </div>
          <div className="vc-impressora"><i aria-hidden="true" />
            <div className="vc-talao" key={`${s}-${id}`} aria-live="polite"><h2>{f.nome}</h2><p className="vc-valor"><b>{milhoes(v)}</b> milhões de euros</p>
              <dl><div><dt>Lugar</dt><dd>{lugar}.º de {familias.length}</dd></div><div><dt>{vende ? "Das exportações" : "Das importações"}</dt><dd>{pct((v / T) * 100)}</dd></div>{f[s][0] > 0 && <div><dt>Em {anos[0]}</dt><dd>{milhoes(f[s][0])} M€</dd></div>}<div><dt>{vende ? "Compras" : "Vendas"} em {anos[k]}</dt><dd>{milhoes(f[vende ? "imp" : "exp"][k])} M€</dd></div></dl>
              {quem.length > 0 && <p>{vende ? `Principais destinos: ${lista(quem)}.` : `Principais origens: ${lista(quem)}.`}</p>}
              <button type="button" data-sem-imagem="" onClick={() => { setSoProduto(true); setPais(null); document.getElementById("vc-globo")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }}>Ver no globo</button>
              <ol>{ordenadas.slice(0, 7).map((x) => <li key={x.id} data-aqui={x.id === id ? "" : undefined}><span>{x.nome}</span><b>{milhoes(x[s][k])}</b></li>)}<li className="vc-soma"><span>Total</span><b>{Math.round(T).toLocaleString("pt-PT", { useGrouping: "always" })}</b></li></ol></div></div>
        </div>
        <p className="org-fonte">{fonte}</p>
        </section>
      </div>
      <Paises {...{ anos, familias, paises, k: soProduto ? fim : k, s, setS, f: soProduto ? f : null, limpar: () => setSoProduto(false), escolher: (x: string) => { setId(x); setSoProduto(true); }, pais, setPais, total, fonte }} />
    </>
  );
}

function Paises({ anos, familias, paises, k, s, setS, f, limpar, escolher, pais, setPais, total, fonte }: { anos: number[]; familias: Familia[]; paises: Record<string, PaisComercio>; k: number; s: Sentido; setS: (s: Sentido) => void; f: Familia | null; limpar: () => void; escolher: (id: string) => void; pais: string | null; setPais: (p: string | null) => void; total: Record<Sentido, number[]>; fonte: React.ReactNode }) {
  const [centros, setCentros] = useState<Map<string, Ponto> | null>(null), vende = s === "exp";
  useEffect(() => { let vivo = true; void geoMundo().then((g) => { if (vivo) setCentros(g.centros); }); return () => { vivo = false; }; }, []);
  const lista = useMemo(() => (f ? (vende ? f.paraOnde : f.deOnde).filter(([c]) => paises[c]) : Object.entries(paises).map(([c, p]) => [c, p[s][k]] as [string, number]).sort((a, b) => b[1] - a[1])), [f, vende, paises, s, k]);
  const T = f ? f[s][k] : total[s][k], maior = lista[0]?.[1] || 1, valor = useMemo(() => new Map(lista), [lista]), cor = COR[s];
  const chave = `${s}-${f?.id ?? "tudo"}-${centros ? 1 : 0}`, topo = lista.slice(0, f ? 10 : 18).map(([c]) => c).join();
  const arcos = useMemo<Arco[]>(() => (centros ? topo.split(",").filter((c) => centros.has(c)).map((c) => { const p = centros.get(c)!, casa: Ponto = [-8.2, 39.6]; return { id: c, de: vende ? casa : p, para: vende ? p : casa, peso: Math.max(1.2, 8 * Math.sqrt((valor.get(c) ?? 0) / maior)), cor }; }) : []), [centros, topo, valor, vende, maior, cor]);
  const olhar = useMemo<Ponto>(() => { const p = pais && centros?.get(pais); return p ? [(p[0] - 8) / 1.6, Math.max(-35, Math.min(45, (p[1] + 36) / 2))] : [2, 34]; }, [pais, centros]);
  const p = pais ? paises[pais] : null, pv = pais ? (valor.get(pais) ?? 0) : 0, nomes = new Map(familias.map((x) => [x.id, x.nome]));
  return (
    <section className="vc-paises" aria-labelledby="vc-globo">
      <TituloSeccao id="vc-globo" ler={<>Cada linha liga Portugal a um dos principais destinos das exportações; quanto mais larga, maior o valor. Os países mais escuros têm os valores mais altos. Arraste o globo para o rodar e use os botões para ver as importações.</>}>{f ? `${f.nome}: ${vende ? "para onde vão" : "de onde vêm"}` : vende ? "Destino das exportações" : "Origem das importações"}</TituloSeccao>
      <div className="vc-filtros" data-sem-imagem=""><div className="vc-sentido" role="radiogroup" aria-label="Sentido"><button type="button" role="radio" aria-checked={vende} onClick={() => setS("exp")}>Exportações</button><button type="button" role="radio" aria-checked={!vende} onClick={() => setS("imp")}>Importações</button></div>
        <ListaEscolha rotulo="Produto" valor={f?.id ?? ""} onEscolher={(v) => (v ? escolher(v) : limpar())} opcoes={[{ valor: "", rotulo: "Todos os produtos" }, ...[...familias].sort((a, b) => a.nome.localeCompare(b.nome, "pt")).map((x) => ({ valor: x.id, rotulo: x.nome }))]} /></div>
      <div className="vc-mundo">
        <Globo arcos={arcos} pele={PELE} centro="PT" olhar={olhar} lado={640} chave={chave} escolhido={pais} aoEscolher={setPais} cor={(iso) => { const x = valor.get(iso); return x === undefined || x <= 0 ? undefined : TONS[Math.max(0, Math.min(4, Math.floor(5 + Math.log10(x / maior) * 1.7)))]; }} dizer={(iso) => (paises[iso] ? `${paises[iso].nome}: ${valor.has(iso) ? curtos(valor.get(iso)!) : f ? "fora dos dez maiores" : "nada"}` : null)} rotulo={`Globo: ${lista.slice(0, 5).map(([c, x]) => `${paises[c].nome}, ${euros(x)}`).join("; ")}`} />
        <div className="vc-lado">
          {p ? <div className="vc-pais" key={pais}><h3><BandeiraPais pais={pais!} largura={44} redonda />{p.nome}<button type="button" onClick={() => setPais(null)} aria-label="Voltar à lista" data-sem-imagem="">×</button></h3>
            <p className="vc-pais-valor"><b>{valor.has(pais!) ? milhoes(pv) : "–"}</b> milhões de euros em {anos[k]}, {pct((pv / T) * 100)} das {vende ? "exportações" : "importações"}{f ? ` de ${f.nome.toLowerCase()}` : ""}</p>
            <LinhaAnos anos={anos.map(String)} linhas={[{ nome: "Exportações", valores: p.exp, cor: COR.exp }, { nome: "Importações", valores: p.imp, cor: COR.imp }]} formatar={(x) => `${milhoes(x)} M€`} rotulo={`Exportações e importações de Portugal: ${p.nome}, de ${anos[0]} a ${anos.at(-1)}`} altura={190} ano={k} area={false} />
            <dl><div><dt>Produtos mais exportados</dt><dd>{p.topExp.map((x) => nomes.get(x)).join(", ") || "Nada"}</dd></div><div><dt>Produtos mais importados</dt><dd>{p.topImp.map((x) => nomes.get(x)).join(", ") || "Nada"}</dd></div></dl></div>
            : <><p className="vc-ano">{anos[k]}, em milhões de euros</p><ol>{lista.slice(0, 10).map(([c, x]) => <li key={c}><button type="button" onClick={() => setPais(c)}><BandeiraPais pais={c} largura={26} redonda /><span>{paises[c].nome}</span><i style={{ width: `${(x / maior) * 100}%`, background: cor }} /><b>{milhoes(x)}</b></button></li>)}</ol></>}
        </div>
      </div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
