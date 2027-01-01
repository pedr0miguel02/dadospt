"use client";

/** Uma percentagem ao longo dos anos. */
import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { percentagem } from "@/lib/euros";

export const LinhaAnosPercentagem = ({ anos, valores, nome }: { anos: string[]; valores: number[]; nome: string }) => <LinhaAnos anos={anos} linhas={[{ nome, valores, cor: "var(--cat-3)" }]} formatar={percentagem} rotulo={nome} altura={240} />;
