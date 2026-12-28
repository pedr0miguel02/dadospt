"use client";

/**
 * Os tribunais judiciais: três pilhas de processos (os que entram, os que esperam e os que acabam), que crescem e encolhem com os anos; a linha
 * de cada uma; quanto demora um processo; as comarcas no mapa; e quem são, em cada cem, as pessoas que lá trabalham.
 */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { comarcaDoConcelho, REFORMA, type DadosTribunais, type TipoProcesso } from "@/lib/tribunaisTipos";
import { ROTULOS_CONCELHOS } from "@/lib/rotulosConcelhos";
import { useLargura } from "@/lib/useLargura";

const n0 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }), TIPOS: { valor: string; rotulo: string; de: TipoProcesso[]; nota: string }[] = [
  { valor: "todos", rotulo: "Todos", de: ["civeis", "penais", "tutelares", "laborais", "laboraisPenais", "militares"], nota: "" },
  { valor: "civeis", rotulo: "Cíveis", de: ["civeis"], nota: "Dívidas, contratos, heranças, divórcios, insolvências." },
  { valor: "penais", rotulo: "Penais", de: ["penais"], nota: "Os crimes que chegam a julgamento e a instrução." },
  { valor: "laborais", rotulo: "Laborais", de: ["laborais", "laboraisPenais"], nota: "Despedimentos, contratos e acidentes de trabalho." },
  { valor: "tutelares", rotulo: "Menores", de: ["tutelares"], nota: "Regulação das responsabilidades parentais, promoção e proteção de crianças, processos tutelares educativos." },
], FLUXOS = [["entrados", "Entraram"], ["pendentes", "Pendentes no fim do ano"], ["findos", "Acabaram"]] as const;
type Fluxo = (typeof FLUXOS)[number][0];

export function Tribunais({ d }: { d: DadosTribunais }) {
  const [k, setK] = useState(d.anos.length - 1), [tipo, setTipo] = useState("todos"), t = TIPOS.find((x) => x.valor === tipo)!;
  const s = useMemo(() => Object.fromEntries(FLUXOS.map(([f]) => [f, d.anos.map((_, i) => t.de.reduce((a, x) => a + (d.movimento[x][f][i] ?? 0), 0))])) as Record<Fluxo, number[]>, [d, t]);
  return (
    <>
      <section className="parlamento-seccao" aria-labelledby="trb-pilhas">
        <TituloSeccao id="trb-pilhas">
          {n0(s.pendentes[k])} processos pendentes, no fim de {d.anos[k]}
          <Info sobre="os processos"><Ler>Cada folha representa 10 mil processos. À esquerda estão os entrados no ano, à direita os findos e ao centro os pendentes no fim do ano. Quando entram mais processos do que os que terminam, os pendentes aumentam.</Ler>Processos nos tribunais judiciais de 1.ª instância. Não inclui os tribunais administrativos e fiscais nem os inquéritos do Ministério Público. «Todos» é a soma dos cíveis, penais, laborais, tutelares e militares. Em 2014, com a reforma do mapa judiciário, os processos foram transferidos para novos tribunais e contam como entrados nuns e findos noutros. Por isso, os valores desse ano não são comparáveis.</Info>
        </TituloSeccao>
        <div className="trb-comandos" data-sem-imagem><Seletor legenda="Processos" valor={tipo} onMudar={setTipo} opcoes={TIPOS.map((x) => ({ valor: x.valor, rotulo: x.rotulo }))} />{t.nota && <p>{t.nota}</p>}</div>
        <div className="trb-duas">
          <Pilhas s={s} k={k} anos={d.anos} />
          <div className="trb-lado">
            <dl aria-live="polite">{FLUXOS.map(([f, nome]) => <div key={f} className={`trb-${f}`}><dt>{nome}</dt><dd><Rolo texto={n0(s[f][k])} sempre /></dd>{k > 0 && <dd className="trb-var">{s[f][k] === s[f][k - 1] ? `Como em ${d.anos[k - 1]}` : `${s[f][k] > s[f][k - 1] ? "Mais" : "Menos"} ${n0(Math.abs(s[f][k] - s[f][k - 1]))} do que em ${d.anos[k - 1]}`}</dd>}</div>)}</dl>
            {d.anos[k] === REFORMA && <p className="trb-aviso">Em {REFORMA}, os entrados e os findos incluem os processos transferidos entre tribunais.</p>}
            <Correr anos={d.anos} k={k} setK={setK} ms={650} />
          </div>
        </div>
        <Linhas anos={d.anos} s={s} k={k} setK={setK} />
        <p className="parlamento-nota">Fonte: INE, com dados da Direção-Geral da Política de Justiça.</p>
      </section>
      <Duracao d={d} />
      <Comarcas d={d} />
      <Pessoas d={d} />
    </>
  );
}

