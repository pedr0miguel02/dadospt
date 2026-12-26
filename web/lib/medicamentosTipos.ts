export interface DadosMedicamentos {
  meses: string[]; farmaciasSns: number[]; farmaciasUtentes: number[]; hospitais: (number | null)[];
  grupos: { anos: string[]; meses: number[]; fora: string[]; valores: Record<string, number[]> };
  genericos: { anos: string[]; quota: Record<string, number[]> };
  precos: { anos: string[]; medio: number[]; generico: number[]; embalagens: number[] };
  /** Ano: total, profissionais de saúde, utentes e indústria. */
  reacoes: Record<string, [number, number, number, number]>;
}
export interface AnoEnsaios { submetidos: number; fases: number[]; promotor: number[]; tipo: number[]; autorizados: number; dias?: number; diasPortugal?: number; paises?: number[] }
export interface DadosEnsaios { anos: number[]; trimestre: number; porAno: Record<string, AnoEnsaios>; atc: Record<string, Record<string, number>>; areas: Record<string, Record<string, number>> }

/** Os grupos farmacoterapêuticos em linguagem corrente, com exemplos do que lá está. */
export const GRUPOS: Record<string, { nome: string; ex?: string; cor: string }> = {
  "Hormonas e medicamentos usados no tratamento das doenças endócrinas": { nome: "Hormonas e diabetes", ex: "insulinas, antidiabéticos, tiroide", cor: "#1764f2" },
  "Aparelho cardiovascular": { nome: "Coração e circulação", ex: "tensão, colesterol", cor: "#c23a2b" },
  "Sistema nervoso central": { nome: "Sistema nervoso", ex: "depressão, ansiedade, epilepsia, dor", cor: "#6b3fa0" },
  Sangue: { nome: "Sangue", ex: "anticoagulantes, anemias", cor: "#8f1d3f" },
  "Aparelho respiratório": { nome: "Respiração", ex: "asma, bronquite", cor: "#0b7f9e" },
  "Aparelho locomotor": { nome: "Ossos e músculos", ex: "artrite, osteoporose, gota", cor: "#9a6a14" },
  "Medicamentos anti-infecciosos": { nome: "Infeções", ex: "antibióticos, antivíricos", cor: "#14805e" },
  "Aparelho digestivo": { nome: "Digestão", ex: "úlceras, refluxo", cor: "#b8531c" },
  "Aparelho geniturinário": { nome: "Rins e aparelho genital", ex: "próstata, contracetivos", cor: "#a63d7c" },
  "Medicamentos usados em afecções oculares": { nome: "Olhos", ex: "glaucoma", cor: "#3f6f2c" },
  "Vacinas e imunoglobulinas": { nome: "Vacinas", cor: "#4b5aa8" },
  "Medicamentos usados em afecções cutâneas": { nome: "Pele", cor: "#a35a45" },
  "Medicação antialérgica": { nome: "Alergias", cor: "#5d7a1f" },
  "Medicamentos antineoplásicos e imunomoduladores": { nome: "Cancro e imunidade", cor: "#38424d" },
  "Medicamentos usados em afecções otorrinolaringológicas": { nome: "Ouvidos, nariz e garganta", cor: "#1d6f8a" },
  "Nutrição e metabolismo": { nome: "Nutrição", cor: "#7a6a2a" },
  "Medicamentos usados no tratamento de intoxicações": { nome: "Intoxicações", cor: "#6e4b8a" },
  "Correctivos da volémia e das alterações electrolíticas": { nome: "Soros e eletrólitos", cor: "#4a7c8c" },
};
export const FASES = [
  { nome: "Fase I", explica: "Primeira administração a pessoas, em número reduzido, para avaliar a segurança e a dose tolerada.", cor: "#e0a100" },
  { nome: "Fase II", explica: "Administração a um grupo pequeno de doentes, para avaliar a eficácia e a dose.", cor: "#e2653a" },
  { nome: "Fase III", explica: "Comparação com o tratamento habitual em muitos doentes, antes da autorização de venda.", cor: "#2b50c8" },
  { nome: "Fase IV", explica: "Estudo do medicamento depois de autorizada a venda.", cor: "#0f8a6a" },
];
export const PROMOTOR = [{ nome: "Empresas farmacêuticas", cor: "#2b50c8" }, { nome: "Universidades, hospitais e outros sem fins comerciais", cor: "#e0a100" }];
export const TIPO = [{ nome: "Químicos", cor: "#2b50c8" }, { nome: "Biológicos", cor: "#0f8a6a" }, { nome: "Terapias avançadas, como as génicas e celulares", cor: "#c23a2b" }, { nome: "Químicos com biológicos", cor: "#7d8a94" }];
/** As áreas terapêuticas em linguagem corrente. */
export const AREAS_ENSAIO: Record<string, string> = {
  Neoplasias: "Cancro", "Não é possível específicar": "Sem doença definida", "Doenças do sistema imunitário": "Sistema imunitário", "Doenças do sistema nervoso": "Sistema nervoso", "Doenças cardiovasculares": "Coração e circulação",
  "Doenças do trato respiratório": "Respiração", "Doenças do sistema digestivo": "Digestão", "Doenças oculares": "Olhos", "Doenças e anomalias congénitas, hereditárias e neonatais": "Congénitas e hereditárias", "Doenças da pele e do tecido conjuntivo": "Pele",
  "Doenças musculoesqueléticas": "Ossos e músculos", "Doenças nutricionais e metabólicas": "Nutrição e metabolismo", "Distúrbios da saúde mental": "Saúde mental", "Doenças hematológicas e linfáticas": "Sangue", "Infeções bacterianas e micoses": "Bactérias e fungos",
  "Doenças urogenitais masculinas": "Urogenitais, em homens", "Doenças urogenitais femininas e complicações na gravidez": "Urogenitais, em mulheres, e gravidez", "Doenças virais": "Vírus", "Doenças hormonais": "Hormonas", "Doenças urogenitais femininas e complicações da gravidez": "Urogenitais, em mulheres, e gravidez", "Doenças otorrinolaringológicas": "Ouvidos, nariz e garganta",
  "Condições patológicas, sinais e sintomas": "Sinais e sintomas", "Fenómenos do sistema imunitário": "Processos imunitários", "Fenómenos fisiológicos oculares": "Fisiologia dos olhos", "Processos do sistema imunitário": "Outros processos imunitários", "Técnicas de investigação": "Técnicas de investigação",
};
