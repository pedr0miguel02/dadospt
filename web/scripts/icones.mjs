// Junta os desenhos dos ícones (components/iconesDesenhos.tsx) num só SVG, public/desenhos/<soma>.svg, com um <symbol> por ícone, e diz em
// lib/icones.json qual é o ficheiro e que ícones tem. A soma de verificação no nome deixa-o ficar guardado no browser para sempre.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createElement as e } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const WEB = new URL("../", import.meta.url).pathname;

/** O SVG e a lista de ícones, a partir do código dos desenhos. */
export async function juntar() {
  const fonte = readFileSync(join(WEB, "components", "iconesDesenhos.tsx"), "utf8");
  const { outputText } = ts.transpileModule(fonte, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  const runtime = import.meta.resolve("react/jsx-runtime");
  const { DESENHOS } = await import(`data:text/javascript;base64,${Buffer.from(outputText.replace(/(["'])react\/jsx-runtime\1/g, JSON.stringify(runtime))).toString("base64")}`);
  const nomes = Object.keys(DESENHOS);
  for (const n of nomes) if (!/^[a-z0-9-]+$/i.test(n)) throw new Error(`nome de ícone inválido: ${n}`);
  const svg = renderToStaticMarkup(e("svg", { xmlns: "http://www.w3.org/2000/svg" }, nomes.map((n) => e("symbol", { key: n, id: n, viewBox: "0 0 100 100" }, DESENHOS[n]))));
  const ficheiro = `/desenhos/${createHash("sha256").update(svg).digest("hex").slice(0, 12)}.svg`;
  return { svg, indice: `${JSON.stringify({ ficheiro, nomes })}\n`, ficheiro };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const { svg, indice, ficheiro } = await juntar(), pasta = join(WEB, "public", "desenhos");
  mkdirSync(pasta, { recursive: true });
  for (const f of readdirSync(pasta)) if (`/desenhos/${f}` !== ficheiro) unlinkSync(join(pasta, f));
  writeFileSync(join(WEB, "public", ficheiro), svg);
  writeFileSync(join(WEB, "lib", "icones.json"), indice);
  console.log(`Ícones: ${ficheiro}, ${Math.round(svg.length / 1024)} KB.`);
}