/** Folhas de papel: cada uma vale sempre o mesmo número de processos. */
function Pilhas({ s, k, anos }: { s: Record<Fluxo, number[]>; k: number; anos: number[] }) {
  const [caixa, W] = useLargura<HTMLDivElement>(640), foraReforma = (l: number[]) => l.map((v, i) => (anos[i] === REFORMA ? 0 : v)), max = Math.max(...s.pendentes, ...foraReforma(s.entrados), ...foraReforma(s.findos)), folha = [500, 1000, 2000, 5000, 10000].find((u) => max / u <= 175) ?? 10000;
  const A = 430, pe = 26, esp = (A - pe - 40) / Math.ceil(max / folha), L = Math.min(W * 0.27, 168), pico = s.pendentes.indexOf(Math.max(...s.pendentes)), x = [W * 0.17, W * 0.5, W * 0.83];
  return (
    <div ref={caixa} className="trb-pilhas">
      <svg data-denso width={W} height={A} viewBox={`0 0 ${W} ${A}`} role="group" aria-label={`Processos entrados, pendentes e findos em ${anos[k]}`}>
        <g className="trb-maximo"><line x1={x[1] - L / 2 - 12} x2={x[1] + L / 2 + 12} y1={A - pe - (s.pendentes[pico] / folha) * esp} y2={A - pe - (s.pendentes[pico] / folha) * esp} /><text x={x[1]} y={A - pe - (s.pendentes[pico] / folha) * esp - 9} textAnchor="middle">Máximo: {n0(s.pendentes[pico])}, em {anos[pico]}</text></g>
        {FLUXOS.map(([f, nome], j) => {
          const v = s[f][k], q = Math.min(Math.round(v / folha), Math.ceil(max / folha)), cheias = Math.ceil(Math.max(...foraReforma(s[f])) / folha);
          return (
            <g key={f} className={`trb-pilha trb-${f}`} data-dica={`${nome}\n${n0(v)} processos em ${anos[k]}`}>
              <rect className="alvo" x={x[j] - L / 2 - 8} y={0} width={L + 16} height={A - pe} />
              {Array.from({ length: Math.max(cheias, q) }, (_, i) => <rect key={i} className={i < q ? "folha" : "folha fora"} x={x[j] - L / 2 + ((i * 7919) % 11) - 5} y={A - pe - (i + 1) * esp + 0.4} width={L} height={Math.max(esp - 0.8, 0.9)} rx={0.8} style={{ transitionDelay: `${Math.abs(i - q) % 40 * 7}ms` }} />)}
              <text x={x[j]} y={A - 6} textAnchor="middle">{W < 460 && f === "pendentes" ? "À espera" : nome}</text>
            </g>
          );
        })}
        <path className="trb-seta" d={`M${(x[0] + L / 2 + x[1] - L / 2) / 2 - 9} ${A - pe - 12}h15m-5-5 5 5-5 5M${(x[1] + L / 2 + x[2] - L / 2) / 2 - 9} ${A - pe - 12}h15m-5-5 5 5-5 5`} />
        <line className="trb-chao" x1={0} x2={W} y1={A - pe} y2={A - pe} />
      </svg>
      <p>Cada folha representa {n0(folha)} processos.</p>
    </div>
  );
}

