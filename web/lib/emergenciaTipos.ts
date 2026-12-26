/** As chamadas para o 112 encaminhadas para o INEM (data/temas/emergencia.json, ver pipeline/emergencia.py). Sem módulos do servidor. */
export interface DadosEmergencia {
  fonte: string; atualizado: string; urls: Record<string, string>; inicio: string; fim: string;
  prioridades: Record<string, (number | null)[]>; meios: Record<string, (number | null)[]>; meses: string[]; tipos: Record<string, number[]>;
}
export const PRIORIDADES: [string, string, string, string][] = [
  ["p1", "Emergentes", "risco de vida iminente", "#c9282d"], ["p2", "Muito urgentes", "risco clínico elevado", "#ec7f22"], ["p3", "Urgentes", "risco de agravamento", "#f2c230"],
  ["p4", "Pouco urgentes", "risco clínico baixo", "#3f9e57"], ["p5", "Não urgentes", "sem envio de meios", "#2f6fc4"], ["outras", "Outras", "outras prioridades, sem envio de meios", "var(--tinta-3)"],
];
export const MEIOS: { id: string; nome: string; nota: string; cor: string }[] = [
  { id: "pem", nome: "Ambulâncias de socorro", nota: "de corporações de bombeiros e da Cruz Vermelha com posto do INEM", cor: "var(--cat-3)" },
  { id: "res", nome: "Ambulâncias de reserva", nota: "de corporações com posto de reserva", cor: "var(--cat-5)" },
  { id: "aem", nome: "Ambulâncias do INEM", nota: "com técnicos de emergência", cor: "var(--cat-4)" },
  { id: "vmer", nome: "Viaturas médicas (VMER)", nota: "com médico e enfermeiro", cor: "var(--cat-1)" },
  { id: "siv", nome: "Suporte imediato de vida (SIV)", nota: "ambulância com enfermeiro", cor: "var(--cat-2)" },
  { id: "moto", nome: "Motociclos", nota: "com um técnico, em cidade", cor: "var(--cat-6)" },
  { id: "tip", nome: "Transporte pediátrico", nota: "entre hospitais, bebés e crianças", cor: "var(--s-el)" },
  { id: "umipe", nome: "Apoio psicológico", nota: "unidades móveis com psicólogos", cor: "var(--s-castanho)" },
  { id: "heli", nome: "Helicópteros", nota: "de emergência médica", cor: "var(--s-oliva)" },
];
/** Nome corrente de cada tipologia do portal. Ficam de fora as administrativas ou quase sem casos. */
export const TIPOLOGIAS: Record<string, string> = {
  trauma: "Traumatismos", alteracao_de_estado_de_consciencia: "Alteração da consciência", outros_problemas: "Outros problemas", dispneia: "Falta de ar", dor_abdominal_problemas_urinarios: "Dor abdominal e urinária", dor_toracica: "Dor no peito", geral: "Geral",
  crianca_doente: "Criança doente", acidente_viacao: "Acidentes de viação", problemas_psiquiatricos_suicidio: "Problemas psiquiátricos", defice_motor_sensitivo: "Perda de força ou de sensibilidade", hemorragia: "Hemorragias", dor_nas_costas: "Dor nas costas",
  pedido_de_apoio_diferenciado: "Pedido de apoio diferenciado", cefaleias: "Dor de cabeça", intoxicacao: "Intoxicações", paragem_cardiorrespiratoria: "Paragem cardiorrespiratória", convulsoes: "Convulsões", agressao: "Agressões", alergias: "Alergias",
  diabetes: "Diabetes", ginecologia_gravidez: "Ginecologia e gravidez", parto: "Partos", olhos_ouvidos_nariz_garganta: "Olhos, ouvidos, nariz e garganta", obstrucao_via_aerea: "Engasgamentos", queimadura_electrocussao: "Queimaduras e choques elétricos",
  negligencia_violencia_domestica_maus_tratos: "Violência doméstica e maus-tratos", capic: "Apoio psicológico", afogamento_acidente_mergulho: "Afogamentos e mergulho", covid: "Covid-19",
};
export const totalDia = (d: DadosEmergencia): (number | null)[] => d.prioridades.p1.map((_, k) => (d.prioridades.p1[k] === null ? null : Object.values(d.prioridades).reduce((t, v) => t + (v[k] ?? 0), 0)));
