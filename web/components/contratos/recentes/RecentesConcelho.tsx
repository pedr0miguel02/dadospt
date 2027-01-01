/** Página de cada concelho: os contratos mais recentes de outras entidades públicas no concelho. Os da câmara estão em ContratosCamara.tsx. */
import Link from "@/components/Ligacao";
import { Ambito } from "@/components/contratos/Nivel";
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { deLugar } from "@/lib/lugares";
import { dataLonga } from "@/lib/periodos";
import { dadosRecentes, doConcelho } from "@/lib/recentes";
import { concelhos } from "@/lib/territorio";

import "@/components/graficos/graficos.css";
import "@/app/contratos/recentes/recentes.css";
import { Linhas } from "./Linhas";

export async function RecentesConcelho({ codigo, nome, slug }: { codigo: string; nome: string; slug: string }) {
  const d = await dadosRecentes();
  const seus = d ? doConcelho(d, codigo).filter((c) => d.nomes[c[3]][3] !== codigo) : [];
  if (!d || !seus.length) return null;
  const mapa = Object.fromEntries((await concelhos()).map((c) => [c.codigo, { nome: c.nome, slug: c.slug }]));
  return (
    <section className="ct-camara" aria-labelledby="crc-concelho">
      <TituloSeccao base="" id="crc-concelho">
        Contratos de outras entidades no concelho
        <Info sobre="estes contratos">Os últimos contratos publicados no Portal BASE com {nome} como local de execução, celebrados por outras entidades públicas, como uma escola, uma freguesia ou um hospital. Quando o contrato é com uma pessoa singular, o nome não aparece.</Info>
      </TituloSeccao>
      <Ambito nivel="concelho">Todas as entidades públicas menos a câmara, só no concelho {deLugar(nome)}</Ambito>
      <Linhas contratos={seus.slice(0, 6)} nomes={d.nomes} concelhos={mapa} esconder={codigo} anoAtual={d.ate.slice(0, 4)} />
      <p className="ele-mais" data-sem-imagem=""><Link href={`/contratos/recentes?concelho=${slug}`}>Ver mais contratos no concelho, com pesquisa e filtros</Link></p>
      <p className="ranking-nota">Fonte: IMPIC, Portal BASE. Contratos publicados até {dataLonga(d.ate)}. Valores sem IVA.</p>
    </section>
  );
}
