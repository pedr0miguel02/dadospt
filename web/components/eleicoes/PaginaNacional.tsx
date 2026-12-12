/** Página de um tipo de eleição nacional (legislativas, presidenciais ou europeias). */
import Link from "@/components/Ligacao";

import { idsComFreguesias, leve, nacionais, rotuloEleicao, type TipoNacional } from "@/lib/eleicoes";
import { concelhos } from "@/lib/territorio";

import { Pagina } from "../Pagina";
import { VistaNacional } from "./Nacional";

export async function PaginaNacional({ tipo, titulo, resumo }: { tipo: TipoNacional; titulo: string; resumo: (n: number, primeira: string) => string }) {
  const { fonte, eleicoes } = nacionais(tipo);
  const lista = await concelhos();
  return (
    <Pagina>
      <div className="pagina-ele">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
          <span aria-hidden="true">/</span>
          <span className="caminho-texto">Eleições</span>
        </nav>
        <header className="tema-cabeca">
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
