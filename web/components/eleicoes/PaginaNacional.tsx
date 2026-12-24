/** Página de um tipo de eleição nacional (legislativas, presidenciais ou europeias). */
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";

import { idsComFreguesias, leve, nacionais, rotuloEleicao, type TipoNacional } from "@/lib/eleicoes";
import { concelhos } from "@/lib/territorio";

import { Pagina } from "../Pagina";
import { VistaNacional } from "./Nacional";

import { cartaoEleicaoNacional } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
export async function PaginaNacional({ tipo, titulo, resumo }: { tipo: TipoNacional; titulo: string; resumo: (n: number, primeira: string) => string }) {
  const { fonte, eleicoes } = nacionais(tipo);
  const lista = await concelhos();
  const cartao = cartaoEleicaoNacional(tipo);
  return (
    <Pagina>
      <div className="pagina-ele">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/eleicoes">Política</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema={tipo} tamanho={72} classe="tema-icone" />
          <h1>{titulo}</h1>
          <p className="tema-resumo">{resumo(eleicoes.length, rotuloEleicao(eleicoes[0]?.id ?? "").slice(0, 4))}</p>
          {tipo === "legislativas" && (
            <p className="perfil-comparar"><Link href="/parlamento">O Parlamento hoje: os deputados, as iniciativas e as votações da legislatura atual</Link></p>
          )}
        </header>
        {eleicoes.length > 0 && (
          <VistaNacional
            tipo={tipo}
            eleicoes={eleicoes.map(leve)}
            comFreguesias={idsComFreguesias(tipo)}
            concelhos={lista.map(({ codigo, nome, slug, distrito }) => ({ codigo, nome, slug, distrito }))}
            fonte={fonte}
          />
        )}
      </div>
    </Pagina>
  );
}
