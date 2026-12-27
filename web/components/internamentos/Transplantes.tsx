"use client";

/** Transplantes: o tronco com os cinco órgãos, o número de cada um no ano escolhido e a evolução desde 2011. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { ATE_TRIMESTRE, anosTransplantes, type DadosTransplantes, somaDe } from "@/lib/transplantes";
import { useLargura } from "@/lib/useLargura";

const n0 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" });
/** Por órgão: cor, plural, desenho no tronco e onde fica o rótulo (lado, altura do rótulo, ponto do órgão). */
const ORGAO: Record<string, { cor: string; plural: string; varios: string; d: string[]; lado: 0 | 1; y: number; p: [number, number] }> = {
  Pulmão: { cor: "#e8839b", plural: "Pulmões", varios: "pulmões", lado: 0, y: 122, p: [122, 134], d: ["M168 92C150 84 128 100 118 128C108 156 106 186 112 200C126 206 150 198 166 190C172 160 172 120 168 92Z", "M192 92C210 84 232 100 242 128C252 156 254 186 248 200C236 206 222 205 212 199C224 180 218 158 200 149C191 138 189 112 192 92Z"] },
  Coração: { cor: "#d8323c", plural: "Coração", varios: "corações", lado: 1, y: 150, p: [213, 170], d: ["M181 150C188 139 205 142 212 154C221 171 212 191 195 203C180 199 169 185 169 169C169 157 175 151 181 150Z"] },
  Fígado: { cor: "#a4492f", plural: "Fígado", varios: "fígados", lado: 0, y: 222, p: [112, 236], d: ["M109 215C126 204 160 205 190 211C206 214 215 218 212 225C196 233 177 236 160 249C142 263 122 268 112 256C104 244 102 224 109 215Z"] },
  Pâncreas: { cor: "#e58a2b", plural: "Pâncreas", varios: "pâncreas", lado: 1, y: 242, p: [230, 254], d: ["M168 263C180 255 200 257 217 249C229 244 239 250 233 259C223 269 204 267 190 273C178 279 166 277 162 271C160 267 164 265 168 263Z"] },
  Rim: { cor: "#7d4fb3", plural: "Rins", varios: "rins", lado: 0, y: 314, p: [128, 316], d: ["M137 286C149 278 161 290 157 304C155 312 157 320 153 330C147 344 129 340 127 322C125 308 127 294 137 286Z", "M223 282C211 274 199 286 203 300C205 308 203 316 207 326C213 340 231 336 233 318C235 304 233 290 223 282Z"] },
};
const TRONCO = "M157 -6V26C157 44 138 52 112 60C84 68 70 84 72 112C74 140 88 158 90 190C92 225 84 250 84 290C84 330 78 352 80 384H280C282 352 276 330 276 290C276 250 268 225 270 190C272 158 286 140 288 112C290 84 276 68 248 60C222 52 203 44 203 26V-6Z";

