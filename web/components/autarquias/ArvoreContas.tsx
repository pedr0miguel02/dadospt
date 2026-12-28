"use client";

/**
 * Árvore de decomposição das contas de uma câmara (ou de todas): a receita cobrada ou a despesa paga abre-se,
 * ramo a ramo, nas rubricas da classificação económica (capítulo, grupo, artigo, subartigo, alínea), como a
 * DGAL as publica. Cada ramo diz o valor e o peso no ramo de cima; o quadro por cima dá a evolução do ramo
 * em foco, ano a ano.
 *
 * Os dados chegam de /dados/contas/<código>.json (ficheiros estáticos), só quando a árvore aparece.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { BarrasPeriodos } from "@/components/GraficosPeriodo";
import { Seletor } from "@/components/Seletor";
import { SeletorPeriodo } from "@/components/SeletorPeriodo";
import type { ContasDetalhe } from "@/lib/contasCamaras";

const eur = (v: number) => (Math.abs(v) >= 999_995_000
  ? `${(v / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 2 })} mil M€`
  : Math.abs(v) >= 999_950
    ? `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} M€`
    : Math.abs(v) >= 1e3
      ? `${Math.round(v / 1e3).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ")} mil €`
      : `${Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" })} €`);
const pct = (v: number, t: number) => {
  const p = (v / t) * 100;
  return `${p < 1 && p > 0 ? "< 1" : Math.round(p).toLocaleString("pt-PT", { useGrouping: "always" })} %`;
};
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const RAIZ = "raiz";
/** O saldo da gerência anterior não é receita do ano (fica de fora, como no gráfico do fluxo). */
const FORA = new Set(["1600000000"]);
const POR_COLUNA = 8;

function nivel(c: string): number {
  let n = 5;
  while (n > 1 && c.slice(2 * (n - 1), 2 * n) === "00") n--;
  return n;
}
const pai = (c: string) => { const n = nivel(c); return n > 1 ? c.slice(0, 2 * (n - 1)).padEnd(10, "0") : RAIZ; };

interface Ligacao { d: string; largura: number; ativa: boolean }

