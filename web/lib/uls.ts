/**
 * Região de cada Unidade Local de Saúde (ULS) e dos hospitais que o portal publica à parte
 * (Hospital de Cascais e IPO), para agrupar a lista de escolha.
 * As chaves são os sufixos das séries no catálogo (pt.saude.sem-medico-familia.<sufixo>);
 * a região é a que o Portal da Transparência do SNS indica para cada unidade.
 */
export const REGIOES_SNS = ["Norte", "Centro", "Lisboa e Vale do Tejo", "Alentejo", "Algarve"] as const;

export const REGIAO_ULS: Record<string, (typeof REGIOES_SNS)[number]> = {
  "alto-ave": "Norte",
  "alto-minho": "Norte",
  "barcelos-esposende": "Norte",
  "braga": "Norte",
  "entre-douro-e-vouga": "Norte",
  "gaia-espinho": "Norte",
  "matosinhos": "Norte",
  "medio-ave": "Norte",
  "nordeste": "Norte",
  "povoa-varzim-vila-conde": "Norte",
  "santo-antonio": "Norte",
  "sao-joao": "Norte",
  "tras-os-montes-alto-douro": "Norte",
  "tamega-e-sousa": "Norte",
  "baixo-mondego": "Centro",
  "castelo-branco": "Centro",
  "coimbra": "Centro",
  "cova-da-beira": "Centro",
  "guarda": "Centro",
  "regiao-de-aveiro": "Centro",
  "regiao-de-leiria": "Centro",
  "viseu-dao-lafoes": "Centro",
  "almada-seixal": "Lisboa e Vale do Tejo",
  "amadora-sintra": "Lisboa e Vale do Tejo",
  "arco-ribeirinho": "Lisboa e Vale do Tejo",
  "arrabida": "Lisboa e Vale do Tejo",
  "estuario-do-tejo": "Lisboa e Vale do Tejo",
  "leziria": "Lisboa e Vale do Tejo",
  "lisboa-ocidental": "Lisboa e Vale do Tejo",
  "loures-odivelas": "Lisboa e Vale do Tejo",
  "medio-tejo": "Lisboa e Vale do Tejo",
  "oeste": "Lisboa e Vale do Tejo",
  "santa-maria": "Lisboa e Vale do Tejo",
  "sao-jose": "Lisboa e Vale do Tejo",
  "alentejo-central": "Alentejo",
  "alto-alentejo": "Alentejo",
  "baixo-alentejo": "Alentejo",
  "litoral-alentejano": "Alentejo",
  "algarve": "Algarve",
  "hospital-de-cascais": "Lisboa e Vale do Tejo",
  "ipo-coimbra": "Centro",
  "ipo-lisboa": "Lisboa e Vale do Tejo",
  "ipo-porto": "Norte",
};
