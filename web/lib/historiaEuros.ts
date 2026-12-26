/**
 * Os euros de Portugal: as oito moedas em circulação e as comemorativas de 2 euros. Imagens, temas e tiragens do Banco Central Europeu, que deixa
 * reproduzir o que publica desde que seja citado. Sem módulos do servidor.
 */
export interface MoedaEuro { id: string; n: string; /** Diâmetro, em milímetros. */ mm: number; selo: 0 | 1 | 2 }
export const CIRCULACAO: MoedaEuro[] = [
  { id: "2e", n: "2 euros", mm: 25.75, selo: 0 }, { id: "1e", n: "1 euro", mm: 23.25, selo: 0 }, { id: "50c", n: "50 cêntimos", mm: 24.25, selo: 1 }, { id: "20c", n: "20 cêntimos", mm: 22.25, selo: 1 },
  { id: "10c", n: "10 cêntimos", mm: 19.75, selo: 1 }, { id: "5c", n: "5 cêntimos", mm: 21.25, selo: 2 }, { id: "2c", n: "2 cêntimos", mm: 18.75, selo: 2 }, { id: "1c", n: "1 cêntimo", mm: 16.25, selo: 2 },
];
export const SELOS = ["o selo real de 1144", "o selo real de 1142", "o primeiro selo real, de 1134, com a palavra Portugal"];
/** `t`: a tiragem em milhares, quando é só portuguesa; `z`: moeda igual em todos os países do euro. */
export interface Comemorativa { id: string; a: number; q: string; n: string; x: string; t?: number; z?: boolean }
export const COMEMORATIVAS: Comemorativa[] = [
  { id: "2007a", a: 2007, q: "março", n: "Tratado de Roma", x: "Os 50 anos do tratado que criou a Comunidade Económica Europeia, com o livro assinado pelos seis países fundadores.", z: true },
  { id: "2007b", a: 2007, q: "julho", n: "Presidência da União Europeia", x: "Um sobreiro, para assinalar os seis meses em que Portugal presidiu ao Conselho e em que se assinou o Tratado de Lisboa.", t: 2000 },
  { id: "2008", a: 2008, q: "setembro", n: "Direitos humanos", x: "Os 60 anos da Declaração Universal dos Direitos Humanos.", t: 1000 },
  { id: "2009a", a: 2009, q: "janeiro", n: "Dez anos da união monetária", x: "Uma figura de traço simples ligada ao símbolo do euro. O desenho foi escolhido por votação na Internet.", z: true },
  { id: "2009b", a: 2009, q: "junho", n: "Jogos da Lusofonia", x: "Uma ginasta com a fita no ar, para os segundos jogos dos países de língua portuguesa, em Lisboa.", t: 1250 },
  { id: "2010", a: 2010, q: "setembro", n: "Cem anos da República", x: "O busto da República diante das armas do país, um século depois do 5 de Outubro.", t: 2000 },
  { id: "2011", a: 2011, q: "setembro", n: "Fernão Mendes Pinto", x: "Um navio num mar de palavras: os 500 anos do nascimento do autor da Peregrinação.", t: 520 },
  { id: "2012a", a: 2012, q: "janeiro", n: "Dez anos de notas e moedas", x: "O mundo com a forma do símbolo do euro, rodeado de uma família, um navio, uma fábrica e moinhos de vento.", z: true },
  { id: "2012b", a: 2012, q: "junho", n: "Guimarães 2012", x: "D. Afonso Henriques, a espada e o castelo, no ano em que a cidade foi Capital Europeia da Cultura.", t: 520 },
  { id: "2013", a: 2013, q: "junho", n: "Torre dos Clérigos", x: "Os 250 anos da torre do Porto, vista de baixo, com as casas do lado do rio.", t: 525 },
  { id: "2014a", a: 2014, q: "abril", n: "40 anos do 25 de Abril", x: "Duas curvas que representam um cravo, com letras como as dos cartazes da época.", t: 500 },
  { id: "2014b", a: 2014, q: "outubro", n: "Agricultura familiar", x: "Alfaias, uma galinha, abóboras e um cesto de batatas, no Ano Internacional da Agricultura Familiar.", t: 500 },
  { id: "2015a", a: 2015, q: "abril", n: "Cruz Vermelha Portuguesa", x: "Os 150 anos da instituição: a cruz repetida muitas vezes e o contorno de uma mão.", t: 520 },
  { id: "2015b", a: 2015, q: "julho", n: "Timor", x: "Os 500 anos dos primeiros contactos: uma nau portuguesa e o telhado de uma casa timorense.", t: 520 },
  { id: "2015c", a: 2015, q: "fim do ano", n: "Bandeira da Europa", x: "Os 30 anos da bandeira: doze estrelas que se transformam em pessoas.", z: true },
  { id: "2016a", a: 2016, q: "março", n: "Jogos Olímpicos do Rio", x: "O Coração de Viana de Joana Vasconcelos, para apoiar a equipa portuguesa.", t: 650 },
  { id: "2016b", a: 2016, q: "julho", n: "Ponte 25 de Abril", x: "Os 50 anos da primeira ponte entre Lisboa e a margem sul do Tejo.", t: 500 },
  { id: "2017a", a: 2017, q: "julho", n: "Segurança pública", x: "Os 150 anos da polícia, com casas e pessoas desenhadas por José de Guimarães.", t: 520 },
  { id: "2017b", a: 2017, q: "novembro", n: "Raul Brandão", x: "O rosto do escritor, 150 anos depois de nascer.", t: 520 },
  { id: "2018a", a: 2018, q: "maio", n: "Imprensa Nacional", x: "Os 250 anos da casa que imprime o Diário da República: letras arrumadas como livros numa estante.", t: 520 },
  { id: "2018b", a: 2018, q: "julho", n: "Jardim Botânico da Ajuda", x: "Os 250 anos do jardim, com o dragoeiro muito antigo que é o seu símbolo.", t: 520 },
  { id: "2019a", a: 2019, q: "segundo semestre", n: "Madeira e Porto Santo", x: "Os 600 anos da chegada dos navegadores às ilhas, desenhadas ao centro.", t: 500 },
  { id: "2019b", a: 2019, q: "segundo semestre", n: "Fernão de Magalhães", x: "Os 500 anos da partida da viagem que deu a primeira volta ao mundo.", t: 750 },
  { id: "2020a", a: 2020, q: "maio", n: "Nações Unidas", x: "Os 75 anos da ONU, escritos à mão pelo ilustrador André Letria.", t: 510 },
  { id: "2020b", a: 2020, q: "novembro", n: "Universidade de Coimbra", x: "Os 730 anos da universidade: a torre e triângulos que fazem de telhados. É a de menor tiragem.", t: 360 },
  { id: "2021a", a: 2021, q: "janeiro", n: "Presidência do Conselho da UE", x: "Linhas que partem de Lisboa para as outras capitais e desenham um mapa.", t: 510 },
  { id: "2021b", a: 2021, q: "maio", n: "Jogos Olímpicos de Tóquio", x: "O símbolo do Comité Olímpico de Portugal. Os jogos eram os de 2020, adiados um ano pela pandemia.", t: 500 },
  { id: "2022a", a: 2022, q: "março", n: "Travessia do Atlântico Sul", x: "Um dos hidroaviões com que Gago Coutinho e Sacadura Cabral foram de Lisboa ao Rio de Janeiro, em 1922.", t: 1000 },
  { id: "2022b", a: 2022, q: "julho", n: "Erasmus", x: "Os 35 anos do programa de intercâmbio de estudantes, com o rosto de Erasmo.", z: true },
  { id: "2023a", a: 2023, q: "julho", n: "Jornada Mundial da Juventude", x: "A cruz peregrina rodeada de figuras, para o encontro de Lisboa com o papa.", t: 1015 },
  { id: "2023b", a: 2023, q: "novembro", n: "Paz", x: "A palavra paz nas 16 línguas oficiais dos países do euro.", t: 1015 },
  { id: "2024a", a: 2024, q: "abril", n: "50 anos do 25 de Abril", x: "Um cravo feito de círculos e, à volta, um verso de Sophia de Mello Breyner Andresen.", t: 515 },
  { id: "2024b", a: 2024, q: "julho", n: "Jogos Olímpicos de Paris", x: "Um coração feito de pequenos elementos, como um abraço, com o símbolo do Comité Olímpico ao centro.", t: 520 },
  { id: "2025a", a: 2025, q: "primeiro trimestre", n: "Desenvolvimento sustentável", x: "A Terra rodeada de 17 grupos de folhas, tantos como os objetivos da Agenda 2030.", t: 500 },
  { id: "2025b", a: 2025, q: "junho", n: "Escutismo", x: "A flor de lis dos escuteiros, no ano em que o encontro mundial dos 18 aos 25 anos foi em Portugal.", t: 500 },
  { id: "2026", a: 2026, q: "primavera", n: "Rotary em Portugal", x: "Os cem anos dos clubes rotários no país: sete figuras à volta do globo e a roda dentada do símbolo.", t: 500 },
];
