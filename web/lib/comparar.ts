/**
 * Páginas que comparam dois territórios (concelhos, distritos, regiões): a lista de territórios e,
 * para cada indicador, o que é preciso para escrever os valores (unidade, casas, período).
 * Corre só na compilação (lê os ficheiros de dados).
 */
import type { IndicadorComparar, TerritorioOpcao, TipoComparar } from "@/components/CompararTerritorios";

import { lerDistritos, lerMapa } from "./dados";
import { concelhos, DISTRITOS, indicadoresTerritorio, regioesNuts3 } from "./territorio";
import { TEMAS } from "./temas";
import { semQuebraNoHifen } from "./texto";

export async function territoriosParaComparar(tipo: TipoComparar): Promise<TerritorioOpcao[]> {
  if (tipo === "concelho") {
    const nomeDistrito = new Map(DISTRITOS.map((d) => [d.codigo, d.nome]));
    return (await concelhos())
      .map((c) => ({ slug: c.slug, nome: c.nome, codigo: c.codigo, grupo: nomeDistrito.get(c.distrito) ?? "" }))
      .sort((x, y) => x.grupo.localeCompare(y.grupo, "pt") || x.nome.localeCompare(y.nome, "pt"));
  }
  if (tipo === "distrito") {
    return DISTRITOS.map((d) => ({ slug: d.slug, nome: d.nome, codigo: d.codigo, grupo: d.codigo >= "20" ? "Regiões autónomas" : "Continente" }));
  }
  return (await regioesNuts3()).map((r) => ({ slug: r.slug, nome: semQuebraNoHifen(r.nome), codigo: r.codigo, grupo: r.grupo }));
}

export function indicadoresParaComparar(tipo: TipoComparar): IndicadorComparar[] {
  const lista: IndicadorComparar[] = [];
  const fonte = tipo === "concelho" ? "concelhos" : tipo === "distrito" ? "distritos" : "regioes";
  for (const i of indicadoresTerritorio(fonte)) {
    if (tipo === "distrito") {
      const d = lerDistritos(i.id);
      if (!d) continue;
      lista.push({ id: i.id, nome: i.nome, href: i.href, tema: i.tema, temaNome: i.temaNome, unidade: d.unidade, casas: d.casas, frequencia: d.frequencia ?? "anual", continente: d.ambito === "continente" });
      continue;
    }
    const m = lerMapa(i.id);
    if (!m) continue;
    // Nas regiões, só as sub-regiões NUTS III da divisão de 2024 (as de 2013 têm outros limites)
    if (tipo === "regiao" && (m.nivel !== "nuts3" || m.versao === "2013")) continue;
    lista.push({ id: i.id, nome: i.nome, href: i.href, tema: i.tema, temaNome: i.temaNome, unidade: m.unidade, casas: m.casas, frequencia: m.frequencia, continente: m.ambito === "continente" });
  }
  // Pela ordem dos temas do site e, dentro de cada tema, por ordem alfabética
  const ordem = new Map(TEMAS.map((t, k) => [t.id, k]));
  return lista.sort((x, y) => (ordem.get(x.tema) ?? 99) - (ordem.get(y.tema) ?? 99) || x.nome.localeCompare(y.nome, "pt"));
}