export function Transplantes({ d }: { d: DadosTransplantes }) {
  const anos = anosTransplantes(d), [k, setK] = useState(anos.length - 1), [o, setO] = useState<number | null>(null), [ref, L] = useLargura<HTMLDivElement>(680);
  const s = anos[k], valor = (a: (typeof anos)[number]) => (o === null ? somaDe(a.feitos) : a.feitos[o]), colh = (a: (typeof anos)[number]) => (o === null ? somaDe(a.colhidos) : a.colhidos[o]);
  const H = 300, topo = Math.max(...anos.map(colh)), p = L / anos.length, w = Math.min(44, p - (L < 520 ? 4 : 10)), Y = (v: number) => (v / topo) * (H - 52), curto = L < 520, quando = `${ATE_TRIMESTRE[s.t]}${s.a}`;
  const c = o === null ? null : ORGAO[d.orgaos[o]], plural = c ? c.varios : "órgãos";
  return (
    <section className="trp" aria-labelledby="transplantes">
      <TituloSeccao id="transplantes" fonte={"Instituto Português do Sangue e da Transplantação, pelo Portal da Transparência do SNS"}>Transplantes de órgãos em Portugal<Info sobre="os transplantes"><Ler>No desenho, cada número é a quantidade de órgãos transplantados no ano escolhido. No gráfico, a parte cheia da coluna são os órgãos transplantados e o contorno são todos os órgãos colhidos. Escolha um órgão ou um ano para mudar os números.</Ler>Os órgãos são colhidos de dadores falecidos e de dadores vivos, que podem dar um rim ou parte do fígado. Nem todos os órgãos colhidos são transplantados. Nos pulmões, a fonte passa de 27 transplantados em 2018 para 71 em 2019 e não explica a diferença. Ao contrário dos internamentos, estes valores são de todo o país.</Info></TituloSeccao>
      <div className="trp-grelha">
        <svg className="trp-corpo" viewBox="0 0 360 378" role="group" aria-label={`Órgãos transplantados ${quando}`}>
          <path className="trp-tronco" d={TRONCO} />
          <path className="trp-via" d="M180 8V88M180 88C180 100 168 104 160 112M180 88C180 100 192 104 200 112" />
          {["Pulmão", "Fígado", "Pâncreas", "Rim", "Coração"].map((nome) => { const i = d.orgaos.indexOf(nome), g = ORGAO[nome], tx = g.lado ? 360 : 0; return (
            <g key={nome} className="trp-orgao" data-sel={o === i || undefined} data-fora={(o !== null && o !== i) || undefined} role="button" tabIndex={0} aria-pressed={o === i} aria-label={`${g.plural}: ${n0(s.feitos[i])} transplantados`} style={{ "--c": g.cor } as React.CSSProperties}
              onClick={() => setO(o === i ? null : i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setO(o === i ? null : i); } }} data-dica={`${g.plural} ${quando}: ${n0(s.feitos[i])} transplantados e ${n0(s.colhidos[i])} colhidos`}>
              {g.d.map((x) => <path key={x} className="trp-forma" d={x} />)}
              <path className="trp-fio" d={`M${tx} ${g.y + 9}H${g.lado ? tx - 58 : 58}L${g.p[0]} ${g.p[1]}`} /><circle className="trp-ponto" cx={g.p[0]} cy={g.p[1]} r={3} />
              <text className="trp-nome" x={tx} y={g.y - 22} textAnchor={g.lado ? "end" : "start"}>{g.plural}</text><text className="trp-num" x={tx} y={g.y + 2} textAnchor={g.lado ? "end" : "start"}>{n0(s.feitos[i])}</text>
              <rect x={g.lado ? 270 : -6} y={g.y - 38} width={96} height={52} fill="transparent" />
            </g>); })}
        </svg>
        <div className="trp-lado" style={{ "--c": c?.cor ?? "var(--azulejo)" } as React.CSSProperties}>
          <div className="trp-topo" aria-live="polite">
            <p><b><Rolo texto={n0(valor(s))} sempre /></b><span>{plural} transplantados {quando}</span></p>
            <p><b><Rolo texto={n0(colh(s))} sempre /></b><span>{plural} colhidos</span></p>
          </div>
          <div ref={ref} className="trp-caixa">
            <svg width={L} height={H} role="group" aria-label="Órgãos transplantados e colhidos, por ano">
              {anos.map((a, i) => { const x = i * p + (p - w) / 2, hv = Y(valor(a)), hc = Y(colh(a)), b = H - 28; let y = b; return (
                <g key={a.a} className="trp-ano" data-sel={i === k || undefined} role="button" tabIndex={0} aria-pressed={i === k} aria-label={a.a} onClick={() => setK(i)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setK(i); }} onFocus={() => setK(i)}>
                  <rect x={i * p} y={0} width={p} height={H} fill="transparent" />
                  <rect className="trp-colhidos" x={x + 0.75} y={b - hc} width={w - 1.5} height={hc} rx={Math.min(7, w / 4)} />
                  {o === null ? a.feitos.map((v, j) => { const h = Y(v); y -= h; return <rect key={j} className="trp-parte" x={x} y={y} width={w} height={Math.max(0, h - 1.5)} fill={ORGAO[d.orgaos[j]].cor} rx={3} />; }) : <rect className="trp-parte" x={x} y={b - hv} width={w} height={hv} fill={c!.cor} rx={Math.min(7, w / 4)} />}
                  <text x={i * p + p / 2} y={H - 9} textAnchor="middle">{curto ? `’${a.a.slice(2)}` : a.a}</text>
                </g>); })}
            </svg>
          </div>
          <dl className="trp-dadores"><div><dt>Dadores falecidos {quando}</dt><dd>{n0(s.falecidos)}</dd></div><div><dt>Dadores vivos {quando}</dt><dd>{n0(s.vivos)}</dd></div></dl>
        </div>
      </div>
    </section>
  );
}
