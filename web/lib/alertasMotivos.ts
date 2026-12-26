/**
 * O motivo de cada notificação do RASFF em português, lido da descrição original (quase sempre em inglês, às vezes em castelhano, italiano, polaco ou português).
 * Só dá nome ao que a descrição diz: quando não encontra nada conhecido, devolve uma lista vazia e a página usa a categoria de perigo da fonte.
 */
const ALERGENIOS: [RegExp, string][] = [
  [/\beggs?\b|huevo|\buov[oa]\b|\bovos?\b|œuf/i, "Ovo"], [/\bmilk\b|\bleche\b|\blatte\b|\blait\b|\bleite\b|lactos|casein|\bdairy\b/i, "Leite"], [/mustard|mostaz|mostarda|senape/i, "Mostarda"], [/sesam|sésam/i, "Sésamo"],
  [/peanut|cacahuet|amendoi|arachid/i, "Amendoim"], [/hazelnut|avellan|avelã/i, "Avelã"], [/almond|almendra|amêndoa|mandorl/i, "Amêndoa"], [/cashew|anacard|caju/i, "Caju"], [/pistach/i, "Pistácio"], [/walnut|\bnueces\b|\bnoz(?:es)?\b/i, "Noz"],
  [/\bnuts?\b|frutos secos|frutos de c[aá]scara/i, "Frutos de casca rija"], [/\bsoy|\bsoja/i, "Soja"], [/gl[uú]ten|\bwheat\b|\btrigo\b|barley|cebada/i, "Glúten"], [/sul(?:ph|f)it/i, "Sulfitos"], [/crustac|shrimp|prawn/i, "Crustáceos"], [/mollus|molusc/i, "Moluscos"], [/celery|\bapio\b|\baipo\b/i, "Aipo"], [/lupin|altramu|tremoço/i, "Tremoço"], [/\bfish\b|pescado|\bpeixe\b/i, "Peixe"],
];
const NAO_DECLARADO = /undeclar|not (?:been )?declared|non[- ]declared|unlabell?ed (?:or incorrectly labell?ed )?allergen|not (?:mentioned|listed|indicated)|failure to list|no declarad|sin declarar|não declarad|non dichiarat|nicht deklariert|non déclaré/i;
const MOTIVOS: [RegExp, string][] = [
  [/eth?ylene?n?\s*ox[iy]de|[óo]xido de etileno|ethylenoxid|\bETO\b|2-chloroethanol/i, "Óxido de etileno"], [/salmonel/i, "Salmonela"], [/listeria|\bL\. ?monocytogenes/i, "Listéria"], [/escherichia|\bE\. ?coli\b|\bSTEC\b|\bVTEC\b/i, "Bactéria E. coli"],
  [/norovirus|norovírus/i, "Norovírus"], [/hepatitis|hepatite/i, "Vírus da hepatite"], [/campylobacter/i, "Bactéria Campylobacter"], [/bacillus cereus|cereulid/i, "Bactéria Bacillus cereus"], [/clostridium|botulin/i, "Bactéria Clostridium"], [/vibrio/i, "Bactéria Vibrio"], [/yersinia/i, "Bactéria Yersinia"], [/cronobacter/i, "Bactéria Cronobacter"], [/enterobacter/i, "Enterobactérias"], [/anisakis/i, "Anisakis (parasita)"],
  [/histamin/i, "Histamina"], [/aflatox/i, "Aflatoxinas"], [/o[ck]h?ratox|ocratoss/i, "Ocratoxina A"], [/fumonisin/i, "Fumonisinas"], [/deoxynivalenol|\bDON\b/, "Desoxinivalenol"], [/zearalenon/i, "Zearalenona"], [/patulin/i, "Patulina"], [/ergot|cornezuelo/i, "Alcaloides da cravagem"],
  [/mercur|m[eé]thylmercury/i, "Mercúrio"], [/cadmi|cádmio|\bkadm/i, "Cádmio"], [/\blead\b(?! to)|\bplomo\b|\bchumbo\b|\bpiombo\b|\bplomb\b/i, "Chumbo"], [/arsen/i, "Arsénio"], [/\bnickel\b|níquel/i, "Níquel"], [/alumini?um/i, "Alumínio"], [/chromium|\bcromo\b/i, "Crómio"],
  [/chlorp[iy]r[iy](?:ph|f)|clorpirif/i, "Clorpirifos"], [/anthraquinon|antraquinon/i, "Antraquinona"], [/\bnicotine?\b/i, "Nicotina"], [/chlorate|clorato/i, "Clorato"], [/pesticid|\bMRL\b|\bLMR\b/i, "Resíduos de pesticidas"],
  [/melamin/i, "Melamina"], [/formaldeh/i, "Formaldeído"], [/aromatic amine|aminas arom/i, "Aminas aromáticas primárias"], [/ph?t(?:h)?alat|ftalato/i, "Ftalatos"], [/bisphenol|bisfenol/i, "Bisfenol A"], [/bamboo|bamb[uú]/i, "Bambu misturado com plástico"],
  [/\bMOSH\b|\bMOAH\b|mineral oil/i, "Óleos minerais"], [/polycyclic|\bPAHs?\b|benzo ?\(a\) ?pyrene|policíclic/i, "Hidrocarbonetos aromáticos policíclicos"], [/dioxin(?!a?s? ?B)|\bPCBs?\b/i, "Dioxinas e PCB"], [/\bPF(?:OS|AS|OA)\b|perfluor/i, "Compostos perfluorados"], [/3-MCPD|3-monochlor|glycid/i, "Contaminantes 3‑MCPD e glicidol"], [/acrylamid|acrilamid/i, "Acrilamida"],
  [/pyrrolizidin/i, "Alcaloides da pirrolizidina"], [/tropan|atropin|scopolam/i, "Alcaloides do tropano"], [/cyanid|cian[hu]|cyanogen|hydrocyanic|\bHCN\b/i, "Cianeto"], [/biotoxin|\bDSP\b|okada|ocada/i, "Toxinas marinhas"], [/tetrahydrocannabinol|\bTHC\b/i, "THC (canábis)"], [/erucic|erúcic/i, "Ácido erúcico"], [/abrus precatorius/i, "Sementes tóxicas de Abrus precatorius"],
  [/titanium dioxide|di[óo]xido de titanio|\bE ?-?171\b/i, "Dióxido de titânio (E171)"], [/sul(?:ph|f)it|\bSO2\b/i, "Sulfitos"], [/irradiat|napromien/i, "Irradiação"], [/paraffin|microcrystalline wax/i, "Parafina não autorizada"],
  [/foreign (?:bod|obj|mat)|corpi estranei|cuerpos? extrañ|corpos? estranh/i, "Corpos estranhos"], [/\bmou?lds?\b|\bmouldy\b|\bmoho\b|\bbolor/i, "Bolor"], [/ambrosia|ragweed/i, "Sementes de ambrósia"], [/chok(?:e|ing)|asfixi|suffocat/i, "Risco de asfixia"],
  [/novel food|nuevo alimento|novo alimento|nowej żywności/i, "Novo alimento não autorizado"], [/\bGMOs?\b|genetically modified|modificad[oa]s? geneticamente/i, "Organismo geneticamente modificado"], [/cold chain|cadena de fr[ií]o|cadeia de frio/i, "Interrupção da cadeia de frio"], [/temperature|temperatura/i, "Falha na temperatura de conservação"], [/certificate|certificad|att?estation/i, "Certificado em falta ou incorreto"],
  [/(?:without|skipped|not subjected|avoided|illegal).*(?:control|border|BCP|import)|illegally import/i, "Entrada sem controlo oficial"], [/unauthori[sz]ed origin|origen no autorizado|non-?authori[sz]ed country|establishment.*not approved/i, "Origem não autorizada"], [/gluten-free.? label|sin gluten.{0,3} incorrecto/i, "Indicação «sem glúten» incorreta"],
  [/cannabidiol|\bCBD\b/i, "Canabidiol (CBD)"], [/caffeine|cafe[ií]na/i, "Cafeína"], [/pancreatin/i, "Pancreatina"], [/vitamina?s?\b/i, "Teor de vitaminas"], [/\bzinc\b/i, "Teor de zinco"], [/aminobut[yi]ric|\bGABA\b/i, "Ácido gama‑aminobutírico"],
  [/(?:un|non-?)authori[sz]ed.*(?:additive|colou?r|\bE ?-?\d{3})|\bE ?-?\d{3}.*(?:unauthori[sz]ed|not authori[sz]ed)|aditivos?.*n(?:ão|o) autorizad/i, "Aditivo não autorizado"], [/unauthori[sz]ed ingredient|ingredientes? no autorizad/i, "Ingrediente não autorizado"],
];
const FRAGMENTO = /piece|fragment|foreign|presence|shard|splinter|particle|dust|detect|chips|objects?|extra[ñn]|estranh|trozo|peda[çc]o|fragmento/i;
const MATERIAIS: [RegExp, string][] = [[/\bglass?\b|vidrio|\bvidro\b|\bvetro\b/i, "Fragmentos de vidro"], [/(?<!heavy )\bmetal(?:lic|es|lo)?\b/i, "Fragmentos de metal"], [/\bplastic|\bplástico/i, "Fragmentos de plástico"], [/\bwood|\bmadera\b|\bmadeira\b/i, "Fragmentos de madeira"], [/\bbones?\b|\bhuesos?\b|\bossos?\b/i, "Fragmentos de osso"]];
const PREPOSICAO = /\s(?:in|from|en|em|dans|nel(?:la|l’|l')?|w)\s/i;
const nomes = (t: string, l: [RegExp, string][]) => [...new Set(l.filter(([r]) => r.test(t)).map(([, n]) => n))];

const FEMININOS = new Set(["Avelã", "Amêndoa", "Mostarda", "Noz", "Soja"]), PLURAIS = new Set(["Sulfitos", "Crustáceos", "Moluscos", "Frutos de casca rija"]);
const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
/** Os motivos genéricos saem quando há um mais concreto. */
const GENERICOS = ["Corpos estranhos", "Resíduos de pesticidas", "Novo alimento não autorizado", "Aditivo não autorizado", "Ingrediente não autorizado"];

/** Até dois motivos. Conta o que vem antes do produto: em «undeclared egg in milk chocolate» o motivo é o ovo, não o leite. */
export function motivosDe(descricao: string): string[] {
  const inicio = descricao.split(PREPOSICAO)[0];
  if (NAO_DECLARADO.test(descricao)) {
    const a = nomes(inicio, ALERGENIOS);
    if (a.length > 2) return ["Vários alergénios não indicados no rótulo"];
    if (a.length) return [`${a[0]}${a[1] ? ` e ${minuscula(a[1])}` : ""} não ${a.length > 1 || PLURAIS.has(a[0]) ? "indicados" : FEMININOS.has(a[0]) ? "indicada" : "indicado"} no rótulo`];
    if (/allerg|al[ée]rg/i.test(descricao)) return ["Alergénio não indicado no rótulo"];
  }
  const f = FRAGMENTO.test(inicio) || inicio.length < 9 ? nomes(inicio, MATERIAIS) : [];
  const m = [...f, ...nomes(inicio, MOTIVOS)], todos = m.length ? m : nomes(descricao, MOTIVOS), concretos = todos.filter((x) => !GENERICOS.includes(x));
  return (concretos.length ? concretos : todos).slice(0, 2);
}
/** «Cádmio e chumbo». */
export const juntar = (m: string[]) => (m[1] ? `${m[0]} e ${minuscula(m[1])}` : m[0]);
