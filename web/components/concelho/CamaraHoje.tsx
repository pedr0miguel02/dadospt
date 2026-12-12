/**
 * Na abertura da página de cada concelho: quem preside à Câmara Municipal (Portal Autárquico da DGAL)
 * e a lista mais votada nas últimas autárquicas (MAI), com os símbolos dos partidos que a formam.
 */
import { IconeTema } from "@/components/IconeTema";
import { Simbolos } from "@/components/eleicoes/Pecas";
import { presidenteCamara } from "@/lib/brasoes";
import { historicoCamara } from "@/lib/eleicoes";
import { candidaturas } from "@/lib/eleicoesCalc";

export function CamaraHoje({ codigo }: { codigo: string }) {
  const p = presidenteCamara(codigo);
  const ultima = historicoCamara(codigo).at(-1);
  const v = ultima ? candidaturas(ultima.resultado)[0] : undefined;
  if (!p && !v) return null;
  return (
    <div className="camara-hoje">
      <IconeTema tema="camara" tamanho={30} classe="camara-hoje-icone" />
      <dl>
        {p && (
          <div>
            <dt>Presidente da Câmara Municipal</dt>
            <dd className="camara-hoje-nome">{p.nome}</dd>
          </div>
        )}
        {v && ultima && (
          <div>
            <dt>Lista mais votada em {ultima.data.slice(0, 4)}</dt>
            <dd className="camara-hoje-lista">
              <Simbolos ids={v.partidos.map((q) => q.id)} cores={v.cores} altura={22} />
              <span>{v.sigla}</span>
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}