function Linhas({ anos, s, k, setK }: { anos: number[]; s: Record<Fluxo, number[]>; k: number; setK: (k: number) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1100), A = 190, u = anos.length - 1, r = anos.indexOf(REFORMA), max = Math.max(...s.pendentes, ...s.entrados.filter((_, i) => i !== r), ...s.findos.filter((_, i) => i !== r)) * 1.06, x = (i: number) => (i / u) * (W - 2) + 1, y = (v: number) => A - (v / max) * (A - 8);
  const linha = (l: number[]) => l.map((v, i) => (i === r ? "" : `${i === 0 || i === r + 1 ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)).join("");
  return (
    <div ref={caixa} className="trb-linhas">
      <svg data-denso width={W} height={A + 22} viewBox={`0 0 ${W} ${A + 22}`} role="group" aria-label={`Processos de ${anos[0]} a ${anos[u]}`}>
        <path className="trb-area" d={`M${s.pendentes.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}L${x(u)} ${A}L${x(0)} ${A}Z`} />
        <path className="trb-l pendentes" d={`M${s.pendentes.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}`} />
        <path className="trb-l entrados" d={linha(s.entrados)} /><path className="trb-l findos" d={linha(s.findos)} />
        <line className="trb-cursor" x1={x(k)} x2={x(k)} y1={0} y2={A} />
        {FLUXOS.map(([f]) => (k === r && f !== "pendentes" ? null : <circle key={f} className={`trb-p ${f}`} cx={x(k)} cy={y(s[f][k])} r={5} />))}
        {anos.map((a, i) => <g key={a}><rect className="alvo" x={x(i) - W / u / 2} width={W / u} y={0} height={A} onClick={() => setK(i)} data-dica={`${a}\nEntrados: ${n0(s.entrados[i])}\nFindos: ${n0(s.findos[i])}\nPendentes no fim do ano: ${n0(s.pendentes[i])}${i === r ? "\nInclui os transferidos entre tribunais" : ""}`} />{(i % (W < 640 ? 10 : 5) === 0 || i === u) && <text x={x(i)} y={A + 17} textAnchor={i === 0 ? "start" : i === u ? "end" : "middle"}>{a}</text>}</g>)}
      </svg>
      <ul>{FLUXOS.map(([f, nome]) => <li key={f} className={`trb-${f}`}><i />{nome}</li>)}</ul>
    </div>
  );
}

const ACOES = [["contrato", "Contratos de trabalho"], ["executivas", "Execuções cíveis"], ["declarativas", "Ações declarativas cíveis"], ["acidentes", "Acidentes de trabalho"]] as const;
function Duracao({ d }: { d: DadosTribunais }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1100), u = d.anos.length - 1, [k, setK] = useState(u), fino = W < 640, M = fino ? 0 : 214, A = 280, L = W - M, max = Math.max(...ACOES.flatMap(([a]) => d.duracao[a].map((v) => v ?? 0))) * 1.05, E = 44, x = (i: number) => E + (i / u) * (L - E - 5), y = (v: number) => A - (v / max) * (A - 6);
  const fim = ACOES.map(([a, nome]) => ({ a, nome, v: d.duracao[a][k] ?? 0, y: y(d.duracao[a][u] ?? 0) })).sort((p, q) => p.y - q.y); fim.forEach((f, i) => { if (i && f.y - fim[i - 1].y < 36) f.y = fim[i - 1].y + 36; });
  return (
    <section className="parlamento-seccao" aria-labelledby="trb-duracao">
      <TituloSeccao id="trb-duracao">Duração dos processos<Info sobre="a duração"><Ler>Cada linha é um tipo de processo e a altura é a duração média, em anos. São considerados os processos terminados nesse ano e não os pendentes.</Ler>Duração média, em meses, dos processos terminados em cada ano na 1.ª instância, da entrada à conclusão. Uma ação declarativa destina-se a decidir um litígio; uma execução destina-se a fazer cumprir uma decisão ou obrigação, quase sempre o pagamento de uma dívida. Quando são concluídos muitos processos antigos, a média aumenta.</Info></TituloSeccao>
      <div ref={caixa} className="trb-duracao">
        <svg data-denso width={W} height={A + 24} viewBox={`0 0 ${W} ${A + 24}`} role="group" aria-label="Duração média dos processos findos, em meses">
          {[12, 24, 36, 48, 60, 72, 84].filter((m) => m < max).map((m) => <g key={m} className="trb-grelha"><line x1={E - 4} x2={L} y1={y(m)} y2={y(m)} /><text x={0} y={y(m) + 4}>{m / 12} {m === 12 ? "ano" : "anos"}</text></g>)}
          {ACOES.map(([a]) => <path key={a} className={`trb-d ${a}`} d={`M${d.duracao[a].flatMap((v, i) => (v === null ? [] : [`${x(i).toFixed(1)} ${y(v).toFixed(1)}`])).join("L")}`} />)}
          <line className="trb-cursor" x1={x(k)} x2={x(k)} y1={0} y2={A} />
          {ACOES.map(([a]) => d.duracao[a][k] !== null && <circle key={a} className={`trb-dp ${a}`} cx={x(k)} cy={y(d.duracao[a][k]!)} r={5} />)}
          {!fino && fim.map((f) => <g key={f.a}><text className={`trb-rot ${f.a}`} x={L + 14} y={f.y - 2}>{f.nome}</text><text className="trb-rot2" x={L + 14} y={f.y + 15}>{f.v} meses, em {d.anos[k]}</text></g>)}
          {d.anos.map((a, i) => <g key={a}><rect className="alvo" x={x(i) - L / u / 2} width={L / u} y={0} height={A} onPointerEnter={() => setK(i)} onClick={() => setK(i)} data-dica={`${a}\n${ACOES.map(([c, n]) => `${n}: ${d.duracao[c][i]} meses`).join("\n")}`} />{((i % (fino ? 10 : 5) === 0 && (i === u || (u - i) * ((L - E) / u) > 42)) || i === u) && <text className="trb-ano" x={x(i)} y={A + 18} textAnchor={i === 0 ? "start" : i === u ? "end" : "middle"}>{a}</text>}</g>)}
        </svg>
        {fino && <ul>{ACOES.map(([a, nome]) => <li key={a}><i className={a} />{nome}<b>{d.duracao[a][k]} meses</b></li>)}</ul>}
      </div>
      <p className="parlamento-nota">Fonte: INE, com dados da Direção-Geral da Política de Justiça.</p>
    </section>
  );
}

const MATERIAS = [["Cíveis", "cíveis"], ["Penais", "penais"], ["Menores", "tutelares"], ["Laborais", "laborais"]] as const;
function Comarcas({ d }: { d: DadosTribunais }) {
  const anos = Object.keys(d.duracaoComarca).map(Number), u = anos.length - 1, [k, setK] = useState(u), [m, setM] = useState(0), [medida, setMedida] = useState<"duracao" | "resolucao">("duracao"), [sel, setSel] = useState("11"), fonte = medida === "duracao" ? d.duracaoComarca : d.resolucaoComarca, un = medida === "duracao" ? "meses" : "dias", x = fonte[anos[k]];
  // As mesmas classes em todos os anos, para se ver a mudança
  const lim = useMemo(() => { const l = anos.flatMap((a) => Object.entries(fonte[a]).flatMap(([c, v]) => (c === "PT" || v[m] === null ? [] : [v[m]!]))).sort((a, b) => a - b); return [0.2, 0.4, 0.6, 0.8].map((q) => l[Math.floor(q * l.length)]); }, [fonte, m]); // eslint-disable-line react-hooks/exhaustive-deps
  const classe = (v: number) => lim.filter((q) => v > q).length, valores = useMemo(() => Object.fromEntries(ROTULOS_CONCELHOS.map(([c]) => [c, x[comarcaDoConcelho(c)]?.[m] ?? null])), [x, m]);
  const lista = Object.keys(d.comarcas).filter((c) => c !== "PT" && x[c]?.[m]).sort((a, b) => x[b][m]! - x[a][m]!), max = Math.max(...anos.flatMap((a) => Object.values(fonte[a]).map((v) => v[m] ?? 0))), pt = x.PT[m]!;
  return (
    <section className="parlamento-seccao" aria-labelledby="trb-comarcas">
      <TituloSeccao id="trb-comarcas">
        {medida === "duracao" ? `Duração dos processos ${MATERIAS[m][1]}, em ${anos[k]}` : `Tempo de resolução dos processos ${MATERIAS[m][1]}, em ${anos[k]}`}
        <Info sobre="as comarcas"><Ler>Quanto mais escura a comarca, maior a duração. Nas barras, o traço vertical é a média do país e o círculo é o valor de 2015: uma barra mais curta do que o círculo indica uma duração menor do que nesse ano.</Ler>O país está dividido em 23 comarcas desde 2014: os distritos e as regiões autónomas, com Lisboa separada em três e o Porto em dois; Almada, Barreiro, Seixal, Moita, Montijo e Alcochete pertencem à de Lisboa. A duração é a média, em meses, dos processos terminados no ano. O tempo de resolução, publicado pelo INE, é o número de dias necessário para concluir os processos pendentes, ao ritmo desse ano.</Info>
      </TituloSeccao>
      <div className="trb-comandos" data-sem-imagem>
        <Seletor legenda="Processos" valor={String(m)} onMudar={(v) => setM(Number(v))} opcoes={MATERIAS.map(([n], i) => ({ valor: String(i), rotulo: n }))} />
        <Seletor legenda="Medida" valor={medida} onMudar={(v) => setMedida(v as "duracao" | "resolucao")} opcoes={[{ valor: "duracao", rotulo: "Duração média" }, { valor: "resolucao", rotulo: "Tempo de resolução" }]} />
      </div>
      <div className="trb-mapa">
        <div>
          <MapaValores valores={valores} classe={(c) => (valores[c] === null ? undefined : classe(valores[c]!))} rotulo="Mapa das comarcas" aoEscolher={(c) => setSel(comarcaDoConcelho(c))} dica={(c, v) => { const q = comarcaDoConcelho(c); return `Comarca: ${d.comarcas[q]}\n${v === null ? "Sem valor" : `${n0(v)} ${un}`}\nPaís: ${n0(pt)} ${un}`; }}
            legenda={<p className="trb-classes">{[0, 1, 2, 3, 4].map((i) => <span key={i}><i className={`mapa-${i + 1}`} />{i === 0 ? `Até ${n0(lim[0])}` : i === 4 ? `Mais de ${n0(lim[3])} ${un}` : `${n0(lim[i - 1] + 1)} a ${n0(lim[i])}`}</span>)}</p>} />
          <Correr anos={anos} k={k} setK={setK} />
        </div>
        <ol className="trb-lista">{lista.map((c) => { const v = x[c][m]!, a = fonte[anos[0]][c]?.[m]; return <li key={c}><button type="button" aria-pressed={sel === c} onClick={() => setSel(c)} data-dica={`${d.comarcas[c]}\n${anos[k]}: ${n0(v)} ${un}${a ? `\n${anos[0]}: ${n0(a)} ${un}` : ""}`}><span>{d.comarcas[c]}</span><i><em className={`mapa-${classe(v) + 1}`} style={{ width: `${(v / max) * 100}%` }} />{a && k > 0 && <s style={{ left: `${(a / max) * 100}%` }} />}<u style={{ left: `${(pt / max) * 100}%` }} /></i><b>{n0(v)}</b></button></li>; })}<li className="trb-chave" aria-hidden="true"><span><u />País: {n0(pt)} {un}</span>{k > 0 && <span><s />{anos[0]}</span>}</li></ol>
      </div>
      <Seta d={d} fonte={fonte} anos={anos} m={m} c={sel} un={un} k={k} setK={setK} />
      <p className="parlamento-nota">Fonte: INE, com dados da Direção-Geral da Política de Justiça.</p>
    </section>
  );
}
/** O percurso de uma comarca, ao lado do país. */
function Seta({ d, fonte, anos, m, c, un, k, setK }: { d: DadosTribunais; fonte: DadosTribunais["duracaoComarca"]; anos: number[]; m: number; c: string; un: string; k: number; setK: (k: number) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1100), A = 120, l = anos.map((a) => fonte[a][c]?.[m] ?? null), p = anos.map((a) => fonte[a].PT[m]!), max = Math.max(...p, ...l.map((v) => v ?? 0)) * 1.1, u = anos.length - 1, x = (i: number) => 22 + (i / u) * (W - 44), y = (v: number) => A - (v / max) * (A - 16), linha = (z: (number | null)[]) => `M${z.flatMap((v, i) => (v === null ? [] : [`${x(i).toFixed(1)} ${y(v).toFixed(1)}`])).join("L")}`;
  return (
    <div ref={caixa} className="trb-percurso">
      <h3><i />{d.comarcas[c]}<span><i />País</span></h3>
      <svg data-denso width={W} height={A + 24} viewBox={`0 0 ${W} ${A + 24}`} role="group" aria-label={`${d.comarcas[c]}, de ${anos[0]} a ${anos[u]}`}>
        <path className="pais" d={linha(p)} /><path className="eleita" d={linha(l)} />
        {anos.map((a, i) => <g key={a} className={i === k ? "agora" : undefined} onClick={() => setK(i)} data-dica={`${a}\n${d.comarcas[c]}: ${l[i] === null ? "sem valor" : `${n0(l[i]!)} ${un}`}\nPaís: ${n0(p[i])} ${un}`}><rect className="alvo" x={Math.max(0, x(i) - (W - 44) / u / 2)} width={Math.min(W, x(i) + (W - 44) / u / 2) - Math.max(0, x(i) - (W - 44) / u / 2)} y={0} height={A + 24} />{l[i] !== null && <><circle cx={x(i)} cy={y(l[i]!)} r={4.5} /><text className="v" x={x(i)} y={y(l[i]!) - 10} textAnchor="middle">{n0(l[i]!)}</text></>}<text x={x(i)} y={A + 19} textAnchor="middle">{W < 520 ? `’${String(a).slice(2)}` : a}</text></g>)}
      </svg>
    </div>
  );
}

const GRUPOS = [["juizes", "Juízes de 1.ª instância"], ["juizesSup", "Juízes dos tribunais superiores"], ["mp", "Magistrados do Ministério Público"], ["oficiais", "Oficiais de justiça"]] as const;
function Pessoas({ d }: { d: DadosTribunais }) {
  const anos = Object.keys(d.pessoal).map(Number), [k, setK] = useState(anos.length - 1), P = d.pessoal[anos[k]];
  return (
    <section className="parlamento-seccao" aria-labelledby="trb-pessoas">
      <TituloSeccao id="trb-pessoas">Percentagem de mulheres nos tribunais, em {anos[k]}<Info sobre="quem trabalha nos tribunais"><Ler>Cada quadro tem cem figuras: as coloridas são mulheres e as claras são homens. Mova a barra para mudar o ano.</Ler>Pessoal ao serviço a 31 de dezembro nos tribunais judiciais. Cada quadro tem cem figuras: a percentagem de mulheres, arredondada. Os oficiais de justiça eram designados funcionários de justiça até há poucos anos; a série é a mesma. Os tribunais superiores são as Relações e o Supremo Tribunal de Justiça; nos outros três quadros são considerados apenas os da 1.ª instância.</Info></TituloSeccao>
      <div className="trb-pessoas">{GRUPOS.map(([g, nome]) => {
        const [h, f] = P[g] ?? [0, 0], p = h + f ? Math.round((f / (h + f)) * 100) : 0;
        return (
          <div key={g} data-dica={`${nome}, ${anos[k]}\n${n0(f)} mulheres\n${n0(h)} homens`}>
            <h3>{nome}</h3>
            <p><b><Rolo texto={`${p} %`} sempre /></b><span>de {n0(h + f)}</span></p>
            <svg viewBox="0 0 200 204" role="img" aria-label={`${p} em cada cem são mulheres`}>{Array.from({ length: 100 }, (_, i) => <path key={i} className={i < p ? "m" : "h"} style={{ transitionDelay: `${i * 4}ms` }} transform={`translate(${(i % 10) * 20 + 10} ${Math.floor(i / 10) * 20.4 + 5.6})`} d="M0-4.6a3.9 3.9 0 1 1 0 7.8 3.9 3.9 0 0 1 0-7.8ZM-7 13.4c0-5 2.8-8.6 7-8.6s7 3.6 7 8.6Z" />)}</svg>
          </div>
        );
      })}</div>
      <Correr anos={anos} k={k} setK={setK} ms={500} />
      <ul className="trb-sexo"><li><i className="m" />Mulheres</li><li><i className="h" />Homens</li></ul>
      <p className="parlamento-nota">Fonte: INE, com dados da Direção-Geral da Política de Justiça.</p>
    </section>
  );
}
