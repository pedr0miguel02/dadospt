/**
 * As imagens de partilha (1200 × 630) das páginas principais: o símbolo do site, o tema, o título e, quando há, o
 * valor mais recente com o período e a fonte, uma linha com a evolução e a conta do X. Geradas ao compilar.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import { COSTA, FRONTEIRA, ILHAS } from "@/components/Marca";

export const TAMANHO = { width: 1200, height: 630 };

let letras: { name: string; data: Buffer; weight: 500 | 700 | 800; style: "normal" }[] | null = null;
async function fontes() {
  if (!letras) {
    const pasta = path.join(process.cwd(), "lib", "og");
    letras = [
      { name: "Titulo", data: await readFile(path.join(pasta, "ArchivoTitulo.ttf")), weight: 800, style: "normal" },
      { name: "Texto", data: await readFile(path.join(pasta, "ArchivoTexto.ttf")), weight: 500, style: "normal" },
      { name: "Forte", data: await readFile(path.join(pasta, "ArchivoForte.ttf")), weight: 700, style: "normal" },
    ];
  }
  return letras;
}

const FUNDO = "#10151b";
const TINTA = "#e8ecef";
const TINTA_2 = "#a9b2be";
const ACENTO = "#8da2ff";

export interface Cartao {
  /** Por cima do título (o tema ou o tipo de página). */
  rotulo: string;
  titulo: string;
  /** Frase por baixo do título, quando não há valor. */
  subtitulo?: string;
  valor?: string;
  quando?: string;
  fonte?: string;
  /** Valores da série, do mais antigo ao mais recente, para a linha de baixo. */
  pontos?: number[];
}

function linha(pontos: number[], w: number, h: number): string {
  const min = Math.min(...pontos), max = Math.max(...pontos);
  return pontos.map((v, i) => `${i ? "L" : "M"}${((i / Math.max(1, pontos.length - 1)) * w).toFixed(1)},${(h - 4 - ((v - min) / (max - min || 1)) * (h - 8)).toFixed(1)}`).join("");
}

export async function cartao(c: Cartao): Promise<ImageResponse> {
  const titulo = c.titulo.length > 70 ? `${c.titulo.slice(0, 68).replace(/\s+\S*$/, "")}…` : c.titulo;
  const grande = titulo.length <= 34;
  const pontos = (c.pontos ?? []).slice(-120);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: FUNDO, padding: "56px 64px 48px", position: "relative", fontFamily: "Texto" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* O símbolo do site, tal como no rodapé (fundo escuro) */}
            <svg width="64" height="64" viewBox="0 0 40 40">
              <path d={FRONTEIRA} fill="none" stroke="#dfe6f7" strokeWidth="2.1" strokeLinejoin="round" />
              <path d={COSTA} fill="none" stroke={ACENTO} strokeWidth="2.1" strokeLinejoin="round" />
              {ILHAS.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={ACENTO} />)}
            </svg>
            <span style={{ fontFamily: "Forte", fontSize: 28, color: ACENTO }}>{c.rotulo}</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 34, maxWidth: 1040 }}>
          <span style={{ fontFamily: "Titulo", fontSize: grande ? 92 : 70, lineHeight: 1.04, color: TINTA }}>{titulo}</span>
          {c.valor ? (
            <div style={{ display: "flex", alignItems: "flex-end", gap: 24, marginTop: 26 }}>
              <span style={{ fontFamily: "Titulo", fontSize: 118, lineHeight: 0.9, color: ACENTO }}>{c.valor}</span>
              {c.quando && <span style={{ fontSize: 30, lineHeight: 1.25, color: TINTA_2, paddingBottom: 6, maxWidth: 520 }}>{c.quando}</span>}
            </div>
          ) : c.subtitulo ? (
            <span style={{ marginTop: 24, fontSize: 36, lineHeight: 1.3, color: TINTA_2, maxWidth: 980 }}>{c.subtitulo}</span>
          ) : null}
        </div>
        {pontos.length > 2 && (
          <svg width="1072" height="76" viewBox="0 0 1072 76" style={{ position: "absolute", left: 64, bottom: 128 }}>
            <path d={linha(pontos, 1072, 76)} fill="none" stroke={ACENTO} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" opacity="0.55" />
          </svg>
        )}
        <div style={{ position: "absolute", left: 64, right: 64, bottom: 40, display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: 26, color: TINTA_2 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ maxWidth: 800, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{c.fonte ? `Fonte: ${c.fonte}` : "Dados oficiais sobre Portugal"}</span>
            {/* A conta do Lusómetro no X, por baixo da fonte (logótipo do Simple Icons, CC0; marca da X Corp.) */}
            <span style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 24, color: TINTA }}>
              <svg width="22" height="22" viewBox="0 0 24 24">
                <path d="M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z" fill={TINTA} />
              </svg>
              <span style={{ fontFamily: "Forte" }}>@lusometropt</span>
            </span>
          </div>
          <span style={{ fontFamily: "Forte", color: TINTA }}>lusometro.pt</span>
        </div>
      </div>
    ),
    { ...TAMANHO, fonts: await fontes() },
  );
}
