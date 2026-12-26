"use client";

/**
 * O armazenamento ao longo do ano hidrológico (de outubro a setembro): o ano atual por cima do
 * anterior, no total das albufeiras ou numa bacia (com a média de cada mês desde 1990/91).
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { anoHidrologico, diaHidrologico } from "@/lib/albufeirasTipos";
import { numero } from "@/lib/formato";

export interface PontoAno {
  data: string;
  total: number;
  bacias: Record<string, number | null>;
  medias: Record<string, number>;
}

const MESES = ["out.", "nov.", "dez.", "jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set."];
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const M = { esq: 34, dir: 56, topo: 16, base: 30 };
const DIAS = 365;

function dataCurta(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} ${MESES_LONGOS[m - 1].slice(0, 3)}. ${a}`;
}

function caminho(pts: { dia: number; v: number | null }[], x: (d: number) => number, y: (p: number) => number): string {
  let d = "";
  let aberto = false;
  for (const p of pts) {
    if (p.v === null) { aberto = false; continue; }
    d += `${aberto ? "L" : "M"}${x(p.dia).toFixed(1)} ${y(p.v).toFixed(1)}`;
    aberto = true;
  }
  return d;
}

export function AnoHidrologico({ pontos, bacias }: { pontos: PontoAno[]; bacias: { id: string; nome: string }[] }) {
  const [escolha, setEscolha] = useState("total");
  const [foco, setFoco] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  // O desenho tem a largura do ecrã, em píxeis: as letras ficam sempre do mesmo tamanho
  const [L, setL] = useState(720);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setL(Math.max(300, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const A = L < 560 ? 240 : Math.min(340, Math.round(L * 0.32));
  const x = (dia: number) => M.esq + (dia / DIAS) * (L - M.esq - M.dir);
  const y = (p: number) => A - M.base - (p / 100) * (A - M.topo - M.base);
  const estreito = L < 560;

  const anos = useMemo(() => [...new Set(pontos.map((p) => anoHidrologico(p.data)))].sort(), [pontos]);
  const atual = anos[anos.length - 1];
  const series = useMemo(() => anos.map((ano) => ({
    ano,
    pts: pontos.filter((p) => anoHidrologico(p.data) === ano).map((p) => ({
      dia: diaHidrologico(p.data), data: p.data, v: escolha === "total" ? p.total : p.bacias[escolha] ?? null,
    })),
  })), [anos, pontos, escolha]);

  // A média de cada mês (só nas bacias): a do boletim mais recente desse mês
  const medias = useMemo(() => {
    if (escolha === "total") return [];
    const porMes = new Map<number, number>();
    for (const p of pontos) {
      const m = p.medias[escolha];
      if (m !== undefined) porMes.set((Number(p.data.slice(5, 7)) + 2) % 12, m);
    }
    return [...porMes.entries()].sort((a, b) => a[0] - b[0]);
  }, [pontos, escolha]);

  const doAtual = series.find((s) => s.ano === atual)?.pts ?? [];
  const ultimo = [...doAtual].reverse().find((p) => p.v !== null);
  const nomeEscolha = escolha === "total" ? "todas as albufeiras" : bacias.find((b) => b.id === escolha)?.nome ?? "";

  // O ponto mais perto do rato (no ano atual, ou no anterior onde o atual ainda não chegou)
  const todos = series.flatMap((s) => s.pts.filter((p) => p.v !== null).map((p) => ({ ...p, ano: s.ano })));
  const emFoco = foco === null ? null : todos.reduce<typeof todos[number] | null>((m, p) => {
    const dist = Math.abs(p.dia - foco) + (p.ano === atual ? 0 : 6);
    return !m || dist < Math.abs(m.dia - foco) + (m.ano === atual ? 0 : 6) ? p : m;
  }, null);
  const doOutro = emFoco ? series.find((s) => s.ano !== emFoco.ano)?.pts.reduce<{ dia: number; data: string; v: number | null } | null>(
    (m, p) => (p.v !== null && (!m || Math.abs(p.dia - emFoco.dia) < Math.abs(m.dia - emFoco.dia)) ? p : m), null) : null;

  function mover(e: React.PointerEvent<SVGSVGElement>) {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((e.clientX - r.left) / r.width) * L;
    setFoco(Math.max(0, Math.min(DIAS, ((px - M.esq) / (L - M.esq - M.dir)) * DIAS)));
  }

  const opcoes = [{ valor: "total", rotulo: "Todas as albufeiras" }, ...[...bacias].sort((a, b) => a.nome.localeCompare(b.nome, "pt")).map((b) => ({ valor: b.id, rotulo: b.nome }))];
  const rotulo = (ano: number) => `${ano}/${String(ano + 1).slice(2)}`;

  return (
    <div className="ab-ano-grafico" ref={caixa}>
      <div className="ab-ano-controlos">
        <ListaPendente rotulo="Mostrar" opcoes={opcoes} valor={escolha} onMudar={setEscolha} />
        <ul className="ab-ano-legenda">
          {[...anos].reverse().map((a) => <li key={a} data-atual={a === atual ? "" : undefined}><i aria-hidden="true" />Ano hidrológico {rotulo(a)}</li>)}
          {medias.length > 0 && <li data-media=""><i aria-hidden="true" />Média do mês desde 1990/91</li>}
        </ul>
      </div>
      <svg
        ref={ref}
        viewBox={`0 0 ${L} ${A}`}
        className="ab-ano-svg"
        role="img"
        aria-label={`Percentagem armazenada em ${nomeEscolha}, por semana, nos anos hidrológicos ${anos.map(rotulo).join(" e ")}.${ultimo ? ` No boletim de ${dataCurta(ultimo.data)}: ${numero(ultimo.v ?? 0, 0)} %.` : ""}`}
        onPointerMove={mover}
        onPointerLeave={() => setFoco(null)}
      >
        {[0, 25, 50, 75, 100].map((p) => (
          <g key={p} className="ab-ano-grelha">
            <line x1={M.esq} x2={L - M.dir} y1={y(p)} y2={y(p)} />
            <text x={M.esq - 8} y={y(p) + 4} textAnchor="end">{p}</text>
          </g>
        ))}
        {MESES.map((m, k) => {
          const dia = Math.round((k * DIAS) / 12);
          if (estreito && k % 2) return null;
          return <text key={m} className="ab-ano-mes" x={x(dia + 15)} y={A - 8} textAnchor="middle">{m}</text>;
        })}
        {medias.map(([mes, v]) => (
          <line key={mes} className="ab-ano-media" x1={x((mes * DIAS) / 12) + 2} x2={x(((mes + 1) * DIAS) / 12) - 2} y1={y(v)} y2={y(v)} />
        ))}
        {series.map((s) => (
          <path key={s.ano} className="ab-ano-linha" data-atual={s.ano === atual ? "" : undefined} d={caminho(s.pts, x, y)} />
        ))}
        {ultimo && ultimo.v !== null && (
          <g className="ab-ano-fim">
            <circle cx={x(ultimo.dia)} cy={y(ultimo.v)} r="5" />
            <text x={x(ultimo.dia) + 10} y={y(ultimo.v) + 5}>{numero(ultimo.v, 0)}{" "}%</text>
          </g>
        )}
        {emFoco && emFoco.v !== null && (
          <g className="ab-ano-foco">
            <line x1={x(emFoco.dia)} x2={x(emFoco.dia)} y1={M.topo} y2={A - M.base} />
            <circle cx={x(emFoco.dia)} cy={y(emFoco.v)} r="4.5" data-atual={emFoco.ano === atual ? "" : undefined} />
            {doOutro && doOutro.v !== null && <circle cx={x(doOutro.dia)} cy={y(doOutro.v)} r="4" />}
          </g>
        )}
      </svg>
      <p className="ab-ano-leitura" aria-live="polite">
        {emFoco && emFoco.v !== null ? (
          <>
            <b>{dataCurta(emFoco.data)}</b>: {numero(emFoco.v, 0)}{" "}%
            {doOutro && doOutro.v !== null && <>; {dataCurta(doOutro.data)}: {numero(doOutro.v, 0)}{" "}%</>}
          </>
        ) : ultimo && ultimo.v !== null ? (
          <><b>{dataCurta(ultimo.data)}</b>: {numero(ultimo.v, 0)}{" "}% em {nomeEscolha}. Passe o rato ou toque no gráfico para ver cada semana.</>
        ) : (
          <>Sem dados de {nomeEscolha} no ano atual.</>
        )}
      </p>
    </div>
  );
}