export function ArvoreContas({ codigo, nome, todas = false }: { codigo: string; nome: string; todas?: boolean }) {
  const [dados, setDados] = useState<ContasDetalhe | null>(null);
  const [erro, setErro] = useState(false);
  const [lado, setLado] = useState<"r" | "d">("r");
  const [ano, setAno] = useState<string | null>(null);
  const [caminho, setCaminho] = useState<string[] | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [abertas, setAbertas] = useState<Set<string>>(new Set());
  const caixa = useRef<HTMLDivElement>(null);
  const conteudo = useRef<HTMLDivElement>(null);
  const [ligacoes, setLigacoes] = useState<Ligacao[]>([]);
  const [largo, setLargo] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 1100px)");
    const ver = () => setLargo(q.matches);
    ver();
    q.addEventListener("change", ver);
    return () => q.removeEventListener("change", ver);
  }, []);

  // Pede os dados só quando a árvore está perto do ecrã
  useEffect(() => {
    setDados(null);
    setErro(false);
    setCaminho(null);
    const el = caixa.current;
    if (!el) return;
    let vivo = true;
    const pedir = () => fetch(`/dados/contas/${codigo}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: ContasDetalhe) => { if (vivo) setDados(d); })
      .catch(() => { if (vivo) setErro(true); });
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); pedir(); } }, { rootMargin: "400px" });
    io.observe(el);
    return () => { vivo = false; io.disconnect(); };
  }, [codigo]);

  const anos = dados?.anos ?? [];
  const i = Math.max(0, anos.indexOf(ano ?? anos[anos.length - 1]));
  const valores = dados?.[lado] ?? {};
  const nomes = dados?.nomes[lado] ?? {};
  const v = (c: string) => (c === RAIZ ? raiz(i) : valores[c]?.[i] ?? 0);
  function raiz(k: number) {
    return Object.entries(valores).reduce((t, [c, vs]) => (nivel(c) === 1 && !FORA.has(c) ? t + (vs[k] ?? 0) : t), 0);
  }

  // Filhos de cada ramo, do maior para o menor no ano escolhido (só os que têm valor)
  const filhos = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const c of Object.keys(valores)) {
      if (FORA.has(c)) continue;
      const p = pai(c);
      if (!m.has(p)) m.set(p, []);
      m.get(p)!.push(c);
    }
    return m;
  }, [valores]);
  const filhosDe = (c: string) => (filhos.get(c) ?? []).filter((f) => (valores[f]?.[i] ?? 0) > 0).sort((a, b) => (valores[b][i] ?? 0) - (valores[a][i] ?? 0));

  // Começa aberta no maior capítulo; ao mudar de ano, o caminho para onde já não há valores
  const inicial = filhosDe(RAIZ)[0];
  const escolhidos = (caminho ?? (inicial ? [inicial] : [])).filter((c, k, todos) => (valores[c]?.[i] ?? 0) > 0 && (k === 0 || pai(c) === todos[k - 1]));
  // Num ecrã largo cabem três colunas: a terceira mostra o que está dentro do maior ramo da segunda
  const seguinte = largo && escolhidos.length === 1 ? filhosDe(escolhidos[0])[0] : undefined;
  const cam = seguinte ? [...escolhidos, seguinte] : escolhidos;
  const colunas = [RAIZ, ...cam].map((p) => ({ pai: p, itens: filhosDe(p) })).filter((c) => c.itens.length);
  const foco = sobre ?? escolhidos[escolhidos.length - 1] ?? RAIZ;
  const total = raiz(i);
  const rotuloRaiz = lado === "r" ? "Receita cobrada" : "Despesa paga";
  const nomeDe = (c: string) => (c === RAIZ ? rotuloRaiz : maiuscula(nomes[c] ?? c));

  const escolher = (c: string, coluna: number) => {
    const novo = cam.slice(0, coluna);
    setCaminho(escolhidos[coluna] === c ? novo : [...novo, c]);
  };

  // As ligações entre o ramo escolhido e os seus filhos (desenhadas depois de a árvore estar no ecrã)
  const chave = `${codigo}|${lado}|${i}|${cam.join(">")}|${[...abertas].join(",")}|${dados ? 1 : 0}`;
  useLayoutEffect(() => {
    const el = conteudo.current;
    if (!el) return;
    const medir = () => {
      const base = el.getBoundingClientRect();
      const res: Ligacao[] = [];
      for (const col of colunas) {
        const p = el.querySelector<HTMLElement>(`[data-ramo="${col.pai}"]`);
        if (!p || p.offsetParent === null) continue;
        const pr = p.getBoundingClientRect();
        const x0 = pr.right - base.left;
        const y0 = pr.top + pr.height / 2 - base.top;
        const vp = v(col.pai) || 1;
        el.querySelectorAll<HTMLElement>(`[data-pai="${col.pai}"]`).forEach((f) => {
          const fr = f.getBoundingClientRect();
          const x1 = fr.left - base.left;
          const y1 = fr.top + fr.height / 2 - base.top;
          const m = (x0 + x1) / 2;
          const c = f.dataset.ramo!;
          res.push({ d: `M${x0.toFixed(1)},${y0.toFixed(1)} C${m.toFixed(1)},${y0.toFixed(1)} ${m.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`, largura: 1 + 7 * Math.sqrt(Math.min(1, v(c) / vp)), ativa: cam.includes(c) });
        });
      }
      setLigacoes(res);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  // Ao abrir um ramo, a árvore desliza para mostrar a coluna nova
  const nColunas = colunas.length;
  useEffect(() => {
    const el = caixa.current?.querySelector<HTMLElement>(".arv-rolo");
    if (el && caminho !== null) el.scrollTo({ left: el.scrollWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [nColunas, caminho]);

  const antepassados = (c: string) => { const res: string[] = []; for (let p = pai(c); ; p = pai(p)) { res.unshift(p); if (p === RAIZ) break; } return res; };
  const serieFoco = anos.map((a, k) => ({ a, v: foco === RAIZ ? raiz(k) : valores[foco]?.[k] ?? null }));
  const paiFoco = foco === RAIZ ? null : pai(foco);

  return (
    <div ref={caixa} className={`arv arv-${lado}`}>
      <div className="arv-controlos">
        <Seletor legenda="Ver" opcoes={[{ valor: "r", rotulo: "Receita" }, { valor: "d", rotulo: "Despesa" }]} valor={lado} onMudar={(x) => { setLado(x as "r" | "d"); setCaminho(null); setSobre(null); }} />
        {anos.length > 1 && <SeletorPeriodo legenda="Ano" opcoes={anos.map((a) => ({ valor: a, rotulo: a }))} valor={anos[i]} onMudar={setAno} />}
      </div>
      {!dados ? (
        <p className="arv-espera">{erro ? "Não foi possível carregar as contas. Tente novamente mais tarde." : "A carregar as contas…"}</p>
      ) : (
        <>
          <div className="arv-foco" aria-live="polite">
            <div className="arv-foco-texto">
              {paiFoco && <p className="arv-foco-caminho">{antepassados(foco).map(nomeDe).join(" › ")}</p>}
              <p className="arv-foco-nome">{nomeDe(foco)}</p>
              <p className="arv-foco-valor">
                <b>{eur(v(foco))}</b> em {anos[i]}
                {paiFoco && <>, {pct(v(foco), v(paiFoco) || 1)} {paiFoco === RAIZ ? (lado === "r" ? "da receita cobrada" : "da despesa paga") : <>de «{nomeDe(paiFoco)}»</>}</>}
                {paiFoco && paiFoco !== RAIZ && <>, {pct(v(foco), total || 1)} {lado === "r" ? "da receita" : "da despesa"}</>}
              </p>
            </div>
            <BarrasPeriodos
              key={`${foco}|${lado}|${i}`}
              periodos={serieFoco.map(({ a, v: x }) => ({ curto: a, longo: a, partes: x ? [x] : [], linhas: [{ nome: "Valor", valor: x ? eur(x) : "sem valor" }] }))}
              classes={["arv-barra-ano"]}
              rotulo={`${nomeDe(foco)}, em cada ano`}
              altura={64}
              inicial={i}
              classe="arv-anos"
            />
          </div>
          <nav className="arv-migalhas" aria-label="Ramos abertos">
            {[RAIZ, ...cam].map((c, k) => (
              <button key={c} type="button" aria-current={k === cam.length ? "true" : undefined} onClick={() => setCaminho(cam.slice(0, k))}>{nomeDe(c)}</button>
            ))}
          </nav>
          <div className="arv-rolo">
            <div ref={conteudo} className="arv-colunas" onPointerLeave={() => setSobre(null)}>
              <svg className="arv-ligacoes" aria-hidden="true">
                {ligacoes.map((l, k) => <path key={k} d={l.d} strokeWidth={l.largura} className={l.ativa ? "ativa" : undefined} />)}
              </svg>
              <div className="arv-coluna arv-coluna-raiz">
                <button type="button" className="arv-ramo arv-raiz" data-ramo={RAIZ} aria-pressed={cam.length === 0} onClick={() => setCaminho([])} onPointerEnter={() => setSobre(RAIZ)}>
                  <span className="arv-ramo-nome">{rotuloRaiz}</span>
                  <span className="arv-ramo-valor">{eur(total)}</span>
                  <span className="arv-ramo-sub">{todas ? `${(dados.camaras?.[i] ?? 0).toLocaleString("pt-PT", { useGrouping: "always" })} câmaras, ${anos[i]}` : `${nome}, ${anos[i]}`}</span>
                </button>
              </div>
              {colunas.map((col, k) => {
                const vp = v(col.pai) || 1;
                const ver = abertas.has(col.pai) ? col.itens : col.itens.slice(0, POR_COLUNA);
                const escondidos = col.itens.length - ver.length;
                const escolhido = cam[k];
                if (escolhido && !ver.includes(escolhido)) ver.push(escolhido);
                return (
                  <div key={col.pai} className={`arv-coluna${k === colunas.length - 1 ? " ultima" : ""}`}>
                    <p className="arv-coluna-titulo">{["Capítulo", "Grupo", "Artigo", "Subartigo", "Alínea"][k] ?? ""}</p>
                    {ver.map((c) => {
                      const temFilhos = filhosDe(c).length > 0;
                      return (
                        <button
                          key={c}
                          type="button"
                          className={`arv-ramo${escolhido === c ? " escolhido" : ""}${sobre === c ? " sobre" : ""}`}
                          data-ramo={c}
                          data-pai={col.pai}
                          aria-pressed={escolhido === c}
                          title={nomeDe(c)}
                          onClick={() => escolher(c, k)}
                          onPointerEnter={(e) => { if (e.pointerType === "mouse") setSobre(c); }}
                        >
                          <span className="arv-ramo-nome">{nomeDe(c)}</span>
                          <span className="arv-ramo-valor">{eur(v(c))} <small>{pct(v(c), vp)}</small></span>
                          <span className="arv-ramo-barra" aria-hidden="true"><i style={{ width: `${Math.min(100, (v(c) / vp) * 100)}%` }} /></span>
                          {temFilhos && <span className="arv-ramo-mais" aria-hidden="true" />}
                          {temFilhos && <span className="sr-only">, abrir</span>}
                        </button>
                      );
                    })}
                    {escondidos > 0 && (
                      <button type="button" className="arv-mais" onClick={() => setAbertas((s) => new Set(s).add(col.pai))}>
                        Mais {escondidos} {escondidos === 1 ? "rubrica" : "rubricas"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
