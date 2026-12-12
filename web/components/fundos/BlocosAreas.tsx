/**
 * As áreas do PRR em blocos proporcionais: a área de cada bloco é o montante aprovado e a cor, a parte
 * desse montante já paga. Os blocos pequenos mostram o nome ao passar o rato; a lista completa fica
 * por baixo, em «Ver em lista».
 */
import { semQuebraNoHifen } from "@/lib/texto";

export interface Bloco { codigo: string; nome: string; aprovado: number; pago: number; projetos: number }

interface Retangulo { x: number; y: number; w: number; h: number }

/** Disposição «squarified» (Bruls, Huizing e van Wijk): blocos o mais quadrados possível. */
function dispor(valores: number[], r: Retangulo): Retangulo[] {
  const total = valores.reduce((s, v) => s + v, 0);
  const area = valores.map((v) => (v / total) * r.w * r.h);
  const res: Retangulo[] = [];
  let livre = { ...r };
  let i = 0;
  const pior = (linha: number[], lado: number) => {
    const s = linha.reduce((a, b) => a + b, 0);
    const max = Math.max(...linha), min = Math.min(...linha);
    return Math.max((lado * lado * max) / (s * s), (s * s) / (lado * lado * min));
  };
  while (i < area.length) {
    const lado = Math.min(livre.w, livre.h);
    const linha = [area[i]];
    let j = i + 1;
    while (j < area.length && pior([...linha, area[j]], lado) <= pior(linha, lado)) linha.push(area[j++]);
    const s = linha.reduce((a, b) => a + b, 0);
    if (livre.w >= livre.h) {
      const w = s / livre.h;
      let y = livre.y;
      for (const a of linha) { const h = a / w; res.push({ x: livre.x, y, w, h }); y += h; }
      livre = { x: livre.x + w, y: livre.y, w: livre.w - w, h: livre.h };
    } else {
      const h = s / livre.w;
      let x = livre.x;
      for (const a of linha) { const w = a / h; res.push({ x, y: livre.y, w, h }); x += w; }
      livre = { x: livre.x, y: livre.y + h, w: livre.w, h: livre.h - h };
    }
    i = j;
  }
  return res;
}

/** Classes da parte paga (cores da escala azul do site). */
const CLASSES = [
  { ate: 0.5, rotulo: "Menos de 50 %" },
  { ate: 0.6, rotulo: "50 a 60 %" },
  { ate: 0.7, rotulo: "60 a 70 %" },
  { ate: 0.8, rotulo: "70 a 80 %" },
  { ate: Infinity, rotulo: "80 % ou mais" },
];
const classe = (p: number) => CLASSES.findIndex((c) => p < c.ate);

const eurosCurto = (v: number) => (v >= 1e9
  ? `${(v / 1e9).toLocaleString("pt-PT", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} mil M€`
  : `${Math.round(v / 1e6).toLocaleString("pt-PT").replace(/\s/g, " ")} M€`);
const pct = (p: number) => `${Math.round(p * 100)} %`;

/** Uma disposição para um tamanho de ecrã: W×H em unidades e a largura aproximada em píxeis. */
function Disposicao({ ordenados, W, H, largura, classe: classeCss, letra }: {
  ordenados: Bloco[]; W: number; H: number; largura: number; classe: string;
  /** Tamanho da letra do nome, em píxeis, nos blocos grandes e médios (o de fundos.css). */
  letra: { grande: number; medio: number };
}) {
  const rs = dispor(ordenados.map((b) => b.aprovado), { x: 0, y: 0, w: W, h: H });
  const px = largura / W;
  return (
    <div className={`fu-blocos-area ${classeCss}`} style={{ aspectRatio: `${W} / ${H}` }} role="list" aria-label="Áreas do PRR, pelo montante aprovado">
      {ordenados.map((b, k) => {
        const r = rs[k];
        const p = b.aprovado > 0 ? b.pago / b.aprovado : 0;
        const c = classe(p);
        const w = r.w * px, h = r.h * px;
        const tamanho = w > 150 && h > 100 ? "grande" : w > 84 && h > 58 ? "medio" : "pequeno";
        // O nome só aparece se a palavra mais comprida couber na largura do bloco (sem cortar palavras)
        const maior = Math.max(...b.nome.split(/\s+/).map((x) => x.length));
        const cabeNome = tamanho !== "pequeno" && maior * (tamanho === "grande" ? letra.grande : letra.medio) * 0.53 < w - 18;
        return (
          <div
            key={b.codigo}
            role="listitem"
            className={`fu-bloco mapa-${c + 1}${c >= 3 ? " escuro" : ""} ${tamanho}`}
            style={{ left: `${(r.x / W) * 100}%`, top: `${(r.y / H) * 100}%`, width: `${(r.w / W) * 100}%`, height: `${(r.h / H) * 100}%` }}
            title={`${b.nome}: ${eurosCurto(b.aprovado)} aprovados, ${pct(p)} pagos, ${b.projetos.toLocaleString("pt-PT")} projetos`}
          >
            {cabeNome && <span className="fu-bloco-nome">{semQuebraNoHifen(b.nome)}</span>}
            <span className="fu-bloco-valor">{eurosCurto(b.aprovado)}</span>
            <span className="fu-bloco-pago">{pct(p)} pago</span>
          </div>
        );
      })}
    </div>
  );
}

export function BlocosAreas({ blocos }: { blocos: Bloco[] }) {
  const ordenados = [...blocos].sort((a, b) => b.aprovado - a.aprovado);
  return (
    <figure className="fu-blocos">
      {/* Uma disposição larga para o computador e uma alta para o telemóvel (fundos.css escolhe) */}
      <Disposicao ordenados={ordenados} W={1000} H={420} largura={1160} classe="fu-blocos-largo" letra={{ grande: 15.7, medio: 11.8 }} />
      <Disposicao ordenados={ordenados} W={600} H={900} largura={358} classe="fu-blocos-alto" letra={{ grande: 12.8, medio: 11.2 }} />
      <figcaption className="fu-blocos-legenda">
        <span className="fu-blocos-legenda-titulo">Parte do aprovado já paga</span>
        <ul>
          {CLASSES.map((c, k) => (
            <li key={c.rotulo}><span className={`mapa-legenda-cor mapa-${k + 1}`} aria-hidden="true" />{c.rotulo}</li>
          ))}
        </ul>
        <span className="fu-blocos-legenda-nota">A área de cada bloco é proporcional ao montante aprovado.</span>
      </figcaption>
    </figure>
  );
}
