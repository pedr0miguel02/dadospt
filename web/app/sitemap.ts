import { areas } from "@/lib/areas";
import { regioesComPagina } from "@/lib/grupos";
import type { MetadataRoute } from "next";

import { dadosAguas } from "@/lib/aguasBalneares";
import { anosComPagina } from "@/lib/anos";
import { paginas } from "@/lib/dados";
import { dadosContratos } from "@/lib/contratos";
import { mepsComPagina } from "@/lib/europeuDados";
import { dadosParlamento } from "@/lib/parlamento";
import { partidosAR } from "@/lib/votosParlamento";
import { dadosEmpresasEstado } from "@/lib/empresasEstadoDados";
import { dadosOrcamento } from "@/lib/orcamento";
import { concelhos, DISTRITOS } from "@/lib/territorio";
import { PAISES_UE } from "@/lib/paisesUE";
import { URL_SITE } from "@/lib/site";
import { TEMAS } from "@/lib/temas";
import { historias } from "@/lib/historias";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixas = [...new Set(["", ...areas().flatMap((a) => [a.href, ...a.grupos.flatMap((g) => g.itens.map((i) => i.href))]).filter((h) => h !== undefined), "/hoje", ...anosComPagina().map((a) => `/ano/${a}`), "/europa/regioes", "/europa/orcamento", "/concelhos/encontrar", "/parlamento/agenda", "/diario-da-republica", "/combustiveis", "/hospitais", "/qualidade-do-ar", "/transportes", "/historias", ...historias().map((h) => `/historias/${h.slug}`), "/maquina-do-tempo", "/habitacao", "/habitacao/jovens", "/trabalho", "/conjuntura", "/mundo", "/migracoes", "/servicos-publicos", "/seguranca-social", ...(dadosAguas() ? ["/aguas-balneares"] : []), "/indicadores", "/semana", "/infograficos", "/europa", "/concelhos", "/concelhos/comparar", "/distritos", "/distritos/comparar", "/regioes", "/regioes/comparar", "/comparar", "/calendario", "/calendario/publicacoes", "/calendario/feriados", "/calendario/mudanca-da-hora", "/calendario/ferias", "/eleicoes", "/eleicoes/democracia", "/eleicoes/legislativas", "/eleicoes/presidenciais", "/eleicoes/europeias", "/eleicoes/regionais", "/eleicoes/autarquicas", "/parlamento", "/presidente", "/orcamento", "/contratos", "/contratos/lupa", "/contratos/recentes", "/contratos/concursos", "/contratos/alteracoes", "/fundos-europeus", "/financas-das-camaras", "/financas-das-camaras/rubricas", "/meteorologia", "/albufeiras", "/praias", "/incendios", "/acha-que-sabe", "/alojamento-local", "/simuladores", "/simuladores/salario-liquido", "/simuladores/credito-habitacao", "/simuladores/inflacao", "/simuladores/a-minha-inflacao", "/simuladores/renda", "/simuladores/onde-fico", "/simuladores/irs", "/simuladores/dias-para-o-estado", "/simuladores/investimento", "/simuladores/imi", "/simuladores/iuc", "/simuladores/imt", "/simuladores/credito-automovel", "/simuladores/custo-do-carro", "/simuladores/escudos", "/simuladores/hondt", "/fontes", "/glossario", "/faq", "/sobre", "/privacidade", "/termos", "/acessibilidade", ...TEMAS.map((t) => `/temas/${t.id}`)])].map((p) => ({ url: `${URL_SITE}${p}` }));
  const indicadores = paginas().map((p) => ({
    url: `${URL_SITE}/indicadores/${p.slug}`,
    ...(p.ficheiro.datas.recolhido_em ? { lastModified: p.ficheiro.datas.recolhido_em } : {}),
  }));
  const territorio = [
    ...DISTRITOS.map((d) => `/distritos/${d.slug}`),
    ...(await regioesComPagina()).map((r) => `/regioes/${r.slug}`),
    ...(await concelhos()).flatMap((c) => [`/concelhos/${c.slug}`, `/financas-das-camaras/${c.slug}`]),
  ].map((p) => ({ url: `${URL_SITE}${p}` }));
  const orcamentos = (dadosOrcamento()?.orcamentos.slice(1) ?? []).map((o) => ({ url: `${URL_SITE}/orcamento/${o.ano}` }));
  const contratos = (dadosContratos()?.anos.slice(0, -1) ?? []).map((a) => ({ url: `${URL_SITE}/contratos/${a.ano}` }));
  const parlamento = dadosParlamento();
  const partidos = (parlamento ? partidosAR(parlamento) : []).map((p) => ({ url: `${URL_SITE}/parlamento/${p.slug}` }));
  const europeus = mepsComPagina().map((m) => ({ url: `${URL_SITE}/parlamento-europeu/${m.slug}` }));
  const paises = PAISES_UE.map((p) => ({ url: `${URL_SITE}/europa/${p.slug}` }));
  const empresas = (dadosEmpresasEstado()?.empresas ?? []).map((e) => ({ url: `${URL_SITE}/empresas-do-estado/${e.id}` }));
  return [...fixas, ...paises, ...empresas, ...partidos, ...europeus, ...indicadores, ...territorio, ...orcamentos, ...contratos];
}
