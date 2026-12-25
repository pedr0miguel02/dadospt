/** A ONU: quem a dirige, a sede, e os nomes em português do que vem dos dados abertos (data/organizacoes/onu.json, pipeline/pipeline/organizacoes.py). */
import type { Dirigente, Sede } from "./organizacoesTipos";

export const SEDE_ONU: Sede = { id: "novaiorque", nome: "Sede da ONU, em Nova Iorque", vista: { az: 40, el: 18, sol: 90, perto: 0.73 }, recorte: [760, 513] };

/** un.org, «Former Secretaries-General». A partir de janeiro de 2027 há uma interina, até a Assembleia Geral nomear o sucessor de Guterres. */
const ANTES: Dirigente[] = [
  { nome: "Trygve Lie", pais: "NO", terra: "Noruega", de: 1946, ate: 1952 }, { nome: "Dag Hammarskjöld", pais: "SE", terra: "Suécia", de: 1953, ate: 1961 }, { nome: "U Thant", pais: "MM", terra: "Birmânia, hoje Mianmar", de: 1961, ate: 1971 },
  { nome: "Kurt Waldheim", pais: "AT", terra: "Áustria", de: 1972, ate: 1981 }, { nome: "Javier Pérez de Cuéllar", pais: "PE", terra: "Peru", de: 1982, ate: 1991 }, { nome: "Boutros Boutros‑Ghali", pais: "EG", terra: "Egito", de: 1992, ate: 1996 },
  { nome: "Kofi Annan", pais: "GH", terra: "Gana", de: 1997, ate: 2006 }, { nome: "Ban Ki‑moon", pais: "KR", terra: "Coreia do Sul", de: 2007, ate: 2016 },
];
export const MUDANCA = "2027-01-01";
/** `hoje` no formato AAAA-MM-DD. */
export const secretariosOnu = (hoje: string): Dirigente[] => [...ANTES, { nome: "António Guterres", pais: "PT", terra: "Portugal", de: 2017, ate: hoje < MUDANCA ? null : 2026 }, ...(hoje < MUDANCA ? [] : [{ nome: "Catherine Pollard", pais: "GY", terra: "Guiana", de: 2027, ate: null }])];

/** Em que país foi cada missão de paz com portugueses. As que não estão aqui juntam-se em «Outras». */
export const GRUPOS_PAZ: { nome: string; em: string; cor: string; missoes: string[] }[] = [
  { nome: "Angola", em: "em Angola", cor: "#f2593d", missoes: ["UNAVEM II", "UNAVEM", "MONUA", "UNOA"] }, { nome: "Moçambique", em: "em Moçambique", cor: "#ff9d86", missoes: ["ONUMOZ"] }, { nome: "Ex‑Jugoslávia", em: "na ex‑Jugoslávia", cor: "#0b2257", missoes: ["UNPROFOR", "UNCRO", "UNPREDEP", "UNTAES", "IPTF", "UNPF", "UNMOP", "UNMIBH", "UNMIK"] },
  { nome: "Timor‑Leste", em: "em Timor‑Leste", cor: "#1764f2", missoes: ["UNTAET", "UNMISET", "UNOTIL", "UNMIT"] }, { nome: "Líbano", em: "no Líbano", cor: "#0e9384", missoes: ["UNIFIL"] }, { nome: "Mali", em: "no Mali", cor: "#8db6fa", missoes: ["MINUSMA"] }, { nome: "República Centro‑Africana", em: "na República Centro‑Africana", cor: "#ffc72e", missoes: ["MINUSCA", "MINURCA"] },
];
export const OUTRAS_PAZ = { nome: "Outras missões", em: "noutras missões", cor: "#8a97b3" };

