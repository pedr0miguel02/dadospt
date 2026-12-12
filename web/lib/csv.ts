/**
 * Ficheiros CSV para descarregar os valores de um indicador: separados por ponto e vírgula, com a
 * vírgula decimal e a marca UTF-8 no início, para o Excel em português os abrir sem perguntas.
 */
import { periodoLongo } from "./periodos";
import type { SerieCliente } from "./tipos";

export function csv(linhas: string[][]): string {
  return "﻿" + linhas.map((l) => l.map((x) => (/[;"\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x)).join(";")).join("\r\n");
}

export function descarregar(nome: string, conteudo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Os valores de uma série, do mais recente para o mais antigo, com a fonte no cabeçalho. */
export function csvDaSerie(s: SerieCliente, nome: string): string {
  const corpo = [...s.pontos].reverse().filter((p) => p[1] !== null)
    .map((p) => [periodoLongo(p[0], s.freq), String(p[1]).replace(".", ","), p[2] ? "provisório" : ""]);
  const fonte = s.fonte.citacao ?? s.fonte.entidade;
  return csv([[`${nome} (${s.unidade})`], [`Fonte: ${fonte}${s.fonte.url ? `: ${s.fonte.url}` : ""}`], [], ["Período", "Valor", "Nota"], ...corpo]);
}
