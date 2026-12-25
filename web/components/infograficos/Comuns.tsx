import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";

import { LER_INFOGRAFICO } from "./ler";

/** O tema e o título (a frase principal, escrita a partir dos números) de um infográfico. */
export function Cabeca({ tema, nomeTema, id, titulo }: { tema: string; nomeTema: string; id: string; titulo: string }) {
  return (
    <>
      <p className="ig-tema"><IconeTema tema={tema} tamanho={18} />{nomeTema}</p>
      <h3 id={id} className="ig-titulo">{titulo}{LER_INFOGRAFICO[id] && <Info rotulo="Como se lê este gráfico"><Ler>{LER_INFOGRAFICO[id]}</Ler></Info>}</h3>
    </>
  );
}

export function Fonte({ fonte, periodo, slug, rotulo = "Ver o indicador" }: { fonte: string; periodo?: string; slug: string; rotulo?: string }) {
  return (
    <p className="ig-fonte">
      Fonte: {fonte}{periodo ? `, ${periodo}` : ""}. <Link href={`/indicadores/${slug}`}>{rotulo}</Link>
    </p>
  );
}

export const maiuscula = (t: string) => t.replace(/^./u, (c) => c.toUpperCase());
