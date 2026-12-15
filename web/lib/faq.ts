/**
 * Perguntas frequentes. Cada resposta é uma lista de parágrafos; cada parágrafo, uma lista de
 * pedaços de texto e de ligações. Assim a página pode procurar no texto das respostas e gerar
 * os dados estruturados (FAQPage) sem HTML à mistura.
 */
import { CONTACTO } from "./site";

export type Pedaco = string | { href: string; texto: string };

export interface Pergunta {
  id: string;
  pergunta: string;
  resposta: Pedaco[][];
}

export interface CategoriaFaq {
  id: string;
  nome: string;
  perguntas: Pergunta[];
}

export const FAQ: CategoriaFaq[] = [
  {
    id: "numeros",
    nome: "Os números",
    perguntas: [
      {
        id: "diferente-das-noticias",
        pergunta: "Porque é que um valor é diferente do que vi nas notícias?",
        resposta: [
          ["Há quatro razões habituais. As notícias falam muitas vezes da estimativa rápida, que o site não inclui. A fonte pode ter revisto o valor entretanto. Na inflação, as notícias usam o IPC e as comparações europeias usam o IHPC. E os arredondamentos podem diferir numa casa decimal."],
          ["A ficha técnica de cada indicador tem a ligação para a série na fonte, onde se pode confirmar o valor."],
        ],
      },
      {
        id: "valor-mudou",
        pergunta: "Porque é que um valor mudou desde a última vez que o vi?",
        resposta: [
          ["Porque a fonte o reviu. As fontes revêem os números quando recebem informação mais completa, sobretudo nos períodos mais recentes. O gráfico usa sempre o valor mais recente, e a tabela Revisões da fonte, na página do indicador, mostra o valor antes e depois e quando a mudança foi detetada. Mais sobre as ", { href: "/glossario#revisao", texto: "revisões" }, " no glossário."],
        ],
      },
      {
        id: "calculos",
        pergunta: "O site calcula algum valor?",
        resposta: [
          ["Não cria indicadores próprios. As exceções estão assinaladas: os totais nacionais dos dados do SNS, que o portal só publica por unidade, e as somas e médias exatas mostradas quando se escolhe no gráfico uma frequência mais baixa do que a publicada. O gráfico diz sempre se os valores são publicados pela fonte ou calculados."],
        ],
      },
      {
        id: "estimativas-e-previsoes",
        pergunta: "Porque é que o site não mostra as estimativas rápidas nem as previsões?",
        resposta: [
          ["Porque só publica valores que a fonte divulga como estatística oficial. As estimativas rápidas, as previsões e os valores que a fonte assinala como estimados ficam de fora; o período aparece quando sai o valor da publicação completa. Os critérios estão em ", { href: "/fontes#criterios", texto: "Fontes e metodologia" }, "."],
        ],
      },
      {
        id: "dados-antigos",
        pergunta: "Porque é que alguns indicadores só têm dados de há um ou dois anos?",
        resposta: [
          ["Cada fonte publica com o seu atraso. Os indicadores mensais, como a inflação ou o desemprego, saem semanas depois do fim do mês; os que vêm de inquéritos anuais às famílias ou às empresas podem sair um ano ou mais depois do período a que se referem. Junto de cada número está o período a que se refere, e a data a partir da qual se espera o seguinte está no ", { href: "/calendario/publicacoes", texto: "calendário de publicações" }, "."],
        ],
      },
      {
        id: "valor-seguinte-por-publicar",
        pergunta: "O que quer dizer “valor seguinte por publicar”?",
        resposta: [
          ["Que a data em que a fonte costuma publicar o valor seguinte já passou e ele ainda não saiu. Nenhum valor em falta é estimado: o indicador mostra o último valor publicado até a fonte publicar o seguinte."],
        ],
      },
    ],
  },
  {
    id: "graficos",
    nome: "Ler os gráficos",
    perguntas: [
      {
        id: "tracejado",
        pergunta: "O que quer dizer a parte a tracejado?",
        resposta: [
          ["São ", { href: "/glossario#valor-provisorio", texto: "valores provisórios" }, ": a fonte ainda os pode rever. Quando passam a definitivos, o traço fica contínuo."],
        ],
      },
      {
        id: "linha-pontilhada",
        pergunta: "E a linha vertical pontilhada?",
        resposta: [
          ["Marca uma ", { href: "/glossario#quebra-de-serie", texto: "quebra de série" }, ": a fonte mudou o método, por exemplo com um novo inquérito ou uma nova definição. Os valores de um lado e do outro não se comparam diretamente, e os máximos e mínimos históricos só se procuram depois da última quebra."],
        ],
      },
      {
        id: "faixas",
        pergunta: "O que são as faixas no fundo dos gráficos?",
        resposta: [
          ["Marcam períodos de referência que ajudam a situar a evolução: a entrada no euro, a crise financeira, o programa de assistência financeira, a pandemia e a crise energética. Servem de contexto e não pretendem explicar a evolução dos indicadores."],
        ],
      },
      {
        id: "bom-ou-mau",
        pergunta: "Como sei se uma evolução é boa ou má?",
        resposta: [
          ["Junto de cada valor, a seta mostra se subiu ou desceu, e as palavras melhorou ou piorou, a verde ou a vermelho, dizem se a evolução é favorável ou desfavorável. Esta avaliação só aparece quando o sentido desejável é claro para a generalidade das pessoas: uma subida do emprego é favorável, uma subida do desemprego é desfavorável."],
          ["Os indicadores cuja subida não é, por si só, boa ou má, como as importações ou o crédito concedido, aparecem sem avaliação. Nas taxas de variação, como a inflação ou o crescimento do PIB, a seta diz se o ritmo acelerou ou abrandou."],
        ],
      },
      {
        id: "tabela-de-valores",
        pergunta: "Posso ver os valores em números, em vez do gráfico?",
        resposta: [
          ["Sim. Por baixo de cada gráfico, a Tabela de valores abre a lista dos valores do período que está a ver."],
        ],
      },
      {
        id: "periodo-e-frequencia",
        pergunta: "Como escolho o período ou a frequência do gráfico?",
        resposta: [
          ["Por cima do gráfico há opções para o período (por exemplo, os últimos 5 ou 10 anos), para a frequência (valores mensais, trimestrais ou anuais, quando existem) e, em alguns indicadores, para outras formas de ver os dados. Por baixo do gráfico, uma faixa com a série completa deixa arrastar para escolher qualquer intervalo de datas."],
        ],
      },
    ],
  },
  {
    id: "europa",
    nome: "Portugal e a Europa",
    perguntas: [
      {
        id: "valor-europeu-diferente",
        pergunta: "Porque é que o valor de Portugal nas comparações europeias é diferente do da página?",
        resposta: [
          ["Nas comparações europeias usa-se, sempre que possível, a série do Eurostat, calculada com o mesmo método em todos os países. Pode diferir ligeiramente do valor nacional publicado pelo INE."],
        ],
      },
      {
        id: "outros-paises",
        pergunta: "Posso comparar Portugal com outros países?",
        resposta: [
          ["Sim. Nos indicadores com comparação europeia, o gráfico mostra Portugal ao lado da média europeia e deixa acrescentar outros países da União Europeia. A página ", { href: "/europa", texto: "Portugal na Europa" }, " reúne a posição do país em todos esses indicadores."],
        ],
      },
      {
        id: "paises-em-falta",
        pergunta: "Porque é que faltam alguns países nas comparações?",
        resposta: [
          ["Porque a fonte não publica o valor desses países, ou só o publica com interrupções. Cada comparação inclui apenas os países que a fonte publica, e os que faltam são indicados."],
        ],
      },
      {
        id: "ano-da-comparacao",
        pergunta: "Porque é que a comparação europeia usa um ano mais antigo do que o último valor de Portugal?",
        resposta: [
          ["Porque nem todos os países publicam ao mesmo tempo. A ordenação usa o período mais recente com valores de pelo menos 85 % dos países, para comparar todos no mesmo período; os países em falta são indicados."],
        ],
      },
    ],
  },
  {
    id: "site",
    nome: "Usar o site",
    perguntas: [
      {
        id: "encontrar-indicador",
        pergunta: "Como encontro um indicador?",
        resposta: [
          ["Com o botão Procurar, no topo de todas as páginas, ou com a tecla / (também Ctrl+K). A procura encontra indicadores e temas pelo nome. A lista completa está em ", { href: "/indicadores", texto: "Todos os indicadores" }, "."],
        ],
      },
      {
        id: "comparar-indicadores",
        pergunta: "Como comparo dois indicadores?",
        resposta: [
          ["Na página ", { href: "/comparar", texto: "Comparar indicadores" }, ", escolhe-se um indicador de cada lado e os dois gráficos ficam alinhados no mesmo período. A página de cada indicador tem também a ligação Comparar com outro indicador. Dois números que mudam ao mesmo tempo não querem dizer que um cause o outro."],
        ],
      },
      {
        id: "guardar-indicadores",
        pergunta: "Como guardo os indicadores que sigo?",
        resposta: [
          ["Na página de cada indicador, o botão Guardar nos meus indicadores junta-o a uma lista que aparece na página inicial."],
          ["A lista fica só no navegador em que foi feita, como a escolha entre o modo claro e o modo escuro. Não há contas nem nada é enviado para o servidor; por isso, a lista não passa para outros dispositivos e desaparece se apagar os dados do navegador."],
        ],
      },
      {
        id: "partilhar-grafico",
        pergunta: "Como partilho um gráfico?",
        resposta: [
          ["O botão Partilhar, em cada gráfico, copia uma ligação que abre o gráfico com as mesmas escolhas (período, frequência e países) ou cria uma imagem com o título, o período, a unidade e a fonte, para guardar ou enviar."],
        ],
      },
      {
        id: "proximo-valor",
        pergunta: "Quando sai o próximo valor de um indicador?",
        resposta: [
          ["Cada indicador mostra a data a partir da qual se espera o valor seguinte, calculada a partir do intervalo habitual entre o fim do período e a publicação. O ", { href: "/calendario/publicacoes", texto: "calendário de publicações" }, " junta essas datas para todos os indicadores, mês a mês. São datas indicativas, que não substituem o calendário oficial de cada fonte."],
        ],
      },
      {
        id: "modo-escuro",
        pergunta: "O site tem modo escuro?",
        resposta: [
          ["Sim. O botão ao lado de Procurar, no topo da página, troca entre o modo claro e o modo escuro. À partida, o site segue a preferência do sistema do dispositivo."],
        ],
      },
    ],
  },
  {
    id: "dados",
    nome: "Dados, privacidade e contacto",
    perguntas: [
      {
        id: "origem-dos-dados",
        pergunta: "De onde vêm os dados?",
        resposta: [
          ["Das fontes oficiais: sobretudo o INE, o Banco de Portugal e o Eurostat, e também o Banco Central Europeu, a Comissão Europeia, a OCDE, o Banco Mundial, o Portal da Transparência do SNS, o IEFP, o IPMA, a Agência Portuguesa do Ambiente, a DGEG, a Assembleia da República e outras entidades públicas. A ficha técnica de cada indicador tem a citação completa e a ligação para a série na fonte; a lista completa está em ", { href: "/fontes#fontes", texto: "Fontes e metodologia" }, "."],
        ],
      },
      {
        id: "atualizacao",
        pergunta: "Com que frequência é atualizado?",
        resposta: [
          ["A recolha é automática e corre quatro vezes por dia, todos os dias, logo a seguir às horas a que as fontes costumam publicar; uma vez por semana volta a ler tudo, para apanhar revisões. Cada indicador muda quando a fonte publica um valor novo, depois de passar as verificações descritas em ", { href: "/fontes#recolha", texto: "Recolha e validação" }, ". Nos indicadores do INE, do Eurostat e do Banco de Portugal, a página confirma ainda na fonte, quando abre, se já saiu um valor mais recente."],
        ],
      },
      {
        id: "reutilizar",
        pergunta: "Posso usar os dados e os gráficos?",
        resposta: [
          ["Sim, citando a fonte original, que consta da ficha técnica, e respeitando as condições de cada fonte, descritas em ", { href: "/fontes#licencas", texto: "Licenças e reutilização" }, ". A Euribor, por exemplo, só pode ser usada para fins não comerciais. A imagem criada pelo botão Partilhar já inclui a fonte."],
        ],
      },
      {
        id: "descarregar",
        pergunta: "Posso descarregar os dados?",
        resposta: [
          ["Sim: o botão Descarregar CSV, na página de cada indicador, dá os valores num ficheiro CSV, que abre no Excel. A ficha técnica de cada indicador tem também a ligação para a série na fonte oficial, onde estão todos os dados, e a Tabela de valores, por baixo de cada gráfico, mostra os números do período escolhido."],
        ],
      },
      {
        id: "cookies",
        pergunta: "O site usa cookies ou recolhe dados pessoais?",
        resposta: [
          ["Não usa cookies. As estatísticas de visitas são anónimas e feitas sem cookies, e quem não quiser ser contado pode pedi-lo na política de privacidade; o alojamento guarda os registos técnicos habituais. O modo escuro e os indicadores e concelhos guardados ficam só no navegador, e a localização, quando a pede para ver o que fica mais perto, é usada só no navegador e nunca é enviada. Os pormenores estão na ", { href: "/privacidade", texto: "Política de privacidade" }, "."],
        ],
      },
      {
        id: "acessibilidade",
        pergunta: "O site é acessível a quem usa leitores de ecrã ou só o teclado?",
        resposta: [
          ["Esse é o objetivo: o site segue as diretrizes WCAG 2.1, nível AA, e as páginas são verificadas antes de publicadas. O que já faz, as limitações conhecidas e como assinalar um problema estão na ", { href: "/acessibilidade", texto: "Declaração de acessibilidade" }, "."],
        ],
      },
      {
        id: "quem-faz",
        pergunta: "Quem faz o Lusómetro?",
        resposta: [
          ["É um projeto pessoal, independente, gratuito e sem fins comerciais, sem qualquer ligação às entidades cujos dados apresenta. Mais em ", { href: "/sobre", texto: "Sobre o Lusómetro" }, "."],
        ],
      },
      {
        id: "contacto",
        pergunta: "Como sugiro um indicador ou assinalo um erro?",
        resposta: [
          ["Escreva para ", { href: `mailto:${CONTACTO}`, texto: CONTACTO }, ". Erros, sugestões de indicadores e outras questões são bem-vindos."],
        ],
      },
    ],
  },
];

/** Texto simples de uma resposta (para a procura e para os dados estruturados). */
export function textoDaResposta(r: Pedaco[][]): string {
  return r.map((p) => p.map((x) => (typeof x === "string" ? x : x.texto)).join("")).join(" ");
}
