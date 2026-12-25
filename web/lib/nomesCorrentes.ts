/**
 * Nomes correntes, siglas e nomes estrangeiros que os textos oficiais escrevem de outra maneira. Serve só para a procura perceber o que se
 * escreveu: não põe nenhum assunto à frente de outro, nem escolhe resultados. Entra aqui qualquer nome que seja a mesma coisa que o oficial;
 * assuntos parecidos ou relacionados não entram. À esquerda, o que se escreve; à direita, como está nos textos.
 */
const NOMES: [string, string][] = [
  // Leis conhecidas por outro nome: procura-se pelo número do regulamento
  ["chat control", "Regulamento (UE) 2021/1232"], ["chatcontrol", "Regulamento (UE) 2021/1232"], ["rgpd", "Regulamento (UE) 2016/679"], ["gdpr", "Regulamento (UE) 2016/679"], ["dsa", "Regulamento (UE) 2022/2065"], ["dma", "Regulamento (UE) 2022/1925"], ["ai act", "Regulamento (UE) 2024/1689"], ["lei da ia", "Regulamento (UE) 2024/1689"],
  // Siglas
  ["ia", "inteligência artificial"], ["ai", "inteligência artificial"], ["pac", "política agrícola comum"], ["bce", "Banco Central Europeu"], ["bei", "Banco Europeu de Investimento"], ["onu", "Nações Unidas"], ["un", "Nações Unidas"],
  ["otan", "NATO"], ["qfp", "quadro financeiro plurianual"], ["mff", "quadro financeiro plurianual"], ["prr", "Mecanismo de Recuperação e Resiliência"], ["oms", "Organização Mundial da Saúde"], ["omc", "Organização Mundial do Comércio"], ["tpi", "Tribunal Penal Internacional"],
  ["ogm", "geneticamente modificados"], ["cele", "comércio de licenças de emissão"], ["ets", "comércio de licenças de emissão"], ["cbam", "ajustamento carbónico fronteiriço"], ["macf", "ajustamento carbónico fronteiriço"], ["cbdc", "moeda digital do banco central"], ["eua", "Estados Unidos"], ["usa", "Estados Unidos"],
  ["co2", "dióxido de carbono"], ["fmi", "Fundo Monetário Internacional"], ["pme", "pequenas e médias empresas"],
  // Nomes noutra língua ou de uso corrente
  ["digital euro", "euro digital"], ["mercosur", "Mercosul"], ["green deal", "Pacto Ecológico"], ["pacto verde", "Pacto Ecológico"], ["transgénicos", "geneticamente modificados"], ["tarifas", "direitos aduaneiros"], ["tarifas alfandegárias", "direitos aduaneiros"], ["tik tok", "TikTok"],
  ["carros", "automóveis"], ["fogos", "incêndios"], ["ukraine", "Ucrânia"],
];
const chave = (t: string) => ` ${t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
/** As outras maneiras de escrever o que se procura: a frase com o nome corrente trocado pelo oficial, e o nome oficial, para o dizer na página. */
export function outrosNomes(q: string): { frase: string; corrente: string; oficial: string }[] {
  const k = chave(q);
  return [...NOMES].sort((a, b) => b[0].length - a[0].length).filter(([de]) => k.includes(chave(de))).slice(0, 2).map(([de, para]) => ({ frase: k.replace(chave(de), ` ${para.replace(/^Regulamento \(UE\) /, "")} `).trim(), corrente: de, oficial: para }));
}