/** Os assuntos das votações, que a ONU publica em inglês. Os que não estão aqui mostram-se como vêm. */
export const ASSUNTOS: Record<string, string> = {
  "Middle East (Syria)": "Síria", Angola: "Angola", "Iraq and Kuwait": "Iraque e Kuwait", Sudan: "Sudão", "Western Sahara": "Sara Ocidental", Somalia: "Somália", "The situation in the Middle East.": "Médio Oriente", "International Tribunal (Former Yugoslavia)": "Tribunal Penal para a antiga Jugoslávia",
  "Cote d'Ivoire": "Costa do Marfim", "Bosnia and Herzegovina": "Bósnia e Herzegovina", "Middle East (UNDOF)": "Montes Golã", Cyprus: "Chipre", "Central African Republic": "República Centro‑Africana", Africa: "África", "Sierra Leone": "Serra Leoa", Croatia: "Croácia", "Middle East (UNIFIL)": "Líbano",
  "Tajikistan and Tajik-Afghan border": "Tajiquistão", Liberia: "Libéria", Georgia: "Geórgia", "Former Yugoslav Republic of Macedonia": "Macedónia do Norte", "Terrorist acts": "Terrorismo", Afghanistan: "Afeganistão", "International Tribunal (Rwanda)": "Tribunal Penal para o Ruanda", "The situation in Cyprus.": "Chipre",
  "Democratic Republic of the Congo": "República Democrática do Congo", Haiti: "Haiti", "1998 Letters from United Kingdom and United States": "Caso Lockerbie", "1991 Letters from France, United Kingdom and United States": "Caso Lockerbie", Rwanda: "Ruanda", "Guinea-Bissau": "Guiné‑Bissau", Libya: "Líbia",
  "on South Africa's policies towards Angola and other front-line States": "Ataques da África do Sul a Angola", "on Israeli settlement policies in the occupied territories": "Colonatos nos territórios ocupados por Israel", "on deportation of Palestinian leaders from territories occupied by Israel": "Expulsão de dirigentes palestinianos",
  "on the status of Jerusalem": "Estatuto de Jerusalém", "Central America": "América Central", "Occupied Arab territories": "Territórios árabes ocupados", Albania: "Albânia", "Timor-Leste": "Timor‑Leste", "Non-proliferation of weapons of mass destruction": "Armas de destruição maciça", "Non-proliferation": "Não proliferação nuclear",
  "Non-proliferation/DPRK": "Coreia do Norte", "Children and armed conflict": "Crianças e conflitos armados", Iraq: "Iraque", "Middle East (Yemen)": "Iémen", "Middle East, incl. the Palestinian question": "Médio Oriente e questão palestiniana",
  "condemning Southern Rhodesia's armed invasions of Angola, Mozambique and Zambia": "Ataques da Rodésia a Angola, Moçambique e Zâmbia", "on establishment of a commission to examine the situation relating to settlements in the Arab territories occupied by Israel": "Colonatos nos territórios ocupados por Israel",
  "reaffirming the April 1979 elections and the results thereof in Southern Rhodesia to be null and void": "Eleições na Rodésia", "on admission of Saint Lucia to membership in the United Nations": "Entrada de Santa Lúcia na ONU", "on Southern Rhodesia's policies towards Zambia": "Ataques da Rodésia à Zâmbia",
  "on diplomatic relations between Iran and the United States": "Reféns na embaixada dos Estados Unidos no Irão", "on detention of persons of United States nationality in Iran": "Reféns na embaixada dos Estados Unidos no Irão", "on the termination of sanctions against Southern Rhodesia": "Fim das sanções à Rodésia",
  "deciding to call an emergency special session of the General Assembly on the Afghanistan situation": "Afeganistão", "Question concerning the situation in Southern Rhodesia.": "Rodésia", "on admission of Saint Vincent and the Grenadines to membership in the United Nations": "Entrada de São Vicente e Granadinas na ONU",
  "on South Africa's military actions against Zambia": "Ataques da África do Sul à Zâmbia", "condemning the deliberate shelling of the headquarters of the UN Interim Force in Lebanon": "Ataque à força da ONU no Líbano", "on assassination attempts against the Mayors of Nablus, Ramallah and Al Bireh": "Atentados contra autarcas palestinianos",
  "calling upon South Africa to take measures to eliminate the policy of apartheid and grant to all South African citizens equal rights": "Fim do apartheid na África do Sul", "on policies of South Africa towards Angola": "Ataques da África do Sul a Angola", "on admission of Zimbabwe to membership in the United Nations": "Entrada do Zimbabué na ONU",
  "calling upon Iran and Iraq to refrain immediately from any further use of force and to accept any appropriate offer of mediation": "Guerra entre o Irão e o Iraque", "on election of members of the International Court of Justice": "Eleição de juízes do Tribunal Internacional de Justiça", "on expulsion by Israel of the Mayors of Hebron and Halhoul": "Expulsão de autarcas palestinianos",
  "Great Lakes": "Região dos Grandes Lagos", "United Nations peacekeeping": "Missões de paz", "The responsibility of the Security Council in the maintenance of peace and security": "Manutenção da paz e da segurança", "Eritrea and Ethiopia": "Eritreia e Etiópia",
};
