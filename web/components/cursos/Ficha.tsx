"use client";

/** A ficha de um curso: a nota ao longo dos anos, de cada cem alunos o que fazem um ano depois, por onde entram, quem são, com que nota acabam. */
import { type Curso, DEPOIS, type Escola, IDADES, NOME_GRAU, nomeEscola, type PontoCurso, VIAS } from "@/lib/cursosTipos";
import { useLargura } from "@/lib/useLargura";
import { ComoLer } from "@/components/Info";

const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });

export function Ficha({ curso: c, escola, anos, distrito, area, letivo, pares, aoEscolher }: { curso: Curso; escola: Escola; anos: number[]; distrito?: string; area?: string; letivo: string; pares: PontoCurso[]; aoEscolher: (id: string) => void }) {
  const total = c.sexo?.[0] ?? null;
  return (
    <article className="fic" aria-live="polite">
      <header>
        <h2>{c.nome}</h2>
        <p>{nomeEscola(escola)}</p>
        <ul>{[NOME_GRAU[c.grau], escola[2] ? "Ensino público" : "Ensino privado", escola[3] ? "Universitário" : "Politécnico", distrito, area].filter(Boolean).map((t) => <li key={t}>{t}</li>)}</ul>
      </header>
      <div className="fic-grelha">
        {c.notas?.some(Boolean) && <Notas curso={c} anos={anos} pares={pares} aoEscolher={aoEscolher} />}
        {c.depois && <Cem v={c.depois} grau={c.grau} />}
        {c.via && c.via.slice(1).some((x) => x) && (
          <section className="fic-bloco">
            <h3>Via de entrada<ComoLer>O comprimento da barra é a parte dos alunos que entrou por essa via.</ComoLer></h3>
            <ul className="fic-vias">{VIAS.map((nome, i) => ({ nome, v: c.via![i + 1] ?? 0 })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v).map((x) => <li key={x.nome}><span>{x.nome}</span><i style={{ width: `${x.v}%` }} /><b>{n1(x.v)} %</b></li>)}</ul>
          </section>
        )}
        {total !== null && total > 0 && (
          <section className="fic-bloco">
            <h3>Alunos por sexo e idade, em {letivo}<ComoLer>Na barra, as mulheres estão a cor de vinho e os homens a azul. Cada coluna é uma idade: quanto mais alta, mais alunos.</ComoLer></h3>
            <p className="fic-numero"><b>{n0(total)}</b> {total === 1 ? "aluno" : "alunos"}{c.origem?.[1] ? <>, dos quais {n0(c.origem[1])} {c.origem[1] === 1 ? "estrangeiro" : "estrangeiros"}</> : null}</p>
            {c.sexo && <div className="fic-sexo" data-dica={`Mulheres: ${n0(c.sexo[2] ?? 0)}\nHomens: ${n0(c.sexo[1] ?? 0)}`}><i style={{ width: `${((c.sexo[2] ?? 0) / total) * 100}%` }} /><span>{n0(c.sexo[2] ?? 0)} mulheres</span><span>{n0(c.sexo[1] ?? 0)} homens</span></div>}
            {c.idades && <Colunas v={c.idades} nomes={IDADES} dica={(i, v) => `${IDADES[i]} anos\n${n0(v)} ${v === 1 ? "aluno" : "alunos"}`} curtos={["≤18", "19", "20", "21", "22", "23", "24", "25+", "28+", "31+", "40+"]} />}
          </section>
        )}
        {c.fim && c.fim[1] !== null && (
          <section className="fic-bloco">
            <h3>Conclusão do curso<ComoLer>Cada barra mostra a percentagem de alunos que tinham concluído o curso ao fim desse tempo.</ComoLer></h3>
            <ul className="fic-fim">
              {([[1, `Em ${n0(c.fim[4] ?? 0)} ${c.fim[4] === 1 ? "ano" : "anos"}, o tempo esperado`], [2, "Com mais um ano"], [3, "Com mais três anos"]] as const).map(([i, t]) => c.fim![i] !== null && <li key={i}><span>{t}</span><i><em style={{ width: `${c.fim![i]}%` }} /></i><b>{n1(c.fim![i]!)} %</b></li>)}
            </ul>
          </section>
        )}
        {c.finais && c.finais[1] !== null && (
          <section className="fic-bloco">
            <h3>Notas finais<ComoLer>Cada coluna é uma nota final, de 10 a 20. Quanto mais alta, maior a percentagem de diplomados com essa nota.</ComoLer></h3>
            <p className="fic-numero"><b>{n1(c.finais[1]!)}</b> de média final</p>
            <Colunas v={c.finais.slice(2)} nomes={Array.from({ length: 11 }, (_, i) => String(10 + i))} dica={(i, v) => `Nota final ${10 + i}\n${n1(v)} % dos diplomados`} />
          </section>
        )}
        {c.desemprego && (
          <section className="fic-bloco dois">
            <h3>Desemprego registado<ComoLer>Cada ponto é um curso da mesma área: quanto mais à direita, maior o desemprego. O ponto laranja é este curso.</ComoLer></h3>
            <p className="fic-numero"><b>{n1(c.desemprego[1])} %</b></p>
            <p className="fic-texto">dos {n0(c.desemprego[0])} diplomados dos últimos quatro anos letivos com dados estavam inscritos nos centros de emprego como desempregados.</p>
            <Regua pares={pares} id={c.id} valor={c.desemprego[1]} aoEscolher={aoEscolher} />
          </section>
        )}
      </div>
      {!c.notas && !c.depois && !c.finais && <p className="fic-texto">O portal ainda não tem resultados deste curso, por ser recente ou ter poucos alunos.</p>}
    </article>
  );
}

