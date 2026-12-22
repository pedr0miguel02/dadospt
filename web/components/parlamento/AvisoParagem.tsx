/**
 * Aviso para as páginas com os dados abertos da Assembleia da República. Cada página diz que dados mostra; o aviso só
 * aparece com os que não são lidos há três dias ou mais (a página da Assembleia que lista os ficheiros não responde aos
 * nossos pedidos), e diz de que dia são. Desaparece sozinho na primeira compilação depois de uma leitura com sucesso.
 */
import { dadosAgendaAR, dadosComissoesAR } from "@/lib/agendaAR";
import { ultimaRecolha } from "@/lib/dados";
import { dadosOrcamento } from "@/lib/orcamento";
import { dadosEscrutinio, dadosParlamento, dadosPerfil } from "@/lib/parlamento";
import { dadosPresidente } from "@/lib/presidente";

const DIA = 86_400_000;

type Lido = string | null | undefined;
/** O que se lê de cada ficheiro da Assembleia, e quando foi lido pela última vez. */
const PARTES = {
  votacoes: { nomes: ["as iniciativas", "as votações"], lido: (): Lido => dadosParlamento()?.ultima_verificacao },
  agenda: { nomes: ["a agenda"], lido: (): Lido => dadosAgendaAR()?.lido ?? dadosAgendaAR()?.atualizado },
  comissoes: { nomes: ["as comissões"], lido: (): Lido => dadosComissoesAR()?.lido },
  escrutinio: { nomes: ["as perguntas ao Governo", "as petições"], lido: (): Lido => dadosEscrutinio()?.atualizado },
  perfil: { nomes: ["o perfil dos deputados"], lido: (): Lido => dadosPerfil()?.atualizado },
  decretos: { nomes: ["os decretos da Assembleia e a decisão do Presidente"], lido: (): Lido => dadosPresidente()?.atualizado },
  orcamento: { nomes: ["as propostas de alteração ao Orçamento"], lido: (): Lido => dadosOrcamento()?.atualizado },
};
export type ParteAR = keyof typeof PARTES;

/** Das partes pedidas, as que não são lidas há três dias ou mais em relação à última recolha do site, com a data mais antiga. */
export function paragemDaAssembleia(partes: ParteAR[]): { nomes: string[]; lido: string } | null {
  const site = ultimaRecolha();
  if (!site) return null;
  const paradas = partes
    .map((p) => ({ nomes: PARTES[p].nomes, lido: PARTES[p].lido() }))
    .filter((p): p is { nomes: string[]; lido: string } => !!p.lido && Date.parse(site) - Date.parse(p.lido) >= 3 * DIA);
  if (!paradas.length) return null;
  return { nomes: paradas.flatMap((p) => p.nomes), lido: paradas.map((p) => p.lido).sort()[0] };
}

export function AvisoParagem({ partes }: { partes: ParteAR[] }) {
  const p = paragemDaAssembleia(partes);
  if (!p) return null;
  const dia = new Date(p.lido).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", day: "numeric", month: "long", year: "numeric" });
  const nomes = new Intl.ListFormat("pt-PT", { type: "conjunction" }).format(p.nomes);
  return (
    <p className="aviso-paragem" role="note">
      <strong>Com dados de {dia}: {nomes}.</strong> Desde então, a página de dados abertos da Assembleia da República não responde aos
      pedidos automáticos do Lusómetro, por isso podem faltar os registos mais recentes.
    </p>
  );
}
