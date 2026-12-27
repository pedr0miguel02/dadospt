"use client";

/** Utentes sem médico de família: as 39 unidades locais de saúde numa régua, por região, e a evolução da que for escolhida. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { mesLongo, num, ONDE, pct } from "@/lib/espera";
import { CONTINENTE, type DadosMF, emMF, juntar, type Nacao, nomeMF, semMedico } from "@/lib/medicoFamilia";
import { useLargura } from "@/lib/useLargura";

const REGIOES = ["Norte", "Centro", "Lisboa e Vale do Tejo", "Alentejo", "Algarve"];
const ATE = [5, 15, 25, 35], CORES = ["#f7c9bb", "#f4a48e", "#ec7355", "#c43f22", "#7d1f0c"];
const cor = (v: number) => CORES[ATE.findIndex((a) => v < a) === -1 ? 4 : ATE.findIndex((a) => v < a)];
const QUEM: Record<Nacao, string> = { todas: "utentes", pt: "utentes de nacionalidade portuguesa", es: "utentes de nacionalidade estrangeira" };

export function MedicoFamilia({ d }: { d: DadosMF }) {
  const [q, setQ] = useState<Nacao>("todas"), [nome, setNome] = useState(CONTINENTE), [ref, L] = useLargura<HTMLDivElement>(1160), [refT, LT] = useLargura<HTMLDivElement>(620);
  const i = d.depois.meses.length - 1, mes = d.depois.meses[i], uni = d.uls.find((u) => u.n === nome), s = juntar(uni ?? d.depois, i, q), curto = L < 640;
  // A régua: cada região é uma faixa; os círculos que se tocariam afastam-se para cima e para baixo
  const regua = useMemo(() => {
    const v = d.uls.map((u) => { const x = juntar(u, i, q); return { u, n: x[2], p: semMedico(x) }; }), topo = Math.ceil(Math.max(...v.map((o) => o.p)) / 10) * 10, maior = Math.max(...v.map((o) => o.n)), esq = 14, dir = 20;
    const R = curto ? 17 : 27, X = (p: number) => esq + R + (p / topo) * (L - esq - dir - 2 * R);
    let y = 26; const faixas = REGIOES.map((r) => {
      const dentro = v.filter((o) => o.u.r === r).sort((a, b) => b.n - a.n), postos: { o: (typeof v)[number]; x: number; y: number; r: number }[] = [];
      for (const o of dentro) {
        const raio = 4 + Math.sqrt(o.n / maior) * (R - 4), x = X(o.p); let dy = 0;
        for (let k = 0; k < 400; k++) { dy = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.5; if (postos.every((z) => (z.x - x) ** 2 + (z.y - dy) ** 2 >= (z.r + raio + 1.5) ** 2)) break; }
        postos.push({ o, x, y: dy, r: raio });
      }
      const cima = Math.min(...postos.map((z) => z.y - z.r)), baixo = Math.max(...postos.map((z) => z.y + z.r)), meio = y + 24 - cima; const f = { r, y, meio, h: 24 + baixo - cima + 16, postos }; y += f.h; return f;
    });
    return { faixas, H: y + 8, X, topo };
  }, [d, i, q, L, curto]);
  // A evolução: o total de utentes sem médico, com o corte de julho de 2026
  const ma = uni ? d.mesesUls : d.antes.meses, antes = uni ? uni.a.map((a) => (a ? a[2] : null)) : d.antes.v.map((a) => a[2]), depois = d.depois.meses.map((_, k) => juntar(uni ?? d.depois, k, "todas")[2]);
  const meses = [...ma, ...d.depois.meses], vals = [...antes, ...depois], cimo = Math.max(...vals.map((v) => v ?? 0)) * 1.08, HT = 190, PX = (k: number) => 70 + (k / (meses.length - 1)) * (LT - 74), PY = (v: number) => HT - 26 - (v / cimo) * (HT - 50);
  const traco = (a: number, b: number) => { const p: string[] = []; for (let k = a; k < b; k++) if (vals[k] !== null) p.push(`${PX(k).toFixed(1)} ${PY(vals[k]!).toFixed(1)}`); return p.length ? `M${p.join("L")}` : ""; };
  const corte = (PX(ma.length - 1) + PX(ma.length)) / 2, anos = meses.map((m, k) => [m, k] as const).filter(([m]) => m.endsWith("-01")), passo = Math.ceil(anos.length / Math.max(2, Math.floor((LT - 66) / 62)));
  return (
    <section className="mdf" aria-labelledby="medico-de-familia">
      <TituloSeccao id="medico-de-familia">Utentes sem médico de família<Info sobre="os utentes sem médico de família"><Ler>Cada círculo é uma unidade local de saúde. Quanto mais à direita, maior é a percentagem de utentes sem médico de família. O tamanho corresponde ao número de utentes sem médico. Escolha um círculo ou um nome da lista para ver a evolução dessa unidade.</Ler>Utentes são as pessoas inscritas nos centros de saúde do SNS em Portugal continental. A percentagem é a que o SNS publica: utentes sem médico, em cada 100 com direito a médico de família, sem contar os que não têm médico por opção. Os Açores e a Madeira têm serviços regionais de saúde e não estão incluídos. Em julho de 2026 mudaram as regras: os não residentes e quem não teve contacto com o SNS nos últimos cinco anos deixaram de ter direito a médico de família e passaram a ser contados à parte. Por isso, os valores anteriores e posteriores a julho de 2026 não são comparáveis.</Info></TituloSeccao>
      <div className="esp-escolha">
        <ListaPendente rotulo="Unidade local de saúde" valor={nome} onMudar={setNome} procurar opcoes={[{ valor: CONTINENTE, rotulo: CONTINENTE }, ...[...d.uls].sort((a, b) => a.n.localeCompare(b.n, "pt")).map((u) => ({ valor: u.n, rotulo: nomeMF(u.n), detalhe: ONDE[u.n] }))]} />
        <Seletor legenda="Nacionalidade" valor={q} onMudar={(v) => setQ(v as Nacao)} opcoes={[{ valor: "todas", rotulo: "Todas" }, { valor: "pt", rotulo: "Portuguesa" }, { valor: "es", rotulo: "Estrangeira" }]} />
      </div>
      <div className="mdf-painel">
        <div className="mdf-ficha" aria-live="polite">
          <h3>{nomeMF(nome)}{ONDE[nome] && <small>{ONDE[nome]}</small>}</h3>
          <p className="esp-dez"><b><Rolo texto={pct(semMedico(s), 1)} sempre /></b><span>dos {QUEM[q]} com direito a médico de família não têm médico atribuído</span></p>
          <dl className="esp-factos">
            <div><dt>Sem médico</dt><dd>{num(s[2])}</dd></div><div><dt>Com médico</dt><dd>{num(s[1])}</dd></div><div><dt>Sem médico por opção</dt><dd>{num(s[3])}</dd></div><div><dt>Sem direito a médico</dt><dd>{num(s[4])}</dd></div>
          </dl>
          <p className="esp-nota">Valores de {mesLongo(mes)}.</p>
        </div>
        <figure className="mdf-tempo" ref={refT}>
          <figcaption>Utentes sem médico de família {emMF(nome)}, de {mesLongo(meses[0])} a {mesLongo(mes)}</figcaption>
          <svg width={LT} height={HT} role="img" aria-label={`Evolução do número de utentes sem médico de família ${emMF(nome)}`}>
            {[0.25, 0.5, 0.75, 1].map((t) => { const v = nice(cimo * 0.92, t); return v ? <g key={t} className="mdf-guia"><line x1={0} x2={LT} y1={PY(v)} y2={PY(v)} /><text x={0} y={PY(v) - 5}>{num(v)}</text></g> : null; })}
            <path className="mdf-area" d={`${traco(0, ma.length)}L${PX(ma.length - 1)} ${HT - 26}L${PX(0)} ${HT - 26}Z`} /><path className="mdf-linha" d={traco(0, ma.length)} />
            <path className="mdf-area" data-novo="" d={`${traco(ma.length, meses.length)}L${PX(meses.length - 1)} ${HT - 26}L${PX(ma.length)} ${HT - 26}Z`} /><path className="mdf-linha" data-novo="" d={traco(ma.length, meses.length)} />
            <line className="mdf-corte" x1={corte} x2={corte} y1={16} y2={HT - 26} /><text className="mdf-aviso" x={corte - 8} y={14} textAnchor="end">Regras novas desde julho de 2026</text>
            {anos.map(([m, k], j) => (j % passo ? null : <text key={m} className="mdf-eixo" x={Math.max(16, PX(k))} y={HT - 8} textAnchor="middle">{m.slice(0, 4)}</text>))}
            {vals.map((v, k) => (v === null ? null : <rect key={k} x={PX(k) - LT / meses.length / 2} y={0} width={LT / meses.length} height={HT - 20} fill="transparent" data-dica={`${mesLongo(meses[k])}: ${num(v)} utentes sem médico`} />))}
          </svg>
        </figure>
      </div>
      <div className="mdf-regua" ref={ref}>
        <svg width={L} height={regua.H} role="group" aria-label={`Percentagem de ${QUEM[q]} sem médico de família em cada unidade local de saúde`}>
          {Array.from({ length: regua.topo / 10 + 1 }, (_, k) => k * 10).filter((k) => regua.topo <= 50 || !curto || k % 20 === 0).map((k) => <g key={k} className="mdf-guia"><line x1={regua.X(k)} x2={regua.X(k)} y1={20} y2={regua.H - 8} /><text x={regua.X(k)} y={12} textAnchor="middle">{pct(k)}</text></g>)}
          {regua.faixas.map((f, j) => (
            <g key={f.r} className="mdf-faixa">{j > 0 && <line x1={0} x2={L} y1={f.y} y2={f.y} />}<text x={L} y={f.y + 17} textAnchor="end">{f.r}</text>
              {f.postos.map(({ o, x, y, r }) => (
                <g key={o.u.n} className="mdf-bola" data-sel={o.u.n === nome || undefined} role="button" tabIndex={0} aria-pressed={o.u.n === nome} aria-label={nomeMF(o.u.n)} style={{ transform: `translate(${x.toFixed(1)}px, ${(f.meio + y).toFixed(1)}px)` }} data-dica={`${nomeMF(o.u.n)}: ${pct(o.p, 1)}, ${num(o.n)} sem médico`}
                  onClick={() => setNome(o.u.n === nome ? CONTINENTE : o.u.n)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setNome(o.u.n); } }}>
                  <circle r={r.toFixed(1)} fill={cor(o.p)} />
                </g>))}
            </g>))}
        </svg>
      </div>
      <ul className="esp-tons" aria-label="Percentagem de utentes sem médico de família">{CORES.map((k, j) => <li key={k}><i style={{ background: k }} />{j === 0 ? `Menos de ${ATE[0]}\u00a0%` : j === 4 ? `${ATE[3]}\u00a0% ou mais` : `${ATE[j - 1]}\u00a0a\u00a0${ATE[j]}\u00a0%`}</li>)}</ul>
    </section>
  );
}
/** Valores redondos para as linhas do eixo: 2 ou 3 linhas até ao máximo. */
function nice(max: number, t: number): number | null {
  const p = 10 ** Math.floor(Math.log10(max)), passo = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5].map((k) => k * p).find((k) => max / k <= 4) ?? p, v = Math.round(t * 4) * passo;
  return v <= max ? v : null;
}
