/** A atividade de cada hospital do SNS, ano a ano e mês a mês. Estático. */
import { fichasHospitais } from "@/lib/hospitais";

export const dynamic = "force-static";

export async function GET() {
  return Response.json(fichasHospitais());
}
