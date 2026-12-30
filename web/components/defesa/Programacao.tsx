/** A Lei de Programação Militar em mosaico: cada peça é uma capacidade e a área é o dinheiro previsto até 2034. */
import { Info, Ler } from "@/components/Info";
import { Revelar } from "@/components/Revelar";
import { TituloSeccao } from "@/components/TituloSeccao";
import { COMPRAS, FONTES, LPM, LPM_TOTAL } from "@/lib/defesa";

interface Caixa { x: number; y: number; w: number; h: number }
/** Reparte uma caixa em peças o mais quadradas possível, com a área proporcional ao valor. */
function reparte(v: number[], c: Caixa): Caixa[] {
  const total = v.reduce((a, b) => a + b, 0), escala = (c.w * c.h) / total, out: Caixa[] = []; let i = 0, r = { ...c };
  const pior = (l: number[], lado: number) => { const s = l.reduce((a, b) => a + b, 0); return Math.max((lado * lado * Math.max(...l)) / (s * s), (s * s) / (lado * lado * Math.min(...l))); };
  while (i < v.length) {
    const lado = Math.min(r.w, r.h), linha = [v[i] * escala]; let j = i + 1;
    while (j < v.length && pior([...linha, v[j] * escala], lado) <= pior(linha, lado)) linha.push(v[j++] * escala);
    const s = linha.reduce((a, b) => a + b, 0), g = s / lado; let p = 0;
    for (const a of linha) { out.push(r.w >= r.h ? { x: r.x, y: r.y + p, w: g, h: a / g } : { x: r.x + p, y: r.y, w: a / g, h: g }); p += a / g; }
    r = r.w >= r.h ? { x: r.x + g, y: r.y, w: r.w - g, h: r.h } : { x: r.x, y: r.y + g, w: r.w, h: r.h - g }; i = j;
  }
  return out;
}
const milhoes = (v: number) => `${Math.round(v / 1000).toLocaleString("pt-PT", { useGrouping: "always" })}`;
/** No telemóvel, os blocos ficam uns por baixo dos outros, à largura toda, para caberem mais nomes. */
function Mosaico({ w, h, classe, faixa, empilha }: { w: number; h: number; classe: string; faixa: number; empilha?: boolean }) {
  const alto = (v: number) => faixa + (v / LPM_TOTAL) * (h - faixa * LPM.length), blocos = empilha ? LPM.map((l, i) => ({ x: 0, y: LPM.slice(0, i).reduce((s, q) => s + alto(q.total), 0), w, h: alto(l.total) })) : reparte(LPM.map((l) => l.total), { x: 0, y: 0, w, h }); let k = 0;
  return <Revelar como="div" limiar={0.2} className={`df-mosaico ${classe}`}>{LPM.map((l, i) => { const b = blocos[i], topo = faixa, dentro = reparte(l.partes.map((p) => p[1]), { x: 0, y: 0, w: b.w, h: b.h - topo }); return (
    <div key={l.quem} data-cor={l.cor} style={{ left: `${(b.x / w) * 100}%`, top: `${(b.y / h) * 100}%`, width: `${(b.w / w) * 100}%`, height: `${(b.h / h) * 100}%` }}>
      <h3 style={{ height: `${(topo / b.h) * 100}%` }}>{l.quem}<b>{milhoes(l.total)}</b></h3>
      <div style={{ top: `${(topo / b.h) * 100}%` }}>{l.partes.map(([nome, v], j) => { const c = dentro[j], H = b.h - topo, linhas = Math.ceil((nome.length * 7.4) / Math.max(1, c.w - 24)), cabe = c.w > Math.max(...nome.split(" ").map((t) => t.length)) * 7.4 + 24 && c.h > linhas * 17 + 42, deitado = !cabe && c.h > 30 && c.w > nome.length * 7.4 + 70; return <p key={nome} title={`${nome}: ${milhoes(v)} milhões de euros`} style={{ left: `${(c.x / b.w) * 100}%`, top: `${(c.y / H) * 100}%`, width: `${(c.w / b.w) * 100}%`, height: `${(c.h / H) * 100}%`, "--i": k++ } as React.CSSProperties}><span data-vazio={cabe || deitado ? undefined : ""} data-deitado={deitado ? "" : undefined}>{(cabe || deitado) && <>{nome}<b>{milhoes(v)}</b></>}</span></p>; })}</div>
    </div>); })}</Revelar>;
}

export function Programacao() {
  return (
    <section className="df-lpm" aria-labelledby="programacao">
      <TituloSeccao id="programacao">Investimento em armamento e equipamento até 2034<Info sobre="a Lei de Programação Militar"><Ler>Cada peça é uma capacidade militar e a área é proporcional ao dinheiro previsto, em milhões de euros. A cor indica o ramo. As peças mais pequenas não têm nome: estão todas na lista por baixo.</Ler>São os valores da Lei de Programação Militar, aprovada em agosto de 2023 para doze anos. A própria lei prevê a revisão em 2026, com efeitos a partir de 2027. Não inclui os empréstimos europeus do programa SAFE, decididos depois.</Info></TituloSeccao>
      <p className="df-abre">A Lei de Programação Militar prevê {milhoes(LPM_TOTAL)} milhões de euros entre 2023 e 2034.</p>
      <Mosaico w={1160} h={560} classe="df-largo" faixa={38} /><Mosaico w={358} h={1010} classe="df-estreito" faixa={36} empilha />
      <details className="df-lista"><summary>Ver todos os valores, em milhões de euros</summary><div>{LPM.map((l) => <div key={l.quem} data-cor={l.cor}><h3>{l.quem}<b>{(l.total / 1000).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b></h3><ul>{l.partes.map(([nome, v]) => <li key={nome}><span>{nome}</span><b>{(v / 1000).toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b></li>)}</ul></div>)}</div></details>
      <p className="org-fonte">Fonte: <a href={FONTES.lpm}>Lei Orgânica n.º 1/2023, de 17 de agosto</a>, anexo</p>
    </section>
  );
}

export function Compras() {
  return (
    <section className="df-compras" aria-labelledby="compras">
      <TituloSeccao id="compras">Compras e programas em curso</TituloSeccao>
      <ul>{COMPRAS.map((c) => <li key={c.oque}><h3>{c.oque}</h3>{c.quanto && <b>{c.quanto}</b>}<p>{c.texto}</p><a href={c.url}>{c.fonte}</a></li>)}</ul>
    </section>
  );
}
