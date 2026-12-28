/** Os cartões para partilhar das páginas do relevo, das áreas protegidas, dos rios, do mar e da geologia. */
import type { CartaoPartilha } from "@/lib/cartaoPartilha";
import { type DadosGeologia, ROCHAS } from "@/lib/chao";

const n0 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 });

export function cartaoRelevo(montes: { nome: string; h: number; ilha: boolean }[]): CartaoPartilha {
  const l = [...montes].sort((a, b) => b.h - a.h).slice(0, 10);
  return {
    titulo: "Pontos mais altos de Portugal",
    subtitulo: "Serras do continente e ilhas, por altitude do ponto mais alto.",
    fonte: "Fontes: Copernicus, DGT, Turismo de Portugal, SREA e DREM",
    endereco: "lusometro.pt/relevo",
    ficheiro: "relevo-de-portugal",
    visual: { tipo: "barras", itens: l.map((m) => ({ nome: m.ilha ? `Ilha ${m.nome === "Madeira" || m.nome === "Terceira" ? "da" : m.nome === "Pico" || m.nome === "Faial" ? "do" : "de"} ${m.nome}` : m.nome, valor: m.h, texto: `${n0(m.h)} m` })) },
  };
}

export function cartaoAreasProtegidas(linhas: { codigo: string; nome: string; valor: number }[], total: number, parte: number): CartaoPartilha {
  return {
    titulo: "Área protegida em cada concelho",
    subtitulo: `As ${total} áreas da rede nacional ocupam ${parte.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} % do continente.`,
    fonte: "Fontes: ICNF, IFCN, Copernicus e DGT",
    endereco: "lusometro.pt/areas-protegidas",
    ficheiro: "areas-protegidas",
    visual: { tipo: "mapa", nivel: "concelho", linhas, unidade: "%", casas: 0, coluna: "Área protegida", continente: true, semValor: "Sem áreas protegidas" },
  };
}

export function cartaoRios(rios: { n: string; km: number }[]): CartaoPartilha {
  return {
    titulo: "Maiores rios em Portugal",
    subtitulo: "Extensão de cada rio em território português ou na fronteira, em quilómetros.",
    fonte: "Fonte: Agência Portuguesa do Ambiente, rede hidrográfica",
    endereco: "lusometro.pt/rios",
    ficheiro: "rios-de-portugal",
    visual: { tipo: "barras", itens: rios.slice(0, 12).map((r) => ({ nome: r.n, valor: r.km, texto: `${n0(r.km)} km` })) },
  };
}

export function cartaoMar(especies: { n: string; t: number[] }[], anos: number[]): CartaoPartilha {
  const u = anos.length - 1, l = especies.filter((e) => !e.n.startsWith("Diversos")).sort((a, b) => b.t[u] - a.t[u]).slice(0, 12);
  return {
    titulo: `Pescado descarregado em ${anos[u]}`,
    subtitulo: "Toneladas de pescado fresco e refrigerado descarregadas nos portos portugueses, por espécie.",
    fonte: "Fonte: INE, estatísticas da pesca",
    endereco: "lusometro.pt/mar",
    ficheiro: "mar-portugues",
    visual: { tipo: "barras", itens: l.map((e) => ({ nome: e.n, valor: e.t[u], texto: `${n0(e.t[u])} t` })) },
  };
}

export function cartaoGeologia(d: DadosGeologia): CartaoPartilha {
  const tot = d.unidades.reduce((s, u) => s + u.km2, 0), l = ROCHAS.map((r, i) => ({ nome: r.nome, v: (d.unidades.filter((u) => u.r === i).reduce((s, u) => s + u.km2, 0) / tot) * 100 })).sort((a, b) => b.v - a.v);
  return {
    titulo: "Tipos de rocha em Portugal",
    subtitulo: "Percentagem da área do continente ocupada por cada tipo de rocha.",
    fonte: "Fonte: LNEG e IGME, Mapa Geológico 1:1 000 000",
    endereco: "lusometro.pt/geologia",
    ficheiro: "geologia-de-portugal",
    visual: { tipo: "barras", itens: l.map((x) => ({ nome: x.nome, valor: x.v, texto: `${x.v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: x.v < 2 ? 1 : 0 })} %` })) },
  };
}

export function cartaoHistoria(g: { n: string; de: number; ate: number }[]): CartaoPartilha {
  const l = g.map((x) => ({ nome: x.n, v: x.ate - x.de, de: x.de, ate: x.ate })).sort((a, b) => b.v - a.v).slice(0, 12);
  return {
    titulo: "Reis e presidentes com mais tempo no cargo",
    subtitulo: "Anos no trono ou na Presidência da República, desde 1143.",
    fonte: "Fonte: Museu da Presidência da República e Torre do Tombo",
    endereco: "lusometro.pt/historia-de-portugal",
    ficheiro: "historia-de-portugal",
    visual: { tipo: "barras", itens: l.map((x) => ({ nome: x.nome, valor: x.v, texto: `${x.v} anos` })) },
  };
}
