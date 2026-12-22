"use client";

/**
 * Um indicador à escolha nos concelhos de um distrito ou de uma região: o mapa ampliado e, ao lado, todos os concelhos do país
 * numa linha, com os do grupo a cor. Passar por um concelho num dos desenhos marca-o no outro. As cores do mapa comparam com
 * todos os concelhos do país, não só com os vizinhos.
 */
import { useEffect, useMemo, useState } from "react";

import { NuvemCamaras } from "@/components/graficos/NuvemCamaras";
import { ListaPendente } from "@/components/ListaPendente";
import { MapaZoom } from "@/components/MapaZoom";
import { classesMapa } from "@/lib/escalaMapa";
import { numero, partesDoValor } from "@/lib/formato";
import { geometria as carregar, type FormaArea } from "@/lib/mapaTerritorio";
import { periodoLongo } from "@/lib/periodos";
import type { Frequencia } from "@/lib/tipos";

import "./territorio.css";

export interface IndicadorEscolha { id: string; nome: string; temaNome: string; tema: string; href: string }
interface Mapa { periodos: string[]; frequencia: Frequencia; unidade: string; casas: number; valores: Record<string, Record<string, number>>; total: Record<string, number> }

type Caixa = [number, number, number, number];
function caixaDe(d: string): Caixa {
  let c: Caixa = [Infinity, Infinity, -Infinity, -Infinity];
  for (const m of d.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)) {
    const [x, y] = [Number(m[1]), Number(m[2])];
    c = [Math.min(c[0], x), Math.min(c[1], y), Math.max(c[2], x), Math.max(c[3], y)];
  }
  return c;
}

