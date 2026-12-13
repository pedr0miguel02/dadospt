/**
 * Os balcões de atendimento (Lojas do Cidadão e Espaços Cidadão) com morada, horário e entidades, para a
 * página /servicos-publicos (só se pedem quando alguém escolhe um concelho ou a localização).
 */
import { dadosServicos } from "@/lib/servicosPublicos";

export const dynamic = "force-static";

export function GET() {
  const d = dadosServicos();
  return Response.json({ pontos: d?.pontos ?? [], entidades: d?.entidades ?? {} });
}
