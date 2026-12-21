/** Página de cada concelho: os contratos mais recentes para executar no concelho, de qualquer entidade pública. */
import Link from "@/components/Ligacao";
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { dataLonga } from "@/lib/periodos";
import { dadosRecentes, doConcelho } from "@/lib/recentes";
import { concelhos } from "@/lib/territorio";

import "@/components/graficos/graficos.css";
import "@/app/contratos/recentes/recentes.css";
import { Linhas } from "./Linhas";

export async function RecentesConcelho({ codigo, nome, slug }: { codigo: string; nome: string; slug: string }) {
  const d = await dadosRecentes();
  const seus = d ? doConcelho(d, codigo) : [];
  if (!d || !seus.length) return null;
  const mapa = Object.fromEntries((await concelhos()).map((c) => [c.codigo, { nome: c.nome, slug: c.slug }]));
  return (
    <section className="ct-camara" aria-labelledby="crc-concelho">
      <TituloSeccao base="" id="crc-concelho">
        Contratos acabados de publicar
        <Info sobre="estes contratos">Os últimos contratos publicados no Portal BASE com {nome} como local de execução, sejam da câmara, de uma escola, de um hospital ou de outra entidade pública. Quando o contrato é com uma pessoa singular, o nome não aparece.</Info>
      </TituloSeccao>
      <Linhas contratos={seus.slice(0, 6)} nomes={d.nomes} concelhos={mapa} esconder={codigo} />
      <p className="ele-mais" data-sem-imagem=""><Link href={`/contratos/recentes?concelho=${slug}`}>Ver mais contratos neste concelho, com procura e filtros</Link></p>
      <p className="ranking-nota">Fonte: IMPIC, Portal BASE. Contratos publicados até {dataLonga(d.ate)}. Valores sem IVA.</p>
    </section>
  );
}