export function MapaNuvem({ indicadores, inicial, concelhos, nomeGrupo, pasta = "/concelhos" }: {
  indicadores: IndicadorEscolha[];
  inicial: string;
  concelhos: { codigo: string; nome: string; slug: string }[];
  nomeGrupo: string;
  pasta?: string;
}) {
  const [id, setId] = useState(inicial);
  const [dados, setDados] = useState<{ id: string; m: Mapa } | null>(null);
  const [formas, setFormas] = useState<FormaArea[] | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  const [erro, setErro] = useState(false);
  useEffect(() => { let vivo = true; carregar("concelho", null, false).then((g) => { if (vivo) setFormas(g.formas); }); return () => { vivo = false; }; }, []);
  useEffect(() => {
    let vivo = true;
    setErro(false);
    fetch(`/dados/mapa/${id}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((m: Mapa) => { if (vivo) setDados({ id, m }); }).catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [id]);
  const codigos = useMemo(() => concelhos.map((c) => c.codigo), [concelhos]);
  const nomes = useMemo(() => new Map((formas ?? []).map((f) => [f.codigo, f.nome])), [formas]);
  const ind = indicadores.find((i) => i.id === id)!;
  const m = dados?.m;
  // O período mais recente com valor em pelo menos metade dos concelhos do grupo
  const periodo = m ? [...m.periodos].reverse().find((p) => codigos.filter((c) => m.valores[p]?.[c] !== undefined).length >= codigos.length / 2) ?? m.periodos[m.periodos.length - 1] : "";
  const linhas = useMemo(() => (m ? Object.entries(m.valores[periodo] ?? {}).map(([codigo, valor]) => ({ codigo, valor })) : []), [m, periodo]);
  const { porCodigo, classes } = useMemo(() => classesMapa(linhas), [linhas]);
  const escrever = (v: number) => { if (!m) return ""; const p = partesDoValor(v, m.unidade, m.casas); return `${p.numero}${p.sufixo ? (p.sufixo === "%" ? " %" : ` ${p.sufixo}`) : ""}`; };
  const curto = (v: number) => (m ? `${Math.abs(v) >= 1e6 ? `${numero(v / 1e6, 1)} M` : numero(v, Number.isInteger(v) ? 0 : m.casas)}${m.unidade === "%" ? " %" : ""}` : "");
  const pontos = useMemo(() => linhas.filter((l) => nomes.has(l.codigo)).map((l) => ({ codigo: l.codigo, nome: nomes.get(l.codigo)!, valor: l.valor })), [linhas, nomes]);
  const valores = pontos.map((p) => p.valor).sort((a, b) => a - b);
  // Valores que vão de unidades a milhares só se veem numa escala logarítmica
  const log = valores.length > 0 && valores[0] > 0 && valores[valores.length - 1] / valores[Math.floor(valores.length / 2)] > 12;
  const dentro = formas?.filter((f) => codigos.includes(f.codigo)) ?? [];
  const vista = useMemo(() => {
    if (!dentro.length) return null;
    let [x0, y0, x1, y1] = dentro.map((f) => caixaDe(f.d)).reduce((a, c) => [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])]);
    const f = Math.max(x1 - x0, y1 - y0) * 0.05;
    [x0, y0, x1, y1] = [x0 - f, y0 - f, x1 + f, y1 + f];
    return { x0, y0, w: x1 - x0, h: y1 - y0 };
  }, [formas, codigos]); // eslint-disable-line react-hooks/exhaustive-deps
  const slug = new Map(concelhos.map((c) => [c.codigo, c]));
  const valorDe = (c: string) => m?.valores[periodo]?.[c];
  const mostrado = ativo && nomes.has(ativo) ? ativo : null;
  return (
    <div className="nuv">
      <div className="nuv-topo">
        <ListaPendente rotulo="Indicador" valor={id} procurar onMudar={(v) => { setId(v); setAtivo(null); }} opcoes={indicadores.map((i) => ({ valor: i.id, rotulo: i.nome, grupo: i.temaNome, iconeGrupo: i.tema }))} />
        {m && <p className="nuv-periodo">{periodoLongo(periodo, m.frequencia).replace(/^./, (c) => c.toUpperCase())}{m.unidade ? `, ${/^por /.test(m.unidade) ? "" : "em "}${m.unidade}` : ""}. <a href={ind.href}>Ver o indicador</a></p>}
      </div>
      {erro ? <p className="arv-espera">Não foi possível carregar este indicador.</p> : (
        <div className="nuv-corpo">
          <div className="nuv-mapa">
            {vista && (
              <MapaZoom vista={[vista.x0, vista.y0, vista.w, vista.h]} max={6} role="group" aria-label={`${ind.nome} nos concelhos ${nomeGrupo}`} onPointerLeave={() => setAtivo(null)}>
                {dentro.map((f) => {
                  const cl = porCodigo.get(f.codigo);
                  const v = valorDe(f.codigo);
                  const c = slug.get(f.codigo);
                  return (
                    <a key={f.codigo} href={c ? `${pasta}/${c.slug}` : undefined} aria-label={`${f.nome}: ${v === undefined ? "sem valor publicado" : escrever(v)}`} onPointerEnter={() => setAtivo(f.codigo)} onFocus={() => setAtivo(f.codigo)}>
                      <path d={f.d} fillRule="evenodd" className={`nuv-area${cl === undefined ? " vazia" : ` nuv-c${cl + 1}`}${f.codigo === mostrado ? " ativa" : ""}`} vectorEffect="non-scaling-stroke" />
                    </a>
                  );
                })}
              </MapaZoom>
            )}
            <ul className="nuv-legenda">{classes.map((c) => <li key={c.indice}><i className={`nuv-c${c.indice + 1}`} />{c.rotulo}</li>)}</ul>
          </div>
          {pontos.length > 0 && dados?.id === id && <NuvemCamaras key={id} pontos={pontos} formatar={(v) => (Math.abs(v) < 1e-9 ? "0" : m && linhas.some((l) => l.valor === v) ? escrever(v) : curto(v))} log={log} rotulo={ind.nome} soma="concelhos" grupo={codigos} nomeGrupo={nomeGrupo} ativo={mostrado} aoAtivar={setAtivo} procurar={false} />}
        </div>
      )}
    </div>
  );
}
