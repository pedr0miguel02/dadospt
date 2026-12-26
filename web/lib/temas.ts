/** Os temas do site, pela ordem em que aparecem nos menus e no painel. */
export interface Tema {
  id: string;
  nome: string;
  /** Uma frase com o que o tema cobre (menus, página do tema, metadados). */
  resumo: string;
}

export const TEMAS: Tema[] = [
  { id: "economia", nome: "Economia", resumo: "Produção, nível de vida, consumo, investimento, indústria, comércio e preços." },
  { id: "comercio-externo", nome: "Comércio externo", resumo: "Exportações e importações de bens e serviços, balança corrente, investimento estrangeiro e posição face ao exterior." },
  { id: "turismo", nome: "Turismo", resumo: "Hóspedes, dormidas, receitas, ocupação do alojamento turístico e viagens dos residentes." },
  { id: "emprego-e-rendimentos", nome: "Emprego e rendimentos", resumo: "Mercado de trabalho, salários, custo do trabalho, rendimento das famílias, pobreza e desigualdade." },
  { id: "protecao-social", nome: "Proteção social", resumo: "Pensões, subsídios e outras prestações sociais, os seus beneficiários e a despesa com proteção social." },
  { id: "financas-publicas", nome: "Finanças públicas", resumo: "Receita, despesa, saldo orçamental e dívida das administrações públicas." },
  { id: "habitacao", nome: "Habitação", resumo: "Preços, rendas, transações, construção e crédito à habitação." },
  { id: "populacao", nome: "População", resumo: "Residentes, natalidade, mortalidade, casamentos, envelhecimento, migrações, nacionalidade e satisfação com a vida." },
  { id: "saude", nome: "Saúde", resumo: "Anos de vida saudável, mortalidade infantil, mortes evitáveis, acesso a cuidados, atividade do SNS e despesa em saúde." },
  { id: "educacao", nome: "Educação", resumo: "Escolaridade, abandono precoce, ensino superior e despesa pública." },
  { id: "cultura-e-desporto", nome: "Cultura e desporto", resumo: "Cinema, teatro, museus, livros, emprego na cultura, praticantes desportivos e medalhas olímpicas." },
  { id: "empresas", nome: "Empresas", resumo: "Criação e encerramento de empresas, insolvências, atividade e endividamento." },
  { id: "banca-e-credito", nome: "Banca e crédito", resumo: "Depósitos, empréstimos, taxas de juro e solidez do sistema bancário." },
  { id: "mercados-financeiros", nome: "Mercados financeiros", resumo: "Juros da dívida pública, curva de rendimentos, juro do euro a um dia, câmbios do euro e tensão nos mercados." },
  { id: "energia-e-ambiente", nome: "Energia e ambiente", resumo: "Renováveis, consumo e preços da energia, emissões, resíduos, reciclagem, impostos ambientais, qualidade do ar e incêndios." },
  { id: "agricultura-e-pescas", nome: "Agricultura e pescas", resumo: "Pesca, produção de vinho e de azeite e emprego no setor." },
  { id: "transportes", nome: "Transportes", resumo: "Passageiros, mercadorias, mobilidade elétrica e sinistralidade rodoviária." },
  { id: "ciencia-e-digital", nome: "Ciência e digital", resumo: "Investigação, patentes e utilização das tecnologias digitais." },
  { id: "justica-e-seguranca", nome: "Justiça e segurança", resumo: "Criminalidade registada, sistema prisional e funcionamento dos tribunais." },
];

export const NOME_TEMA: Record<string, string> = Object.fromEntries(TEMAS.map((t) => [t.id, t.nome]));

export function temaPorId(id: string): Tema | undefined {
  return TEMAS.find((t) => t.id === id);
}
