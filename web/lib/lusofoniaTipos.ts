/** Os países de língua portuguesa: factos que não mudam com os dados, por ordem de longitude, de oeste para leste. */
export type Luso = "BR" | "CV" | "GW" | "PT" | "ST" | "GQ" | "AO" | "MZ" | "TL";
/** `o`: com artigo («o Brasil»); `a`: a quem se vende («ao Brasil»); `gentio`: a nacionalidade, no feminino. */
export interface Facto { nome: string; de: string; o: string; a: string; gentio: string; capital: string; independencia: string; lingua: string; moeda: string; hino: string; /** O fuso da capital (IANA). */ fuso: string }
/** Capital, língua e moeda: cplp.org, «Estados‑membros» (a capital da Guiné Equatorial mudou por decreto de 2 de janeiro de 2026). */
export const LUSOS: Record<Luso, Facto> = {
  BR: { nome: "Brasil", de: "do Brasil", o: "o Brasil", a: "ao Brasil", gentio: "brasileira", capital: "Brasília", independencia: "7 de setembro de 1822", lingua: "Português", moeda: "Real", hino: "Hino Nacional Brasileiro", fuso: "America/Sao_Paulo" },
  CV: { nome: "Cabo Verde", de: "de Cabo Verde", o: "Cabo Verde", a: "a Cabo Verde", gentio: "cabo‑verdiana", capital: "Praia", independencia: "5 de julho de 1975", lingua: "Português", moeda: "Escudo cabo‑verdiano", hino: "Cântico da Liberdade", fuso: "Atlantic/Cape_Verde" },
  GW: { nome: "Guiné\u2011Bissau", de: "da Guiné\u2011Bissau", o: "a Guiné\u2011Bissau", a: "à Guiné\u2011Bissau", gentio: "guineense", capital: "Bissau", independencia: "24 de setembro de 1973, reconhecida por Portugal a 10 de setembro de 1974", lingua: "Português", moeda: "Franco CFA", hino: "Esta É a Nossa Pátria Bem Amada", fuso: "Africa/Bissau" },
  PT: { nome: "Portugal", de: "de Portugal", o: "Portugal", a: "aos outros oito países", gentio: "portuguesa", capital: "Lisboa", independencia: "Reino desde 1143", lingua: "Português", moeda: "Euro", hino: "A Portuguesa", fuso: "Europe/Lisbon" },
  ST: { nome: "São Tomé e Príncipe", de: "de São Tomé e Príncipe", o: "São Tomé e Príncipe", a: "a São Tomé e Príncipe", gentio: "são‑tomense", capital: "São Tomé", independencia: "12 de julho de 1975", lingua: "Português", moeda: "Dobra", hino: "Independência Total", fuso: "Africa/Sao_Tome" },
  GQ: { nome: "Guiné Equatorial", de: "da Guiné Equatorial", o: "a Guiné Equatorial", a: "à Guiné Equatorial", gentio: "equato‑guineense", capital: "Ciudad de la Paz, desde janeiro de 2026 (antes, Malabo)", independencia: "12 de outubro de 1968, de Espanha", lingua: "Espanhol, francês e português", moeda: "Franco CFA", hino: "Caminemos Pisando las Sendas", fuso: "Africa/Malabo" },
  AO: { nome: "Angola", de: "de Angola", o: "Angola", a: "a Angola", gentio: "angolana", capital: "Luanda", independencia: "11 de novembro de 1975", lingua: "Português", moeda: "Kwanza", hino: "Angola Avante", fuso: "Africa/Luanda" },
  MZ: { nome: "Moçambique", de: "de Moçambique", o: "Moçambique", a: "a Moçambique", gentio: "moçambicana", capital: "Maputo", independencia: "25 de junho de 1975", lingua: "Português", moeda: "Metical", hino: "Pátria Amada", fuso: "Africa/Maputo" },
  TL: { nome: "Timor\u2011Leste", de: "de Timor\u2011Leste", o: "Timor\u2011Leste", a: "a Timor\u2011Leste", gentio: "timorense", capital: "Díli", independencia: "20 de maio de 2002, depois da ocupação indonésia", lingua: "Português e tétum", moeda: "Dólar dos Estados Unidos", hino: "Pátria", fuso: "Asia/Dili" },
};
export const ORDEM = Object.keys(LUSOS) as Luso[];
export const OITO = ORDEM.filter((c) => c !== "PT");
/** Área total em km², com as águas interiores (Banco Mundial, AG.SRF.TOTL.K2, 2024). */
export const AREAS: Record<Luso, number> = { BR: 8510420, CV: 4030, GW: 36125, PT: 92230, ST: 960, GQ: 28051, AO: 1246700, MZ: 799380, TL: 14870 };
/** Um mapa feito por scripts/preparar-mapas-lusofonos.py: `km` é o lado do quadrado; as cidades são [nome, importância, lado do nome, x %, y %]. */
export interface MapaLuso { km: number; cidades: [string, number, "d" | "e" | "c" | "b" | "r", number, number][]; ilhas: [string, number, number, "b" | "c"][]; caixas: [number, number, number, number][]; capital: [number, number]; lisboa: number; centro: [number, number]; contorno: string; forma: { d: string; l: number; a: number } }
export interface Serie { anos: string[]; v: (number | null)[] }
export interface Relacao { residentes: Serie; exp: Serie; imp: Serie; voos: Serie; onu: Serie }
export interface MedidaLuso { id: string; nome: string; curto: string; unidade: string; pedra: string; /** Quanto vale, no mínimo, uma pedra. */ passo: number; casas: number; anos: string[]; v: Record<Luso, (number | null)[]>; sobre: string }
