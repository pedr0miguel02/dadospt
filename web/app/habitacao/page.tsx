import type { Metadata } from "next";

import { PainelTematico } from "@/components/PainelTematico";
import { PAINEIS } from "@/lib/paineis";

const P = PAINEIS.find((x) => x.id === "habitacao")!;

export const metadata: Metadata = { title: P.titulo, description: P.descricao, alternates: { canonical: "/habitacao" } };

export default function PaginaHabitacao() {
  return <PainelTematico id="habitacao" />;
}
