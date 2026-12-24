import type { Metadata } from "next";

import { PainelTematico } from "@/components/PainelTematico";
import { PAINEIS } from "@/lib/paineis";

const P = PAINEIS.find((x) => x.id === "conjuntura")!;

export const metadata: Metadata = { title: P.titulo, description: P.descricao, alternates: { canonical: "/conjuntura" } };

export default function PaginaConjuntura() {
  return <PainelTematico id="conjuntura" />;
}
