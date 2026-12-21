/**
 * Aviso para as páginas com os dados abertos da Assembleia da República, só quando a recolha deles está parada há
 * três dias ou mais (a página da Assembleia não responde aos nossos pedidos): diz até quando são os dados e que o
 * mais recente pode faltar. Desaparece sozinho na primeira compilação depois de uma recolha com sucesso.
 */
import { dadosParlamento } from "@/lib/parlamento";
import { ultimaRecolha } from "@/lib/dados";

const DIA = 86_400_000;

/** O dia da última leitura dos dados da Assembleia, se estiver parada há três dias ou mais em relação à última recolha do site. */
export function paragemDaAssembleia(): string | null {
  const lido = dadosParlamento()?.ultima_verificacao;
  const site = ultimaRecolha();
  if (!lido || !site) return null;
  return Date.parse(site) - Date.parse(lido) >= 3 * DIA ? lido : null;
}

export function AvisoParagem() {
  const lido = paragemDaAssembleia();
  if (!lido) return null;
  const dia = new Date(lido).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", day: "numeric", month: "long", year: "numeric" });
  return (
    <p className="aviso-paragem" role="note">
      <strong>Dados da Assembleia lidos pela última vez a {dia}.</strong> Desde então, a página de dados abertos da Assembleia da República não
      responde aos pedidos automáticos do Lusómetro, por isso podem faltar as votações, as iniciativas e as reuniões mais recentes.
    </p>
  );
}
