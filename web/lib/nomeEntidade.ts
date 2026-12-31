/** Nomes de entidades escritos em maiúsculas nas listas oficiais, passados a uma forma legível («INSTITUTO DA SEGURANÇA SOCIAL, I.P» → «Instituto da Segurança Social, I.P.»). */
const LIGACOES = new Set(["a", "o", "as", "os", "à", "ao", "aos", "às", "e", "de", "da", "do", "das", "dos", "para", "por", "com", "em", "no", "na", "nos", "nas", "del", "la", "y", "of", "and", "the", "sem"]);
const SIGLAS = new Set([
  "EDP", "REN", "CR7", "OSTV", "EMEA", "CEIIA", "CTI", "TML", "STCP", "IAPMEI", "IEFP", "ENIPSSA", "AICEP", "INESC", "TEC", "IST", "ID", "RAM", "EMAC", "ATEC", "CITEVE", "ANEAC", "CRL", "CIM", "SGPS", "SGL", "UE", "PME", "IPSS", "APPACDM", "CERCI", "LIN", "ASMI", "II", "III", "IV", "VI", "XXI", "TAP", "CP", "RTP", "NOS", "MEO", "ITQB", "ISEG", "ISCTE", "IUL", "INL", "IBET", "IMM", "ICVS", "LNEC", "INEGI", "CATIM", "CTCP", "CTCV", "CENTIMFE", "PIEP", "BIOCANT", "UTAD", "AIP", "AEP", "CIP", "CAP", "CNA", "CONFAGRI", "UGT", "CGTP", "ACAPO", "APAV", "AMI", "IT", "EN", "BP", "SIC", "TVI", "DHL", "BMW", "JYSK", "KPMG", "EY", "BPI", "BCP", "CGD", "ENSE", "NIF", "DST", "MCA", "ACA", "ABB", "OGMA", "CUF", "CTT", "GNR", "PSP", "INEM", "SNS", "UPTEC", "FC", "SC", "AD", "GD", "CD", "SIVA", "RAR", "EMEL", "EMARP", "EPAL", "EMES", "EGEAC", "ULS", "ADP", "IFAP", "CITIN", "PACIA", "IMVF", "AIREV", "AATIG", "CRIT", "CASCI", "CIIMAR", "BMHAUDIO", "MFE", "FCT", "NOVA", "UNL",
]);
const FORMAS: [RegExp, string][] = [
  [/\bE\.?\s?M\.?\s?T\.?,?\s?S\.?\s?A\.?$/i, "E.M.T., S.A."],
  [/\bS\.?\s?A\.?$/i, "S.A."], [/\bE\.?\s?M\.?,?\s?S\.?A\.?$/i, "E.M., S.A."], [/\bE\.?M\.?$/i, "E.M."], [/\bI\.?\s?P\.?$/i, "I.P."], [/\bE\.?\s?P\.?\s?E\.?$/i, "E.P.E."], [/\bI\.?P\.?R\.?A\.?$/i, "I.P.R.A."],
  [/\bL(?:IMITA)?DA\.?$/i, "Lda."], [/\bUNIPESSOAL,?\s+LDA\.?$/i, "Unipessoal, Lda."], [/\bC\.?R\.?L\.?$/i, "C.R.L."],
];

export function nomeEntidade(bruto: string): string {
  const t = bruto.replace(/\s+/g, " ").replace(/\s+,/g, ",").trim();
  const letras = t.replace(/[^\p{L}]/gu, "");
  const maius = letras.replace(/[^\p{Lu}]/gu, "").length;
  let sufixo = "", base = t;
  for (const [re, forma] of [FORMAS[0], FORMAS[2], FORMAS[8], ...FORMAS]) {
    const m = base.match(re);
    if (m && m.index! > 2) { sufixo = forma; base = base.slice(0, m.index).replace(/[\s,\-–]+$/, ""); break; }
  }
  if (letras.length && maius / letras.length > 0.7) {
    let primeira = true;
    base = base.replace(/[\p{L}\d.'’]+/gu, (p) => {
      const nu = p.replace(/\./g, "");
      const baixo = p.toLocaleLowerCase("pt");
      if (SIGLAS.has(nu.toUpperCase()) || (/^[^AEIOUÀÁÂÃÉÊÍÓÔÕÚ\d]{2,5}$/iu.test(nu) && !/^(St|Sr|Dr|Sra|Dra)$/i.test(nu)) || /^(\p{L}\.){2,}\p{L}?$/u.test(p)) { primeira = false; return p.toLocaleUpperCase("pt"); }
      if (!primeira && LIGACOES.has(baixo)) return baixo;
      primeira = false;
      return baixo.charAt(0).toLocaleUpperCase("pt") + baixo.slice(1);
    });
  }
  return sufixo ? `${base}, ${sufixo}` : base;
}
