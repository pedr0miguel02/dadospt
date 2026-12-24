import path from "node:path";

import type { NextConfig } from "next";

const config: NextConfig = {
  // Site 100 % estático: todas as páginas são geradas na compilação a partir de ../data e
  // publicadas como ficheiros simples (pasta out/). Assim a Vercel serve-as diretamente da CDN,
  // sem passar pela cache ISR (que no plano gratuito tem limites mensais de leituras).
  // Os redirecionamentos e os cabeçalhos de segurança estão em vercel.json.
  output: "export",
  poweredByHeader: false,
  // A raiz do projeto Next.js é esta pasta (web/), mesmo que exista outro
  // package-lock.json acima (evita o aviso "multiple lockfiles").
  turbopack: { root: path.resolve(__dirname) },
  reactStrictMode: true,
  // A versão publicada (o commit que a Vercel compila), para as páginas abertas há muito tempo saberem que o
  // site mudou e recarregarem (components/AtualizarVersao.tsx e app/versao.json)
  env: { NEXT_PUBLIC_VERSAO: process.env.VERCEL_GIT_COMMIT_SHA ?? "local" },
};

export default config;