/** A nota de entrada de cada ano; por trás, as dos outros cursos da mesma área. */
function Notas({ curso, anos, pares, aoEscolher }: { curso: Curso; anos: number[]; pares: PontoCurso[]; aoEscolher: (id: string) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(560);
  const A = 210, D = 14, x = (i: number) => 26 + (i / (anos.length - 1)) * (W - 26 - D), y = (v: number) => 12 + (1 - (v - 9.5) / 10.5) * (A - 24);
  const traco = (v: (number | null)[]) => { let d = ""; v.forEach((n, i) => { if (n !== null) d += `${d && v[i - 1] !== null ? "L" : "M"}${x(i).toFixed(1)} ${y(n).toFixed(1)}`; }); return d; };
  const eu = curso.notas!.map((n) => (n ? n[0] : null)), com = eu.map((v, i) => [v, i] as const).filter((q): q is readonly [number, number] => q[0] !== null), ult = com[com.length - 1], pri = com[0];
  return (
    <section className="fic-bloco largo">
      <h3>Nota média de entrada<ComoLer>A linha laranja é a nota média de entrada neste curso em cada ano. As linhas finas são os outros cursos da mesma área.</ComoLer></h3>
      <p className="fic-numero"><b>{n1(ult[0])}</b> em {anos[ult[1]]}{pri[1] !== ult[1] && <>; era {n1(pri[0])} em {anos[pri[1]]}</>}</p>
      <div ref={caixa}>
        <svg data-denso width={W} height={A + 20} viewBox={`0 0 ${W} ${A + 20}`} role="img" aria-label={`Nota média de entrada de ${anos[pri[1]]} a ${anos[ult[1]]}`}>
          {[10, 12, 14, 16, 18, 20].map((m) => <g key={m} className="csu-marca h"><line x1={26} x2={W} y1={y(m)} y2={y(m)} /><text x={20} y={y(m) + 4} textAnchor="end">{m}</text></g>)}
          {pares.map((p) => <path key={p.id} d={traco(p.notas)} className="fic-par" onClick={() => aoEscolher(p.id)} data-dica={p.nome} />)}
          <path d={traco(eu)} className="fic-eu" />
          {com.map(([v, i]) => { const n = curso.notas![i]!; return <circle key={i} cx={x(i)} cy={y(v)} r={5} className="fic-eu-ponto" data-dica={`${anos[i]}\nNota média: ${n1(v)}${n[2] !== null ? `\n${n0(n[2])} colocados` : ""}`} />; })}
          {anos.map((a, i) => (i % (W < 480 ? 3 : 2) === (anos.length - 1) % (W < 480 ? 3 : 2) ? <text key={a} x={Math.min(x(i), W - 14)} y={A + 15} textAnchor="middle" className="fic-ano">{a}</text> : null))}
        </svg>
      </div>
      <p className="fic-texto">As linhas finas são os outros cursos da mesma área.</p>
    </section>
  );
}

/** O desemprego registado do curso entre os outros da mesma área, numa régua. */
function Regua({ pares, id, valor, aoEscolher }: { pares: PontoCurso[]; id: string; valor: number; aoEscolher: (id: string) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(700);
  const l = pares.filter((p) => p.desemprego !== null && p.id !== id).sort((a, b) => a.desemprego! - b.desemprego!), max = Math.max(5, valor, ...l.map((p) => p.desemprego!)), r = 4;
  const postos = new Map<number, number>(), x = (v: number) => r + 3 + (v / max) * (W - 2 * r - 6);
  const m = l.map((p) => { const c = Math.round(x(p.desemprego!) / (2 * r + 1)), j = postos.get(c) ?? 0; postos.set(c, j + 1); return { p, x: c * (2 * r + 1), j }; });
  const alto = Math.max(3, ...postos.values()) * (2 * r + 1) + 16, passo = max > 12 ? 5 : max > 5 ? 2 : 1;
  return (
    <div ref={caixa} className="fic-regua">
      <svg data-denso width={W} height={alto + 20} viewBox={`0 0 ${W} ${alto + 20}`} role="img" aria-label="Desemprego registado dos cursos da mesma área">
        <line x1={0} x2={W} y1={alto} y2={alto} className="eixo" />
        {Array.from({ length: Math.floor(max / passo) + 1 }, (_, i) => i * passo).map((v) => <text key={v} x={Math.min(x(v), W - 14)} y={alto + 15} textAnchor={v ? "middle" : "start"}>{v} %</text>)}
        {m.map(({ p, x: px, j }) => <circle key={p.id} cx={px} cy={alto - r - 2 - j * (2 * r + 1)} r={r} data-dica={`${p.nome}\nDesemprego registado: ${n1(p.desemprego!)} %`} onClick={() => aoEscolher(p.id)} />)}
        <path d={`M${x(valor)} ${alto}V6`} className="eu" /><circle cx={x(valor)} cy={7} r={6} className="eu" data-dica={`Este curso: ${n1(valor)} %`} />
      </svg>
      <p className="fic-texto">Cada ponto é um curso da mesma área; o ponto laranja é este curso.</p>
    </div>
  );
}

/** De cada cem que entraram, onde estavam um ano depois: cem quadrados. */
function Cem({ v, grau }: { v: (number | null)[]; grau: Curso["grau"] }) {
  const p = DEPOIS.map((d, i) => ({ ...d, v: v[i + 1] ?? 0 })).filter((d) => d.v > 0);
  // Em alguns cursos a fonte deixa uma parcela por preencher: o que falta para cem fica à parte
  const resto = 100 - p.reduce((a, d) => a + d.v, 0);
  if (resto > 1.5) p.push({ nome: "Sem indicação na fonte", cor: "var(--tinta-3)", v: resto });
  // Cem quadrados inteiros: os restos maiores levam os que faltam
  const inteiros = p.map((d) => Math.floor(d.v)), falta = 100 - inteiros.reduce((a, b) => a + b, 0);
  p.map((d, i) => [d.v - Math.floor(d.v), i]).sort((a, b) => b[0] - a[0]).slice(0, Math.max(0, falta)).forEach(([, i]) => { inteiros[i]++; });
  const q = p.flatMap((d, i) => Array.from({ length: inteiros[i] }, () => d));
  return (
    <section className="fic-bloco largo">
      <h3>De cada cem {grau === "M" ? "que começaram o mestrado" : "novos alunos"}, um ano depois<ComoLer>Cada figura representa um em cada cem alunos e a cor indica a sua situação um ano depois de entrarem.</ComoLer></h3>
      <div className="fic-cem">
        <div aria-hidden="true">{q.slice(0, 100).map((d, i) => <i key={i} style={{ background: d.cor, animationDelay: `${i * 6}ms` }} data-dica={`${d.nome}\n${n1(d.v)} %`} />)}</div>
        <ul>{p.map((d) => <li key={d.nome}><i style={{ background: d.cor }} /><b>{n1(d.v)} %</b><span>{d.nome}</span></li>)}</ul>
      </div>
    </section>
  );
}

function Colunas({ v, nomes, curtos, dica }: { v: (number | null)[]; nomes: string[]; curtos?: string[]; dica: (i: number, v: number) => string }) {
  const max = Math.max(...v.map((x) => x ?? 0), 1);
  return <ol className="fic-colunas">{v.map((x, i) => <li key={nomes[i]} data-dica={dica(i, x ?? 0)}><i style={{ height: `${((x ?? 0) / max) * 100}%` }} /><span>{(curtos ?? nomes)[i]}</span></li>)}</ol>;
}
