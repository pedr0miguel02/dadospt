# Histórico do projeto (para retomar numa nova tarefa)

Estado em 21 dez. 2026: **painéis temáticos (/habitacao, /trabalho, /conjuntura), 109 séries do Banco de Portugal sem
página própria (em /indicadores/bportugal), 395 indicadores com página própria, 7 899 ficheiros de séries em
data/series, 383 testes do pipeline a passar** (o resto deste parágrafo é o estado de 1 dez.).

Estado em 1 dez. 2026: **84 indicadores novos do INE, mapas por concelho e por região NUTS, mapas por distrito, listas de indicadores por ordem alfabética, fontes revistas (INE para Portugal, Eurostat quando há comparação europeia). Site publicado em www.lusometro.pt** (lusometro.pt e lusometro.vercel.app também respondem; repositório
público pedr0miguel02/dadospt no GitHub, Vercel Hobby). O site chama-se Lusómetro. 375 indicadores com página própria em 15 temas, só Portugal e a Europa, 7 465 séries com
todo o histórico disponível até ao último valor publicado, todas tal como as fontes as publicam
(única exceção, decidida pelo autor: nos dados do Portal da Transparência do SNS, o total do país
é a soma das unidades, porque o portal só publica por ULS, hospital, entidade ou região).
179 testes do pipeline a passar; o site compila sem erros nem avisos.
Recolha automática no GitHub Actions, de hora a hora nos dias úteis (6h a 20h, lançada pelo cron-job.org); a Vercel
publica logo quando muda código e, quando só mudam dados, no máximo uma vez em cada janela de 6 horas (ver
`web/scripts/ignorar-publicacao.mjs`). A execução só fica "falhada" (email do GitHub) quando a série principal de uma
página falha há 3 dias ou mais; as outras falhas vão para uma issue semanal ("Resumo das falhas").
Contacto do projeto: lusometropt@outlook.pt (em
`web/lib/site.ts`); por decisão do autor, o site não indica o nome do autor.


## 2 de janeiro de 2027: a licença dos dados, para o Google

- A Search Console avisou que faltava o campo `license` em alguns conjuntos de dados. Eram 16 páginas em que a fonte não indica uma licença própria ou há várias: 14 indicadores do SNS, do IEFP e da ENIPSSA, as albufeiras e o mapa dos transportes.
  Passam a apontar para «Licenças e reutilização» (`PAGINA_LICENCAS`, em `web/lib/licencas.ts`), que diz as condições de cada fonte; a da ENIPSSA faltava lá e foi acrescentada. O teste `licencas.test.mjs` não deixa publicar um conjunto de dados sem licença.

## 2 de janeiro de 2027, manhã: a Lua voltou a atualizar-se

- A recolha da Lua falhava desde 31 de dezembro: a fonte (USNO) chama «Last Quarter» ao quarto minguante na lista das fases e «Third Quarter» na fase do dia, e só se conhecia o primeiro nome. Bastava esse dia estar nos 30 que se leem para a
  atualização parar. Agora aceitam-se os dois (`pipeline/lua.py`), com um teste.

## 1 de janeiro de 2027, noite: os exames nacionais

- **Página nova, `/exames-nacionais`** (`components/exames/`, prefixo `exn-`), com uma escolha entre secundário e 9.º ano que vale para todos os desenhos: a nota de quem lê entre as dos outros alunos (lápis em cima de uma régua), a pauta do
  último ano, a evolução desde 2008 (folha quadriculada), a nota da escola e a do exame (uma sala com 100 carteiras), o mapa por concelho com as escolas de cada um, e raparigas e rapazes.
- **Dados** (`pipeline/exames.py` → `data/temas/exames.json` e `exames-escolas.json`): as 33 bases de dados Access do Júri Nacional de Exames que a Direção-Geral da Educação publica (9.º ano de 2008 a 2025, secundário de 2008 a 2024, uma linha por
  prova, sem nomes) e os resumos homologados em PDF de 2025 e 2026, que trazem a média, as negativas e a distribuição. Só contam provas nacionais da 1.ª fase (até 2014, no 9.º ano, a 1.ª chamada), que é a população dos resumos oficiais.
- **Atualização**: está nas recolhas extra. Uma vez por semana procura ficheiros novos na página da Direção-Geral da Educação e na do Instituto de Educação, Qualidade e Avaliação; o mdbtools, que lê ficheiros Access, só se instala quando há uma base nova.
  Um PDF só entra se as classes da distribuição somarem as provas do cabeçalho e se as negativas baterem certo com ela. O resumo de 2025 do secundário veio do portal do Governo e foi lido à mão uma vez; sai quando a base de 2025 for publicada.
- **Conferido**: todos os resumos oficiais de 2011, 2012 e 2015 a 2026 contra as bases (o número de provas difere no máximo em algumas dezenas e a média numa décima, porque as bases são fechadas depois), e as médias de todos os concelhos e escolas de
  quatro anos refeitas à parte com SQL, sem diferenças.
- **Regras**: 5 provas no mínimo para haver média num concelho ou numa escola; escolas por ordem alfabética, sem lugares; a escola identifica-se pelo código das estatísticas da educação (o da página `/escolas`), e os anos antes de 2015, que só têm o
  código dos exames, juntam-se por esse código. Os centros da Casa Pia aparecem na fonte como privados e são públicos. As provas de Português Língua Não Materna do 9.º ano só usam o resumo: nas bases, a pontuação está noutra escala desde 2022.
- As línguas do secundário não têm distribuição nem negativas de 2025 em diante: o PDF só tem as da parte escrita.

## 1 de janeiro de 2027, noite: a nota de 100 € no poder de compra

- **«Quanto valem 100 €»** (`components/simuladores/NotaCem.tsx`, prefixo `nt100-` em `notaCem.css`), no topo de `/simuladores/inflacao`: a linha do poder de compra atravessa a nota de 100 €, ano a ano, desde 2002 (o ano em que as notas entraram em circulação), e a parte perdida fica sem cor. Percorre os anos sozinha ao aparecer e depois arrasta-se na nota ou na régua.
- **Dados**: os do simulador da mesma página, do INE (`dadosInflacao()` e `fatorInflacao()`), para os dois darem sempre o mesmo valor. Não há recolha nova: cada ano novo entra quando o INE publica a taxa média anual.
- **Imagem da nota**: é a do BCE, de 72 pontos por polegada, já usada na História de Portugal. Não se mostra maior do que o ficheiro (417 pontos) e vê-se sempre inteira, para a palavra «specimen» ficar completa. O desenho da futura série não pode ser alterado sem autorização escrita do BCE.

## 1 de janeiro de 2027, noite: os contratos atualizam-se, corrigem-se e conferem-se sozinhos

Até aqui, um erro nos contratos só se descobria quando alguém olhava para a página. E as correções que as entidades fazem a contratos já publicados só chegavam com o ficheiro semanal do IMPIC, que o GitHub não consegue descarregar
desde 30 de dezembro (o dados.gov.pt não responde).

- **Conferência** (`contratos_conferir.py`, comando `contratos-conferir`). No fim de cada recolha em que os contratos mudem, contam-se outra vez, a partir da lista dos contratos e com código próprio, mais de 37 mil números que o site mostra: totais, procedimentos, tipos,
  entidades, empresas, câmaras (reconhecidas pelo NIF, e não pelo nome), dias, mandatos, fichas, Natal, concursos e alterações. Demora 20 segundos. Se algum não bater certo, refazem-se as contas; se continuar, a atualização não entra, o site fica com a anterior e a
  recolha seguinte tenta de novo. Os ficheiros do IMPIC contam-se também no texto deles, antes de entrarem nas contas. O teste `test_contratos_conferir.py` faz a mesma conferência aos dados do repositório e estraga-os de vinte maneiras, para confirmar que dá por todas.
- **Contratos corrigidos ou anulados** (`contratos_rever.py`). Com o que sobra dos 2000 registos de cada sessão no Portal BASE, lê-se a lista de contratos de alguns dos últimos 92 dias e compara-se com o que está guardado: preço, data e número. Só se mexe nos que
  mudaram, em todos os sítios onde estão, e as contas do ano acertam-se pela diferença (`contratos_totais.ajustar`). Dá a volta aos três meses em cerca de um mês. `revisao.json` guarda os dias confirmados e as últimas mudanças.
- **Alterações ao preço, todos os dias** (`contratos_alteracoes_base.py`). Vêm da pesquisa «Modificações contratuais» do Portal BASE. Ela só mostra as que mudaram o preço (faltam-lhe as que só mudam o prazo, cerca de três em cada dez), por isso entram na lista da página,
  que o diz, e as contas continuam no último dia do ficheiro. `alteracoes-registos.json` tem todos os registos desde 2012. As entidades com dois nomes contavam duas vezes na lista dos maiores aumentos: contam-se agora pelo NIF.
- **Nomes trocados** (`contratos_nomes.py`). Antes de um ficheiro entrar, compara-se o nome que dá a cada entidade com o do Portal BASE. Experimentado com o ficheiro de 27 de dezembro, encontrou sozinho os cinco que a auditoria tinha encontrado à mão.
- **Câmaras.** Os contratos depois do último ficheiro partem dos dias lidos no portal: se este estivesse parado mais de dez dias, perdiam-se os do meio. Os contratos sem data de assinatura deixavam de aparecer na lista quando se relia um ano; agora ficam.
- O «Resumo das falhas» só avisa dos contratos se estiverem parados há um mês.
- Nas duas primeiras execuções, abrir os concursos de que ainda não se sabe quem concorreu (centenas) gastou os 200 pedidos da sessão, e as alterações e a confirmação dos contratos não correram. Cada parte tem agora os seus pedidos reservados (`RESERVA`, em
  contratos_base.py), com mais para as alterações enquanto estiverem em atraso.

## 1 de janeiro de 2027, tarde: as páginas dos contratos por nível, e auditoria de todos os valores

- **Três níveis, três páginas.** Não se percebia se um número era do país ou das câmaras. `/contratos` e `/contratos/lupa` passaram a ter só os contratos de todo o país; `/contratos/camaras` (nova), só os das 308 câmaras: o valor de cada
  uma em cada ano (`?ano=`), eleições, empresas novas e partidos; `/contratos/entidades` (nova), uma entidade ou empresa de cada vez (`?nif=`), com os sinais de alerta. `components/contratos/Nivel.tsx`: `NiveisContratos` no topo de todas as páginas, com o nível em que se
  está, e `Ambito` por baixo do título de cada secção, também nas páginas dos concelhos. As ligações antigas (`/contratos/lupa?nif=…` e as âncoras que mudaram) continuam a funcionar (`vercel.json`, `AncorasMudadas.tsx`).
- **Mapa primeiro, resultado por baixo.** Nos contratos recentes, no telemóvel, a lista saltava para cima do mapa quando se escolhia um concelho. Agora nada muda de sítio: a lista está sempre por baixo do mapa, com o título a dizer de quem é, e a página desce só o
  preciso para se ver. O mesmo na página do Natal, onde o valor e a árvore estavam por cima do mapa.
- **Saiu** o gráfico «As empresas trabalham mais com câmaras de um partido?» (7 casos, 8 por acaso): ficou uma frase. A tabela com todos os procedimentos passou para um bloco que se abre. As portas para as outras páginas passaram para o fim de `/contratos`.
- **Auditoria.** Todos os valores foram contados outra vez a partir dos ficheiros originais do IMPIC, com outro código (SQL): 2,3 milhões de contratos desde 2012, os 15 anos de totais, as 4620 somas por câmara e ano, as 2232 fichas de entidades com onze contagens cada, os
  133 710 cruzamentos de empresa, câmara e mandato, as alterações, os concursos e o Natal. Erros encontrados e corrigidos:
  - *Nomes trocados na fonte.* Desde dezembro, os ficheiros dão a alguns NIF o nome de uma das unidades: a Marinha aparecia como Direção-Geral da Autoridade Marítima, o IEFP como Centro de Reabilitação de Alcoitão, a Universidade Nova como Instituto de Higiene e Medicina
    Tropical. `NOMES_CERTOS` (contratos.py), com os nomes do Portal BASE; `nome_certo` corrige também o que já estava guardado.
  - *Fafe* tinha menos seis contratos em 2024, registados como «Munícipio».
  - *Contratos tardios.* Os assinados em anos antigos e publicados depois do último ficheiro não entravam nos totais desses anos (12 em cinco dias; 9 milhões de euros em 2023). `totais-ficheiro.json` tem agora todos os anos, e `tardios` guarda-os até o ano se voltar a ler. Na
    análise, os anos antigos também passam a reler-se, um em cada ficheiro novo.
  - *Recentes.* Faltavam sete contratos assinados antes dos três anos em análise: estão em ficheiros que não se leem nessa passagem e ficam agora do que já estava guardado.
  - *Dois números para a mesma coisa.* 986 concursos abertos num cartão e 942 na página (o cartão contava os sistemas de aquisição); e o valor de uma entidade até dia 29 num gráfico e até dia 31 na lista ao lado (`fluxos_ate`).
  - *Empates.* Duas entidades tinham 20 concursos abertos e a frase dizia que era uma.

## 1 de janeiro de 2027: análise dos contratos por entidade e por empresa, refeita todos os dias

- **O estado passou a estar no repositório.** Os contratos dos três anos em análise ficam um a um em `data/contratos/base-<ano>-<mês><a|b>.json` (uma quinzena de assinaturas por ficheiro, `pipeline/pipeline/contratos_estado.py`), sem nomes de pessoas singulares. Os que o ficheiro do IMPIC
  ainda não tem ficam em `dia-<data>.json`, lidos no Portal BASE. `contratos_lupa.analisar` refaz a análise inteira a partir dos dois em cerca de dois minutos, no fim de cada leitura (`contratos-base`): deixou de depender do dia em que sai o ficheiro. Lida assim, a análise é igual,
  número a número, à que se fazia diretamente do ficheiro. Só avança até ao último dia com todas as fichas abertas: a página indica-o.
- **O que o portal dá.** A exportação tem a fundamentação, o regime, o prazo e o preço efetivo, e a ficha tem os concorrentes e as convidadas. Conferido em 22 de dezembro de 2026 com o ficheiro do IMPIC: iguais. O «Valor estimado» não é o preço-base em muitos contratos e não se usa.
- **Sinais** (`contratos_sinais.py`, `contratos_fundo.py`, `web/lib/sinaisTipos.ts`). Dezassete, em cinco áreas: procedimento, concorrência, concentração, preço e execução, e publicação. As percentagens comparam-se com as entidades do mesmo tipo; os
  casos contam-se a partir do primeiro. Cada sinal traz a regra, o que o pode explicar, a lei e os contratos em causa (`provas.json`).
- **Os sinais são só das entidades públicas.** São elas que têm de cumprir o Código dos Contratos Públicos. As empresas não têm sinais, e as secções sobre limites legais, os ficheiros `sinais.json` e `provas.json` e as listas de `lupa.json` não dizem o nome de nenhuma (há um teste que o confirma).
- **Regras para não assinalar sem razão.** Só ficam assinaladas as que estão entre os 10 % mais altos do grupo, com pelo menos três casos e um limite inferior do intervalo de Wilson (95 %) acima da mediana. Há um mínimo de contratos, e um grupo com menos de 30 compara-se com o conjunto de todas.
  Não existe uma nota final nem uma classificação geral, por decisão: juntar sinais com pesos seria uma opinião, e não um dado.
- **Lei confirmada no texto em vigor** (Decreto-Lei n.º 177/2026, que republica o CCP): artigos 17.º-B, 19.º a 27.º, 112.º a 114.º, 127.º, 135.º e 312.º. O prazo de 20 dias úteis para publicar está na Portaria n.º 318-B/2023. A gestão limitada das câmaras depois das eleições está na Lei n.º 47/2005.
- **Empresas.** Cada ficha tem os contratos por ano desde 2012, as câmaras que a contrataram, com o partido de cada uma no dia da assinatura (mapa e número de câmaras por partido), com quem concorre e quem ganha. São os factos do BASE, sem comparação com um valor esperado.
- **Partidos** (`contratos_mandatos.py`, `web/lib/mandatosCalc.ts`). O partido é o da lista mais votada para a câmara na eleição anterior à assinatura; até 30 dias depois de uma eleição, o contrato conta para o executivo anterior. Uma coligação conta no partido que a lidera. A mesma regra serve para todos:
  - *Empresas e partidos.* Compara-se o número de mandatos de cada partido com o que seria de esperar pela região e pelo tipo de compra. Contam as que têm dez ou mais câmaras, cinco do partido e um desvio de três desvios-padrão. Das 2309 empresas com dez ou mais câmaras são 7, e só por coincidência seriam de esperar cerca de 7: no conjunto do país não há inclinação. A página dá o total e não diz quais são.
  - *Câmaras.* O partido nunca explica mais de 8 % da variação entre câmaras, em quatro medidas e cinco mandatos (`pesoDoPartido`).
  - *Mudança de partido.* As empresas novas recebem 47 % do valor sem concurso no primeiro ano quando o partido muda (176 casos) e 41 % quando se mantém (679). Um grupo de cidadãos depois de outro só conta quando a sigla mostra que é o mesmo.
  - *Calendário.* Nos 30 dias depois de cada eleição, as câmaras assinam menos de metade dos contratos.
- **Câmara a câmara nas eleições.** Cada câmara compara-se consigo própria nos anos sem eleições (`web/lib/voltaCamara.ts`), ao ritmo dos cinco meses que acabam um mês antes da eleição, com cinco ou mais contratos por mês e sete ou mais anos para comparar. No mês antes da eleição de 2013, 31 de 126 câmaras assinaram mais do que em qualquer desses anos, quando por coincidência seriam 12; em 2017 foram 29 de 187 (18), em 2021 20 de 186 (18) e em 2025 16 de 195 (19). A página diz sempre quantas seriam por acaso. Um período só conta 60 dias depois de acabar, quando faltam publicar menos de 3 % dos contratos.
- **Ano novo.** Um ano só aparece nas contas a partir de mil contratos. Experimentado com 34 mil contratos inventados de 2027: a janela passa a 2025-2027 e 2024 vai para o histórico. Corrigiu-se o que parava ou ficava errado: a análise por mandatos esperava pelo ficheiro anual (`contratos_mandatos.gravar`), e os ajustes diretos de 2027 em diante vêm todos em `limites_nova` (`web/lib/limites.ts`). Os prazos de publicação só contam um ano três meses depois de ele acabar, porque antes disso faltam os contratos publicados com mais atraso.
- **Conferência.** Os sinais do Município de Vila do Conde e os concorrentes de uma empresa foram contados à parte, diretamente nos registos originais do IMPIC, com outro código: resultados iguais.
- **Tamanho da publicação.** Os ficheiros de dados mais pesados publicam-se só comprimidos (`web/lib/comprimidos.mjs`, `web/lib/pedirJson.ts`): os contratos de cada câmara, as fichas, as alterações e os resultados das eleições por concelho e por freguesia. O navegador descomprime-os.
- **Erros.** Cada ficha tem o endereço para avisar de um erro. Quando o erro está no registo do BASE, só a entidade o pode corrigir.

## 1 de janeiro de 2027: os contratos de cada câmara, um a um

- **Onde estão.** A secção «Contratos públicos da Câmara Municipal» de cada concelho (`/concelhos/…#contratos-da-camara`) passa a ter a lista dos contratos da câmara, com procura, ano, procedimento, objeto e valor (`web/components/contratos/ListaDaCamara.tsx`). Não há página nova:
  as tabelas de `/contratos`, a análise, as alterações, os concursos, o Natal e os contratos recentes ligam a essa secção.
- **Contratos recentes.** No cimo escolhe-se o município e quem contrata: todas as entidades ou só a câmara. O endereço guarda as duas escolhas (`?concelho=loule&quem=camara`). A lista só tem os dias lidos até ao fim; antes juntava os últimos 25 contratos de cada concelho, que não eram todos.
- **De onde vêm** (`pipeline/pipeline/contratos_camaras.py`). Dos ficheiros anuais do IMPIC, desde 2012 (cerca de 588 mil contratos), e do Portal BASE nos dias que o último ficheiro ainda não tem. Cada câmara tem dois ficheiros: `camara-<NIF>.json` (últimos três anos) e
  `camara-<NIF>-antes.json` (os outros, que o navegador só pede quando são precisos). O dados.gov.pt não responde aos servidores desde 30 de dezembro: a primeira leitura foi feita com os ficheiros descarregados por um computador pessoal.
- **Alterações a contratos.** «Mesmo preço» passou a «Preço sem alteração», e cada linha diz «Preço subiu» ou «Preço desceu», o motivo e os prazos por extenso.
- **Erro corrigido: o Corvo.** O IMPIC escreve «Município - Vila do Corvo», que não se ligava ao concelho: a página do Corvo e a tabela de `/contratos` não tinham os contratos da câmara. Um teste confirma agora os 308 concelhos em todos os anos.

## 31 de dezembro de 2026: convite para oferecer um café

- Uma vez por sessão, ao fim de oito segundos (`web/components/convite/ConviteCafe.tsx`): no computador, um cartão no canto inferior direito, que não tapa a página nem lhe tira o foco; no telemóvel, uma janela ao centro. A imagem é o símbolo do site em café: a chávena vista de cima é o aro do «ó» e o grão que cai ao lado é o acento, nas medidas e na inclinação de `components/Marca.tsx`.
- Não aparece durante a abertura, com outra janela aberta nem enquanto se escreve. No telemóvel, quem chega de um motor de pesquisa só a vê na página seguinte. As duas imagens (42 kB) só se pedem quando vai aparecer.
- A indicação de que já apareceu fica em `sessionStorage`; os separadores abertos avisam-se por `BroadcastChannel`. A política de privacidade refere-o. O estilo está em `globals.css` para não juntar um pedido a cada página.

## 31 de dezembro de 2026: totais do ano e contratos de Natal também em dia

- **O problema.** Os contratos recentes e os concursos já se liam todos os dias no Portal BASE, mas os totais do ano (`/contratos`, `/concelhos/…`) e os contratos de Natal só mudavam com o ficheiro do IMPIC, que sai cerca de uma vez por semana.
  Além disso, `/contratos` não dizia até que dia tinha dados: a página lia `recursos[ano].atualizado`, e `recursos` passou a guardar só o texto da data.
- **Como se completam** (`pipeline/pipeline/contratos_totais.py`). Os ficheiros anuais do IMPIC são por ano de **assinatura** (confirmado nos 10 479 contratos de Natal), e não de publicação. Cada leitura de um ficheiro guarda as contas em
  `totais-ficheiro.json`; os contratos publicados depois dele ficam em `novos.json`, sem nomes de pessoas singulares; `completar` soma as duas partes e escreve `contratos.json`, com o último dia incluído em `ate`. O total só avança quando um
  dia fica lido até ao fim. Um teste confirma que o resultado é o de um ficheiro com todos os contratos, ao cêntimo.
- **As quinze maiores.** Para estas listas são precisas as contas de todas as entidades. Guardam-se as que passam de um décimo da 15.ª; se uma das outras puder ter entrado, a lista fica com a data do ficheiro (`topo_ate`), e a página diz isso.
- **As contas do ficheiro de 27 de dezembro** foram refeitas a partir do que o site guardou dele, porque o dados.gov.pt não responde. Sem contratos novos dão exatamente o que estava publicado. As duas empresas mais próximas da 15.ª foram
  somadas contrato a contrato no portal. O próximo ficheiro substitui-as.
- **Natal.** `contratos-base` pergunta ao portal pelos contratos com a palavra «Natal» e abre a ficha dos que faltam. Na semana de 20 a 26 de dezembro, o portal dá os mesmos 111 que o ficheiro.
- **Erro corrigido: contratos com vários vencedores.** A exportação do portal separa os nomes por vírgulas, que os nomes também têm. Três contratos ficaram no site, durante duas horas, com os vencedores juntos num só nome e cinco do SUCH («SUCH | Serviço de Utilização
  Comum dos Hospitais») sem NIF. Agora a exportação só serve quando a entidade e o vencedor têm exatamente o nome da lista; nos outros abre-se a ficha.
- **Textos com sinais em HTML.** O BASE guarda «Pinto &amp; Cruz» e acrescenta um ponto e vírgula a «Hot&Cold;». `sem_html` limpa-os; os textos já guardados foram corrigidos.
- **Passagem de ano.** O primeiro ficheiro de 2027 terá poucos contratos. Até aos mil, não entra nas análises, mas também não as para (antes parava todas). Se o endereço do conjunto mudar de «2012-a-2026» para «2012-a-2027», a recolha procura o novo.
- **Conferência.** Os 5334 contratos publicados de 27 a 31 de dezembro (o mesmo número do BASE em cada dia) foram lidos em cinco sessões, sem recusas. Os totais de 2026 sobem exatamente a soma dos 5288 assinados nesse ano, 332 833 863,02 €.
  Nas entidades comparadas, o número de contratos é o do portal. O total do ano fica 0,3 % acima da pesquisa por data de assinatura, que não mostra os contratos registados sem essa data.
- **Continuam semanais** a análise de contratos (compara três anos e precisa dos concorrentes e do número do procedimento) e as alterações (ficheiro próprio do IMPIC). As duas páginas dizem-no, com a data.
- O «Resumo das falhas» avisa se os totais ou o Natal ficarem três dias para trás.

## 31 de dezembro de 2026: contratos públicos em dia e concelhos que faltavam no mapa

- **O que falhou.** «Contratos recentes» só lia o ficheiro que o IMPIC publica em dados.gov.pt. O último ia até 26 de dezembro, e desde as 11h35 de dia 30 o dados.gov.pt não respondia. Faltavam mais de cinco mil contratos, de 27 a 31 de dezembro. O «Resumo das falhas»
  não avisou porque comparava a hora da leitura, com 21 dias de folga, e não o último dia com contratos. Passa a comparar esse dia (`ate`): dois dias nos contratos, cinco nos concursos.
- **Leitura no Portal BASE** (`pipeline/pipeline/contratos_base.py`, comando `contratos-base`). Lê no próprio portal os contratos publicados depois do último dia do ficheiro e os anúncios de concursos que ainda aceitam propostas. Cumpre as regras de uso do
  IMPIC: nenhum pedido entre as 9h e as 18h, no máximo 1900 registos por sessão (o limite é 2000), um pedido de cada vez. Os contratos vêm do botão «Exportar resultados» do portal (CSV, até 250 por pedido), por intervalos de preço, e ligam-se à lista da
  pesquisa pela ordem, com confirmação. Corre nas recolhas das 19h17 e das 6h17, ao lado dos outros passos. Em «faltam» fica o que não coube, e a página diz que dias estão por acabar de ler. Quando chega um ficheiro novo, ficam só os dias que ele não tem.
- **Primeira noite no GitHub.** A versão inicial abria a ficha de cada contrato. A firewall do portal deixa de responder ao pedido 230 (estado 999) e a leitura das 19h17 ficou a meio, com 849 contratos por ler. Com a exportação, os 851 que faltavam leram-se
  em 53 pedidos e oito minutos. Há um limite de 200 pedidos por sessão (ao 210.º o portal recusa).
- **Recolha perdida.** Duas recolhas pedidas com minutos de diferença: a segunda esperava pela primeira, mas partia da versão do momento em que foi pedida e não conseguia gravar. O `checkout` passa a usar a ponta do ramo.
- **Primeira leitura** (31 de dezembro, das 5h50 às 8h55, em quatro sessões): 4305 contratos e 221 concursos abertos. Ficaram 917 contratos de dias 27 e 28, lidos à noite.
- **Conferência.** 70 contratos lidos no portal e no ficheiro: data, valor, procedimento, objeto e local iguais em todos. O número de contratos por dia no portal e no ficheiro também é o mesmo (de 17 a 26 de dezembro, diferenças de três ou menos).
- **Mapa.** O portal abrevia o nome de alguns concelhos («Vila Real Sto Antonio», «Fig. Castelo Rodrigo») e cinco ficavam sem contratos no mapa, nas páginas dos concelhos, nas alterações e no Natal: Vila Real de Santo António, Santa Marta de Penaguião,
  Freixo de Espada à Cinta, Figueira de Castelo Rodrigo e Calheta de São Jorge. A comparação está em `web/lib/locaisBase.ts` e `testes/contratos-recentes.test.mjs` falha se algum local de algum ficheiro ficar sem concelho.
- **Contratos das câmaras.** Muitas câmaras indicam só «Portugal» como local. Ao escolher um concelho, aparecem também os contratos da câmara municipal (pelo nome e pelo NIF).
- **Nomes.** Cada entidade fica com o nome mais usado nos contratos: havia nomes cortados na fonte («ortugal, Lda.»).

## 31 de dezembro de 2026: revisão das páginas novas

- **Lugar de Portugal na comparação europeia**: a eletricidade dizia «17.º valor mais alto entre 27 países» e é o 18.º. O preço da Dinamarca é 0,2375 €, que a página escreve 0,238, mas a conta do lugar arredondava-o para 0,237, igual ao de
  Portugal: `toFixed` arredonda o número em binário. As comparações entre valores arredondados passam todas por `arredondar` (`web/lib/formato.ts`), que arredonda como se escreve. Conferidos 208 indicadores com países: era o único errado.
- **Eletricidade**: os valores de cada escalão e de cada opção de impostos foram comparados com os do Eurostat, país a país. O escalão da página é o de 2500 a 4999 kWh, como na fonte (dizia «2 500 a 5 000»).
- **Pessoas em situação de sem-abrigo**: relidos os sete relatórios e os «Quadros» de 2019 a 2021. Juntaram-se as pessoas por mil residentes de 2020 a 2023 (só havia 2024) e a legenda do gráfico passou a dizer «Portugal continental».
  A ligação dos dados por concelho abre o Excel do ano escolhido. Dos relatórios novos leem-se sozinhas as pessoas por mil residentes e as que passaram a ter habitação permanente; à mão ficam a nota sobre os concelhos e, se a ENIPSSA
  não o puser na página inicial, o endereço do Excel com os concelhos.
- **O que se atualiza à mão** (`catalogo/atualizacoes-manuais.json`): faltavam a Defesa e os metros da União Europeia.

## 31 de dezembro de 2026: blocos das regiões e dos concelhos nas pessoas em situação de sem-abrigo e dois acertos na eletricidade

- **«Por região e por concelho»** (antes «Por ano e por região») passou a ser o continente em cinco blocos a três dimensões (`components/semAbrigo/Blocos.tsx`): a altura é o número de pessoas, com as pessoas sem casa em baixo e as pessoas sem teto por cima. Projeção
  paralela, para as alturas se compararem. Roda-se a arrastar, carrega-se numa região para ver só essa, e a linha dos anos por baixo escolhe o ano. A biblioteca `three` só se carrega perto do ecrã e só se desenha quando algo muda;
  sem WebGL aparece o mapa plano. Os contornos vêm de `lib/mapaNuts.ts` (NUTS II de 2013), simplificados em `lib/contornoBloco.ts`.
- **Concelhos**: um botão troca as cinco regiões pelos 278 concelhos do continente, com procura por nome, lista dos concelhos com mais pessoas e a evolução de cada um. Os valores vêm dos ficheiros Excel «Dados» que a ENIPSSA publica para cada
  ano (2018 a 2024), lidos por `ler_concelhos` em `pipeline/pipeline/sem_abrigo.py` para `data/temas/sem-abrigo-concelhos.json`. A ENIPSSA não divulga os números mais pequenos («…») e há concelhos sem valor («x»): aparecem com esse
  nome e nunca como zero. O ficheiro só é aceite com os 278 concelhos, as somas certas e os totais de cada região iguais aos do relatório, descontados os números confidenciais. As formas (`lib/mapaConcelhos.ts`) só se carregam ao escolher
  «Concelhos».
- **3D ou mapa**: outro botão troca os blocos por um mapa plano (`components/semAbrigo/Plano.tsx`), com a cor a mostrar o número e os nomes dos lugares com mais pessoas no mar e do lado de Espanha, arrumados por `lib/anotacoesMapa.ts` sem
  taparem o mapa. Aproxima-se com `MapaZoom`, e de perto aparecem os nomes dos concelhos. É também o mapa que se mostra quando o navegador não consegue desenhar em 3D.
- **Imagem da partilha**: `lib/capturaDom.ts` avisa as telas (evento «captura») para se redesenharem no tema claro e já paradas antes de serem copiadas.
- **Eletricidade**: as colunas a três dimensões já não passam por cima da frase, e em «Produção mensal por fonte» o ano escolhe-se ao carregar e fica escolhido (antes só ao passar com o rato).

## 31 de dezembro de 2026: pessoas em situação de sem-abrigo e filtros na comparação europeia

- **Indicador «Pessoas em situação de sem-abrigo»** (`pt.protecao-social.sem-abrigo`, mais as séries sem teto e sem casa): lido nos relatórios anuais em PDF da ENIPSSA, de 2018 a 2024. `pipeline/pipeline/sem_abrigo.py` lê o
  quadro por região e a variação nos concelhos com resposta nos dois anos, confirma as somas (teto + casa = total; regiões = continente) e recusa o relatório se não baterem certo. Procura de três em três dias um relatório novo na página da
  ENIPSSA. À mão, por estar em texto corrido: a nota sobre os concelhos (lembrete em `catalogo/atualizacoes-manuais.json`). O valor de 2017
  fica de fora: vem de outro inquérito. A variação de um ano para o outro que se destaca é a da ENIPSSA, nos concelhos comparáveis, porque o número de concelhos com resposta muda.
- **Comparação europeia com filtros** (`components/porDentro/EuropaFiltros.tsx`): nos indicadores do Eurostat com filtros e média da União, a lista dos países aceita as mesmas categorias do gráfico da evolução. Na eletricidade e no
  gás conta muito: no 1.º semestre de 2026, Portugal está abaixo da média entre 2500 e 4999 kWh por ano e acima dela com menos de 1000 kWh. A escolha pode ir no endereço (`?ue-nrg_cons=KWH_LT1000`). O browser lê os
  valores diretamente no Eurostat, por isso não há mais pedidos à Vercel.
- **Média da União por categoria** em «Último valor por categoria»: `filtros_eurostat.py` guarda o valor de `EU27_2020` ao lado do de Portugal, só onde a página já compara com a média da União.

## 31 de dezembro de 2026: menos pedidos por visita

O plano gratuito da Vercel inclui um milhão de pedidos à CDN em cada 30 dias. A 30 de dezembro houve 46 mil num só dia: a partir das 22h, sobretudo pessoas no «Em movimento»; antes disso, sobretudo robôs.

- **Mapa em blocos** (`juntarMosaicos`, em `web/scripts/mapa-base.mjs`): 921 mosaicos passaram a 120 blocos. A mesma visita de teste (abrir, aproximar, arrastar, afastar, ir ao Porto) passou de 98 para 22 pedidos de
  mosaicos num computador e de 68 para 15 num telemóvel; ao todo, de 141 para 61 e de 109 para 52. O mapa fica igual.
- **Posições** de 20 em 20 segundos (eram 15), de 30 em 30 ao fim de três minutos sem ninguém mexer, e pausa aos quinze minutos (eram vinte).
- **Ícones e manifesto** guardados no browser (não tinham regra e eram pedidos outra vez em cada página).
- **`robots.txt`**: os endereços com «?» deixam de ser percorridos (menos por quem mostra o cartão de uma ligação partilhada) e ficam de fora as recolhas em massa. Só o cumpre quem quer: os robôs que se fazem passar por
  pessoas travam-se na firewall da Vercel (Bot Protection), que se liga no painel e cujos bloqueios não contam para o limite.
- Experimentado e sem efeito: `experimental.turbopackChunking` para juntar os programas das páginas (de 13,3 para 12,9 ficheiros por página, em média).

## 30 de dezembro de 2026: revisão do «Em movimento», greves, radares e portagens

- **Paragens no sítio certo**: a distância de cada paragem ao longo do percurso contava a partir do ponto seguinte do desenho. Nas retas compridas dos comboios o erro passava de cinco quilómetros. Corrigido em
  `caminho()` (`motor.js`), com teste.
- **Metro do Porto**: a Linha E acabava 270 m antes da estação Aeroporto e a Linha F cortava caminho entre Rio Tinto e Campainha. Desenhos corrigidos com os carris do OpenStreetMap (`viagens_metros.json` e `redes.json`).
- **Greves**: `data/transportes/greves.json`, com a ligação ao aviso oficial. As viagens anuladas saem do mapa e dos itinerários, e aparece uma faixa por baixo das zonas. Primeira utilização: Metro de Lisboa, Metro do
  Porto e CP, a 31 de dezembro e 1 de janeiro. Ver `docs/em-movimento.md`.
- **Greves lidas automaticamente** (`greves_transportes.py`): avisos do Metro de Lisboa e do Metro do Porto e decisões do Tribunal Arbitral (Conselho Económico e Social), duas vezes por dia, com os horários.
  Conferido com 24 notícias do Metro de Lisboa desde 2021, oito do Metro do Porto desde dezembro de 2025 e 35 decisões desde maio de 2024: dias certos em todos, menos em duas decisões que não dizem o dia da greve e
  por isso não dão aviso. O ficheiro escrito à mão continua a valer mais. O mapa de `/transportes` passou a ler as greves ao abrir.
- **Aviso de greve nos itinerários**: na véspera de uma greve que começa às 23h, todos os itinerários desse dia diziam «não usam o metro», mesmo os que o usavam. O aviso passou a contar só com as horas das opções
  apresentadas (`grevesEntre`, em `relogio.js`) e nunca aparece se alguma opção usar essa empresa. O texto da greve de 31 de dezembro segue a atualização do Metro de Lisboa: serviço reduzido até às 3h.
- **Itinerários**: conferidos 252 pedidos (cerca de 1 600 viagens) com os horários oficiais das empresas. «Chegar até» procurava só cinco horas para trás e falhava onde há poucas viagens; se já não há ligação hoje,
  mostra as primeiras do dia seguinte; os aeroportos passam a ser a porta do terminal e não o meio da pista.
- **Pesquisa**: «aeroporto do Porto», «estação do Oriente», «estádio de Alvalade» ou uma rua com número de porta não davam nada (`TAMBEM`, `ESTACAO` e `procuraSitio`, em `motor.js`).
- **Recolha dos horários**: o portal de dados do Porto falhou uma vez e a recolha das 11h parou; agora tenta quatro vezes. Destinos sem maiúsculas soltas nem barras.
- **Ícone** próprio, para não ser igual ao do mapa dos transportes.
- **Radares fixos e praças de portagem** no mapa de `/transportes` (`web/scripts/preparar-radares.py`, todos os domingos em `mapas.yml`). São do OpenStreetMap (ODbL): a lista oficial da ANSR é pública, mas os termos do
  site pedem autorização escrita para a reproduzir. Conferido estrada a estrada: em todas, o OpenStreetMap tem pelo menos tantos radares como os 123 locais da lista oficial. Os pórticos de autoestradas que já não têm portagem ficam de fora, pela tabela do IMT.

## 30 de dezembro de 2026: espaço aéreo com partida, chegada e fotografia

- Ao escolher um avião aparecem a partida, a chegada, o caminho que falta e uma fotografia. Os aviões não emitem de onde vêm nem para onde vão: `pipeline/pipeline/rotas_voos.py` lê todos os dias o
  arquivo aberto do adsb.lol (3 GB, em corrente) e guarda os aeroportos onde cada voo que passou nas regiões portuguesas começou e acabou, nos últimos 28 dias. Fica no ramo `rotas-voos`
  (`.github/workflows/rotas-voos.yml`), com a licença ODbL, e a função `web/api/avioes.mjs` lê-o de hora a hora: não é preciso publicar o site para as rotas se atualizarem.
- A rota só se mostra quando combina com a posição, o rumo e a subida do avião (`web/lib/rotaVoo.mjs`); se duas serviam, não se mostra nenhuma. Verificado com três dias que não entraram no ficheiro (26 a 28 de dezembro, com
  os dias anteriores): das rotas mostradas, 99,5 % eram as que o avião fez nesse dia; as outras são quase todas voos desviados. A lista do Virtual Radar Server sozinha falhava em 10 % dos voos nunca vistos: só
  completa a ponta que falta ou confirma uma viagem vista uma só vez.
- Fotografias: Planespotters.net, por `web/api/foto.mjs`. As condições obrigam a carregar a imagem do servidor deles, com o nome do autor e a ligação, e a não a guardar. Está na política de privacidade.
- «Última posição» passou a uma frase que diz de quanto em quanto tempo chegam as posições.

## 30 de dezembro de 2026: metros da União Europeia e Defesa

- Página nova, `/metros-da-europa` (prefixo `me-`): 40 redes em 17 países, com a extensão, as estações, as linhas, os passageiros e o ano de abertura (`data/transportes/metros.json`, cada número com a
  ligação para a empresa ou entidade pública que o publica; o que não está publicado fica com um traço). Não entram as redes que circulam na rua com os carros. Os desenhos (`web/public/mapas/metros.json`)
  são do OpenStreetMap, todos na mesma escala, e fazem-se com `web/scripts/preparar-metros.py`; o comprimento medido neles só serve para ordenar a galeria e para conferir os números oficiais.
- Página nova, `/defesa` (prefixo `df-`; `web/lib/defesa.ts`, `web/components/defesa/`): 43 meios desenhados à escala (`silhuetas.ts`, em metros), militares, forças no estrangeiro, horas de voo, Lei de
  Programação Militar, compras, transferências de armas declaradas à ONU (2006 a 2025) e quantidades declaradas até 2015. A Força Aérea e o Exército não publicam quantas unidades têm de cada modelo:
  a página di-lo e não dá números. O `marinha.pt` recusa os pedidos do robô; as fichas dos navios foram lidas à mão. Rever todos os anos, com os relatórios de atividades e a edição nova das FND.
- Radar de navios: a página `/navios` esteve publicada na manhã de 30 de dezembro de 2026 e foi retirada. As posições em direto que são gratuitas e se podem publicar (recetores de voluntários da Open Waters AIS) só cobriam Lisboa, Cascais e a Madeira, e não o mar português. O código está no commit ff73b80f4.

## 30 de dezembro de 2026: espaço aéreo, horas nas paragens e páginas mais leves

- Página nova, `/espaco-aereo`: os aviões no ar nas duas regiões de informação de voo portuguesas, em direto, num mapa e num corte de perfil com o relevo; e os voos por dia desde 2013. As posições vêm do
  adsb.fi e, se falhar, do adsb.lol (`web/api/avioes.mjs`, sem chave, com 15 segundos de cópia na CDN). Não são uma fonte oficial e a página di-lo. Os voos por dia são do EUROCONTROL (`pipeline/pipeline/espaco_aereo.py`,
  um ficheiro por mês). O mapa faz-se com `web/scripts/preparar-espaco-aereo.py`, que confirma a área das duas regiões com a que a NAV publica.
- Em movimento: ao tocar num veículo aparecem a hora prevista e a distância de cada paragem até ao fim da viagem. Confirmado com os veículos reais: nos autocarros, metade das previsões até cinco minutos
  falha por cerca de meio minuto.
- Os desenhos dos ícones saíram das páginas para um só ficheiro (`npm run icones`, `web/public/desenhos/`): cada publicação passou de 1,6 para 1,36 GB. O plano Hobby da Vercel tem 10 GB para todas as publicações.

## 29 de dezembro de 2026: mapa dos transportes em direto

- Página nova, `/em-movimento`: metro, comboios, autocarros, elétricos e barcos em direto em Lisboa, no Porto, na Madeira e no Alto Tâmega, e os comboios da CP em todo o país. O mapa é plano ao
  longe e passa a 3D ao aproximar; um toque num veículo segue-o; um toque numa estação mostra as próximas partidas. Itinerário mais rápido entre dois sítios, para hoje e para os sete dias
  seguintes, calculado no aparelho. Tudo em `docs/em-movimento.md`.
- No mesmo dia, os horários passaram a vir em partes, por zona e por dia, e as ruas por zona: a primeira visita passou de 4,1 para 2,1 MB e um itinerário em Lisboa de 7,3 para 3,3 MB. Cerca de 2 600
  itinerários ao acaso, dentro das zonas e entre elas, deram o mesmo resultado antes e depois. Botões novos para ver só um tipo de transporte. Corrigidos: comboios repetidos no mapa à passagem da
  meia-noite e, de longe a longe, um autocarro da Carris Metropolitana com o número de outra linha.
- Tarefa automática nova, `horarios-transportes.yml`, com o ramo `horarios` (um só commit, como o ramo `tempo`).
- `pipeline/tests/test_segredos.py`: os testes falham se uma chave, um token ou uma palavra-passe entrar no repositório.
- O OpenStreetMap entra só como mapa de fundo e está identificado como fonte não oficial (página, Fontes e notas do mapa).

## 29 de dezembro de 2026: texto sobreposto nas imagens de partilha

- No Windows, as letras da imagem ampliada ficam uma fração de píxel mais largas do que no ecrã e a unidade («% da população») partia-se em duas linhas por cima
  da variação. `lib/capturaDom.ts` copia agora o texto com as quebras de linha do ecrã (`comAsMesmasLinhas`) e deixa 10 px de folga à direita.
- No mesmo ecrã, duas linhas seguidas tocavam-se por uma fração de píxel e a cópia juntava-as numa só («face a outubro de 2025 (período homól…», cortado): só conta
  como a mesma linha com 40 % da altura em comum. Para reproduzir: `.momento-variacao .variacao-texto{margin-top:-0.05px}`.
- Para reproduzir fora do Windows: juntar `*{word-spacing:0.7px!important}` ao estilo do SVG.

## 28 de dezembro de 2026: listas onde se vê o que se escreve

- As listas com mais de 12 opções (países, concelhos, hospitais, cursos, crimes, filtros) eram `<select>`: ao escrever, o navegador saltava para a opção sem
  mostrar as letras. Passaram a `components/ListaEscolha.tsx`: escreve-se na própria caixa, a lista encolhe, e o nome do grupo também conta («Espanha» mostra as
  regiões espanholas). Até 12 opções continua a lista do navegador; `longa` obriga ao campo quando as opções só chegam depois.
- Não usar `<select>` em listas compridas. A caixa tem a classe `ls-campo`: as regras de cada página para `select` têm uma igual para `.ls-campo`.
- A procura dentro das listas é uma só (`lib/filtrarOpcoes.mjs`, testada em `testes/listas.test.mjs`), também em `EscolherPais` e na caixa dos simuladores.
- **Globo de `/mundo`**: a caixa não tinha largura própria e o globo ficava com 270 px; ao aproximar crescia para fora do desenho e via-se um quadrado. Agora
  ocupa a coluna e o círculo é sempre o mesmo: aproximar reduz a parte da Terra que se vê (`clipAngle`). Dois dedos aproximam; de longe, deslizar move a página.
- A imagem de partilha tirada no telemóvel leva agora a escolha destas caixas (`lib/escolhaCopiada.ts`).

## 28 de dezembro de 2026: auditoria final

- **Emails «run failed»**: vinham sobretudo do «Resumo das falhas» (faltava um ficheiro no `sparse-checkout`), do «Catálogo do INE» (HTTP 403 passageiros) e de recolhas canceladas na fila. `dados.yml` passou a decidir a hora e a chamar
  `recolha.yml`, o INE pode recusar um pedido sem deixar a execução vermelha, e `data/recolhas.json` guarda o resultado de cada recolha. Nenhuma destas falhas chegou ao site, que fica sempre com o último valor validado.
- **Categoria do total no INE**: nas atividades económicas, «T» é a secção das famílias empregadoras e o total é «TOT». 33 indicadores abriam nessa secção. A regra está em `lib/ine.ts` (`categoriaPorOmissao`) e em `resumos_ine.py`, com testes.
  Nos quartis abre a mediana. O nome da categoria aparece sempre junto ao valor quando não é um total (`categoriaMostrada`), e os indicadores que o INE publica sem total saem das páginas dos concelhos, dos distritos e das regiões.
- **Períodos retirados pela fonte**: um período recente que a fonte deixa de publicar durante três dias sai do site (`DIAS_ATE_RETIRAR` em `executar.py`).
- **Presidentes de câmara** de 15 em 15 dias, pela lista da DGAL (`presidentes_camaras.py`). O mesmo boletim das albufeiras recusado só dá um aviso.
- **Ecrã**: comandos do mapa do tempo ilegíveis no telemóvel (o fundo escuro era anulado por uma regra mais específica), anos sobrepostos no eixo das séries muito longas (`lib/eixos.ts`), mapa por região nos indicadores do Eurostat, modo escuro
  do glossário, dos nomes e dos blocos, e contraste mínimo de 4,5 em todos os textos encontrados pelo axe-core em mais de duzentas páginas (claro e escuro, telemóvel e computador).
- **Texto**: títulos e descrições para os motores de busca, principais resultados, privacidade (localização), fontes, perguntas frequentes e declaração de acessibilidade.
- **Assembleia da República**: desde 26 de dezembro o ficheiro de iniciativas só traz a 2.ª sessão legislativa (344 das 2508), e a página perdeu as anteriores durante dois dias. `parlamento.juntar_anteriores` guarda as que o
  ficheiro deixou de trazer (`anteriores` em `legislatura.json`), o mesmo nos decretos do Presidente (`juntar_decretos`), e uma nota nas páginas (`AvisoParagem.tsx`) diz até que dia essas iniciativas estão atualizadas.
- **Vigia de listas que encolhem** (`encolhimentos.py`): no fim de cada recolha compara o número de registos de cada lista com o que está guardado; as que perdem registos aparecem oito dias no «Resumo das falhas».
- **Concelhos**: os códigos 0000 e 9999 do INE contavam como concelhos nas posições (`mapas.py`), e os valores de um concelho com mais de 12 a 36 meses de atraso saem da página (`periodoAtual` em `lib/territorio.ts`).
- **Números**: os milhares têm sempre espaço, também nos números de quatro algarismos (`useGrouping: "always"`), e o espaço é o normal (U+00A0): o espaço fino do tipo de letra mede 0,11 em e desaparecia nos números grandes.
  A diferença entre duas percentagens diz-se sempre em pontos percentuais.
- **Campos**: `--campo`, `--campo-linha` e `--seta-de-campo` em `globals.css`: os campos de escrever e de escolher têm fundo ou linha visível em qualquer painel e a mesma seta em todas as páginas.
- **Códigos novos do INE**: o INE dá outro código ao mesmo indicador quando mudam as regiões, a base ou a classificação, e o código novo começa com dois a quatro anos. O site passa a usar o novo quando já é mais recente (`lib/catalogoIne.ts`)
  e as cópias guardam os anos do código anterior em `antes`, só quando os valores comuns coincidem (`encadear` em `resumos_ine.py`). A ficha técnica indica o código anterior.
- **Tabelas do Eurostat paradas**: o nível de preços passou de `prc_ppp_ind` (parada desde julho de 2025) para `prc_ppp_ind_1`. O «Resumo das falhas» verifica todos os dias se alguma tabela em uso não é atualizada há mais de 420 dias.
- **Contratos públicos**: os fornecedores de outros países não têm NIF português e contavam como pessoas singulares (um contrato de 139 milhões com a Alcatel Submarine Networks aparecia como «uma pessoa singular»). `fornecedor()` em
  `contratos.py` distingue empresa, fornecedor de outro país sem forma jurídica no nome (sem nome, contado à parte em `de_outro_pais`) e pessoa singular. O IMPIC passou a dar o nome de uma empresa ao NIF do Município das Velas:
  `NOMES_CERTOS` repõe o nome. Os anos anteriores ao último voltam a ser lidos, um por recolha, quando a leitura tem mais de 30 dias.
- **Eleições de 1975**: no ficheiro oficial os nulos estão somados aos brancos (a coluna dos nulos está a zero e a dos brancos é a diferença entre votantes e votos nas listas): aparecem num só número (`brancosComNulos`) e não entram nos gráficos.
- **Dívida das câmaras**: um limite a zero na lista da DGAL («**») é uma câmara que não entregou as contas, e não uma dívida de 0 €. O prazo médio de pagamentos muda de método em 2020 (POCAL para SNC-AP), e a nota diz isso.
- **Datas de verificação**: «verificado a» e «lido a» são as datas do próprio ficheiro de dados (`verificado` ou `lido`), e não a de `data/recolhas.json`, que também conta como sucesso as vezes em que a recolha decide não perguntar à fonte.
- **Nomes dos indicadores do INE**: `nomeLegivel` tira os códigos das contas nacionais («(B.1*g)») e as duas formas do género («Alunas/os»); `nomeBase` continua a ser a chave que junta as versões.

## 27 de dezembro de 2026: revisão da segurança, dos termos e do contraste

- **Segurança**: revistas as dependências (sem vulnerabilidades exploráveis; o aviso CVE‑2026‑137940 do Pillow é sobre `ImageMath`, que o projeto não usa e ainda não tem correção), os workflows (permissões mínimas, ações fixadas pelo código do commit),
  as três funções do servidor (só aceitam parâmetros e ficheiros de uma lista), os cabeçalhos, todo o histórico do repositório (sem chaves) e o que o site guarda no navegador.
- **Termos e privacidade**: contribuições voluntárias e devoluções, lugar escolhido no mapa do tempo na lista do que fica no navegador, menores, valores passados à mão e contas feitas pelo site. Botão «Apagar os dados guardados» (`ApagarDados.tsx`).
  Licença dos logótipos das empresas do Estado em `/fontes#licencas`.
- **Contraste**: novo `--azulejo-texto` para texto azul sobre fundos azuis claros; corrigidos os casos entre 3 e 4,4 encontrados com o axe-core em todas as páginas.

## 27 de dezembro de 2026: página «Jornais, rádios e televisões» refeita

- **`/comunicacao-social`** tem uma forma de escolher para cada meio (`components/media/`):
  - **Empresas com canais de televisão** (`Televisao.tsx`): a mesma lista da página das empresas do Estado (`components/empresas-estado/lista.css`), com pesquisa, tema e ordem. Cada linha é uma empresa, com os canais registados, os
    rendimentos, o capital próprio, o passivo e o resultado do último ano declarado à ERC. Ao tocar abrem os proprietários, os rendimentos de cada ano e os canais. Aparecem as oito primeiras e o botão «Mais canais de televisão» mostra as outras.
    A RTP Notícias e a RTP Memória estão no registo como «acesso com assinatura», mas também são gratuitas na TDT (ANACOM), e é isso que a ficha indica (`naTdt`).
    Os canais Conta Lá não entram (`SEM_EMISSAO` em `pipeline/pipeline/donos_media.py`): deixaram de emitir a 1 de novembro de 2026 e a empresa foi declarada insolvente a 24 de novembro, mas continuam na lista de registos ativos.
  - **Rádios na banda FM** (`BandaFM.tsx`): todas as licenças locais pela frequência, com um ponteiro que se arrasta, o mapa dos concelhos e a lista das rádios.
  - **Jornais, revistas e publicações na internet** (`Banca.tsx`): os títulos empilhados por periodicidade, com filtros de conteúdo e de suporte.
  - **Concelhos** (`Concelhos.tsx`), **grupos** (`Grupos.tsx`) e **procura** por nome ou empresa (`Procura.tsx`).
- Ao escolher um órgão abre sempre a mesma ficha (`Ficha.tsx`), com os proprietários em fios (`Cabos.tsx`): a grossura é a percentagem e «+» mostra quem detém essa entidade.
- Saíram `Capa`, `Donos`, `Orgaos`, `Quiosque` e `Radio`.
- **Sem logótipos de canais em todo o site** (decisão do autor): nas páginas da comunicação social, dos partidos nos noticiários e da publicidade do Estado os canais aparecem pelo nome. Saíram `LogoCanal`, `lib/logotiposCanais.json` e `public/canais/`.

## 27 de dezembro de 2026: eletricidade por concelho e páginas dos concelhos mais completas

- **Eletricidade em cada concelho** (`energia_concelhos.py`, automático, E-REDES, CC BY 4.0), três secções novas em `/eletricidade` (`components/energia/`): consumo em baixa tensão por mês (mapa noturno em que cada
  luz é um concelho, com os doze meses de um ano típico), painéis solares e postos de carregamento, e tempo sem eletricidade por cliente desde 2014. Só o continente.
  - Só a baixa tensão se compara entre concelhos: nas outras tensões, cerca de 530 GWh por ano vêm sem o concelho («OUTROS <distrito>»), por proteção de dados.
  - O autoconsumo conta todas as tecnologias (99,99 % é solar): entre agosto e novembro de 2023, um oitavo das instalações vem sem tecnologia, e contar só as solares dava uma quebra que não existiu.
  - As interrupções não incluem os eventos excecionais (apagão de 28 de abril de 2025). A média ponderada pelos contratos dá 87,9 minutos em 2025 e 70,6 em 2024; o relatório da empresa indica 87,8 e 70,6.
- **`/concelhos/[slug]`** ganhou seis secções (`components/concelho/`, dados em `lib/maisConcelho.ts` e `lib/energiaConcelhos.ts`): eletricidade, ocupação do solo (mapa de 60 m, as duas séries), escolas e alunos
  (um círculo por escola, com uma fatia por ciclo), creches e lares, e «Outros dados» (alojamento local, combustíveis, áreas protegidas, praias com Bandeira Azul e comunicação social). Nas ilhas só aparecem as que
  têm dados. A página tem agora o índice «Nesta página» (`NavLocal`), que também anda para o lado sozinho e segura a secção no lugar quando os gráficos de cima mudam de altura.

## 27 de dezembro de 2026: contas dos partidos, ocupação do solo, médico de família e transplantes

- **`/contas-dos-partidos`** (página nova): rendimentos por origem, gastos, resultado, ativo e passivo dos 31 partidos com registo na Entidade das Contas entre 2015 e 2025. `data/temas/contas-partidos.json`
  foi transcrito dos 234 PDF, com as regras em `docs/contas-dos-partidos.md` e as somas conferidas em `test_contas_partidos.py`. Quando um partido corrige um ano nas contas do seguinte, a página mostra
  os dois valores. Mesmo tratamento e ordem por valor ou alfabética para todos. **Atualização à mão, uma vez por ano, a partir de junho.**
- **`/ocupacao-do-solo`** (página nova): Carta de Uso e Ocupação do Solo da DGT. `web/scripts/preparar-ocupacao-solo.py` passa cada edição a uma grelha de 20 m, confere as áreas com as da DGT, cruza com os
  concelhos e grava `data/ocupacao-solo.json` e `web/public/solo/` (país a 240 m, concelhos a 60 m; o tom de cinzento é a classe, e as cores são postas no navegador). As duas séries (1995 a 2018 e 2018 a
  2025) têm regras diferentes e **nunca se comparam entre si**. A edição de 2023 fica de fora porque só se compara com outra versão de 2018. Só Portugal continental. À mão, quando sair uma edição nova.
- **Médico de família** (`medico_familia.py`), secção de `/listas-de-espera`, e **transplantes** (`transplantes.py`), secção de `/internamentos`: recolhas automáticas do Portal da Transparência do SNS. Os
  valores do médico de família mudaram de regras em julho de 2026 e o gráfico marca esse corte.

## 27 de dezembro de 2026: mapa dos transportes de todo o país

- **`/transportes`** passou a ser um só mapa de Portugal (canvas), com comboio, metro, todas as estradas (autoestradas, IP, IC, nacionais e regionais), troços com portagem e aeroportos. Saíram os autocarros, o
  caminho entre dois pontos e os locais de interesse. Por decisão do autor, **não há radares**.
- **Dados pesados** (`web/scripts/preparar-redes-transportes.py`, `preparar-portagens.py`; todos os domingos em `mapas.yml`, só se a Infraestruturas de Portugal publicar ficheiros novos) →
  `data/transportes/{mapa-portugal,estradas,estradas-detalhe,ferrovia,portagens}.json`. Unidades de 10 m em PT‑TM06; as ilhas em molduras com escala própria.
- **Estradas inteiras** (`Rede` e `percursos()` no guião): o ficheiro da IP parte cada estrada por números. A EN125 é um terço EN125 e dois terços ER125; a EN2 é também ER2 e IP3. A extensão é a do caminho
  entre as duas pontas, seguindo os troços com o número da estrada (roadnumber e road1 a road4). **Só se indica quando pelo menos 95 % desse caminho tem o número**; as outras dizem «não contínua», sem quilómetros.
  A EN2 usa os 738 km publicados pelo Governo. Um troço com número de IC ou IP e também de EN ou ER conta como EN ou ER: o itinerário ainda não está construído ali (o IMT só conta 701 km de IC com uma faixa).
- **Extensões oficiais** em `catalogo/extensoes-oficiais.json`: ferrovia do Diretório da Rede, metro dos relatórios da AMT (o GTFS do Metro do Porto dava 20,6 km às linhas A e F, que têm 15,6 e 16,4).
- **Horários** (`pipeline/pipeline/comboios.py`, `redes_transportes.py`, `aeroportos.py`, recolhas extra diárias): CP e Fertagus, dois metros e Eurostat. Os comboios andam no mapa segundo o horário, sem atrasos.
- **À mão, em janeiro**: portagens (`catalogo/portagens.json`) e tráfego (`catalogo/trafego-autoestradas.json`), com aviso em `atualizacoes-manuais.json`.
- Testes: `web/testes/transportes.test.mjs` (extensões conhecidas, desenho contra extensão, total do IMT), `test_comboios.py`, `test_aeroportos_transportes.py`, `test_redes_transportes.py`.

## 26 de dezembro de 2026: comunicação social (quatro páginas com dados da ERC)

- Novo grupo **«Comunicação social»** na Política, todo com dados da Entidade Reguladora para a Comunicação Social (ERC). Nenhuma página faz médias, previsões ou juízos: mostram o que a ERC publica.
- **`/sondagens`** (`pipeline/pipeline/sondagens.py`, `data/temas/sondagens.json`): todos os depósitos desde 2011 e, desde a eleição de 18 de maio de 2025, os resultados de **todas** as
  sondagens nacionais sobre legislativas. A ficha técnica lê‑se do formulário de depósito, igual para todas as empresas. Os resultados da Pitagórica, da Aximage e da Intercampus leem‑se do PDF e só
  entram se somarem 100; os do CESOP e do ICS/ISCTE são imagens e passam‑se à mão para `catalogo/sondagens.json`, que também tem as exclusões e as correções, com o motivo. Uma sondagem por ler
  aparece na página como «ainda sem os resultados». Partidos pela ordem do número de deputados eleitos em 2025, sempre.
- **`/publicidade-do-estado`** (`publicidade_estado.py`): folhas de cálculo mensais da ERC desde 2021 e totais dos relatórios anuais desde 2016. As grafias do mesmo meio e da mesma entidade
  juntam‑se em `catalogo/publicidade-estado.json`. Uma campanha repetida em dois relatórios conta uma vez.
- **`/comunicacao-social`** (`donos_media.py`): listas de registos ativos (de 6 em 6 dias) e Portal da Transparência dos Media (60 entidades por execução, cada uma de 30 em 30 dias). As
  pessoas singulares nunca ficam guardadas com nome: no ficheiro em bruto há só a contagem e a soma das participações.
- **`/partidos-na-televisao`**: `data/temas/partidos-tv.json` é **transcrito à mão** dos relatórios da ERC (um por ano, no outono, e um por eleição), com testes que comparam as somas com os totais
  dos relatórios. Ver `catalogo/atualizacoes-manuais.json`.
- **Logótipos dos canais**: retirados a 27 de dezembro de 2026.
- **Endereço da página** (`web/lib/endereco.ts`): o Safari recusa mais de 100 alterações do endereço em 10 segundos e lança um erro que deita a página abaixo («This page couldn't load»). Arrastar o
  dedo por um gráfico chegava para isso. `guardarEndereco()` muda o endereço no máximo uma vez em cada 0,7 segundos. **Nenhum componente deve chamar `history.replaceState` diretamente** (a única
  exceção é `components/onu/Votacoes.tsx`, que guarda o estado da navegação).
- **`/comunicacao-social`** chama‑se agora «Jornais, rádios e televisões». Os órgãos de cada empresa são uma lista por tipo (`components/media/Orgaos.tsx`), com o logótipo do canal, a frequência da
  rádio ou o desenho de um jornal. A cadeia de propriedade guarda o caminho: tocar na faixa de baixo ou em «Voltar» recua um passo. No telemóvel mostram‑se três níveis de cada vez.
- **`/publicidade-do-estado`**: «Campanhas e a regra dos 25 %» (`components/publicidade/Regional.tsx`) substitui o gráfico de pontos. Uma folha por campanha, em dois lados (menos de 25 % e 25 % ou
  mais) e em faixas. Na página de anúncios, o valor só aparece onde cabe e os outros meios escrevem‑se inteiros, com a conta dos que ficam de fora.
- **`/partidos-na-televisao`**: no telemóvel há um só televisor e os nomes por baixo mudam de canal.
- **`/sondagens`**: tocar num ponto abre um balão com o valor, a empresa e a data. Na tabela do telemóvel, a empresa está por baixo da data.
- **RTP Notícias**: é o nome da RTP3 desde 12 de outubro de 2025. Os relatórios da ERC até esse ano escrevem RTP3; `comNomesDeHoje()` (`web/lib/partidosTv.ts`) e o catálogo da publicidade
  trocam o nome, e a informação ao lado do título explica‑o.
- **Corrigido noutras páginas**: a coluna «Oficial» do simulador de mandatos saía do cartão no Safari (a tabela refaz‑se com `key` quando a coluna aparece) e a etiqueta dos países em `/mundo` alargava a
  página no telemóvel.

## 26 de dezembro de 2026: medalhas olímpicas na página do desporto

- **`/desporto`** passou a chamar-se «Desporto» e abre com as 32 medalhas olímpicas de Portugal numa vitrina (`web/components/desporto/Medalhas.tsx`): arrumadas por ano, por metal ou por
  modalidade, penduradas como pêndulos (`usePendulos.ts`), com a escolhida em grande, frente e verso. A arrumação é calculada em `web/lib/medalhasArrumacao.ts`, com um teste que verifica, em
  todas as larguras, que nenhum disco tapa outro. As gravuras são desenhos do site: não se reproduzem as medalhas originais nem os símbolos olímpicos.
- Dados copiados à mão para `data/temas/medalhas-olimpicas.json`: atletas, provas e marcas até 2016 do documento «Os medalhados olímpicos» do Comité Olímpico de Portugal; 2020 e 2024 das
  notícias do mesmo Comité e dos resultados oficiais do Comité Olímpico Internacional. `pipeline/tests/test_medalhas_olimpicas.py` confirma os totais publicados pelo Comité. Atualiza-se depois
  de cada edição dos Jogos (`catalogo/atualizacoes-manuais.json`).

## 26 de dezembro de 2026: mercado da eletricidade, alertas alimentares, mortalidade, empresas e meios de pagamento

- **`/eletricidade`**: preço do mercado grossista em cada quarto de hora, produção e consumo do último dia completo, mapa das horas desde 2024 e média mensal desde 2010
  (`pipeline/pipeline/precos_eletricidade.py`, API pública do Data Hub da REN, em cada execução do trabalho Dados). Antes de 1 de outubro de 2025 o dia de mercado começava à
  meia‑noite de Espanha e a API devolve cada hora repetida: `instantes()` converte tudo para a hora de Portugal. Um teste confirma que a média das horas de um mês dá a média
  mensal que a REN publica.
- **`/alertas-alimentares`**: notificações do RASFF distribuídas em Portugal, de origem portuguesa ou comunicadas por Portugal, desde 2020
  (`pipeline/pipeline/alertas_alimentares.py`). O perigo não vem na lista: obtém‑se com um pedido por categoria. Relêem‑se sempre os últimos 120 dias, porque uma notificação pode
  ganhar países de distribuição mais tarde. Os contactos das autoridades não se leem. As categorias em português estão em `web/lib/alertasTipos.ts`, e um teste avisa quando a fonte
  cria uma nova.
- **`/causas-de-morte`** passa a chamar‑se Mortalidade e junta os óbitos de cada dia desde 2014 e os índices FRIESA e ÍCARO (`pipeline/pipeline/obitos.py`, Portal da Transparência
  do SNS). A data é a do certificado, por isso os desenhos usam a média de sete dias. Os limiares do efeito do frio são os do relatório do INSA da época de 2021/22.
- **`/empresas`**: constituídas, dissolvidas e insolventes, por mês, concelho e atividade (INE), e sobrevivência ao fim de três anos (Eurostat, `bd_size`)
  (`pipeline/pipeline/empresas.py`). O INE não responde ao quadro inteiro: lê‑se mês a mês, e em cada recolha só os meses em falta e os últimos quatro.
- **`/meios-de-pagamento`**: compras, levantamentos, transferências e débitos diretos de cada mês desde 2000 (`pipeline/pipeline/pagamentos.py`, BPstat). A partir do fim de 2024 as
  transferências em caixas automáticas e por MB WAY passaram a contar como imediatas (carta‑circular CC/2024/00000051 do Banco de Portugal).

- **Leis com letra** (`/presidente`): o ficheiro da Assembleia traz a letra num campo à parte (`Numero` 19 e `Numero2` B). Sem ela, sete leis diferentes apareciam todas como
  «Lei n.º 19/2026». `parlamento_extra.py` passa a escrever «Lei n.º 19‑B/2026».
- **Idade da reforma**: 67 anos em 2028 e fator de sustentabilidade de 0,8196 nas pensões de 2027 (Portaria n.º 583/2026/1, de 23 de dezembro), em `web/lib/trabalhoCalc.ts`.
- **O que se atualiza à mão** está em `catalogo/atualizacoes-manuais.json`, com a data em que é preciso rever cada coisa. O Resumo das falhas lê esta lista todos os dias e abre uma
  issue a partir dessa data. Quem atualizar um ficheiro muda também a data da linha.

### Todos os textos revistos

Os textos do site foram lidos e reescritos, página a página. As regras, para o que se escrever a partir daqui:

- Títulos em nome: «Mortalidade», «Empresas por atividade», «Origem dos filmes». Sem perguntas retóricas (exceto no Teste de conhecimentos), sem frases feitas e sem jogos de palavras.
- Nada de linguagem falada: «escolha» ou «toque» em vez de «carregue»; «percentagem» em vez de «a parte de»; «em comparação com» em vez de «contra»; «não estão incluídos» em vez de
  «ficam de fora»; «por ano» em vez de «ano a ano»; «ultrapassar» em vez de «passar».
- Cada frase diz o quê, quanto, quando e de quem: o sujeito, a unidade, o período e a população. Uma ideia por frase.
- Dentro das frases, os euros vão por extenso («4,34 mil milhões de euros»: `porExtenso` em `lib/euros.ts`); nos gráficos e nas tabelas ficam curtos («4,34 mil M€»).
- Os períodos levam artigo e preposição («no 4.º trimestre de 2025», «do 1.º trimestre de 2000 ao 3.º trimestre de 2026»): `emPeriodo` e `dePeriodoA` em `lib/periodos.ts`.
- Os endereços das páginas não mudaram, mesmo quando o título mudou.

A procura passou a encontrar todas as páginas do menu (`TERMOS_MENU` em `lib/procura.ts` junta os sinónimos) e ignora as palavras de ligação.

### Verificação de todas as páginas

- Todas as páginas vistas a 320, 390, 768 e 1366 píxeis, e um detetor de texto cortado ou sobreposto em mais larguras. Os gráficos com larguras fixas de telemóvel e de computador
  passam a ter também uma disposição para tablet (internamentos, blocos do PRR, incêndios, câmaras por partido).
- **Previsões a partir de hoje** (`web/lib/useDesdeHoje.ts`): depois da meia‑noite e antes da primeira recolha, o primeiro dia da previsão era o de ontem com o nome «Hoje». O dia passa a
  ser o de Lisboa no momento da visita.
- **Linhas truncadas**: `pathLength="1"` com `stroke-dasharray: 1` e `vector-effect: non-scaling-stroke` corta a linha quando o SVG é ampliado, porque o tracejado se mede em píxeis do
  ecrã. As miniaturas deixam de usar essa animação.
- **Mapa das albufeiras**: retirado da Venda Nova um segundo contorno, que era de outra albufeira.
- **Cabeçalho entre 1500 e 1600 píxeis**: o botão do café aparecia com o nome antes de haver lugar e empurrava o do tema para fora do ecrã. O nome só aparece a partir de 1640.
- **Cenas 3D** (`web/lib/cena3d.ts`): as colunas e o relevo passam a dar os seus pontos (`extremos`), para as legendas caberem em qualquer ângulo.
- **Imagens de partilha**: uma linha de uma lista ou de uma tabela nunca se parte por duas colunas (`linhasInteiras` em `web/lib/imagemSeccao.ts`).
- **Titulares de cargos**: a mudança do presidente do Banco Central Europeu, a 8 de fevereiro de 2027, está em `web/lib/edificios.ts` com a data.
- Todas as páginas vistas também em WebKit (o motor do iPhone), a 390 píxeis, e o site compilado como se fosse 2 de janeiro de 2027: cargos, presidência da União, calendário e dia de hoje
  mudam sozinhos. O simulador do IRS abre no ano que se declara a seguir.
- Unidades do INE por extenso («kWh por consumidor», «horas», «anos») e milhares lidos como números normais («30 655 €», «5,39 milhões»).
- 16 indicadores em que os metadados do INE têm a escala ou a unidade trocada (milhares de euros indicados como euros, por exemplo) corrigidos em `web/lib/ine-correcoes.json`, com o motivo na
  ficha técnica. A auditoria das segundas e quintas avisa se aparecer outro (`escalas_ine`).
- Alertas alimentares: o motivo de cada notificação em português, lido da descrição original (`web/lib/alertasMotivos.ts`).
- A página inicial falhava em quase metade das aberturas no WebKit de testes: a causa era o desfoque animado (`filter: blur()`) na entrada do título. Retirado de todas as animações, com um teste
  que o impede de voltar; depois, 226 páginas e 30 aberturas da página inicial sem falhas.
- Recolha automática mais resistente: um servidor a que não se consegue ligar deixa de ser consultado nessa execução (antes, o INE inacessível gastava meia hora), cada recolha tem o seu limite de
  tempo e, quando faltam séries do INE, a chamada da hora seguinte repete a recolha noutra máquina, sem esperar pelas 11h, 14h ou 19h.

## 27 de dezembro de 2026: empresas do Estado, rendimentos e IRS, greves, casamentos, bombeiros, hábitos de saúde, cultura e o mês em números

- **`/empresas-do-estado`** e uma ficha por empresa (`/empresas-do-estado/[id]`, 93): `pipeline/pipeline/empresas_estado.py` lê as fichas e os quadros do relatório anual do
  Conselho das Finanças Públicas (descobre os relatórios novos na lista de publicações) e a carteira de participações da Entidade do Tesouro e Finanças. O nome, o setor, o NIF e a
  função de cada empresa estão em `catalogo/empresas-estado.json`, que tem também os valores **errados na fonte** (`anular`): em 2024, a ficha do IPO de Coimbra repete a dos Museus e
  Monumentos, a da ULS de Lisboa Ocidental repete a de Barcelos/Esposende e a da EDM tem o balanço da ENSE. Cópias novas são detetadas sozinhas e não se publicam. Os totais por
  setor do último ano (`intercalar`) vêm do relatório intercalar em PDF, **à mão**, em dezembro (`catalogo/atualizacoes-manuais.json`).
- **`/greves`**: `greves.py` lê os PDF da DGERT. O valor do mês é a diferença entre dois acumulados. O gráfico por atividade do relatório anual de 2023 repete o de 2022: usam‑se os
  trimestrais. Em 2020, três despachos decidiram 28 processos: contam‑se como processos. O servidor não envia o certificado intermédio: está em `pipeline/pipeline/certificados/`.
- **`/rendimentos-e-irs`**, **`/casamentos-e-divorcios`**, **`/bombeiros`**, **`/cultura`** e **`/habitos-de-saude`**: INE, um módulo cada (`rendimentos.py`, `casamentos.py`,
  `bombeiros.py`, `cultura.py`, `habitos_saude.py`), com `ine_dados.quadro()`. Atualizam‑se quando o catálogo do INE indica uma data mais recente. A percentagem de casamentos católicos por
  concelho é a dos casais que ficaram a viver nele; a do país, no gráfico das alianças, é a de todos os casamentos. No Inquérito Nacional de Saúde não se usa o indicador das seis ou mais bebidas: entre 2019 e 2025 muda
  de uma forma que não parece comparável.
- **`/mes-em-numeros`**: a lista de dezoito indicadores está em `web/lib/mes.ts` e **é sempre a mesma**, para não haver escolha de temas. Lê as séries do site; abre no último mês em que pelo menos 90 %
  já têm valor. A imagem de partilha é feita com esse mês.
- Peças comuns novas: `components/CabecaTema.tsx` (o cimo de uma página de tema) e `components/graficos/MapaPainel.tsx` (mapa por concelho com medida, ano, lugar entre os concelhos e pontas da
  lista), com `components/graficos/painel.css` (`pgn-` e `mpp-`).
- **`/beneficios-fiscais`**: passa a ler do Portal das Finanças os anos que ainda não estão em dados.gov.pt (2025).

### A recolha automática posta à prova (27 de dezembro)

- Cada módulo novo correu no GitHub Actions, com as versões fixas de `requirements.lock`. Duas falhas que não se viam no computador: o certificado intermédio da DGERT ficava fora do repositório (o
  `.gitignore` exclui `*.pem`; passou a `sectigo-ov-r36.crt`) e o `pdfplumber` estava em `requirements.txt` mas não nos ficheiros `.lock` (greves, sondagens e publicidade do Estado).
  `pipeline/tests/test_instalacao.py` confirma agora as duas coisas. **Depois de mudar `requirements.txt`, regenerar os três `.lock`** com o comando escrito na primeira linha de cada um.
- **ONU**: o `un.org` e a biblioteca da ONU recusam parte dos pedidos do GitHub (erro 403, conforme a máquina). A recusa já não trava os dados do Conselho de Segurança: ficam as quotas e a edição dos votos
  da Assembleia Geral já lidas, e volta‑se a tentar em cada execução.

### Logótipos das empresas do Estado e lista mais explícita (27 de dezembro)

- **Logótipos** em `web/public/empresas-estado/` (PNG com fundo transparente, um para cada tema), feitos por `web/scripts/preparar-logotipos-empresas.py` a partir de `catalogo/logotipos-empresas.json`, que tem o
  endereço de cada ficheiro e o que se lhe faz. Vêm do sítio de cada empresa; os das 39 unidades locais de saúde, da Direção Executiva do SNS; os do Metro Mondego, da SPMS e da Construção Pública, da Wikimedia; o
  do IPO de Lisboa, da pagela dos CTT do centenário. O do IPO de Coimbra, de uma imagem da página do instituto. O símbolo comum às ULS (`uls`) serve para a linha «Hospitais e unidades locais de saúde». Quando a empresa só
  publica uma versão, as letras pretas passam a brancas no tema escuro, ou o contrário. Componente `LogoEmpresa.tsx`; o cartão de partilha de cada empresa leva o logótipo à direita do título (`logotipo`).
- **Lista**: no telemóvel cada valor tem o nome por cima («Lucro em 2024», «Prejuízo em 2024»). A página diz que são 146 empresas, como no relatório do CFP: 93 com ficha e 53 que pertencem a uma delas. A
  pesquisa também encontra estas («EPAL» mostra a Águas de Portugal) e um botão mostra‑as todas.

## 25 de dezembro de 2026: conta da luz, creches e lares, jogo online e a alta representante da União

- **`/simuladores/conta-da-luz`**: a fatura linha a linha e todas as ofertas de eletricidade para casa, com o consumo de cada um. `pipeline/pipeline/luz.py` lê todos os dias
  o ficheiro de ofertas do simulador da ERSE (o endereço vem de `config/Settings.json`) e os quadros de tarifas; o quadro em vigor é aquele cujos preços regulados são os do
  simulador, e o de dezembro com outros preços é o do ano seguinte (`seguinte`). A conta está em `web/lib/luzCalc.ts` e segue o manual do simulador; `web/testes/luz.test.mjs`
  compara‑a com 378 resultados do próprio simulador (`luz-erse.json`), com 3,5 cêntimos de tolerância. As horas de vazio, cheias e ponta estão em `web/lib/luzHoras.ts`
  (Diretivas da ERSE 1/2026 e 3/2026). Só o continente: os Açores e a Madeira só têm a tarifa regulada e o simulador não os traz.
- **`/creches-e-lares`**: lugares, utentes e taxas por concelho desde 2010 (`pipeline/pipeline/carta_social.py`, do painel público da Carta Social, de 15 em 15 dias). A recolha
  confirma que os concelhos somam o total do continente. **A taxa de cobertura dos lares por concelho de 2023 está errada na fonte** (a população que lhe serve de base é quase o
  dobro da certa): `taxas_erradas()` tira as taxas que não batem certo e anota‑as em `sem_taxa`. Só o continente.
- **`/jogo-online`**: `data/temas/jogo-online.json` é **escrito à mão**, dos relatórios trimestrais do SRIJ: o site do regulador não responde a pedidos automáticos. Para juntar um
  trimestre: acrescentar um valor a cada série e o endereço do relatório; `pipeline/tests/test_jogo_online.py` confere os valores com as variações escritas nos relatórios.
  No cimo, a mesa de jogo (`components/jogo/Mesa.tsx`, num canvas; as contas das fichas em `lib/fichas.ts`): cem fichas de um euro mostram quem perde e quem ganha. Só no
  total se separa o que fica nas casas de jogo do imposto do Estado; por tipo de jogo, os dois aparecem juntos.
  Vai até ao 2.º trimestre de 2026; o do 3.º já saiu e falta juntá‑lo. Sem ligações a casas de jogo; com a Linha 1414 do ICAD e a autoexclusão.
- **`/europa`**: «Quem está à frente» passa a ter Kaja Kallas, alta representante para os Negócios Estrangeiros e a Política de Segurança e uma das vice‑presidentes da Comissão.

## 25 de dezembro de 2026: mapas dos países de língua portuguesa, votações dentro da ONU e «Como se lê» em todos os gráficos

- **Regra nova: cada gráfico diz como se lê.** O texto vai no «i» ao lado do título, antes das notas sobre os dados: `<TituloSeccao ler={…}>` quando não há
  notas, ou `<Ler>…</Ler>` no começo do `<Info>` quando há (`components/Info.tsx`); um
  gráfico sem título próprio leva um `<ComoLer>` ao lado da legenda. Escreve‑se para quem nunca viu um gráfico daqueles: o que é cada
  desenho, o que quer dizer ser maior, mais alto, mais escuro ou estar mais à direita e, se fizer falta, um engano fácil de cometer. Nos infográficos os textos
  estão em `components/infograficos/ler.ts`, pelo id. `pipeline/tests/test_como_se_le.py` falha se um título de secção com gráfico não tiver a explicação. **Um só «i» por título**: com notas, a
  explicação vai no `<Ler>` dentro do mesmo `<Info>` (o mesmo teste confirma).
- **`/lingua-portuguesa`**: secção «O mapa de…» (`components/lusofonia/Mapa.tsx`) com o relevo, os rios, as cidades e a escala de cada país, um globo com a
  distância a Lisboa e a hora local, e o país à mesma escala de Portugal, que se arrasta para comparar. `arrumar()` escolhe o lado de cada nome para nenhum tapar
  outro. Os mapas fazem‑se uma vez com
  `web/scripts/preparar-mapas-lusofonos.py` (limites administrativos da GISCO à escala 1:1 milhão, relevo Copernicus GLO‑90, rios, lagos e cidades da Natural
  Earth, projeção de áreas iguais) e ficam em `web/public/mapas/lusofonia` e `data/temas/lusofonia_mapas.json`.
- **ONU numa só página**: `/onu/votacoes` passou a secção de `/onu` (`#votacoes`, com `?q=` e `?voto=`), e o endereço antigo redireciona (`web/vercel.json`).
  A lista só se descarrega quando a secção se aproxima. O círculo de raios abre a lista no ano escolhido (evento `onu:ano`).
- **`/emprego-publico`**: «Quem entra e quem sai» com a legenda por cima das figuras e a explicação no «i».
- **Ligações a secções** (`components/AncoraFirme.tsx`): no telemóvel, quem abria uma ligação partilhada (`/onu#votacoes`, `/pisa#ps-pauta`) parava umas
  secções acima, porque os gráficos de cima ainda estavam a ganhar altura. Agora a secção fica no lugar até a pessoa mexer na página.
- **Um ícone por página**: Método de Hondt, Presidente da República, Presidenciais, Autárquicas e as comparações de territórios repetiam ou imitavam o desenho
  de outra página.

## 25 de dezembro de 2026: cinco páginas novas

- **`/emprego-publico`** (prefixo `ep-`, `components/empregopublico`): uma praça com uma figura por cada mil postos de trabalho (canvas, `Praca.tsx`), que se
  rearruma por profissão, sexo ou empregador e anda no tempo desde 2011; as profissões numa régua (salário, suplementos, mulheres, mudança) com um crachá;
  entradas e saídas por ano; e uma fila para cada área. Dados em `pipeline/pipeline/emprego_publico.py`: lê o Excel trimestral da DGAEP, cujo endereço muda a
  cada edição e está na página da síntese. As áreas do Governo leem‑se com o nome que tiverem; as carreiras procuram‑se pelo começo do nome e, se uma faltar, a
  recolha falha em vez de calar.
- **`/comercio-com-o-mundo`** (prefixo `vc-`, `components/comerciomundo`): uma caixa de cartão com um código de barras em que cada barra é um produto, um talão, um
  globo com os países, uma balança desde 1988 e o que cada concelho mais exporta. Dados em `comercio_mundo.py`: Eurostat Comext (ds‑045409) e, por concelho, INE
  0012347 e 0012346 (na sede da empresa). Os capítulos da nomenclatura combinada estão em 64 famílias (`FAMILIAS`); a soma dá sempre o total e o que falta vai
  para «Outros bens». Difere de `/do-campo-a-mesa`, que só trata da comida; uma liga à outra.
- **`/lingua-portuguesa`** (prefixo `lu-`, `components/lusofonia`): calçada «mar largo» em canvas, pedra a pedra, com os nove países a boiar; o escolhido muda a
  bandeira, o hino, o que o liga a Portugal (residentes, comércio, voos, votos na ONU) e as filas de pedras do Banco Mundial desde 1990. Recolha própria só
  para os residentes (`lusofonia.py`, Eurostat migr_pop1ctz); o resto vem do que já se recolhia. Hinos da Banda da Marinha dos Estados Unidos, em `/hinos`. O
  ano da ONU que ainda não acabou fica de fora. A capital da Guiné Equatorial é Ciudad de la Paz desde janeiro de 2026.
- **`/pisa`** (prefixo `ps-`, `components/pisa`): um caderno quadriculado (no modo escuro, um quadro de ardósia) com traços à mão. Os dados são os do PISA 2025,
  lidos uma vez com `python -m pipeline.pisa` dos três Excel da OCDE em stat.link; a próxima edição é a de 2029.
- **`/voos`** (prefixo `vo-`, `components/voos`): painel de palhetas com as rotas de cada aeroporto, o globo, um cartão de embarque para cada país, as luzes da pista
  (um ponto por mês desde 2004) e as ligações que mais ganharam e perderam desde 2019. Dados em `voos.py`: avia_par_pt, completado com a tabela irmã de cada
  país europeu, porque cada lado só publica as rotas de maior movimento (em 2024 faltavam 44); por isso não se diz que uma rota abriu ou fechou. Os aeroportos
  estão em `data/aeroportos.json` (OurAirports); se aparecer um código novo, a recolha falha e diz qual é.
- Nos gráficos de linhas (`LinhaAnos`), os números do eixo deixam de ficar por cima das linhas: vão para baixo da grelha ou saem. As imagens de partilha das
  secções com fundo de cor já não levam o vazio dos botões e do título (`lib/imagemSeccao.ts`).
- **Globo** (`components/globo`): canvas com arcos que crescem e encomendas a andar, com inércia; serve a outras páginas pela pele e pelos arcos.
- `lib/useVisto.ts` diz quando um gráfico entra no ecrã.

## 25 de dezembro de 2026: ONU e NATO refeitas, todas as votações da ONU e os hinos dos 27

- **`/onu`** (prefixo `ou-`): tudo em círculos, azul e branco. Abre com o mundo visto do Polo Norte (`MundoPolar.tsx`, folha `polar.css`), pintado com a
  parte das votações em que cada país votou como Portugal na Assembleia Geral, ano a ano. Seguem‑se a bandeira, o anel dos secretários‑gerais, os votos de
  Portugal num círculo de raios, a mesa do Conselho de Segurança com os vetos, os capacetes azuis (um por cada dez pessoas), quem paga a ONU (193 países, em
  círculos arrumados por `lib/bolhas.ts`) e a maquete da sede.
- **`/onu/votacoes`** (prefixo `ov-`): todas as votações da Assembleia Geral (5730) e do Conselho de Segurança (2829 resoluções e 309 projetos que não
  passaram), com procura (`lib/procuraOnu.ts`), filtros e o voto de cada país no mapa. A lista e os votos país a país saem em `/dados/onu/*`.
- **Dados** (`pipeline/pipeline/votos_onu.py`): os votos da Assembleia Geral vêm do ficheiro que a Biblioteca Dag Hammarskjöld publica cerca de três vezes por
  ano (só se descarrega quando há edição nova: são centenas de megabytes); os do Conselho, do Peace and Security Data Hub, todos os dias. O que aqui estava
  escrito, que a biblioteca não permitia a leitura automática, estava errado.
- **Títulos em português** (`titulos_onu.py` e `data/organizacoes/titulos-onu.json`): são traduções curtas do Lusómetro. As novas fazem‑se por regras; quando
  nenhuma serve, fica o título oficial em inglês, que aparece sempre em cada votação.
- **`/nato`** (prefixo `nt-`): uma só noite azul‑escura, em linhas direitas. Abre com 32 mastros onde as bandeiras sobem no ano da adesão; os secretários‑gerais
  estão numa linha do tempo; o gráfico da despesa em defesa tem uma linha por país desde 1971 (`data/organizacoes/nato-antes.json`, transcrito dos comunicados
  anuais: em cada ano, o valor do comunicado mais recente) e escolhem‑se até quatro países para comparar com Portugal; os mastros da despesa também vão a 1971.
- **Fotografias**: só de quem está no cargo, por decisão do autor. A de António Guterres já cá estava (CC BY 2.0); a de Mark Rutte é da NATO, com crédito
  à vista. As da ONU não se usam: pedem autorização escrita. Os anteriores aparecem com a bandeira do país.
- **Hinos** (`/europa`, `components/uniao/Hinos.tsx`, prefixo `hin-`): o português é a gravação da Presidência da República; os outros e o da União são da
  Banda da Marinha dos Estados Unidos, em domínio público (Internet Archive). A onda e o vento na bandeira vêm do volume da própria gravação
  (`lib/hinosDados.ts`). As gravações do Conselho da Europa têm direitos de autor e por isso só se dá a ligação.
- O cabeçalho passava da largura do ecrã entre 560 e 640 px: os botões ficam só com o ícone até 640 px.

## 25 de dezembro de 2026: Portugal na ONU

- **`/onu`** (`app/onu/`, `components/onu/`, prefixo `ou-`, e o que é comum em `components/organizacoes/`): a bandeira e o essencial, os
  secretários-gerais, a mesa do Conselho de Segurança em 2027 (roda um lugar por mês, com quem preside ao centro), as 294 votações de
  Portugal uma a uma, os vetos desde 1946, os capacetes azuis portugueses mês a mês desde 1992, a quota e a maquete da sede.
- **Tudo o que são números vem sozinho** de `data/organizacoes/onu.json`: as votações do mandato de 2027 e 2028 aparecem à medida que a ONU as
  publica. Os assuntos vêm em inglês e traduzem-se em `ASSUNTOS` (`lib/onu.ts`); um assunto novo aparece em inglês até lá se juntar.
- **Muda por data**: até 31 de dezembro de 2026 dirige António Guterres; a 1 de janeiro de 2027 passa a Catherine Pollard, interina até 28 de
  fevereiro. Quando for nomeado o sucessor, é preciso juntá-lo em `secretariosOnu` (a issue das falhas avisa a 22 de fevereiro).
- **Limites dos dados**: das propostas que caíram, a ONU só publica em aberto todos os votos das posteriores a 1992.
- O emblema da ONU é de uso reservado: a bandeira só identifica a organização na página e não entra nas imagens do Lusómetro com quatro números.
- O pipeline lê os Excel com `folhas.Livro`, e não com `openpyxl`, que não faz parte das dependências do projeto.

## 25 de dezembro de 2026: Portugal na NATO

- **`/nato`** (`app/nato/`, `components/nato/`, prefixo `nt-`; o que é comum à página da ONU está em `components/organizacoes/`, prefixo
  `org-`): a bandeira ao vento (`Pano.tsx`, WebGL), o essencial, os catorze secretários-gerais numa fita que se percorre, o mapa das adesões
  (projeção centrada no Atlântico, desenhada na compilação em `lib/natoDados.ts`), a despesa em defesa de 1971 até hoje, os 31 aliados em
  mastros, em que se gasta o dinheiro, a NATO em Portugal e a maquete da sede.
- **Despesa de 1971 a 2013**: transcrita dos comunicados anuais (`DEFESA_ANTES`, em `lib/nato.ts`). Em cada ano fica o valor do comunicado
  mais recente que o traz. A definição mudou em 2004 (aplicada desde 2002): diz-se no «i». A média de 1970 a 1974 (6,9 %) é da própria NATO.
- **Desde 2014** vem do Excel anual (`data/organizacoes/nato.json`), sozinho: quando sair a edição seguinte, a página muda.
- **Maquetes**: `MaqueteDe` aceita qualquer sede (`lib/organizacoesTipos.ts`); `Maquete` continua a servir a página dos edifícios da União.
- Os rostos dos secretários-gerais não aparecem: mostra-se a bandeira do país de cada um.

## 25 de dezembro de 2026: a União Europeia num relance, e os dados da NATO e da ONU

- **`/europa`, bloco «A União Europeia»** (`components/uniao/Uniao.tsx`, `app/europa/uniao.css`, prefixo `uni-`): o fundo é a própria
  bandeira (azul #039, doze estrelas #fc0). O botão ao centro toca o Hino à Alegria com Web Audio (`lib/hinoUE.ts`: 62 notas do tema de
  Beethoven, no domínio público; não é a gravação oficial) e cada nota acende uma estrela. Só há som quando se carrega; para quando a
  página fica escondida. Ao lado: bandeira, hino, lema, Dia da Europa, moeda (o número de países do euro vem de `paises.json`) e quem preside.
  Os três presidentes vêm de `lib/edificios.ts`; a presidência rotativa muda sozinha por data (`lib/presidenciaUE.ts`, Decisão (UE)
  2016/1316, até ao fim de 2030). O título vem antes da bandeira no código (com `order` no CSS): a imagem de partilha deixa de fora o que
  está antes do título.
- **`python -m pipeline organizacoes`** (todos os dias, em `dados.yml`): `data/organizacoes/nato.json` (Excel anual da NATO) e
  `data/organizacoes/onu.json` (dados abertos de `api.psdata.un.org`, escala das quotas e quadro de honra). Servem as páginas da NATO e da ONU.
- **Maquetes das sedes** da NATO (Bruxelas) e da ONU (Nova Iorque): `web/scripts/preparar-maquetes-mundo.py`. O telhado da NATO é desenhado,
  porque a fotografia aérea oficial está desfocada por segurança.
- **Cargos por confirmar**: `resumo-falhas.yml` abre a issue quando se aproxima o fim de um mandato escrito à mão (Parlamento Europeu em
  janeiro de 2027, ONU em fevereiro de 2027, Conselho Europeu em maio de 2027, NATO em setembro de 2028).

## 25 de dezembro de 2026: todas as votações do Parlamento Europeu e a procura no texto das propostas

- A lista de `/parlamento-europeu` só tinha as votações de textos inteiros: faltavam as propostas de rejeição, as aberturas de
  negociações e as urgências (o «chat control» e o euro digital, por exemplo), sem o dizer. Agora estão lá as 7092: cada entrada é um
  texto no dia em que foi a votos, ou um passo dele, e abre-se para ver todas as votações que teve, com os votos de cada partido.
- Na recolha, cada votação guarda o passo (`passo`): T texto inteiro, M negociações, R rejeição, U urgência, D adiamento e P o último
  ponto votado nos dias em que nenhum dos outros teve registo. As contas da página não mudaram: continuam a usar só as de texto inteiro
  onde já as usavam. As sessões voltam a ler-se durante trinta dias, porque as traduções chegam tarde.
- **Procura** no título e no texto oficial de cada proposta, em português. A recolha diária guarda o texto de cada proposta que vai a
  votos (`pipeline/pipeline/propostas_europeias.py`, `data/parlamento/propostas/`): o relatório ou a proposta de resolução e, nos textos
  de urgência sem relatório, o texto aprovado. Ficam de fora a capa, os pareceres das outras comissões, as listas de quem foi ouvido e a
  votação na comissão. Um texto que ainda não tenha versão portuguesa volta a pedir-se durante noventa dias.
- O índice monta-se em cada compilação (`web/scripts/indice-propostas.mjs`), repartido por cerca de 1200 ficheiros pequenos: quem procura
  só descarrega os das palavras que escreveu. Em desenvolvimento, correr `node scripts/indice-propostas.mjs public`.
- **Sem assuntos escolhidos**: não há sugestões nem notas sobre temas. A ordem é a mesma para tudo: primeiro as palavras no título, do mais
  recente para o mais antigo; depois os textos que mais vezes as escrevem. `web/lib/nomesCorrentes.ts` só traduz siglas e nomes correntes
  para o nome que está nos textos (por exemplo «chat control», Regulamento (UE) 2021/1232); a página diz quando o fez.
- A pesquisa geral do site acaba sempre com a mesma procura feita nas votações (`/parlamento-europeu?votacoes=…`).
- **Conferência**: as 7092 votações foram comparadas uma a uma com as atas oficiais em XML de todas as sessões com votações (votos a
  favor, contra e abstenções e o voto de cada português) e o resultado de cada uma com as atas dos resultados. Estão todas iguais.

## 25 de dezembro de 2026: os edifícios da União Europeia

- Página nova, `/edificios-da-uniao`, em Europa e mundo: os sete edifícios em maquetes que rodam com o dedo, com o que se faz em cada um,
  quem preside, a altura, a abertura e o que muda em Portugal; os sete à mesma escala, que servem de escolha; o caminho de uma lei; o mapa
  das quatro cidades com os dias de votações em Estrasburgo e em Bruxelas; e a taxa do BCE ao lado do custo do crédito à habitação.
- **Maquetes**: `web/scripts/preparar-maquetes.py` (corre-se à mão) lê os modelos oficiais em 3D e as fotografias aéreas e escreve
  `web/public/maquetes` e `web/lib/maquetes.json`. Louise Weiss, Tribunal e BEI têm fachadas fotografadas no próprio modelo; nas de
  Berlaymont, Europa, Spaak e BCE só o telhado é fotografia. `web/lib/maquete.ts` desenha-as em WebGL 2, sem bibliotecas; sem WebGL 2
  fica o recorte (`<edifício>-recorte.webp`).
- **Quem preside** está escrito à mão em `web/lib/edificios.ts`: rever quando mudar (Parlamento Europeu em janeiro de 2027, Conselho
  Europeu em maio de 2027, BCE no fim de outubro de 2027). As alturas sem valor oficial são as do modelo, e a página diz quais.
- `filter` do CSS numa peça que também anda (transform animado) deita abaixo o motor do Safari usado nos testes: usar opacidade ou
  desenhar a sombra no próprio SVG.
- Eurodeputados: cada página liga para a lista oficial dos assistentes. As fotografias oficiais, enviadas
  pelo autor, estão em `data/parlamento/fotos/pe-<número>.webp` (264 px, em quadrado); quem entrar de novo aparece com as iniciais até
  haver a sua.

## 25 de dezembro de 2026: o Parlamento Europeu

- Página nova, `/parlamento-europeu`, em Política: a sala com os 21 lugares portugueses acesos, todas as votações de textos inteiros
  com o voto de cada um, a coincidência entre partidos no Parlamento Europeu e na Assembleia da República, os assuntos em que dois
  partidos mais se separam, as votações que teriam outro resultado sem os portugueses, as propostas de cada grupo e quem as apoia e os
  relatórios com relator português. Cada eurodeputado tem a sua página (`/parlamento-europeu/<nome>`). Cartão novo na página inicial.
- `pipeline/pipeline/parlamento_europeu.py` (`python -m pipeline parlamento-europeu`): lê os dados abertos do Parlamento Europeu, sem
  chave. Só pede as sessões novas e as dos últimos doze dias; as perguntas e os relatórios já lidos não se voltam a pedir. O ficheiro
  `europeu-votos.json` é a memória da recolha: apagá-lo obriga a ler tudo de novo (cerca de vinte minutos).
- Regras das contas: a posição de um partido é a da maioria dos seus que votaram; as votações em que todos os partidos portugueses
  votaram igual ficam fora da comparação entre partidos, como na página da Assembleia; a comparação entre os dois parlamentos usa o
  mesmo período. Nas votações decisivas, a maioria absoluta (361) só se aplica quando explica o resultado publicado.
- Conferência: 273 votações de seis dias sorteados, comparadas com as atas oficiais em XML (contagens e voto de cada português), todas
  iguais.

## Os partidos com o seu símbolo na página inicial (25 de dezembro de 2026)

- **Cartão do Parlamento** (`components/inicio/Hemiciclo.tsx`): as barras deram lugar ao símbolo de cada partido, com a sigla
  e o número de deputados. Ao tocar num partido, ou num lugar, acendem-se os lugares dele e o centro diz quantos são. O
  deputado não inscrito fica com a bola da sua cor.
- **Símbolos do PCP, do BE e do JPP** (`pipeline/simbolos.py`): no registo do Tribunal Constitucional têm 40 píxeis de altura
  e viam-se desfocados; passaram a vir dos sítios oficiais dos partidos, só com a marca, em 96 píxeis.
- **Imagens de partilha dos cartões da página inicial**: levavam por baixo do título a frase da abertura («Os preços
  subiram…») e, como fonte, a da página (Eurostat e INE). Cada cartão diz agora a sua fonte (IPMA, Agência Portuguesa do
  Ambiente, Assembleia da República, as dos indicadores) e não leva os botões.
- **Imagens de partilha em todo o site** (`lib/imagemSeccao.ts`): o lugar do título e dos botões, que ficam de fora, deixou de
  aparecer em branco. O que tem `data-inteiro` não se parte por duas colunas (a lista dos partidos, ao lado do hemiciclo).

## Cores do BE, do PCP, do JPP e do PAN (25 de dezembro de 2026)

- O BE passou de cor de vinho a vermelho-vivo (o do seu logótipo, um pouco mais quente, para não se confundir com o rosa do
  PS) e o PCP ao vermelho-escuro do logótipo, para os dois se distinguirem. O JPP ficou com o verde do logótipo; era quase o
  do PAN, que passou ao azul-petróleo do tronco da sua árvore. Estavam em três sítios com valores diferentes
  (`lib/partidos.ts`, `eleicoes.css`, `parlamento.css`); `test_simbolos.py` confirma que são iguais.

## Globo, bandeiras e o ano dos nomes (24 de dezembro de 2026)

- **Globo da história** (`components/historia/Mundo.tsx`): ao rodar para a Ásia, o disco escurecia e ficava cortado por linhas retas. As terras eram recortadas à mão na borda: a parte de trás ligava-se por retas e, quando o ponto oposto ao olhar caía dentro das Américas, o enchimento invertia-se. O recorte passou para a projeção do `d3-geo`, a mesma do globo de `/mundo`; os contornos são postos no sentido que a esfera pede (`emEsfera`).
- **Bandeiras** (`scripts/desenhar-bandeiras.py`): a coroa assenta no escudo (antes ficava no ar) e foi redesenhada, com arcos, pérolas e florões; a orla vermelha tem a mesma largura em toda a volta e os castelos cabem nela, os de baixo deitados com a curva; as pontas da cruz de Avis nascem na borda de dentro da orla e já não pisam o branco; a esfera armilar foi refeita.
- **Nomes** (`/nomes`): cada número diz de que ano é. «Os mais escolhidos» abre no ano mais recente e tem régua de anos (dez nomes de 2024 em diante, vinte de 2018 a 2023, a lista completa em 2017). A pulseira mostra o ano mais recente em que se conhece a contagem do nome e, ao lado, a de 2017. O portal de dados da Justiça (`dados.justica.gov.pt`) respondia a 24 de dezembro com um certificado que não é de confiança (autoassinado) e, por isso, não se lê: não se desliga a verificação. Os números de 2024 em diante vêm do que o IRN divulgou à imprensa.
- **Notas e moedas que se viram**: num motor em que o `backface-visibility` não funciona via-se o verso em espelho. A face escondida passou a ter opacidade zero.
- **Página inicial**: no telemóvel e no tablet, o cartão «O tempo de hoje» ficava a pouco mais de metade da largura, com os números de fora. A regra das sete colunas do computador tinha mais força do que a do telemóvel.
- **Imagens em círculos**: em `/contas-do-estado` e nos infográficos, as bandeiras redondas estavam em linha, descaídas ou maiores do que o círculo; no atlas, o ícone de trocar os eixos estava descentrado. Uma imagem dentro de um círculo tem de estar em bloco e encher a caixa. No histograma, a segunda etiqueta do eixo já não pisa a primeira. As 118 páginas-tipo foram medidas com o motor do Safari (Playwright WebKit) e com o do Chrome.

## O retrato ao meio do aro (24 de dezembro de 2026)

- Na moeda do fio da história, o retrato ficava 4 píxeis abaixo do centro e 7 mais alto do que largo. O SVG do aro estava em linha, e o navegador deixa por baixo dele uma folga para o texto; o retrato, posicionado em percentagem, media-se por essa caixa mais alta. O aro passou a bloco e a moeda a quadrada (`aspect-ratio: 1`). Qualquer desenho com uma camada por cima tem de estar em bloco. O resto do site foi medido (uma ou duas páginas de cada tipo, em telemóvel e computador) e não tinha mais nenhum caso.
- O mapa do site tinha um endereço sem página (`undefined`), de uma área do menu que não tem página própria. Já não entra.

## As notas, das apólices às aves, e os rostos ao centro (24 de dezembro de 2026)

- **Retratos centrados**: a moeda do fio cortava a cabeça porque usava o meio do quadro. Cada retrato passou a ter três ficheiros em `public/historia/retratos`: o quadro (`<nome>.webp`), o grande (`-g`) e um recorte redondo (`-r`) à volta da cabeça, com a coroa ou o chapéu. Nos quadros, a cabeça ficou ao meio e com um tamanho parecido em todos. Nas fotografias da democracia em que o rosto não está ao centro, a posição está em `ROSTO` (`Moedas.tsx`).
- **As notas que já não valem** (`NotasAntigas.tsx`, `lib/historiaNotas.ts`, prefixo `hn-` em `notas.css`): 22 notas de 1799 a 2000, espalhadas numa mesa que se puxa com o dedo ou com a régua, com lupa (no telemóvel, no botão) e verso quando há imagem dele. A data é a impressa em cada nota. O valor é à taxa de 200,482 escudos e, desde 1949, vai com o que a nota comprava a preços do último ano completo (`precosDesde`, inflação média anual do INE encadeada). As notas saíram do mostruário das moedas, que passou a «Oitocentos anos de moedas».
- **As notas de euro** (`NotasEuro.tsx`): um rio da nascente ao mar, com um valor em cada curva; em cada um, a primeira série, a série Europa e a proposta para a próxima, com frente e verso. As de circulação são os ficheiros «specimen» de 72 pontos por polegada do BCE e não se mostram maiores do que o ficheiro (`PX`): são as condições para as usar sem pedir autorização. As da próxima série foram escolhidas a 14 de dezembro de 2026, têm de aparecer como «proposta de desenho» com o BCE como fonte, e só entram em circulação no início da década de 2030. Quando o desenho final sair, trocar os ficheiros `e<valor>c`.
- Corrigido: a nota de dez escudos de 1925 mostra o Mosteiro dos Jerónimos, não a sede do banco.

## Sala dos reis, euros, estendal dos nomes, autocarros e mercearia (24 de dezembro de 2026)

- **A sala dos reis** (`components/historia/SalaDosReis.tsx`, prefixo `hg-`) substitui a mesa de moedas: um quadro por rei, com o nome e os anos, pendurados por dinastia, e o escolhido em grande. São os 34 que governaram e D. António, prior do Crato (`ANTONIO`, fora de `REIS` para não entrar nas contas dos reinados). As gravuras do século XIX deram lugar às pinturas mais conhecidas de cada um, todas em domínio público; o autor, a data e a página de origem estão em `RETRATOS` (`lib/historia.ts`) e aparecem ao lado do quadro. Imagens em 3 por 4, em `public/historia/retratos`. Três dos primeiros presidentes passaram às pinturas de Columbano. A moeda com o retrato só fica no fio da história (`Moedas.tsx`).
- **Os euros portugueses** (`Euros.tsx`, `lib/historiaEuros.ts`, prefixo `he-`): as oito moedas em circulação, à escala e com as duas faces, e as 36 comemorativas de 2 euros de 2007 a 2026, com imagens, temas e tiragens do Banco Central Europeu (reprodução livre com citação da fonte). Falta juntar as comemorativas novas à mão, quando saírem.
- **Nomes**: 2024, 2025 e 2026 entram com os dez primeiros que o IRN divulgou à comunicação social no fim de cada ano (`recente` em `nomes.json`, em `RECENTE` no `preparar-nomes.py`), marcados como provisórios. O portal de dados da Justiça continua sem responder; quando voltar, ver se já tem os anos completos. O estendal (`Estendal.tsx`) mostra os dez de cada ano em babygros, com um bebé desenhado (`Bebe.tsx`) que também dá o ícone da página.
- **Acidentes na estrada**: as luzes saíram; agora são autocarros vistos de cima, um por mês, com um lugar por pessoa que morreu (`Autocarros.tsx`). Nos outros agrupamentos, autocarros de 52 lugares.
- **Do campo à mesa**: a mesa passou a mercearia (`Mesa.tsx`, desenhos em `Mercearia.tsx`): cada artigo é tudo o que se consome num ano, a cores a parte produzida cá e em sombra a que vem de fora. «Gastar» passou a «consumir». O «100 %» do gráfico saiu para fora da linha, onde já não tapa o último ponto.
- **Lixo**: bandeiras na lista dos países. **Lista de espera**: a fila anda mais devagar (800 ms por mês, em vez de 150).

## Listas de espera, estradas, nomes, lixo, turismo, campo e a História refeita (24 de dezembro de 2026)

- **Listas de espera** (`/listas-de-espera`, `components/espera/`, `pipeline/espera.py`): a fila das cirurgias com um boneco por mil pessoas, hospital a hospital, ampulhetas por doença, um calendário com o prazo legal de quem pede hoje e as cirurgias feitas contra as que ficam à espera. Os prazos são os da Portaria n.º 153/2017, na redação da Portaria n.º 137/2026/1, e estão em `lib/espera.ts`: mudam à mão quando a lei mudar. Os números da ERS (semestrais) também.
- **Acidentes na estrada** (`/acidentes-na-estrada`, `components/estradas/`, `pipeline/estradas.py`): uma luz por morte, o relógio das horas, dias e meses, os concelhos, os pontos negros por estrada, o calendário do ano dia a dia e a distância de travagem de cada país. Lê-se do observatório da ANSR; um valor negativo é segredo estatístico e fica por mostrar.
- **Os nomes dos bebés** (`/nomes`, `components/nomes/`, `scripts/preparar-nomes.py`): a pulseira da maternidade com a procura, a parede dos mais escolhidos, a corrida dos vinte primeiros, o alfabeto e os nomes que só um bebé recebeu. A lista completa é de 2017 e os vinte primeiros vão até 2023, dos ficheiros do IRN guardados no Arquivo.pt. O portal de dados abertos da Justiça estava em baixo (503) a 24 de dezembro: vale a pena voltar a tentar para juntar 2024 e 2025.
- **O lixo que fazemos** (`/lixo`, `components/lixo/`, `pipeline/lixo.py`): o monte de cada concelho à escala de uma pessoa, o saco por dentro (composição do relatório anual da APA, em `lib/lixo.ts`, à mão), para onde vai, as metas das embalagens e os países.
- **Turismo** (`/turismo`, `components/turismo/`, `pipeline/turismo.py`): o quadro das chegadas, onde dorme cada nacionalidade, o país a encher e a esvaziar por meses, a espiral desde 2013 e os carimbos de quem cá vive.
- **Do campo à mesa** (`/do-campo-a-mesa`, `components/campo/`, `pipeline/campo.py`): dezasseis pratos com o que se produz cá, as calorias de um dia, um selo por cultura com a região, o vinho de cada concelho e o navio das exportações. As campanhas («2025 / 2026») contam no ano em que acabam.
- **História de Portugal**: 103 acontecimentos, com tema e filtro (`ACONTECIMENTOS` em `lib/historia.ts`, um por ano no máximo); os retratos dentro das moedas (`public/historia/retratos`); as doze bandeiras, desenhadas por `scripts/desenhar-bandeiras.py` e ao vento num canvas (`components/historia/Bandeiras.tsx`), e a de cada tempo no castelo da paisagem; e 28 moedas e notas verdadeiras (`lib/historiaMoedas.ts`, `components/historia/Dinheiro.tsx`), com autor e licença ao lado. A ficha do fio mostra o retrato, a bandeira e a moeda do ano. Por decisão do autor, saiu tudo o que havia sobre o tráfico de escravizados (dados, gráfico, fonte e recolha); ficou só a data da abolição, em 1869.
- **Imagens das pessoas**: os reis são gravuras e pinturas em domínio público; os presidentes desde 1974 usam as fotografias que o site já tinha (`lib/fotos.ts`); os que não têm retrato livre de direitos ficam com as iniciais.
- **Imagens de partilha** (`lib/capturaDom.ts`): uma fila que no ecrã cabe numa linha já não se parte na imagem por uma fração de píxel. Acontecia nos seletores de várias páginas.
- **Mapas de valores** (`components/graficos/MapaValores.tsx`): a folha de estilo vem com o componente; um concelho sem classe fica vazio em vez de preto.

## Rios, mar, geologia e História de Portugal (24 de dezembro de 2026)

- **Rios e bacias** (`/rios`, `components/rios/`): escolhe-se um sítio e segue-se uma gota de chuva até ao mar, com os rios por onde passa, a descida e os concelhos que atravessa; as bacias como folhas, com a nervura de cada rio; os perfis da nascente à foz; o estado ecológico de cada troço; as albufeiras e as lagoas naturais à mesma escala. Prepara-se à mão com `web/scripts/preparar-rios.py` (massas de água e hidrografia da APA). Só o continente: os rios das ilhas não estão nessa rede.
- **O mar português** (`/mar`, `components/mar/`): a zona económica exclusiva e a extensão proposta da plataforma continental, com o fundo medido pelo Instituto Hidrográfico; um mergulho até ao ponto mais fundo; o peixe descarregado por espécie num cardume; o preço de cada um na lota; os portos; as zonas de pesca, da Terra Nova ao Índico; meio século de descargas; e os encontros de orcas com barcos. As recolhas `pesca.py` (INE e Eurostat, com os valores de cada ano) e `orcas.py` (todos os dias) atualizam-se sozinhas; o fundo e os limites das zonas preparam-se com `web/scripts/preparar-mar.py`. As capturas por zona de pesca acabam em 2022, porque os anos seguintes são confidenciais no Eurostat, e a página di-lo.
- **Geologia** (`/geologia`, `components/chao/`, `lib/chao.ts`; `lib/geologia.ts` é das minas e das centrais): o mapa que se vai enchendo período a período, uma carote do chão de cada concelho, as rochas do país pelo espaço que ocupam, as erupções dos Açores desde o povoamento e os 296 sítios do inventário do ICNF. Prepara-se com `web/scripts/preparar-geologia.py`, a partir do mapa geológico conjunto do IGME e do LNEG à escala 1:1 000 000 (os serviços do LNEG não respondem). As erupções vêm da Smithsonian (`vulcoes.py`, uma vez por semana).
- **História de Portugal** (`/historia-de-portugal`, `components/historia/`): uma paisagem desenhada que muda com o ano, de 1128 até hoje, com 37 acontecimentos; os reis e os presidentes como moedas do tamanho dos anos que governaram; o território entre 1143 e 1297; o rendimento por habitante desde 1530 (Maddison); o império num globo; as constituições; e os 3 578 imóveis classificados do continente. Os textos estão em `lib/historia.ts`. Sem retratos: as moedas são desenho do site.
- **Mapas automáticos** (`.github/workflows/mapas.yml`): todos os domingos vê se o registo das áreas protegidas ou as áreas ardidas mudaram e, se mudaram, prepara-as de novo sem ninguém ter de pedir. No primeiro domingo de cada mês volta a ler os imóveis classificados. Corre à mão com a opção «tudo». O `preparar-areas-protegidas.py` descobre sozinho os anos de áreas ardidas que o ICNF publica.
- **Imagens de partilha das secções** (`components/TituloSeccao.tsx`, `lib/vistaLarga.ts`, `lib/revelar.ts`): no telemóvel, a fotografia apanhava os gráficos a meio da animação de entrada; agora a página que se abre escondida não se mexe e o que faltar acaba-se antes (`assentar`). Uma lista com barra de deslocamento já não sai com a última linha cortada. `TituloSeccao` aceita `fonte`, para as secções cuja fonte não é a da página.
- **Dia da compilação**: `NEXT_PUBLIC_DIA` (em `next.config.ts`) dá o ano e o dia de hoje aos componentes, igual no servidor e no browser; a História usa-o para não ficar parada em 2026.
- **Fontes científicas**: na geologia e na história há fontes que não são do Estado (Smithsonian e Universidade de Groningen), por não haver registo oficial. A página das Fontes di-lo.

## Relevo, áreas protegidas, limites do ar e correções (24 de dezembro de 2026)

- **Relevo** (`/relevo`, `components/relevo/`): o continente em fatias de cinco em cinco quilómetros, um corte entre dois pontos quaisquer, quanto do país fica acima de cada altitude, todas as serras numa cordilheira à mesma escala e o terreno de cada concelho em três dimensões. Os dados preparam-se à mão, com `web/scripts/preparar-relevo.py` (modelo de altitudes Copernicus de 30 m; altimetria 1:50 000 da DGT para os nomes e as cotas dos cumes; Turismo de Portugal para a Nevosa e Montesinho, que faltam na altimetria). O terreno não muda: só se volta a correr se mudarem os limites dos concelhos.
- **Áreas protegidas** (`/areas-protegidas`, `components/areasProtegidas/`): 56 áreas do continente (ICNF), 25 da Madeira (IFCN) e os nove Parques Naturais de Ilha dos Açores. Mapa e ficha com o terreno em três dimensões, as silhuetas à mesma escala, os anos em que se criaram como anéis de uma árvore, o que ardeu em cada uma desde 1975, doze espécies da Diretiva Habitats e o registo completo. Prepara-se com `web/scripts/preparar-areas-protegidas.py`; todas as semanas, `pipeline/pipeline/areas_protegidas.py` confirma se o registo do ICNF ou as áreas ardidas mudaram e, se mudaram, o trabalho «Mapas» prepara tudo de novo. Os limites das áreas dos Açores não estão num serviço aberto que responda a pedidos automáticos: por isso, só há os parques, sem hectares por ilha.
- **Datas**: o registo da Madeira dá o ano do diploma em vigor; nas Selvagens (1971) e nas Desertas (1990) conta o diploma que as protegeu primeiro.
- **Limites da qualidade do ar** (`components/ar/Limites.tsx`; `REGRAS` em `lib/qualidadeArTipos.ts`): cada estação contra os limites do Decreto-Lei n.º 102/2010 e contra os de 2030 (Diretiva (UE) 2024/2881). A recolha conta o ano por estação (`conta_do_ano` em `qualidade_ar.py`) e guarda a última conta se os ficheiros deixarem de trazer o ano. No ozono é um valor-alvo, e a lei compara a média de três anos: o texto di-lo.
- **Retiradas**: `/educacao-ambiental` (passa para `/areas-protegidas`) e `/donos-dos-media` (passa para `/temas/cultura-e-desporto`), com os dados, as recolhas e os testes.
- **Estilos de uma página noutra**: o Next deixa carregado o CSS das páginas por onde se passou. Uma classe curta e solta (`.pais`, da página inicial) punha as bandeiras no fundo de `/poluentes`. As folhas de cada página usam agora prefixo ou `:where(.pagina-…)`, e `pipeline/tests/test_css.py` recusa nomes curtos soltos que sirvam em mais do que uma folha.
- **Quadrado preto nos gráficos**: era o contorno de foco do navegador depois de um clique; só aparece agora a quem anda com o teclado (`:focus:not(:focus-visible)`).
- **Desenhos**: capas das Histórias sem formas por cima do título, logótipos com largura própria na cronologia da democracia, ambulância e letreiro do hospital refeitos, gorro de Natal assente na letra «o».

## Vinte alterações pedidas depois do novo desenho (24 de dezembro de 2026)

- **Ícones**: um só conjunto, a cores (`components/IconeTema.tsx`, 140), nos menus, nas áreas, nos títulos e na página inicial. As bandeiras são agora imagens grandes (`scripts/gerar-bandeiras.py`).
- **Cenas a cores**: `[data-fundo="marinho|azul|ceu|amarelo|coral|verde"]`, em `app/historias/historias.css`, dá as cores a um bloco e a tudo o que leva dentro (`--f`, `--t`, `--t2`, `--c1` a `--c3`, `--n`). Usam-nas as Histórias, o Acha que sabe, o Comparar, os Hospitais, a Segurança Social e os Transportes.
- **Histórias com dados**: treze (eram quatro), cada uma com a sua capa desenhada; em cada cena os anos correm e há uma barra para os percorrer (`lib/historias.ts`, `components/historias/`).
- **Acha que sabe?**: 228 perguntas feitas a partir dos dados no momento da construção (`lib/acha.ts`), em nove formas de responder (régua, desenhar a linha, tamanho do círculo, mapa, ordenar, duelos…). Saem dez à sorte de cada vez que a página abre.
- **Glossário**: letras construídas com peças geométricas (`components/Letra.tsx`).
- **Comparar**: abre num par à sorte, com o contorno dos dois lados à mesma escala (`public/contornos/`, da CAOP, pela API aberta da DGT: `scripts/contornos-concelhos.py`) e as medidas em que mais se afastam.
- **Hospitais do SNS**: um edifício com cem janelas, acesas tantas quantas as camas ocupadas em cada cem; o que cada hospital fez em cada ano (`/dados/hospitais.json`); o lugar dele entre os 43 em cada indicador.
- **Segurança Social**: as prestações em bolhas, de 1990 até hoje; três medidas em cada cem; as fichas do concelho com a evolução (`/dados/seguranca.json`); os 308 concelhos em duas medidas à escolha.
- **Transportes**: «Até onde chega em 30 minutos» (`Alcance.tsx`, com `chegadas()` em `planeador.ts`): a pé, metade do intervalo médio entre viagens, a viagem e até duas mudanças. Corre no navegador, com os planos já publicados, sem serviços de fora. O mapa da Apple (MapKit JS) não é gratuito: exige a inscrição paga no Apple Developer Program.
- **Contratos**: entrada nova, com os anos num só gráfico; a página de Natal perdeu a árvore e os enfeites (um cone de luzes, em que cada luz é um contrato); a lupa junta o texto à pesquisa.
- **Outros**: Parlamento desde 1975 num rio de lugares; hemiciclo da página inicial com os números de todos os partidos; caixa dos azulejos sempre do mesmo tamanho; eletricidade ano a ano e mais devagar; mapas sem o nome das ilhas nas caixas; valores inteiros nos fundos europeus.
- **Títulos**: quando o caminho só tem «Portugal», o botão de partilhar fica ao lado do título, em vez de ocupar uma linha vazia.
- **Verificação**: um detetor procura em todas as páginas textos sobrepostos, textos cortados pela caixa e linhas ou formas que atravessam os textos dos gráficos, no telemóvel e no computador.

## Revisão geral depois do novo desenho (23 de dezembro de 2026)

- **Vírgulas**: o tipo de letra novo encosta a vírgula ao «1», e «37,1» lia-se quase «371». A vírgula e o ponto passaram a ter uma declaração `@font-face` própria (`globals.css`), com o mesmo ficheiro: o browser deixa de os juntar aos algarismos. Vale para as páginas e para as imagens de partilha feitas em canvas.
- **Ícone da aplicação**: fundo branco, aro escuro e agulha azul, como no cabeçalho do site (iPhone, Android e manifesto).
- **Telemóvel**: as listas pendentes já não partem o texto em duas linhas, «mil M€» fica inteiro, a tabela das legislativas cabe no ecrã, o Sol da meteorologia não tapa os separadores e nenhuma palavra se parte com hífen. Na roda «Com quem vota», as percentagens dos anéis procuram o intervalo com mais espaço.
- **Nome repetido**: havia dois indicadores «Carga fiscal sobre o salário». O segundo passa a dizer que é o de quem tem filhos.
- **Dados conferidos com as fontes**: releram-se as 6283 séries do Eurostat e do BCE e 60 indicadores do INE. Só três séries tinham valores que a fonte entretanto passou a dar como estimativa (os juros da Lituânia e o PIB de 1996 da União Europeia e da Zona Euro). Esses valores saem, e a regra fica automática em `executar.py`.
- **Câmbio efetivo do euro**: lê-se no BCE, porque a cópia do BPstat parou a 3 de dezembro. Nas séries diárias, os fins de semana sem valor ficam de fora.
- **Unidades**: «%», «€» e «M€» levam um espaço que não quebra, para nunca ficarem sozinhos na linha de baixo.
- **Páginas com dados do INE** (desporto, cinema, crime, tribunais, água, censos, estrangeiros): descansavam uma a duas semanas entre leituras. Agora leem-se na execução seguinte à atualização no INE, pela data do catálogo (`extras.py`). O catálogo do INE tenta quatro vezes por dia.

## O país em campo (23 de dezembro de 2026)

- **Página nova, `/desporto`**. INE, com dados do IPDJ: um pavilhão em que cada modalidade tem o seu campo, com as marcações e a área dos
  praticantes, desde 2004; a modalidade escolhida (homens, mulheres, clubes, treinadores e árbitros); o peso das mulheres em 2004 e hoje; e o
  mapa dos distritos.
- `pipeline/desporto.py` → `data/temas/desporto.json`, de duas em duas semanas (cinco indicadores do INE).
- As tiras do pavilhão calculam-se para o último ano e servem para todos, para os campos não trocarem de lugar quando os anos passam.
- As contas das sociedades desportivas não têm fonte oficial aberta: os clubes publicam-nas em PDF, na CMVM.

## Quatro recolhas que falhavam em silêncio (23 de dezembro de 2026)

A primeira recolha automática depois da ampliação mostrou três avisos, e uma leitura forçada de todas as fontes novas mostrou um quarto problema. Os dados publicados estavam certos; o que falhava era a atualização.

- **Governos e poluentes do ar**: as funções `recolher` não aceitavam o argumento `forcar`, que `extras.py` passa a todas. Um teste passa a exigir a mesma assinatura em todos os módulos de `RECOLHAS`.
- **Governos**: no Governo em funções, a página do primeiro-ministro deixou de trazer o campo `Official`; o nome lê-se agora no bloco de pesquisa da mesma página, como já fazia `governo.py`.
- **Propriedade dos media**: uma empresa sem ficha financeira entregue responde com 404 e parava a recolha toda. Agora fica sem contas e a recolha continua; se todas responderem 404, a recolha falha, porque nesse caso foi o portal que mudou.
- **Água**: a ERSAR passou a pôr os ficheiros anuais numa lista dentro do código da página, em vez de ligações. Leem-se as duas formas, e a falta de ficheiros dá um erro claro.

## Emissões industriais no concelho certo (23 de dezembro de 2026)

- O mapa de `/emissoes-industriais` punha a central de Sines em Constância. O lugar vinha do nome mais parecido no inventário da APA, e «EDP - Gestão da Produção
  de Energia» parecia-se mais com «Caima Energia - Empresa de Gestão». Outras 15 instalações pequenas estavam noutro concelho, e 64 não apareciam no mapa, entre elas
  a central a carvão do Pego.
- `LUGARES`, em `pipeline/emissoes.py`, diz agora o concelho e as coordenadas de cada uma, pelo número no Registo da União. Um teste (`test_emissoes.py`) confirma que
  cada ponto cai no concelho que diz. Uma instalação nova fica sem lugar até entrar na tabela, e a legenda do mapa diz quantas faltam (hoje, a Unigeração).
- **Contratos de Natal**: os almoços e jantares passam a ter uns talheres.

## Página da passagem de ano retirada (23 de dezembro de 2026)

- A página `/contratos/passagem-de-ano` esteve no ar cerca de meia hora, na madrugada de 23 de dezembro, e foi retirada, com a sua recolha, os dados e as ligações.
  O registo do Portal BASE raramente diz que artistas cada contrato paga, e alguns contratos só falam da passagem de ano nos lotes. A página do Natal fica igual.

## Aviso de falhas das recolhas novas (23 de dezembro de 2026)

- O «Resumo das falhas» passou a ver também os ficheiros das páginas novas (`data/temas` e `parlamento/governos.json`), cada um com o seu prazo.
- **O que se junta à mão nestas páginas**: as reações adversas a medicamentos (`REACOES`, uma vez por ano, quando sai o relatório do Infarmed) e a área
  de estudo dos cursos superiores que abram de novo (`catalogo/cursos-areas.json`; até lá aparecem sem área e a recolha avisa). Os partidos de um
  Governo novo juntam-se em `lib/democracia.ts`.
- Uma pasta do Governo com um nome que não encaixe em nenhuma aparece como «Outra pasta».

## Quem passou pelo Governo (23 de dezembro de 2026)

- **Página nova, `/governos`**. Portal do Governo, do XXI Governo Constitucional (novembro de 2015) em diante: o Conselho de Ministros à mesa em cada
  data em que o elenco mudou, com os secretários de Estado atrás de cada ministro; o percurso de cada pessoa; quem ocupou cada pasta; quanto tempo
  ficou cada um; e o peso das mulheres.
- `pipeline/governos.py` → `data/parlamento/governos.json`, uma vez por semana. Lê as páginas de cada cargo com as funções de `governo.py`; um Governo
  que já acabou lê-se uma só vez. O coletor recusa datas fora do período do Governo.
- Correções ao portal, à mão e ditas na página: a saída de Eduardo Cabrita (4 de dezembro de 2021, e não de 2019: Decreto do Presidente da República
  n.º 88/2021), o cargo de ministro do Ambiente de 2015 a 2018, que falta, e o sexo de três secretárias de Estado.
- Antes de 2015 o elenco está num arquivo do portal (`historico.portugal.gov.pt`) que não responde.
- As pastas juntam ministérios que mudaram de nome (`lib/governosTipos.ts`, `PASTAS`): uma pasta nova que não encaixe aparece como «outra».

## O que vai para o ar (23 de dezembro de 2026)

- **Página nova, `/poluentes`**. Eurostat (`env_air_emis`), com o inventário que a APA entrega: seis poluentes desde 1990, por fonte, cada uma com
  a sua nuvem (área proporcional às toneladas); a fonte escolhida ano a ano; e os compromissos da Diretiva (UE) 2016/2284 desenhados como barras
  por baixo das quais é preciso passar, em Portugal e nos 27 países.
- `pipeline/poluentes_ar.py` → `data/temas/poluentes-ar.json`, de duas em duas semanas. As fontes do inventário juntam-se em treze grupos, e o
  coletor pára se a soma se afastar mais de 2 % do total publicado. Navios e aviões internacionais e incêndios florestais vêm à parte e não entram
  no total do país.
- Os compromissos medem-se com o total que o Eurostat publica para verificar o cumprimento, que em Portugal não tem os Açores nem a Madeira. Esse
  total ainda inclui os óxidos de azoto e os compostos orgânicos do estrume e dos solos agrícolas, que a diretiva não conta: está dito na página.
- As emissões de cada instalação, além do CO₂, continuam por ter: o serviço da Agência Europeia do Ambiente que as publica não responde.

## Os gráficos novos antes de medir o ecrã (23 de dezembro de 2026)

- Doze páginas novas desenhavam os gráficos com a largura de um computador até o navegador medir o ecrã, e num telemóvel a página abria mais
  larga do que o ecrã durante um instante. `max-width: 100%` nesses desenhos.

## O tempo da justiça (23 de dezembro de 2026)

- **Página nova, `/tribunais`**. INE, com dados da DGPJ: três pilhas de folhas (processos que entram, esperam e acabam) desde 1990; quanto demora
  um processo; as 23 comarcas no mapa, com a duração média e o tempo de resolução; e, em cada cem, quantas são juízas, procuradoras e oficiais.
- `pipeline/tribunais.py` → `data/temas/tribunais.json`, uma vez por semana (sete indicadores do INE). **2014 não se compara**: a reforma do mapa
  judiciário mudou os processos de tribunal, e contam como entrados e findos; nas linhas, esse ano fica em branco.
- Os concelhos de cada comarca (`comarcaDoConcelho`, em `web/lib/tribunaisTipos.ts`) são os do Decreto-Lei n.º 49/2014.
- A interface de dados abertos da DGPJ (`apiestatisticas.justica.gov.pt`) não responde; se voltar, tem dados trimestrais.
- **O INE bloqueia quem faz muitos pedidos ao mesmo tempo** (429 e 403 durante mais de uma hora). As leituras de exploração fazem-se uma a uma,
  com pausas.

## Onde a natureza se aprende (23 de dezembro de 2026)

- **Página nova, `/educacao-ambiental`**. Registo da APA (SNIAmb, em dados.gov.pt): os equipamentos de educação ambiental como as células de um
  tronco cortado (cada anel é um período), num mapa com as ilhas e numa lista com horário, acesso e distância; e as associações de ambiente.
- `pipeline/educacao_ambiental.py` → `data/temas/educacao-ambiental.json`, uma vez por mês. O concelho de cada ponto pergunta-se à CAOP com
  `INTERSECTS` (o `bbox` do WFS só compara retângulos e troca concelhos vizinhos). **Não se guardam moradas, telefones nem emails.**
- **Os endereços da internet confirmam-se um a um** (`e_o_sitio`): no registo há domínios que hoje são de outros. Só há ligação quando a página
  ainda fala da entidade ou o endereço é português e responde.
- `components/geologia/PontosMapa.tsx` aceita `ilhas`, para mostrar o país todo.

## Dois séculos de governos (23 de dezembro de 2026)

- **Página nova, `/chefes-do-governo`**. Todos os chefes do Governo desde a revolução de 1820: uma linha por década, cortada em cada mudança;
  quem governava num dia à escolha; quanto durou cada um, por regime; quem somou mais tempo.
- `pipeline/chefes_governo.py` → `data/temas/chefes-governo.json`, uma vez por mês, do Portal do Governo, até 25 de abril de 1974. Daí em diante
  usam-se os governos de `web/lib/democracia.ts`. A mesma pessoa aparece na fonte com nomes diferentes: `PESSOAS` junta-os, e **um nome novo faz a
  recolha falhar de propósito**. O endereço tem o número do Governo (`gc25`): muda quando houver outro.
- Os ministros e secretários de Estado de todos os governos não se fizeram: o arquivo histórico do Portal do Governo não responde.

## Quanto custa o Natal (23 de dezembro de 2026)

- **Página nova, `/contratos/natal`**. Portal BASE, desde 2012: um mapa às escuras com uma lâmpada por concelho, do tamanho do que contratou, e
  uma árvore com um enfeite por contrato (forma e cor pelo tipo, área pelo valor); os fios de luzes por tipo e época; os dias em que se assina;
  quem compra e quem vende.
- `pipeline/contratos_natal.py` → `data/contratos/natal.json`, na mesma passagem de `contratos_lupa.py` pelos três últimos anos; os anteriores
  ficam como estavam (o último elemento de cada contrato é o ano do ficheiro). Entra o que tem «Natal» no objeto; ficam de fora pré-natal, férias,
  refeições escolares, voos e pessoas chamadas Natal. O tipo sai das palavras do objeto, por ordem fixa.
- **Uma câmara que só registou «Portugal» conta no seu concelho** (`daCamara`, em `web/lib/natal.ts`); as outras entidades sem concelho ficam só no
  total do país, como as iluminações da Madeira, contratadas pelo Governo Regional.
- Os contratos com pessoas singulares saem sem nome e sem objeto.

## Minas, pedreiras e centrais elétricas (23 de dezembro de 2026)

- **Página nova, `/minas`**. DGEG, camadas em dados abertos (CC BY 4.0): concessões e pedidos de minas com os elementos no lugar da tabela
  periódica, pedreiras por rocha, minas antigas pelo estado da recuperação e águas minerais pela temperatura.
- **Página nova, `/centrais-eletricas`**. Também da DGEG: um ponto por aerogerador, centrais solares, hídricas, a biomassa e de cogeração, pelo
  ano da licença; os rotores à escala uns dos outros; e as centrais de cada concelho.
- `pipeline/dgeg.py` → `data/temas/minas.json` e `centrais.json`, uma vez por semana. O serviço é `servergeo.dgeg.gov.pt` (o antigo da DGT não
  responde). **Não se lê o diretor técnico das minas nem se guardam titulares em nome individual**: só passam nomes com marca de entidade.
- As grandes barragens não têm potência no cadastro e as centrais a gás natural não estão lá: por isso não se somam potências.
- `components/geologia/PontosMapa.tsx`: milhares de pontos num só traço por camada, com o balão no ponto mais próximo do cursor.

## Os medicamentos e os ensaios clínicos (23 de dezembro de 2026)

- **Página nova, `/medicamentos`**. Portal da Transparência do SNS: despesa nos hospitais, do SNS nas farmácias e dos utentes, mês a mês desde
  2011; despesa por grupo farmacoterapêutico; genéricos e preço médio por embalagem. `pipeline/medicamentos.py` → `data/temas/medicamentos.json`.
  O quadro por grupos de 2019 vem errado na fonte (a partir de junho, um oitavo do total): a recolha compara cada mês com a despesa e deixa o ano
  de fora sozinha.
- **Reações adversas**: os relatórios anuais do Infarmed são PDF com desenhos, e os números de 2016 a 2025 copiaram-se à mão (`REACOES`), com as
  somas confirmadas nos testes. **Quando sair o relatório de um ano novo, é preciso juntar a linha.**
- **Página nova, `/ensaios-clinicos`**. Infarmed, folhas de Excel de 2005 a 2022, 2023 e 2024, e 2025 em diante: uma cápsula por pedido, pela fase,
  por quem pede e pelo tipo de medicamento; doenças; dias até à decisão. `pipeline/ensaios.py` → `data/temas/ensaios-clinicos.json`, uma vez por
  semana. Os nomes das ligações mudam a cada trimestre: procuram-se na página pelo texto «Evolução anual».
- `components/graficos/Correr.tsx`: a barra de anos com botão de andar, partilhada pelas páginas dos censos, das migrações e dos medicamentos.

## Os censos desde 1864 e os estrangeiros de cada concelho (23 de dezembro de 2026)

- **Página nova, `/censos`**. INE, séries longas dos 16 recenseamentos: população, idades, instrução, estado civil e nacionalidade em cada
  concelho, e o tamanho das famílias no país. `pipeline/censos.py` → `data/temas/censos.json`; volta a verificar de seis em seis meses. O navegador
  só pede o concelho escolhido (`/dados/censos/<código>.json`) e, para os mapas de percentagens, `/dados/censos/mapa.json`.
- **O que se corrigiu ao ler**: os nomes de Sesimbra e de Setúbal vêm trocados face aos códigos (os valores seguem o código, menos em 1940); até
  1920, os concelhos do distrito de Setúbal têm código de Lisboa; em 1950, oito concelhos têm idades que não somam o total (Machico, por exemplo),
  e fica o total do estado civil; em 1991, a instrução e a nacionalidade vêm com os limites de então e as idades com os de hoje.
- **O que ficou de fora por não bater certo**: a população empregada por setor antes de 1981, a religião e o número de famílias por concelho.
- **Secção nova em `/migracoes`**: dez nacionalidades em cada concelho, de 2014 a 2023 (`pipeline/estrangeiros.py`). A AIMA reviu depois o total
  de 2023 de 1 044 606 para 1 304 833, sem o repartir por concelho: está dito na página. Não se mostra a percentagem de estrangeiros nos
  habitantes porque a população já foi revista e estes números não.

## O cinema em Portugal (22 de dezembro de 2026)

- **Página nova, `/cinema`**. INE, Estatísticas da Cultura: bilhetes, recintos, ecrãs, sessões e receitas desde 1950, a origem dos filmes
  desde 2020, e as 26 regiões NUTS III com a ocupação das salas e os bilhetes de cada mês. `pipeline/cinema.py` → `data/temas/cinema.json`,
  uma vez por semana. As séries longas de espectadores e receitas vêm em milhares.
- **Não se usam os dados do sítio do ICA**: as condições dele não o permitem. O INE publica os mesmos registos em dados abertos.
- Portugal está dentro da União Europeia no quadro das origens: mostra-se à parte e o «Resto da UE» é a diferença.
- `MapaValores` desenha também as regiões NUTS III (`nivel="nuts3"`).

## Os donos dos media (22 de dezembro de 2026)

- **Página nova, `/donos-dos-media`**. Portal da Transparência da ERC: os 1849 títulos registados, as entidades que os têm e quem tem o capital
  de cada empresa, seguido de dono em dono. Faixas de capital (a largura é a parte que cada um tem no de cima), um quadrado por título que se
  arruma por tipo de dono, meio, grupo e distrito, mapa por distrito e contas das empresas. `pipeline/media.py` → `data/temas/media.json`.
- **Nunca se guardam nomes de pessoas singulares**, nem os identificadores que o portal lhes dá; também não os de heranças, nem os de
  titulares registados como entidade cujo nome não o confirme (`organizacao`). Um título com o nome do dono fica sem nome.
- O portal é lento (um segundo por empresa, dez a quarenta por ficha financeira): lê-se aos poucos, 90 empresas e 6 fichas por dia.
- Os avisos legais do portal pedem a fonte, **a data e a hora da recolha**, e excluem o uso comercial: vão na página e nas imagens.
- «Grupo»: sobe-se de dono em dono enquanto uma entidade tiver mais de metade do capital. A regra está explicada na página.

## A água da torneira (22 de dezembro de 2026)

- **Página nova, `/agua-da-torneira`**. A conta de uma família (água, saneamento e lixo) em cada concelho do continente, para onde vão cem litros
  de água, a água segura desde 2014 em 308 concelhos, a classificação do regulador e o preço por modelo de gestão. `pipeline/agua.py` →
  `data/temas/agua.json`, com os ficheiros de dados de base da ERSAR (um por ano), a interface dos indicadores da ERSAR e o INE (0008663).
- **Quebra de série em 2022**: o encargo passou a incluir taxas e IVA (guias técnicos 22 e 27 da ERSAR). As linhas nunca ligam os dois troços.
- O ficheiro de 2013 está na página da ERSAR mas não existe. Lê-se uma vez por semana, e só os anos que faltam.
- A ERSAR deixa reproduzir com a referência a www.ersar.pt e a nota de direitos: estão na página e nas imagens.
- O balanço só se mostra quando fecha (o que entra é o que sai, com 5 % de folga); duas entidades não o entregam completo.

## O crime, das queixas às prisões (22 de dezembro de 2026)

- **Página nova, `/crime`**. INE, com dados da DGPJ e da DGRSP: crimes registados em cada concelho de 2011 a 2025, em 16 categorias (número
  e, em sete delas, taxa por mil habitantes), com o tempo a correr no mapa; vítimas e suspeitos por sexo desde 1998; arguidos, condenados e
  reclusos. `pipeline/crime.py` → `data/temas/crime.json`; lê-se uma vez por semana, e só os dois últimos anos por concelho.
- `pipeline/ine_dados.py`: leitor do INE para quadros inteiros. **O INE recusa pedidos de fora do GitHub Actions**: para trabalhar noutro
  sítio, `Pasta` lê as mesmas respostas guardadas em ficheiro (obtidas com um trabalho pontual num ramo temporário).
- A interface de dados abertos da DGPJ (apiestatisticas.justica.gov.pt) não responde nem daqui nem do GitHub: usa-se só o que o INE publica.
- `MapaValores` aceita as classes já feitas (`classe`), para a cor querer dizer o mesmo em todos os anos.

## O que o Tribunal de Contas foi ver (22 de dezembro de 2026)

- **Página nova, `/tribunal-de-contas`**: os 2433 relatórios publicados desde 1999 (auditorias, contas verificadas, apuramentos de
  responsabilidades e execução do orçamento), só com número, data, secção, título e ligação. `pipeline/tribunal_contas.py` lê uma página
  por ano e por espécie → `data/temas/tribunal-contas.json`; os anos fechados não se voltam a pedir.
- Parede com um tijolo por relatório, mapa dos concelhos que aparecem nos títulos e lista com procura; os filtros são comuns. O tema de
  cada relatório tira-se das palavras do título (`web/lib/tribunalContas.ts`), e a página di-lo.

## O património que o Estado deu (22 de dezembro de 2026)

- **Página nova, `/patrimonio-doado`** (Política, ao lado dos apoios públicos). As 305 doações de bens que as entidades públicas
  comunicaram à Inspeção-Geral de Finanças de 2020 a 2025, uma a uma: cada ponto é uma doação, arrumada pelo valor.
  `pipeline/doacoes.py` → `data/temas/doacoes.json`. O tipo de bem tira-se das palavras da finalidade (regras fixas, com testes).
- As pessoas singulares (casas e terrenos para habitação) ficam sem nome, NIF nem finalidade: só o valor, a data e o tipo de bem.

## As urgências e as chamadas para o 112 (22 de dezembro de 2026)

- **Página nova, `/urgencias`**. Um risco por dia desde novembro de 2016 (`components/graficos/CodigoDias.tsx`), com espera, episódios,
  verdes e azuis e internados, no Continente e em cinco regiões; o dia escolhido por extenso e a espera de cada região em relógios (uma
  volta, 60 minutos); as cores de Manchester por ano e por hospital; os tipos de urgência. `pipeline/urgencias.py` →
  `data/temas/urgencias.json` e `urgencias-diario.json` (cada recolha volta a ler só os últimos 45 dias).
- **Os valores mensais da triagem de Manchester e dos tipos são acumulados desde janeiro** (não vem escrito no portal): o ano é o valor de
  dezembro, e o ano em curso compara-se com o mesmo mês do ano anterior. Há um teste para o dia em que isso mude.
- O Algarve deixou de ter espera, verdes e internados no portal em 14 de junho de 2026: a página di-lo por baixo dos relógios.
- **Página nova, `/emergencia-medica`**. Chamadas de cada dia por prioridade, meios que saíram, 30 motivos mês a mês desde 2013 e as saídas
  de cada meio por ano. `pipeline/emergencia.py` → `data/temas/emergencia.json`. Em janeiro de 2026 a triagem passou de três para cinco
  níveis: os níveis não se comparam com os de antes, só o total.
- `components/graficos/MiniAreas.tsx`: séries pequenas lado a lado, reutilizável. `lib/dias.ts`: séries diárias guardadas como lista.

## Porque se vai parar ao hospital (22 de dezembro de 2026)

- **Página nova, `/internamentos`**. Portal da Transparência do SNS, «Morbilidade e Mortalidade Hospitalar»: internamentos, dias de cama,
  óbitos e episódios de ambulatório por capítulo do diagnóstico, idade, sexo, mês e hospital. `pipeline/internamentos.py` pede as somas já
  feitas ao portal (`pipeline/sns.py`, API v2.1) → `data/temas/internamentos.json`.
- **Só entram anos fechados há 18 meses ou mais**: a codificação de alguns hospitais chega com muito atraso (em 2025 há unidades com menos
  25 % de episódios do que em 2024 só por isso), e os meses recentes davam quedas que não existem.
- Três colunas ligadas por faixas (quem entra, quem ocupa as camas, quem morre), doze pétalas por motivo com o calendário do ano, idades e
  sexo, internar ou tratar no mesmo dia, e o peso de cada motivo em cada um dos 43 hospitais. Não se comparam óbitos entre hospitais: o
  portal não ajusta pela gravidade dos doentes.
- O botão «Partilhar» dos títulos passava por cima do cabeçalho ao descer a página (`z-index`), em todo o site: corrigido.

## As escolas, uma a uma (22 de dezembro de 2026)

- **Página nova, `/escolas`**. Bases de dados do portal InfoEscolas (DGEEC, edição de março de 2026): 4929 escolas do Continente, do
  1.º ciclo ao secundário e profissional. Quantos alunos acabam cada ciclo no tempo previsto e quantos seria de esperar, com o valor
  esperado que a própria DGEEC calcula para alunos com um perfil semelhante. `pipeline/escolas.py` → `data/temas/escolas.json`.
- Nuvem de pontos (esperado contra observado), mapa por concelho, lista das escolas de cada concelho e a distância entre alunos com e
  sem ação social escolar. Os pontos pedem-se por ciclo e as escolas por concelho (`/dados/escolas/<x>.json`).
- As folhas por escola e por região não começam no mesmo ano: os valores arrumam-se pelo nome do ano. Onde a fonte esconde o valor
  (poucos alunos), a página diz que não o publica.
- `components/graficos/MapaValores.tsx`: mapa por concelho reutilizável, com zoom, balão e escolha.

## Cursos superiores (22 de dezembro de 2026)

- **Página nova, `/cursos-superiores`**. Base de dados do portal InfoCursos (DGEEC), 4225 cursos: nota média de entrada de 2012 a 2025, por
  onde se entra, onde estão os alunos um ano depois, conclusão, notas finais, sexo, idade, nacionalidade e desemprego registado.
  `pipeline/cursos.py` → `data/temas/cursos.json`; a edição só se lê quando muda (uma vez por ano, com correções).
- A área de estudo e o distrito não vêm na base de dados: tiram-se da pesquisa do portal e ficam em `catalogo/cursos-areas.json`. Uma
  edição nova com muitos cursos sem área dá um aviso na recolha.
- Um só desenho com cinco leituras: por área (enxame) e contra o que aconteceu depois (quem continua, quem acaba a tempo, desemprego
  registado, mulheres). A ficha de cada curso pede-se só quando se abre (`/dados/cursos/<escola>.json`); `?curso=` no endereço abre-a.
- O desemprego só se mostra nos cursos em que a DGEEC aceita a amostra; nos gráficos de percentagens só entram cursos com dez ou mais alunos.

## O trabalho «Tempo» aguenta falhas do ECMWF (22 de dezembro de 2026)

- Às 20h03 e às 20h18 o servidor do ECMWF cortou a ligação a meio da leitura e o trabalho falhou (email do GitHub). O mapa do site
  continuou a funcionar, com a corrida das 0h.
- `pipeline/tempo_mapas.py`: cada pedido tenta-se até cinco vezes, com espera; uma corrida que já está no site não se volta a ler (antes
  lia-se toda, de hora a hora); e uma falha da fonte só dá erro quando a previsão que está no site já não chega para 24 horas.

## Quanto custam as coisas na Europa (22 de dezembro de 2026)

- **Página nova, `/precos-na-europa`**, na área Europa e mundo. Índices do nível de preços do Eurostat (`prc_ppp_ind_1`, média da União
  igual a 100) para 29 grupos de produtos, em Portugal e em mais 30 países; `pipeline/precos_europa.py` → `data/temas/precos-europa.json`,
  com teste. Produto a produto há valores desde 2022 (a classificação mudou); o conjunto do consumo das famílias vem desde 1995.
- A lista dos produtos escolhe o que se vê no mapa e na fila de bandeiras; carregar num país do mapa ou numa bandeira troca o país que se
  compara com Portugal em toda a página.
- **Imagens para partilhar em colunas**: um subtítulo já não fica sozinho no fim de uma coluna (`lib/imagemSeccao.ts`).
- **Página inicial**: o mapa dos concelhos aparece logo que a abertura acaba (esperava mais um segundo e meio do que era preciso).
- **Nomes dos concelhos nas frases**: `lib/lugares.ts` dá o artigo certo («na Guarda», «no Funchal», «do Porto», «em Lisboa»); as frases e
  os títulos que juntavam uma preposição ao nome passam todos por aí.
- **Avisos do IPMA por cima do mapa do tempo**: dizem a região e se estão em vigor ou a partir de quando, pela hora do aparelho.
- **Eixos dos gráficos de camadas**: nas séries mensais escreve-se só o ano, em janeiro, e um rótulo que tocaria no do período escolhido
  dá-lhe o lugar (`eixo` em `components/graficos/AreasEmpilhadas.tsx`).
- **Números com palavras nas análises** («13 em 29», «9 h 28 min»): os espaços entre as palavras voltaram a ver-se.
- **Endereço que não existe**: a página passa a ter a procura e as sete áreas do site, em vez de só um aviso.
- **Mapa do tempo**: o valor das Flores já não fica meio tapado pela lista das camadas nos ecrãs de 1440 px.

## De onde vem a eletricidade (22 de dezembro de 2026)

- **Página nova, `/eletricidade`**, na área Tempo e ambiente. Produção por fonte em cada mês desde janeiro de 2017 (Eurostat, `nrg_cb_pem`), importações, exportações e consumo (`nrg_cb_em`), e os 27 no mesmo mês. Recolha em `pipeline/pipeline/eletricidade.py`, saída em `data/temas/eletricidade.json`.
- Começa em 2017 porque antes a tabela não tem todas as fontes por mês: o ponto de partida é o primeiro mês em que as fontes somam o total, e os testes confirmam-no em todos os meses.
- As percentagens são as que o Eurostat publica; as diferenças entre o que se importa e exporta são subtrações dos dois valores.
- O tempo real da rede elétrica não entrou: os termos do portal da REN não autorizam a reprodução dos dados sem consentimento.

## Últimas correções no telemóvel (22 de dezembro de 2026)

- As 399 páginas de indicadores e as 138 famílias de páginas foram abertas a 390 px na versão final: quatro saíam do ecrã (nomes compridos nos filtros e unidades compridas na régua do período). Os filtros passam a duas linhas e a régua a três linhas.
- Página inicial: as albufeiras já não tapam as ligações, cada grupo de páginas tem o nome por cima, a temperatura é a da última hora medida.
- Mais secções com botão de partilhar: cada grupo da máquina do tempo («Saúde em 1986»), quem dá e quem recebe apoios, quem mais emite. Na máquina do tempo, a base das percentagens passa para o nome do gráfico.
- Mapas por concelho: quando mais de cinco concelhos têm o mesmo valor na ponta, dizem-se quantos são e quais; os valores muito pequenos escrevem-se com as casas decimais que precisam; a nuvem de pontos usa a escala logarítmica também quando há zeros.
- Tablets: nos ecrãs ao alto o mapa do tempo abre no continente (o país inteiro deixava-o cortado). Se a previsão não chegar, o mapa encolhe para uma frase. A linha do tempo dos concursos cabe a 1024 px.
- Saíram os traços de cor à esquerda das notas e dos cartões; o tipo de balcão passa a um ponto.

## As estações do IPMA na última hora publicada (22 de dezembro de 2026)

- A recolha corre quatro vezes por dia; as estações publicam todas as horas. A página da meteorologia (mapa e «O tempo nas estações») e a do dia pedem agora, ao abrir, `/fonte/estacoes.json` (`web/api/estacoes.mjs`), que lê o IPMA e devolve a mesma forma de `observacoes.json`, com cópia de dez minutos na CDN. Se o IPMA não responder, fica a medição da última recolha.
- A conversão foi comparada com a do pipeline, estação a estação e hora a hora: iguais (os meios quilómetros por hora arredondam-se agora para cima nos dois lados).
- Contas do Estado: os nomes compridos do lado esquerdo já não saem da página.
- Acessibilidade verificada com o axe em 50 páginas, nos dois modos: contraste dos blocos (apoios públicos e benefícios fiscais), nome dos blocos pequenos para leitores de ecrã, números sobre rosa no modo escuro.
- Infográficos: o mapa de onde vive metade do país também se aproxima. Página inicial: mais linhas em «1974 e hoje». As ajudas dos gráficos servem para o rato e para o dedo.

## O site no telemóvel, de ponta a ponta (22 de dezembro de 2026)

- **Rodapé.** As oito áreas abrem com um toque (`GrupoRodape`); a lista inteira ocupava quatro ecrãs em todas as páginas.
- **Concelhos e distritos.** Cada indicador passou de cinco linhas para três: o nome, o valor com a evolução ao lado, e o país com a posição. As eleições antigas e os balcões de atendimento abrem com um botão. A página de Braga passou de 31 700 para 25 800 px.
- **Página inicial.** A água de todas as bacias cabe no quadro e mede-se da mesma base; a barra do salário tem a legenda por baixo.
- Autárquicas: a tabela por partido abre nas eleições mais recentes, com o partido sempre à vista. Contratos: a lista das câmaras em duas linhas certas.
- Nomes das manchas fora dos números do eixo; coordenadas arredondadas em `Pares` (o servidor e o navegador davam algarismos diferentes).
- **Listas de indicadores.** Os cartões passam a uma lista compacta (valor à esquerda, evolução à direita); saiu o traço de cor à esquerda dos cartões. Na semana em números, o nome do tema aparece uma vez por tema.
- **Títulos de secção com um só estilo**, também nas regiões, distritos, concelhos e eleições. A nota da fonte no fim da página tem o mesmo aspeto em todas (`.parlamento-fonte`, `.nota-fim`).
- Fundos europeus por concelho em duas linhas; a matriz dos incêndios cabe no ecrã; o plenário dia a dia passa a barras; nas legislativas de cada partido, o número de deputados só aparece onde cabe no círculo.
- **Por dentro de um indicador:** as idades mostram-se até ao grupo mais velho, com a unidade no fim do quadro.
- Listas de escolha nunca saem do ecrã; bandeiras das contas do Estado sem sobreposição; o último valor dos gráficos das eleições fica do lado onde a linha não passa.

## Comprar ou arrendar, e a abertura dos simuladores (22 de dezembro de 2026)

- **Simulador novo, `/simuladores/comprar-ou-arrendar`** (`lib/compraRendaCalc.ts`). Quem compra e quem arrenda partem do mesmo dinheiro; em cada ano, quem gasta menos põe a diferença a render. Compara-se o valor da casa menos a dívida (mais a poupança) com a poupança de quem arrenda. As subidas dos preços, da renda e o rendimento são hipóteses de quem usa. As contas foram refeitas à parte e deram o mesmo.
- **Abertura de `/simuladores`** (`ContasSalario`): um salário e o preço de uma casa, e o dinheiro a descer do custo para a empresa ao que sobra depois da prestação. Usa as contas dos próprios simuladores e cada degrau leva ao simulador que o detalha.
- O preço mediano por m² só se compara desde o 4.º trimestre de 2019, quando o INE mudou o método.

## Filtros em todos os indicadores do Eurostat e hospitais do SNS (22 de dezembro de 2026)

- **Indicadores do Eurostat sem página própria.** As tabelas resumidas só têm o total. Para 30 deles indicou-se a base de dados completa de onde saem (`BASES` em `pipeline/pipeline/filtros_eurostat.py`), com sexo, idade, escolaridade, nacionalidade, atividade… O programa só grava os filtros depois de confirmar que os valores de Portugal são iguais nas duas em todos os períodos comuns. Resultado em `data/filtros/eurostat-base.json`, servido em `/dados/filtros/eu-<código>.json`.
- Os outros 60 e tal, em que a tabela já tem categorias, ganharam o botão «Comparar» (todas as categorias no mesmo gráfico) e a secção «O último valor por dentro».
- **Rubricas como filtro** (`ESPECIAIS`): renováveis por uso, idade mediana por sexo, população por idades, nível de preços por tipo de bem, balança com o exterior por rubrica, produtividade por hora e por pessoa, consumo público individual e coletivo.
- **SNS por hospital.** Consultas, cirurgias, partos, trabalhadores e dívida vencida de cada hospital ou ULS, e a despesa com medicamentos por região de saúde. A soma dos hospitais dá o total que o site já mostrava.
- **Erros corrigidos.** Em quatro indicadores de contagens, o total da União Europeia aparecia como se fosse a média («abaixo da média da UE»): deixou de se comparar. Nas taxas por sexo (mortes por 100 mil habitantes), homens e mulheres apareciam como partes de um todo: agora aparece cada taxa no seu valor. As nacionalidades e as atividades económicas passaram a estar ordenadas pelo valor.
- Ao comparar categorias sem ordem própria, o gráfico abre com as cinco maiores. As séries com dois ou três anos abrem em barras, desde o zero.

## Cinco simuladores novos, filtros do Banco de Portugal e escalas de cor (22 de dezembro de 2026)

- **Simuladores novos** (`lib/trabalhoCalc.ts`, `components/simuladores/`): recibos verdes, subsídio de desemprego, compensação no fim do contrato, idade da reforma e Certificados de Aforro. As regras são as de 2026 nas páginas da Segurança Social, da Autoridade Tributária, da DGERT, do IGCP e do gov.pt; cada página diz como se calcula e de onde vem. O esqueleto comum é `PaginaSimulador.tsx`.
- **Filtros do Banco de Portugal.** `filtros_bportugal.py` passou a guardar também os valores de cada categoria (`data/filtros/bp-<indicador>.json`), servidos em `/dados/filtros/<indicador>.json` só quando se usa um filtro. São 16 indicadores: finalidade, prazo, instrumento, país, atividade, valor do empréstimo, fixação da taxa e de quem é o depósito. Divide-se por um filtro de cada vez, porque as séries publicadas são essas.
- **Escalas de cor.** Mais escuro é sempre mais extremo, também no modo escuro. Estavam ao contrário no modo escuro os quadros de calor, os incêndios, o mapa do mundo, o clima, os inscritos, os óbitos por semana, a nuvem do território, a qualidade do ar e as estações meteorológicas.
- **Mapa da previsão** com aproximar e afastar.
- **Gráfico principal.** Os nomes compridos ao fim das linhas partem-se em até três linhas, em vez de encolherem o gráfico.
- **Portugal no mundo** passou de 38 para 71 indicadores do Banco Mundial, em quatro temas; a série de cada um pede-se só quando é precisa (`/dados/mundo/<código>.json`).
- **Componentes do PIB** nos filtros do crescimento, do PIB real e do nominal, do consumo, do investimento, das exportações e das importações.
- **Revisão página a página** em computador e telemóvel: a lista dos maiores investimentos do PRR (tinha as colunas trocadas), os nomes das manchas nos gráficos empilhados (só onde cabem), as listas de cada tema com a evolução em grande, as ligações do mesmo assunto em pastilhas, a água de cada bacia na página inicial, os quadros mais curtos no telemóvel, o resultado dos simuladores sempre à vista e «Encontrar concelhos» já com um exemplo.
- **Cabeçalho.** Entre 1180 e 1320 píxeis o menu não cabia e a página ganhava deslocamento lateral. O menu completo aparece a partir de 1270; abaixo disso fica o botão «Menu».

## A máquina do tempo refeita, mais infográficos e as causas de morte (22 de dezembro de 2026)

- **Máquina do tempo**: um palco que muda de tom com a época, a população por idades de cada ano desde 1960 com o ano de comparação por cima, quem governava, as eleições do ano, o valor do dinheiro e 123 séries em gráficos pequenos presos ao mesmo ano. A fita dos anos arrasta-se com balanço; o ano fica no endereço (`?ano=1986&com=2025`). Dados novos em `pipeline/maquina.py` (Eurostat `demo_pjan` e Banco Mundial). O valor do dinheiro usa a inflação média anual do INE.
- **Portugal em infográficos**: de 22 para 38 desenhos, em nove capítulos: saúde, território, contas do Estado, combustíveis, eletricidade, barragens, fogo, Parlamentos, participação, governos, telefones, automóveis. As frases saem dos números e mudam com eles.
- **De que se morre** (`/causas-de-morte`): os óbitos por causa, idade e sexo desde 2011 (Eurostat `hlth_cd_aro`), em `pipeline/causas_morte.py`.

## O dinheiro público e as emissões, com quatro páginas novas (22 de dezembro de 2026)

- **Contas do Estado** (`/contas-do-estado`): de onde vem e para onde vai cada euro das administrações públicas, ano a ano desde 1995, num só desenho em que a largura de cada faixa é o valor. A régua dos saldos escolhe o ano; carregar numa faixa abre-a por dentro, com a evolução e a posição entre os 27. Eurostat (`gov_10a_exp`, `gov_10a_taxag`, `gov_10a_main`), em `pipeline/contas_estado.py`.
- **Apoios públicos** (`/apoios-publicos`): as subvenções que as entidades públicas comunicam à Inspeção-Geral de Finanças, de 2020 a 2025: quem dá, em blocos que se abrem, quem recebe, os maiores apoios com a finalidade, o mapa das câmaras e a procura por entidade. As pessoas singulares só se somam. As garantias do Fundo de Contragarantia Mútuo ficam de fora, por não serem dinheiro entregue. `pipeline/subvencoes.py`.
- **Benefícios fiscais** (`/beneficios-fiscais`): o imposto que as pessoas coletivas deixaram de pagar, por imposto e por benefício, e as maiores beneficiárias, com procura. Autoridade Tributária, `pipeline/beneficios_fiscais.py`.
- **Emissões industriais** (`/emissoes-industriais`): as emissões verificadas de cada central, fábrica e companhia aérea desde 2008, no mapa, por setor e numa lista que troca de ordem com os anos. Registo da União (Comissão Europeia) e localização da APA, `pipeline/emissoes.py`.
- Peças novas: `components/graficos/LinhaAnos.tsx` (linhas anuais com o valor junto ao cursor), `components/graficos/Blocos.tsx` (blocos proporcionais que se abrem), `lib/blocos.ts`, `lib/nomeEntidade.ts` (nomes em maiúsculas passados a forma legível) e `pipeline/folhas.py` (leitura em corrente de XLSX grandes, sem bibliotecas).
- O mapa do site (`sitemap.xml`) sai agora do mesmo sítio que o menu (`lib/areas.ts`): uma página nova no menu entra sozinha.

## O site por áreas, a meteorologia e os filtros das fontes (22 de dezembro de 2026)

- **Menu e páginas por áreas** (`web/lib/areas.ts`, o único sítio com o mapa do site): Indicadores, Tempo e ambiente, Território,
  Política, Europa e mundo, Simuladores e Explorar, cada uma com grupos. Serve o menu (`components/navegacao`), a barra com as páginas
  do mesmo grupo, o rodapé, a página inicial e os índices. Uma página nova tem de entrar aí.
- **Página inicial**: sem azulejos; mapa vivo dos 308 concelhos que muda de indicador (`components/inicio/MapaVivo.tsx`), as áreas com
  dados do dia (`Portas.tsx`) e o barómetro do que melhorou e piorou (`Barometro.tsx`), em vez do painel de ladrilhos.
- **Meteorologia é uma área** (`app/meteorologia/layout.tsx`, `ceu.css`): páginas Agora, Previsão, Avisos, Mar, Clima, Lua e Sismos, com
  as cores do céu. O mapa (`components/meteorologia/mapa`) tem temperatura do ar, do solo e do mar, vento, rajadas, chuva, nuvens,
  pressão e ondas (previsão aberta do ECMWF, de três em três horas) e as imagens do Meteosat (EUMETSAT). O tempo de um ponto vem do
  Open-Meteo, pedido pelo navegador; se ele falhar, dos campos do mapa. As ligações antigas (#mt-…) reencaminham.
- **Ramo `tempo`**: os campos do mapa ficam num ramo à parte, sempre com um só commit (`.github/workflows/tempo.yml`,
  `python -m pipeline mapas-tempo`, `requirements-tempo.txt`), e o site lê-os por `/fonte/tempo` (`web/api/tempo.mjs`).
- **Filtros das fontes** (`data/filtros`, `python -m pipeline filtros`, uma vez por dia): sexo, idade, região, tipo… em cada indicador do
  Eurostat e do INE, por cima do gráfico (`components/porDentro/EvolucaoFiltros.tsx`), com o último valor por categoria
  (`PorDentro.tsx`). Os mapas do INE têm os filtros do próprio quadro (`MapaFiltros.tsx`).
- **Mapas**: todos se aproximam e afastam (`MapaZoom`); os mapas por concelho mostram Portugal, só o continente, só a Madeira ou só os
  Açores; nas páginas da Madeira e dos Açores aparece só a região. O valor aparece junto ao cursor em todo o site (`components/Dica.tsx`).
- **Rede dos contratos** (`components/contratos/lupa/Rede.tsx`): cores planas, aproximar, arrastar e nomes que aparecem com o espaço.

## O Parlamento volta a atualizar-se (22 de dezembro de 2026)

- **Os endereços dos ficheiros** da Assembleia ficam em `data/parlamento/enderecos.json` (nome do ficheiro → endereço em
  app.parlamento.pt), para todas as recolhas: `parlamento_ficheiros.py`. Quando a página que os lista responde, atualizam-se; quando
  recusa (403 desde 17 dez.), usam-se os guardados. Já lá estão `InformacaoBaseXVII_json.txt` (deputados e grupos) e
  `IniciativasXVII_json.txt` (iniciativas e votações), copiados à mão da página, e a recolha voltou a correr com eles.
- Já lá estão também `AgendaParlamentar_json.txt`, `OrgaoComposicaoXVII_json.txt`, `DiplomasXVII_json.txt`,
  `RequerimentosXVII_json.txt`, `PeticoesXVII_json.txt`, `RegistoBiograficoXVII_json.txt` e
  `OEPropostasAlteracao2027Or_json.txt`: tudo lido a 22 dez., já não falta nenhum. O Orçamento de 2026 está fechado e fica como estava.
- Um endereço novo em `enderecos.json` publica o site logo, sem esperar pela janela das 6 horas (`ignorar-publicacao.mjs`).
- **Aviso por página**: `AvisoParagem` diz só os conjuntos parados que a página mostra. A agenda e as comissões deixam de depender uma
  da outra; a agenda guarda também o dia em que foi lida (`lido`).
- **Resumo das falhas**: um prazo para cada ficheiro da Assembleia, e outro (21 dias) para as votações sem registos novos: não se sabe
  se o endereço guardado continua a servir a versão mais recente do ficheiro.

## O movimento e o espaço das páginas (22 de dezembro de 2026)

- **Movimento num só sítio** (`lib/movimento.ts`, ligado em `components/Movimento.tsx`): quando um gráfico chega ao ecrã, as linhas
  traçam-se, as barras crescem da base, os pontos aparecem da esquerda para a direita e os mapas de cima para baixo, uma vez e em
  menos de 1,4 s. Reconhece as marcas (SVG, canvas e barras em HTML) sem ser preciso mexer em cada componente; um gráfico novo já o
  tem. Fora disto: `data-sem-movimento`. Um gráfico com mais de 300 marcas (90 no telemóvel) entra inteiro, com uma varredura.
- **Listas**: quando muda um filtro ou a ordem, cada linha desliza do lugar antigo para o novo (posições tiradas antes do clique).
- **Mudanças de valor**: `app/movimento.css` põe transições nas marcas; com o rato em cima do gráfico não há, porque aí há réguas que
  seguem o ponteiro.
- Com «reduzir movimento» no aparelho, nada disto corre. O que já está à vista na primeira carga não se esconde para voltar a
  aparecer. A imagem de partilha espera pelo fim das entradas (`lib/revelar.ts`), por isso nenhuma pode passar de 1,5 s.
- **Cabeça das páginas**: no computador, o título fica à esquerda e o resumo à direita. Matrizes, cartões, notas e listas ocupam a
  largura toda; a árvore das contas abre logo até à terceira coluna.
- **Prefixos das classes**: as folhas de estilo vão todas juntas. A 21 de dezembro, `.ob` do Parlamento desarrumou «O tempo nas
  estações», na Meteorologia. `pipeline/tests/test_css.py` falha quando duas folhas definem a mesma classe.

## A auditoria dos valores deixou de esperar por uma fonte parada (22 de dezembro de 2026)

- A auditoria esgotou os 40 minutos duas vezes sem dizer nada: cada pedido a uma fonte que não responde demora minutos. Ao fim de
  quatro falhas seguidas, a fonte deixa de ser perguntada e as linhas ficam como «erro», com o motivo (`FALHAS_SEGUIDAS`).

## Concursos abertos, alterações a contratos, filtros e o orçamento da UE (22 de dezembro de 2026)

- **Concursos abertos** (`/contratos/concursos`): `pipeline/contratos_anuncios.py` lê o conjunto «Anúncios» do IMPIC e escreve
  `data/contratos/concursos.json` e `concursos-lotes.json`. Cada concurso tem o prazo para entregar propostas, o preço base, os
  lotes, o critério, o prazo de execução e a ligação ao Diário da República. Só entram os que ainda aceitam propostas no dia em que
  se vê a página. O ficheiro muda cerca de duas vezes por semana: um concurso publicado ontem pode ainda não estar cá, e a hora
  exata confirma-se no anúncio. «Do anúncio ao contrato» usa o número do anúncio, que vem no contrato.
- **Alterações a contratos** (`/contratos/alteracoes`): `pipeline/contratos_alteracoes.py` junta o conjunto «Modificações
  Contratuais» aos contratos. `modifContratoPrecoAlterado` é o preço total depois da alteração, e não a diferença. Quando o preço
  novo é dez ou mais vezes o anterior (ou um décimo ou menos), a alteração fica assinalada como «valor por confirmar» e fora das
  somas. A lista vai por trimestres (`alteracoes-AAAA-tN.json`), que só se reescrevem quando mudam.
- **O que ficou de fora**: contratos a terminar. A data do fim não vem nos dados; seria a da celebração mais o prazo, uma
  estimativa que ignora suspensões e prorrogações.
- **Filtros** (`components/filtros`): o mesmo painel em todas as listas, com o estado no endereço, para se poder partilhar a lista.
  No telemóvel só a procura fica à vista. Usam-no: concursos, alterações, contratos recentes, contratos das câmaras, finanças das
  câmaras, fundos europeus, votações, deputados, Diário da República, calendário das publicações, combustíveis (marca) e hospitais
  (região). O valor inicial de um filtro não aparece no endereço. As chaves não se podem repetir na mesma página: em `/parlamento`
  há duas listas (`autor`, `grupo`… nas votações; `deputado`, `circulo`, `partido` nos deputados).
- **Quem paga e quem recebe na UE** (`/europa/orcamento`): `pipeline/orcamento_ue.py` lê a folha «EU spending and revenue» da
  Comissão, de 2000 ao último ano. Saldo = o que o país recebeu do orçamento menos o que pagou, sem o NextGenerationEU (que se pode
  juntar no botão) e com as despesas administrativas, que a Bélgica e o Luxemburgo recebem por lá estarem as instituições. A
  Comissão não publica um saldo oficial; a página diz como a conta é feita.
- **Os jovens e a casa** (`/habitacao/jovens`): `pipeline/jovens_casa.py` (Eurostat `ilc_lvps09` e quadro B3 do HFCS, do BCE) mais
  as séries do Eurostat que já existiam. Os valores por tipo de ocupação dos jovens em Portugal vêm do Boletim Económico do Banco
  de Portugal de dezembro de 2026 e estão em `lib/jovensCasa.ts` (`REGIMES_JOVENS`): foram copiados à mão, porque o site do Banco
  recusa pedidos automáticos (403), e só mudam quando houver novo boletim.
- **Europa e mundo**: três vistas de cada indicador (régua, mapa e ano a ano) e «O retrato de Portugal»; 17 indicadores por região
  da UE e 38 do Banco Mundial, com frases automáticas (`lib/retratoEuropa.ts`, `lib/retratoMundo.ts`, `lib/regioesUE.ts`).

## Meteorologia, Hoje e o clima desde 1980 (21 de dezembro de 2026)

- **Meteorologia**: «Cada concelho, dia a dia» junta a máxima, a mínima e a chuva de cada concelho num mapa com uma fita dos
  últimos 30 dias (`components/clima/TempoConcelhos.tsx`), em vez das barras da chuva. «O que o tempo diz» são frases escritas por
  regras (`lib/analiseTempo.ts`). «O calor e o frio desde 1980» usa os graus-dia mensais do Eurostat por sub-região
  (`components/clima/RiscasCalor.tsx`): uma risca por ano e um quadrado por mês; a cor é o lugar do ano na própria região.
- **Chuva isolada**: a 17 de dezembro o IPMA publicou 251 mm em Matosinhos, sete vezes o que choveu em 95 % dos concelhos. O valor
  fica no mapa como foi publicado, mas um dia com 100 mm ou mais num concelho e mais do triplo do percentil 95 do país não entra
  nas frases, e a página di-lo. O mesmo na qualidade do ar: um valor cinco vezes acima da segunda estação fica fora da frase.
- **Concelhos**: os últimos dias passaram a um meteograma (da mínima à máxima, com a cor da temperatura, e um círculo pela chuva).
  Concelhos, distritos e regiões ganharam as riscas da sua sub-região.
- **Hoje**: «O dia em frases» (`lib/analiseDia.ts`), com os recordes dos valores novos (`lib/recordes.ts`: há quantos anos um
  indicador não estava tão alto ou tão baixo; as séries com quebras não entram). Esta semana: «Há quanto tempo não se via».
- **Combustíveis**: cada posto é um ponto, por distrito ou por marca (`FitasPostos.tsx`), e frases. **Incêndios**: um mapa com
  círculos à mesma escala em todos os anos e um botão que os percorre (`MapaFogo.tsx`), em vez das barras do último ano.
  **Albufeiras**: cada bacia semana a semana. **Praias**: um ponto por praia em vez de barras.

## Parlamento: menos barras, quem vota com quem e uma página por partido (22 de dezembro de 2026)

- `lib/votosParlamento.ts` conta as votações da legislatura: como votou cada partido nas propostas de cada autor, em quantas
  votações cada par votou igual (sem as unânimes) e quantas houve em cada dia. As frases (`analiseParlamento`, `analisePartido`)
  têm as mesmas regras para todos os partidos.
- `/parlamento`: «O plenário, dia a dia» (um quadrado por votação), «O triângulo do voto», «Quem vota com quem» (um partido ao
  centro e os outros à distância a que votam dele), anéis por ministério nas perguntas, círculos em quem pergunta e nas petições.
- `/parlamento/<partido>`: dez páginas, com quem vota, o destino de cada proposta, como os outros votam as suas, os últimos votos,
  as legislativas desde 1975 e os deputados por círculo. Fazem-se sozinhas a partir dos grupos com votos registados.

## Contratos recentes, no país e por concelho (21 de dezembro de 2026)

- `pipeline/contratos_recentes.py` escreve `data/contratos/recentes.json` na mesma passagem pelos ZIP que faz «Contratos à lupa»:
  todos os contratos publicados nos últimos dez dias do ficheiro e os últimos 25 com local de execução em cada concelho. O
  ficheiro do IMPIC muda cerca de duas vezes por semana; os dias que lhe faltam vêm do portal (31 de dezembro). Quando o contrato é com uma pessoa singular, sai a descrição do CPV em vez
  do objeto, porque há entidades que lá escrevem o nome da pessoa.
- `/contratos/recentes`: a fita dos dias, o mapa dos concelhos, a procura e os filtros. Os dados vêm de
  `/dados/contratos/recentes.json` e de `/dados/contratos/concelho-CCCC.json`. O endereço guarda o concelho (`?concelho=braga`).
- As páginas dos concelhos têm os seis contratos mais recentes para executar no concelho.

## A rede dos contratos (21 de dezembro de 2026)

- `data/contratos/rede.json` (`rede_de_contratos` em `pipeline/contratos_lupa.py`): as 90 entidades com mais valor contratado nos
  últimos três anos e, de cada uma, as oito empresas que mais receberam dela, em dois modos: todos os contratos e sem concurso
  (ajuste direto e consulta prévia). Só entram contratos com uma única empresa vencedora; as pessoas singulares nunca entram.
- `components/contratos/lupa/Rede.tsx` desenha qualquer rede num canvas: uma simulação de forças com começo fixo (os mesmos dados
  dão sempre o mesmo desenho), nomes que não se tapam, pontos que correm da entidade para a empresa e um botão que os pára. Não
  se move com «reduzir movimento» ligado, nem fora do ecrã.
- `RedeContratos.tsx` é a rede do país, com o painel do ponto escolhido; `RedeFicha.tsx` é a rede à volta de uma entidade ou de uma
  empresa, dentro da ficha, feita com as fichas em partes. As entidades ganharam `p` (as empresas que mais receberam em todos os
  procedimentos) e `q` (quantas foram), e as empresas `x` (a divisão do CPV em que mais venderam).
- É uma visualização dos registos, não um modelo que dá notas: o site não calcula um «grau de suspeita».

## Contratos à lupa: os sinais nos contratos públicos (21 dez., noite)

- Pedido do autor: aprofundar os contratos «como forma de vigilância». Página `/contratos/lupa` e `pipeline/contratos_lupa.py`
  (corre a seguir a `contratos`, quando o IMPIC muda os ficheiros: lê os três últimos anos; os mais antigos, só uma vez).
- O tom é neutro por decisão: «um sinal não é uma irregularidade», cada secção tem a regra escrita e cada caso a ligação ao BASE.
  Pessoas singulares nunca pelo nome.
- Sinais: preços dos ajustes diretos em degraus, com o limite da lei de cada época (75 000 € até 2017, 20 000 € de 2018 a
  setembro de 2026, 75 000 € desde 1 de outubro de 2026, Decreto-Lei n.º 177/2026); pares entidade e empresa; contratos com o limite
  de três anos já somado (artigo 113.º, n.º 2); compras seguidas em 30 dias com o mesmo CPV; concorrentes por concurso; razões
  invocadas; preço efetivo ao lado do contratual (diferenças acima do triplo ficam de fora: erros de registo); dias até publicar;
  calendário das assinaturas.
- NIF inválidos (as empresas estrangeiras vêm com «-») identificam-se pelo nome; sem isso, juntavam-se empresas diferentes.
- Procura de entidades e empresas com 15 ou mais contratos nos três últimos anos: fichas em `/dados/contratos/*.json`
  (`?nif=` no endereço). As páginas dos concelhos ligam à ficha da sua câmara.
- `/contratos`: camadas por procedimento, mapa de árvore das 45 divisões do CPV, fitas «quem contrata quem» e círculos em vez de barras.

## Território: páginas das regiões, distritos com o mesmo detalhe dos concelhos (21 dez., noite)

- `/regioes/<slug>` (30: as nove NUTS II e as sub-regiões NUTS III que não coincidem com a sua NUTS II; Algarve, Grande Lisboa,
  Península de Setúbal, Açores e Madeira são uma só página). `lib/grupos.ts`; o concelho → NUTS III vem dos códigos do INE
  (`lib/nuts3Concelhos.json`, indicador 0012841, divisão de 2024). As páginas dos distritos usam o mesmo corpo
  (`components/territorio/PaginaGrupo.tsx`).
- Secções: análise automática (`lib/analiseTerritorio.ts`: pontas, distância ao país, o que mudou em cinco anos, lugares
  ganhos, recordes, diferenças entre concelhos, eleições), perfil em rosa (uma pétala por indicador, o comprimento é o lugar),
  peso no país ao lado do peso na população (distritos), mapa ligado à nuvem dos 308 concelhos com qualquer indicador, matriz dos
  concelhos, votos nas 19 legislativas em camadas, quem ganhou cada câmara desde 1976, contas das câmaras somadas, chuva por
  concelho e por dia, e todos os indicadores.
- A soma dos votos dos concelhos de uma região e a soma das contas das câmaras vão assinaladas como somas.
- As páginas dos concelhos ganham a análise e o perfil. No telemóvel, as tabelas de indicadores mostram quatro linhas e um botão.
- Páginas de distritos e regiões abrem-se por inteiro (sem o ficheiro .txt), como as dos concelhos.
- Pipeline: `temperatura.json` (IPMA, mínima e máxima diárias por concelho, 60 dias) e `clima.json` (Eurostat nrg_chddr2_m,
  graus-dia por mês desde 1980, país e 24 sub-regiões; uma vez por semana), ambos na recolha da meteorologia.
- O INE indica por engano a escala dos milhões em percentagens (0014153): a escala é ignorada quando a unidade é % ou ‰.

## Gráficos com a forma que os dados pedem, e análises automáticas (21 dez., noite)

- Pedido do autor: menos barras. Peças novas em `components/graficos` (cores e ordem escolhidas com o verificador de
  daltonismo, nos dois temas): áreas empilhadas (a composição ao longo dos anos), mapa de calor (tipo de obra × ano),
  cem moedas («de cada 100 euros»), bolhas (quanto mudou em percentagem e em dinheiro), cascata (dos rendimentos ao
  resultado), dois blocos do mesmo tamanho (balanço, mapa de árvore), manómetro e linha (dívida e limite da lei), dias de
  calendário (prazo de pagamentos), quadrados com desenho (FFD) e nuvem de pontos (as 308 câmaras numa linha).
- Análises automáticas (`lib/analiseContas.ts`, `components/Analise.tsx`): frases escritas por regras a partir dos dados
  publicados (posições, pesos, recordes, sequências), sem opinião nem estimativas. Mudam com os dados.
- Os nomes compridos (Entroncamento) deixam de transbordar no telemóvel ao lado do brasão.

## Contas das câmaras em detalhe, desde 2003 (21 dez.)

- Página nova para cada câmara, `/financas-das-camaras/<concelho>` (308): receita, despesa e investimento por tipo em cada
  ano desde 2003, com o peso de cada rubrica e o mesmo peso nas contas de todas as câmaras; as rubricas que mais subiram
  e desceram de um ano para o outro; a árvore das contas; as transferências do Orçamento do Estado do ano e o FFD; o
  balanço e a demonstração dos resultados desde 2020; a dívida, o prazo de pagamentos e os trabalhadores
  (`components/autarquias/PaginaContasCamara.tsx`, dados em `lib/contasLongas.ts`).
- Comparador novo, `/financas-das-camaras/rubricas`: qualquer das 888 rubricas (receita, despesa, balanço e resultados) nas
  308 câmaras, com a soma de cada ano, o mapa e a ordem, em euros ou em peso na receita, na despesa ou no ativo da câmara.
  Um ficheiro por rubrica em `/dados/rubricas`; a escolha fica no endereço (`?rubrica=d0202180000&medida=peso`).
- Página nacional: as contas de todas as câmaras desde 2003, as transferências do Orçamento do Estado, a soma dos balanços
  e ligações para cada câmara e para o comparador. A lista «Todas as câmaras» passa a abrir as contas de cada uma.
- Contas de 2003 a 2019 (`pipeline/contas_historico.py`, `python -m pipeline contas-historico`, à mão: são contas fechadas):
  102 ficheiros ODS da DGAL, em POCAL, com a mesma classificação económica (DL 26/2002) das contas desde 2020. Em cada
  município e ano, a soma dos capítulos tem de dar o total publicado (2 € de tolerância): deu em todos. De 2015 a 2019
  confirmou-se também com os quadros do total da receita. O que falta na fonte: Setúbal em 2006; Amadora, Santa Cruz e
  Tomar em 2007. Investimento por tipo sem valores, porque as rubricas publicadas não somam o total: Lisboa em 2006,
  Barrancos e Alcochete em 2004.
- Atenção aos códigos que mudaram de sentido: até 2006, 06.03.01.01 a 03 eram o Fundo Geral Municipal, o Fundo de Coesão
  Municipal e o Fundo de Base Municipal; só desde 2007 são o FEF, o FSM e a participação no IRS (`LONGAS`).
- Balanço e resultados (`pipeline/autarquias_balanco.py` → `balanco.json`, com a recolha `financas-locais`): ativo igual a
  património mais passivo e o mesmo resultado líquido nos dois mapas em 308 câmaras e 6 anos, com uma exceção na própria
  fonte (Póvoa de Varzim, 2020), dita na página.
- Orçamento do Estado (`transferencias_oe.json`): Mapa 12, em PDF; a soma dos municípios dá ao euro os totais que a DGAL
  cita da lei (o FEF da lei inclui o excedente do artigo 35.º). Cada ano novo junta-se aos anteriores.
- A DGAL escreve «Vila Praia da Vitória» nalguns ficheiros: passa a ser reconhecida em todas as leituras.
- Nada de valores por habitante (seria um cálculo do site): para comparar câmaras de tamanhos diferentes há o peso.
- As páginas das contas abrem-se por inteiro, como as dos concelhos (sem o ficheiro de navegação do Next.js).

## Parlamento parado desde 17 dez., migrações e matriz de votos (21 dez.)

- Desde 17 dez. às 17h55 as páginas de dados abertos em www.parlamento.pt respondem 403 aos pedidos automáticos (no
  GitHub e aqui); não se contorna a recusa (nada de fingir um navegador). As páginas com esses dados (Parlamento,
  agenda, Presidente, Orçamento) mostram um aviso com a data da última leitura (`AvisoParagem`, só com três dias ou mais
  de paragem). O endereço direto dos ficheiros (app.parlamento.pt, que responde) passa a ficar guardado em
  `legislatura.json` (`enderecos`) e serve quando a página que os lista não responder; ainda não há nenhum guardado,
  porque só se passou a guardar agora. O Governo (portugal.gov.pt) deixa de depender da Assembleia.
- O «Resumo das falhas» passa a correr todos os dias e a ver também as outras recolhas (15 ficheiros, cada um com o seu
  prazo): quando falhavam só deixavam um aviso nos registos.
- Migrações: a nota de «Outros motivos» dizia que incluía as autorizações de longa duração, o que nem o Eurostat nem a
  AIMA dizem; passa a ter a definição do Eurostat (guia técnico RESPER). As secções das autorizações de residência
  dizem a fonte: Eurostat, com os registos da AIMA.
- «Quem vota a favor de quem»: imagem de partilha desenhada de raiz (a da matriz do Orçamento, `lib/imagemMatriz.ts`),
  com exemplo de leitura, a data da última votação e a nota da conta.

## Recolha das 19h17 de 21 dez. (falhou a gravação)

- O passo «gravar» parou em `estado.json: ficheiro demasiado grande`: com as séries novas, o ficheiro passou os 5 MB
  que a verificação aceita, e todas as recolhas seguintes falhariam. O `estado.json` passa a ter uma série por linha
  (`escrever_json_por_linhas`, 3,8 MB em vez de 5,0 MB) e um limite próprio de 25 MB; qualquer ficheiro que chegue a
  80 % do limite dá um aviso na execução, antes de poder parar a gravação.
- Os dados dessa recolha (718 ficheiros) foram recuperados do artefacto da execução, com as mesmas verificações.
- Nessa noite o INE não respondeu a muitos pedidos (58 séries com falha, outras adiadas pelo tempo máximo de 30 min).
  Em cada fonte, passa a perguntar-se primeiro pelas séries há mais tempo por verificar: as adiadas vão à frente na
  recolha seguinte, em vez de ficarem sempre para o fim as mesmas.

## Painéis temáticos: habitação, trabalho e conjuntura (21 dez.)

- Painéis num só sítio, com o mesmo modelo (`lib/paineis.ts`, `components/PainelTematico.tsx`, `components/painel.css`):
  `/habitacao` (mercado da habitação), `/trabalho` (mercado de trabalho: emprego, desemprego, ofertas e vagas,
  salários, condições de trabalho) e `/conjuntura` (conjuntura económica: atividade, preços, consumo e confiança,
  juros e crédito, contas com o exterior, finanças públicas). Para acrescentar um painel ou um cartão, basta a
  configuração em `lib/paineis.ts` (páginas do site, uma linha de uma página ou séries do Banco de Portugal).
  No menu Explorar, nas ligações dos temas, no mapa do site e na procura.
- Títulos das páginas, RSS e incorporações: «em Portugal» deixa de ir atrás de nomes que já dizem de onde são os
  valores ou que não são de Portugal (Euribor, €STR, taxa do BCE, câmbio do euro, «Competitividade de Portugal…»);
  nas comparações «na Zona Euro», o título diz que o valor é o de Portugal (`nomeEmPortugal` em `lib/texto.ts`).
- Casas vendidas por domicílio fiscal do comprador (INE 0012785, Dim4: 1 Portugal, 2 outro país da UE, 3 fora da
  UE): variantes da página `transacoes` (parte do total; a linha base chama-se «Todos os compradores») e dois cartões
  no mercado da habitação. Os compradores estrangeiros não se somam (seria um cálculo do site): ficam as duas partes.
- Cada secção dos painéis tem a nota «Fontes: …» (as entidades dos cartões, por ordem alfabética), que vai também
  para as imagens de partilha. Os painéis entram na lista «Explorar o Lusómetro» da página inicial.
- Títulos dos distritos: «Distrito de Lisboa em números», para não repetir o título do concelho com o mesmo nome.
- Banco de Portugal: TAEG dos novos créditos à habitação (no painel, nas taxas de juro) e juro médio do crédito à
  habitação em curso (stock). Correção: os cartões da Euribor a 6 e 12 meses não apareciam (os ids das linhas estão
  em minúsculas); um cartão que não se encontre passa a dar aviso na compilação («Painel …: sem dados para …»). As
  ligações das secções ficam fora das imagens de partilha.
- Glossário: crédito vencido, amortização antecipada, TAEG; «Taxa variável e taxa fixa» passa a «Taxa variável, fixa e
  mista».
- Preço das casas novas e usadas (Eurostat prc_hpi_q, purchase DW_NEW e DW_EXST): variantes da página
  `preco-das-casas` (a linha base chama-se «Todas as casas») e dois cartões no mercado da habitação.
- Mercado da habitação: secção nova «O peso da casa na vida das famílias» (peso da habitação no rendimento, sobrecarga,
  sobrelotação, casas sem aquecimento adequado, casa própria, jovens em casa dos pais e idade de saída) e a reabilitação
  na construção. Conjuntura: secções novas «Empresas» (volume de negócios, produção na construção, empresas criadas,
  insolvências, clima económico, confiança na indústria) e «Energia e combustíveis», e mais importações de serviços e
  remessas dos emigrantes nas contas com o exterior.
- Cada painel tem imagem de partilha da página inteira ao lado do caminho, com nove cartões escolhidos em
  `imagem` (em `lib/paineis.ts`); a nota do crédito vencido por região passa a usar a explicação do catálogo do
  Banco de Portugal.
- Banco de Portugal: crédito às empresas vencido por região (NUTS II, grupo `vencido-empresas-regiao`). Na conjuntura,
  o crédito ao consumo vencido e o crédito às empresas vencido por região aparecem depois dos cartões
  (`regioesNoFim`).
- Bandeiras dos códigos do comércio externo: XU (Reino Unido sem a Irlanda do Norte) com a do Reino Unido, XS com a
  da Sérvia, XC e XL (Ceuta e Melilha) com a de Espanha; XI (Irlanda do Norte) fica sem bandeira. Antes, as páginas
  das exportações e importações de bens pediam uma imagem que não existe.
- Glossário: «Taxa de esforço (DSTI)», com o limite de 45 % da recomendação macroprudencial n.º 1/2026 do Banco de
  Portugal (desde 1 de agosto de 2026).
- Páginas mais leves: as pequenas linhas (`components/Sparkline.tsx`) ficam, nas séries longas, com o valor mais
  baixo e o mais alto de cada intervalo de dois píxeis (a taxa do BCE diária de dez anos tinha 100 KB numa só linha)
  e, com um ponto a cada 4 píxeis ou menos, segmentos retos em vez de curvas (o mesmo desenho, um terço do tamanho).
  A conjuntura passou de 920 KB para 509 KB (102 KB comprimida) e o mercado da habitação de 767 KB para 460 KB.
- Painéis com as filas cheias (três cartões por fila): taxas de juro do crédito à habitação com as renegociações, as
  transferências e a Euribor a 3, 6 e 12 meses; construção com a produção na construção e as vendas de cimento;
  finanças públicas com a receita e a despesa públicas; no mercado de trabalho, «Emprego, ofertas e vagas» numa só
  secção. Ligações ao glossário nas secções do mercado da habitação (crédito vencido, amortização antecipada, TAEG,
  Euribor, taxa fixa, mista e variável, taxa de esforço). As 42 imagens de partilha das secções dos três painéis
  (WebKit e Chromium) ficam entre 0,5 e 1,12 de altura por largura.
- Imagens de partilha com números em destaque (`itemDeResumo`): nas séries diárias e semanais, a pequena linha usa o
  último valor de cada mês (40 meses), em vez dos últimos 40 dias (a taxa do BCE aparecia como uma linha reta).
- Página inicial: por baixo dos indicadores principais, ligações aos três painéis («Os números de um tema, lado a
  lado»). Painéis: os textos das secções dizem o que os cartões mostram (a taxa de desemprego é do Eurostat, não do
  INE); no desemprego, ligação à taxa de desemprego por região do INE (0012136).
- Mercado da habitação: «Vendas e preços» (12 cartões, imagem de partilha muito alta) passa a duas secções, «Casas
  vendidas» (todas, por domicílio fiscal do comprador, valor médio e peso do crédito) e «Preços e rendas»; o preço das
  casas face ao rendimento e o aumento das rendas passam para «O peso da casa na vida das famílias». As 18 imagens de
  partilha das secções (WebKit e Chromium) ficam entre 0,6 e 1,07 de altura por largura.
- Banco de Portugal (BPstat, com dados do INE): peso do crédito bancário no valor das casas vendidas (13201808) e valor
  médio de venda das casas, todas, novas e usadas (grupo `valor-medio-venda`), no mercado da habitação, nas vendas e
  preços. Os cartões de séries do Banco de Portugal com dados de outra entidade dizem «Banco de Portugal / INE».
- Imagens de partilha da caixa do último valor: o subtítulo diz de onde é o valor («Alentejo: o último valor…» no
  crédito vencido por região do Banco de Portugal) e deixa de dizer «Portugal» na Euribor, na €STR, na taxa do BCE,
  no câmbio do euro e na curva de rendimentos (`valoresDePortugal` em `lib/texto.ts`, prop `onde` do `Destaque`).
- Mercado da habitação, prestações: a nota da secção explica porque a prestação média do Banco de Portugal (créditos
  para a casa onde a família vive) e a do INE (todos os contratos de crédito à habitação) não são iguais.
- Recolha: as verificações de todas as séries do INE passam a ser às 11h, 14h e 19h de Lisboa (eram 11h, 15h e 19h),
  as horas das recolhas do workflow «Dados» (6h17, 11h17, 14h17 e 19h17). Com as 15h, a recolha das 14h17 não
  verificava o INE e um valor que o INE pusesse na API depois das 11h17 só entrava às 19h17 (aconteceu a 21 dez. com
  a prestação média de novembro).

## Mercado da habitação (/habitacao) e mais séries do Banco de Portugal (21 dez.)

- Página nova `/habitacao` (`app/habitacao/`, `lib/painelHabitacao.ts`): o mercado da habitação num só sítio, por
  secções (incumprimento e dívidas, crédito, taxas de juro, taxa fixa/mista/variável, prestações, vendas e preços,
  construção). Cada cartão é um indicador que já existe no site (página própria, uma linha de uma página, como a
  Euribor a 12 meses, ou uma série do Banco de Portugal), com o valor e a variação que essa página mostra e a
  ligação para ela; nada se calcula de novo. Cartões dos indicadores principais (`.momento-grelha`, um pouco mais
  pequenos), botão de partilha em cada secção, valores confirmados na fonte ao abrir (NumerosVivos). No menu
  Explorar, nas ligações do tema Habitação, no mapa do site e na procura.
- Crédito à habitação vencido: o BPstat só publica o rácio por região (NUTS II, pela residência do devedor), sem o
  total do país; a página mostra as 9 regiões, com o mesmo mês do ano anterior.
- Séries novas do Banco de Portugal (`catalogo/bportugal-indicadores.json`, 98 no total): crédito à habitação em
  curso (stock); prestação mensal do crédito à casa própria permanente (média e percentis 10 a 90); amortizações
  antecipadas totais e parciais; novos créditos por finalidade; crédito em curso por indexante; juro dos contratos
  novos, das renegociações e das transferências; crédito à habitação e ao consumo vencido por região. Juros do
  Banco de Portugal com a unidade «% ao ano».
- Três páginas novas com a comparação na Zona Euro (BCE, estatísticas de taxas de juro MIR, os 21 países e a média):
  custo dos novos créditos à habitação (indicador compósito), custo dos novos empréstimos às empresas (compósito) e
  juro dos novos créditos ao consumo (sem os Países Baixos, que deixaram de publicar em 2002). Para Portugal, o
  Banco de Portugal publica valores próximos com método próprio; a página explica a diferença e não os junta.

## Imagens de partilha das secções no telemóvel (19 dez.)

- No iPhone, as imagens de partilha das secções saíam minúsculas e sem bandeiras: o Safari ignora o viewBox do SVG
  no foreignObject com estas cópias, desenha-as ao tamanho natural num canto do quadro e perde as imagens. A escala
  passa para um `transform: scale` dentro do foreignObject (`lib/capturaDom.ts`), e o SVG é desenhado três vezes,
  com pausas, para o Safari ter as imagens prontas. Com o transform, o Safari estraga as sombras de fora (mancha
  cinzenta ao lado dos botões): nas cópias do Safari passam a filtro `drop-shadow` (só em elementos com fundo); as
  de dentro ficam. O «zoom» também amplia, mas no Safari muda a medida das letras e parte rótulos em duas linhas.
- No telemóvel a página está arrumada numa coluna, e as secções davam tiras altas e estreitas. Com ecrã com menos de
  1000 px, a secção é fotografada na mesma página aberta escondida à largura de computador (1280 px, num iframe:
  `lib/vistaLarga.ts`), com as escolhas feitas na secção (botões, listas, caixas) passadas para lá; se falhar, fica
  a página à vista. A página escondida não conta nas estatísticas nem recarrega com versão nova. Para isso, os
  cabeçalhos em `web/vercel.json` passam a deixar a página abrir-se num iframe do próprio site (`frame-ancestors
  'self'`, `X-Frame-Options: SAMEORIGIN`); outros sites continuam sem poder (o que está em `/incorporar` é à parte).
- A imagem começa a preparar-se quando o menu de partilha abre (no telemóvel leva uns segundos, e o «Enviar imagem»
  tem de chamar o envio pouco depois do toque).
- Moldura adaptável (`lib/imagemSeccao.ts`, `comMoldura` em `lib/imagemRanking.ts`): a largura segue o conteúdo
  (760 a 1200 px), o conteúdo pequeno é ampliado até 2 vezes, e a densidade desce nas imagens muito altas para ficar
  abaixo do limite de píxeis do iPhone.
- Secções muito altas (listas compridas: hospitais do melhor para o pior, máximos e mínimos do ano, votações, painel
  de indicadores) arrumam-se em 2 a 4 colunas, cortadas nos espaços entre linhas, para a imagem ficar perto do
  quadrado; sem cortes bons (um mapa alto), fica numa coluna.
- O que só se desenha ou anima ao entrar no ecrã (contadores e gráficos dos infográficos) sai a zeros na imagem se
  ainda não tinha passado pelo ecrã: `lib/revelar.ts` regista os IntersectionObserver da página (instalado no
  arranque, em `AtualizarVersao.tsx`) e, antes da fotografia, dá como à vista os da secção e espera pelas animações;
  depois repõe o estado verdadeiro. Na fotografia, `content-visibility: auto` (grupos do painel) fica desenhado.
- Também: o título só com uma ligação ao lado (concelhos, distritos, regiões) passa a usar o bloco à volta (que tem
  o seu próprio botão de partilha do mapa); o que vem antes do título na mesma caixa fica de fora (a caixa de escolher
  o hospital); traços só de alguns lados da secção (separadores) ficam de fora da imagem.

## Desemprego dos imigrantes: nomes das linhas (18 dez.)

- Com as linhas por país de nascimento, a linha principal chamava-se «Portugal» e parecia o país todo; é a dos
  imigrantes todos (nascidos no estrangeiro). Passa a «Todos os imigrantes» (`rotulo_categoria`), e a dos nascidos em
  Portugal a «Nascidos em Portugal (não imigrantes)»; nomes das séries «Taxa de desemprego em Portugal: …».
- Imagem de partilha dos gráficos (`lib/imagemGrafico.ts`): com título do eixo e faixas de contexto, os nomes das
  faixas descem uma linha (encostavam ao título) e, quando dois se sobrepõem, o segundo passa para uma segunda linha.

## Taxa de juro do BCE: mudança já decidida (18 dez.)

- O BCE decidiu a 17 dez. subir as taxas (depósito 2,75 %, refinanciamento 2,90 %), com efeitos a partir de 23 dez.;
  a série diária do BCE só tem o valor novo nesse dia, e a página mostrava 2,50 % (certo, mas sem aviso).
- Recolha nova `pipeline/bce_taxas.py` (nas `extras`): lê o quadro oficial das taxas diretoras (linhas «with effect
  from» depois de hoje) e o canal RSS de comunicados («Monetary policy decisions», até 21 dias antes) e grava
  `data/bce/taxas-anunciadas.json` só quando muda. Quadro com forma inesperada: falha e fica o ficheiro anterior.
- A página Taxa de juro do BCE mostra a nota «Já decidido pelo BCE» (`components/banca/DecisaoBce.tsx`,
  `lib/bce.ts`) enquanto a data de entrada em vigor for depois do último dia da série; com ligação ao comunicado em
  português. Testes em `test_bce_taxas.py`. Fontes atualizadas.

## PIB per capita: quadro das paridades de poder de compra (18 dez.)

- A notícia de 17 dez. (INE: 82,2 % da média da UE em 2025, 82,9 % em 2024; 15.º na zona euro, 18.º na UE) não batia
  com a página PIB per capita (81,4 % e 82,3 %), que lia o quadro das contas nacionais `nama_10_pc` (paridades mais
  antigas, valores de Portugal sem mudança desde outubro). A página e a vista Em € PPC passam para `prc_ppp_ind_1`
  (PIB, `VI_PPS_EU27_2020_HAB` e `EXP_PPS_EU27_2020_HAB`), o quadro do indicador principal do Eurostat (`tec00114`),
  com a Zona Euro EA21. O Eurostat publica o índice em números inteiros: 83 % em 2024, 82 % em 2025 (provisório),
  18.º na UE e 15.º na zona euro, como na notícia; o € PPC vem arredondado às centenas. Valores conferidos com a API
  (1 798, sem diferenças). Nota do gráfico Riqueza e desigualdade atualizada.

## Mapa dos epicentros na secção dos sismos (18 dez.)

- A pedido do autor, a secção dos sismos (página Meteorologia) passa a ter o mapa dos epicentros, nas duas zonas em que o
  IPMA os separa: «Continente e Madeira» e «Açores» (`components/meteorologia/MapaSismos.tsx`). Em «Todas» aparecem os
  dois mapas lado a lado (um por baixo do outro no telemóvel); cada zona do seletor mostra só o seu.
- Pontos com as cores, o tamanho e os anéis do gráfico; a escolha é partilhada: passar o rato ou tocar num ponto do mapa,
  do gráfico ou da lista dos sentidos acende-o nos três, com uma onda à volta do epicentro (sem animação com movimento
  reduzido). Na lista dos sentidos, cada sismo é um botão que aproxima o mapa dele. O quadro diz agora as coordenadas.
- Mapa com zoom (`MapaZoom`), nomes das cidades à medida que se aproxima, quadrícula de 5 em 5 graus e a profundidade do
  mar em faixas (200, 1000, 2000, 3000 e 4000 m). Terra e mar: Natural Earth 1:10 milhões (domínio público), gerados por
  `web/scripts/mapa-sismos.py` em `lib/zonasSismos.ts` (zonas e projeção de Mercator, leve) e `lib/mapaSismos.ts`
  (desenho, cerca de 60 KB comprimido, só se carrega quando a secção chega perto do ecrã). Fontes e licenças atualizadas.
- A secção tem agora a sua nota de fonte (IPMA e Natural Earth): a imagem de partilha da secção dizia «observações das
  estações meteorológicas», a fonte do painel do tempo. No tema escuro, os pontos do continente ficam mais claros.
- O quadro do sismo escolhido tem a altura do texto mais comprido (3, 4 ou 6 linhas, conforme a largura): o mapa, o
  gráfico e a lista já não saltam quando se passa o rato por um ponto (no Safari estreito, o salto fazia falhar o clique
  na lista dos sentidos).

## Três indicadores novos sobre jovens e habitação (17 dez., noite)

- A pedido do autor, depois do Boletim Económico do Banco de Portugal sobre os jovens e o acesso à habitação. Todos do
  Eurostat, no tema Habitação, com a Europa (27 países, média da UE e Zona Euro, EA21):
  - **Jovens a viver em casa dos pais** (`ilc_lvps08`, 25 a 34 anos, 2004–2025): Portugal 42,1 % em 2025, Zona Euro
    29,0 %. Conta todos os jovens; o Banco de Portugal conta só os ativos (por isso os 44 % do boletim, do ISFF, não
    coincidem). A subida de Portugal em 2020–2023 (52 % a 56 %) não tem quebra assinalada pelo Eurostat.
  - **Idade média de saída de casa dos pais** (`yth_demo_030`, Inquérito ao Emprego, 2000–2025): 28,8 anos em 2025;
    quebras assinaladas pelo Eurostat em 2003, 2010, 2011 e 2021 (33,3 anos em 2021).
  - **Jovens em casa própria** (`ilc_lvps05`, 25 a 34 anos, 2015–2025): 56,6 % em 2025, com a repartição «Por cada 100
    jovens» em Portugal e na Zona Euro. Conta a casa onde o jovem vive (um jovem em casa dos pais, se for deles, conta).
- Os números do ISFF/HFCS e dos Censos do boletim não entram (cálculos sobre microdados; Censos de 2021 fora do prazo).
- **Entrada no site não é publicação**: na primeira recolha o pipeline grava `datas.entrou_no_site`. Enquanto
  `recolhido_em` for desse dia, o indicador não aparece nas atualizações recentes (página inicial e RSS), na página Hoje
  nem nos cartões «Os últimos números» e da semana, e a lista de indicadores ordena-o pela data da fonte
  (`soEntrouNoSite` em `web/lib/dados.ts`). Os ficheiros antigos não têm o campo e ficam como estavam. Testes novos em
  `test_executar.py`.
- Valores conferidos um a um com a API do Eurostat (1 691 valores, sem diferenças; a média da UE de 2010 a 2018 em
  `ilc_lvps08` fica de fora por ser estimativa).

## Códigos de categoria do INE com pontos (17 dez., noite)

- No indicador 0010849 (salários na construção por profissão), escolher uma profissão dava «O INE recusou o pedido:
  Código(s) em Dim3 não válido(s)». Os metadados do INE escrevem o código com pontos («7112.1», Pedreiro), mas o
  pedido de valores só aceita o código sem pontos («71121»), que é o que vem no nome do grupo («Dim_Num3_71121»).
- `metaDaResposta` (`web/lib/ine.ts`) e `_categorias` (`pipeline/pipeline/resumos_ine.py`) usam agora o código do
  nome do grupo quando só difere nos pontos; endereços antigos com `d3=7112.1` abrem a profissão certa. Teste novo
  em `test_resumos_ine.py`. Nenhuma cópia guardada tinha códigos com pontos.

## Teste da Carris Metropolitana preso a uma data (17 dez.)

- O workflow Testes falhava desde 17 dez.: `test_recolher_grava_os_dois_ficheiros` usava o dia real e os horários de
  exemplo só têm a quarta-feira 16 dez. 2026, por isso deixou de haver percursos. Passa agora um dia fixo. Os testes
  do pipeline correm também como se fosse 4 jan. 2027, 15 jun. 2027 e 29 fev. 2028 (time-machine), sem falhas.
  Não afetou o site nem a recolha.

## Data de publicação das séries encadeadas (17 dez.)

- A intensidade exportadora (valor de 2025, saído a 17 dez. 2026) dizia «publicado a 31 dez. 2025»: as séries que
  juntam versões do mesmo indicador (`metodo: encadear`) não tinham data de publicação própria e ficava uma data
  errada ou nenhuma. Agora a data é a da versão que traz o período mais recente (`adapters/derivada.py`), e acerta-se
  mesmo quando não há valores novos (`executar.py`). Corrigidas 17 séries nos dados; teste novo em `test_derivada.py`.

## Páginas abertas antes de uma atualização recarregam sozinhas (17 dez.)

- No telemóvel, a app do ecrã principal (e qualquer separador esquecido) retoma a página sem a recarregar: o Pedro
  continuava a gerar a imagem antiga da matriz depois de a nova estar publicada.
- `web/components/AtualizarVersao.tsx` (no layout): quando a página volta a ficar à vista depois de pelo menos um
  minuto escondida, compara a sua versão com `/versao.json` (o commit compilado pela Vercel, `NEXT_PUBLIC_VERSAO`
  em `next.config.ts`) e recarrega se o site mudou; só uma vez por versão (sessionStorage `versao-recarregada`),
  para nunca entrar em ciclo. Testado: mesma versão não recarrega; versão nova recarrega uma vez; sem ciclo.
  Política de privacidade atualizada (ponto 5).

## Imagem própria para a matriz «Quem aprova as propostas de quem» (16 dez., noite)

- A imagem de partilha da matriz do Orçamento era a fotografia da secção: ficava pequena no meio de uma moldura
  larga e sem os símbolos dos partidos (as imagens `loading="lazy"` ainda por carregar não entravam na captura).
- Agora é desenhada de raiz (`web/lib/imagemMatriz.ts`): quase quadrada (2400 × 2450), células grandes com as
  mesmas cores da página, símbolos dos partidos nas colunas, nas linhas e na diagonal, e no rodapé o que quer dizer
  «–» e que as percentagens são calculadas pelo Lusómetro a partir das votações da AR. `TituloSeccao` aceita
  `matriz` (dados serializáveis) para desenhar assim em vez de fotografar.
- Captura de secções (`web/lib/capturaDom.ts`): as imagens ainda por carregar entram pelo `src`.

## Imagem do simulador da inflação com a perda de poder de compra (16 dez.)

- A imagem de partilha do simulador do poder de compra mostrava só a inflação acumulada e a média por ano; passa a
  mostrar também a perda de poder de compra (a mesma conta da página, `1 − 1/F`), em primeiro lugar
  (`web/components/simuladores/Inflacao.tsx`).

## Data junto ao último valor: só o que é novo para Portugal (15 dez., noite)

- A página da produção automóvel dizia «Fonte: Eurostat, publicado a 15 dez. 2026» ao lado do valor de outubro, que
  chegou a 7 dez. A 15 dez. o Eurostat só reviu valores da UE e da área do euro de 2001 a 2011 (confirmado nos
  ficheiros por país e na API): nada de novo para Portugal nem para os outros países. A data que o Eurostat indica é
  a da última atualização da tabela, não a do valor de Portugal; por isso a página dizia uma coisa e as Atualizações
  recentes (regra decidida de manhã: o dia em que os valores de Portugal mudaram) diziam outra.
- `dataDosValores` em `web/lib/dados.ts`: quando a tabela da fonte é posterior à última mudança dos valores de
  Portugal, a caixa do valor diz «valores de Portugal atualizados a …» e a ficha técnica mostra as duas datas («Tabela
  atualizada pela fonte: …, sem valores novos de Portugal»); nos outros casos fica «publicado a». A lista de
  indicadores (ordem por atualização mais recente) e o cartão «Os últimos números publicados» usam o dia em que os
  valores de Portugal mudaram. Nas vistas do Eurostat sem página própria: «tabela atualizada pelo Eurostat a …».
  Em Fontes e metodologia, a coluna passa a «Atualizado na fonte» e a regra fica explicada em Leitura dos valores.

## Metodologia, privacidade, termos e acessibilidade revistos (15 dez., noite)

- Fontes e metodologia, tudo confrontado com o código: critérios de inclusão completos (periodicidades e projeções
  do INE, séries que deixaram de ser atualizadas com os limites de 12/15/18/36 meses, a exceção dos 2 valores
  decidida a 13 dez., anos-limite calculados na compilação), a verificação semanal de revisões, as outras recolhas,
  a regra dos períodos em falta (um ano isolado aceite com aviso), contagens e somas de registos feitas pelo site
  (contratos, fundos, alojamento local), simuladores, Portugal no mundo (valor até 4 anos antes do de Portugal).
  Elementos não oficiais todos ditos (Natural Earth, Wikidata, Wikimedia Commons, bandeiras, símbolos de partidos).
- Licenças em falta acrescentadas: Assembleia da República, Presidência, Portal do Governo, resultados eleitorais
  (escrutínio provisório do MAI), símbolos dos partidos (Tribunal Constitucional), Entidade Orçamental (CC BY 4.0),
  IMPIC (domínio público, em dados.gov.pt), ARTE (CC BY 4.0), USNO, União Europeia (CC BY 4.0), feriados municipais,
  fotografias oficiais de deputados e membros do Governo (AR, Parlamento Europeu, Portal do Governo) e o tipo de
  letra Archivo (SIL OFL 1.1). Fundos: os termos do dados.gov.pt dão CC BY 4.0 por omissão aos dados do Estado.
- Privacidade: oposição às estatísticas de visitas (`web/components/Estatisticas.tsx`: não se conta a visita com o
  sinal Global Privacy Control ou com o botão do ponto 4, guardado em localStorage `sem-estatisticas`); partilha de
  imagens feita no navegador; a caixa do contacto é do Outlook.com; origem das fotografias oficiais.
- Termos: símbolos e brasões pertencem aos titulares; imagens de partilha livres sem tirar a fonte; textos, desenho e
  código do site com todos os direitos reservados (como o LICENSE). Acessibilidade: DL 82/2022 (Ato Europeu da
  Acessibilidade) não se aplica; botões e teclas nos mapas com zoom; imagens de partilha sem texto alternativo.
- axe-core nas páginas mudadas hoje: só um erro, o botão de partilhar no quadro escuro de Hoje (texto escuro sobre
  basalto), corrigido em `app/hoje/hoje.css`.

## Fontes certas e arrumadas (15 dez., noite)

- Nova lista única `web/lib/fontesOficiais.ts` com as 35 entidades oficiais do site (9 dos indicadores e 26 das
  outras páginas), por área. A página Sobre (o número «fontes oficiais» e a secção «De onde vêm os números»), a página
  Fontes e metodologia (secção 2) e o rodapé leem daqui; antes, cada uma tinha a sua lista e diziam coisas
  diferentes (o Sobre contava só as 8 fontes com indicadores).
- Faltava o IEFP (o indicador «Desemprego registado»): as fontes somavam 1 002 indicadores e não 1 003.
- O Banco Mundial aparecia com 2 indicadores (os de governação com página própria). Passa a contar também os 32
  indicadores do desenvolvimento mundial de Portugal no mundo (34) e o Eurostat os 11 regionais de As regiões na
  Europa; cada linha diz quantos têm página própria e quantos estão nessas páginas.
- O rodapé mostra as 9 fontes dos indicadores e «Todas as 35 fontes» (Fontes e metodologia). A Wikidata e a Natural
  Earth (não oficiais) ficam ditas à parte. Corrigido em Fontes e metodologia: a cópia de cada série atualiza-se
  quatro vezes por dia, todos os dias (dizia «todos os dias úteis»).

## Partilhar qualquer parte das páginas (15 dez., noite)

- Todos os títulos de secção (`h2.titulo-seccao`, 148 em 42 ficheiros) passaram a `web/components/TituloSeccao.tsx`, e
  também os títulos das partes do Hoje, das eleições, do calendário, das páginas de concelho e distrito, das histórias,
  dos infográficos, do Diário da República, da máquina do tempo e de outras (prop `base` com a classe do título).
  Cada um tem um botão «Partilhar» à direita (só o ícone no telemóvel): copiar a ligação (abre a página nessa parte,
  pelo id do título), guardar ou enviar a imagem.
- O botão só aparece depois de a página carregar e não aparece onde a secção já tem o seu «Partilhar» (gráficos,
  mapas, tabelas); a verificação repete-se quando a secção muda (gráficos que se desenham no navegador). Quando a
  mesma secção tem vários títulos, cada imagem leva só o bocado até ao título seguinte.
- A imagem é a secção tal como está à vista (com as escolhas feitas), fotografada por `web/lib/capturaDom.ts`, sem
  bibliotecas (a instalação do modern-screenshot pelo npm foi recusada por uma verificação automática): copia os
  elementos com o estilo calculado (só o que difere do normal ou do pai) para um SVG com foreignObject, embute a
  letra Archivo (só os bocados latinos; o Chrome escreve os intervalos sem zeros, U+0-FF) e as imagens, e desenha num
  canvas. Sempre clara: o tema claro aplica-se só durante a cópia, que é síncrona (o ecrã não muda). O que fica de
  fora (o título, que vai na moldura, os botões, os «i») fica invisível no mesmo lugar, para as grelhas não se
  desarrumarem; as margens vazias cortam-se. `web/lib/imagemSeccao.ts` põe-na na moldura de sempre (título, nome
  da página, fonte, logótipo e @lusometropt). A fonte é a nota «Fonte…» da secção ou, sem ela, a da página
  (`web/lib/fontePagina.ts`, definida pelo `PartilharPagina`).
- O `Partilhar` ganhou `emLinha` (só spans, para caber num h2 com HTML válido) e o texto do botão num span
  (`.partilhar-texto`).

## Zoom nos mapas (15 dez., fim da tarde)

- Novo `web/components/MapaZoom.tsx`, usado nos mapas de pontos (combustíveis, Lojas do Cidadão, hospitais, praias) e
  nos mapas por concelho (`MapaTerritorio` ao nível do concelho, que serve as páginas de indicadores, alojamento local,
  fundos europeus, finanças das câmaras, precipitação e o simulador do IMI; `MapaCategorias` do perigo de incêndio).
  Botões + e − (e "ver o mapa todo" quando aproximado), Ctrl ou ⌘ com a roda do rato, beliscar no trackpad (também no
  Safari, pelos eventos «gesture») e no ecrã tátil, duplo clique ou dois toques, arrastar com inércia quando
  aproximado, teclas + − 0 e setas. A roda sem Ctrl continua a descer a página e mostra um aviso (no máximo 3 vezes).
  No telemóvel, um dedo desce a página com o mapa todo à vista e arrasta o mapa quando está aproximado.
- Só muda o viewBox. Os pontos crescem menos do que o mapa (k^0,35), para os que estão juntos se separarem; as linhas
  não engrossam (`vector-effect: non-scaling-stroke`). Os tamanhos vão em variáveis CSS (--zoom-p, --zoom-t): mudá-las
  no desenho todo custa ~30 ms com 2 930 pontos, por isso durante o gesto mudam aos degraus e acertam quando o mapa
  para; os nomes têm as variáveis no seu grupo e acompanham cada imagem.
- Ao aproximar aparecem os nomes dos concelhos, cada um quando cabe (as capitais de distrito primeiro):
  `web/lib/rotulosConcelhos.ts`, gerado por `web/scripts/rotulos-concelhos.py` (ponto mais afastado das fronteiras de
  cada concelho da CAOP, nos dois desenhos; a passagem para o desenho dos mapas de pontos faz-se pela latitude e
  longitude, com a Mercator ajustada às pontas do continente).
- O mapa aproxima-se sozinho da zona escolhida: concelho e "perto de mim" nos combustíveis e nas Lojas do Cidadão,
  "perto de mim" nos hospitais, concelho escolhido na lista ou na procura nas praias (não ao tocar num ponto).
- Ficaram sem zoom: o mapa das eleições (já se aproxima do distrito escolhido e as riscas das coligações teriam de ser
  redesenhadas), o da qualidade do ar (tem as lupas do Porto e de Lisboa) e os mapas por distrito ou NUTS.
- A classe `mz` já existia (matriz de votações do Orçamento): o componente usa o prefixo `mapa-zoom`.

## Revisão das execuções automáticas (15 dez., tarde)

- Falhas desde 12 dez. (repositório público; o antigo está arquivado e não corre nada): Testes de 13 dez. (pyarrow, já
  resolvido), Catálogo do INE de 14 dez. (INE sem resposta, já resolvido) e Auditoria de 15 dez. (semanas do Eurostat,
  já resolvido). Nenhuma das 48 recolhas falhou; a Vercel não teve publicações falhadas.
- Falhas que iam aparecer, corrigidas antes:
  - autoestradas da Alemanha: o Eurostat tem 2025 e não tem 2024, e a validação recusava a série inteira ("faltam
    períodos recentes"); ia entrar no resumo semanal de segunda. Nas séries anuais, UM ano sem valor entre anos com valor
    passa a ser aviso (`pipeline/pipeline/validacao.py`, com teste); mais anos seguidos continuam a ser erro;
  - auditoria: um valor que a fonte reviu há menos de 36 horas passa a "a recolher" em vez de "diferente" (como já
    acontecia com os períodos novos), para não falhar entre a revisão e a recolha seguinte;
  - envio dos dados: Dados, Catálogo do INE e Cópias do INE podem gravar ao mesmo tempo (ex.: Dados às 11h17 dura até
    25 min e o Catálogo corre às 11h41). O envio passa a ter 5 tentativas, juntando o que a outra enviou; nas Cópias
    do INE, se as 5 falharem, a execução fica falhada em vez de perder os dados sem aviso.

## Auditoria: semanas do Eurostat (15 dez.)

- A auditoria de 15 dez. falhou com um falso alarme: nos óbitos por semana, o Eurostat escreve a semana (2026-W40) e o
  site a segunda-feira dessa semana (2026-09-28); como texto, "2026-W40" parecia mais recente. A auditoria passa a ler a
  semana do Eurostat como a segunda-feira (`_periodo_eurostat` em `pipeline/pipeline/auditoria.py`, com teste).

## Atualizações recentes com a mesma regra da página Hoje (15 dez.)

- "Atualizações recentes" (página inicial e RSS) usava a data de atualização que a fonte indica; "O que as fontes
  publicaram hoje" (página Hoje) usa o dia em que os valores de Portugal mudaram. Por isso não batiam: a 15 dez. o
  Eurostat atualizou a produção automóvel e mineira (valores de outros países, nada novo para Portugal) e a OCDE reviu o
  preço das casas face ao rendimento (sem data de publicação).
- Agora as duas usam o dia em que os valores de Portugal mudaram no site (`recolhido_em`), com "Valores revistos" quando
  não há período novo (`publicacoesRecentes` em `web/lib/dados.ts`). O RSS só leva os valores novos.

## Política de privacidade revista (15 dez.)

- Verificado: o site não aceita envio de ficheiros, não tem base de dados nem armazenamento de dados de quem visita (nenhum
  serviço de "storage"), não usa IA durante as visitas e não tem testemunhos; o repositório público não tem chaves nem tokens
  (procurados no código e no histórico). O navegador só contacta o próprio site, o Eurostat e o BPstat (CSP em `web/vercel.json`).
- `web/app/privacidade/page.tsx`: resumo do que se recolhe e por quem (a Vercel, como subcontratante); os valores dos
  simuladores que ficam no endereço da página; novo ponto 8 (nomes e fotografias de titulares de cargos públicos, das fontes
  oficiais; pessoas singulares dos contratos sem nome); novo ponto 9 (inteligência artificial usada na programação, na
  tradução dos nomes do Eurostat e nos textos explicativos; os números vêm das fontes). Listas com marcas nas páginas de texto.
- Execuções falhadas no GitHub: as dos "Testes" de 13 dez. (faltava o pyarrow) já estavam resolvidas (todas as seguintes
  passaram). O "Catálogo do INE" falhou a 14 dez. porque o INE fechou a ligação sem responder; agora, nesse caso, fica o
  catálogo guardado, a execução termina sem erro com um aviso e a seguinte tenta de novo (teste em
  `pipeline/tests/test_catalogo_ine.py`).
- Google Search Console (15 dez.): 614 páginas indexadas e 208 não. O sitemap (833 endereços) está limpo: todas as páginas
  existem, nenhuma tem noindex e todas têm a canónica para si próprias. As 22 "rastreadas, não indexadas" têm texto que
  chegue (600 a 3 300 palavras); 7 eram os anos dos contratos, com descrições quase iguais: cada ano tem agora uma descrição
  com os seus números (contratos, valor e ajuste direto), em `web/app/contratos/[ano]/page.tsx`.

## Imagens dos simuladores com gráficos (15 dez., madrugada)

- As imagens para partilhar dos 16 simuladores deixaram de ser tabelas de texto. Cada simulador regista o seu desenho com
  `useImagemSimulador` (`web/components/simuladores/PartilharResultado.tsx`; o registo está em `web/lib/cartaoSimulador.ts`),
  feito com os números que já tem calculados; os dados escolhidos vêm do formulário, em etiquetas ("Com estes dados").
- Peças novas em `web/lib/imagemPartilha.ts` (tipos em `web/lib/cartaoPartilha.ts`): `manchete` (o resultado em grande, uma
  frase com negritos e números ao lado), `fatias` (barra repartida com percentagens dentro, legenda e, se houver, grupos por
  cima, como "Trabalhador" e "Estado" no salário líquido), `calendario` (o ano em quadrados, nos dias para o Estado),
  `escala` (os decis; os meses do IUC) e `etiquetas`. Cores das partes em `web/lib/imagemSimuladores.ts`, as mesmas da página.
- Por simulador: salário (líquido e para onde vai o gasto da empresa), dias para o Estado (calendário), créditos (prestação e
  o que se paga até ao fim), custo do carro, decis, escudos, Hondt (hemiciclo e votos), IMI (taxa do concelho entre a mais
  baixa e a mais alta), IMT (partes e a mesma casa noutras situações), inflação, investimento, IRS (do rendimento ao
  reembolso), IUC (parcelas e mês de pagamento), a minha inflação e renda.
- Dentro das barras repartidas vai a percentagem do total (sem casas); o valor em euros e a percentagem com uma casa ficam
  na legenda, para não se repetir o mesmo número.

## Portugal no mundo mais leve; Partilhar junto ao resultado dos simuladores; mapa dos concelhos; página inicial (15 dez.)

- A página Portugal no mundo estava lenta no computador. Três causas, medidas num Chrome sem cabeça:
  1. o retrato tinha cerca de 2 300 pontos, cada um com a sua animação de entrada (420 animações ao
     mesmo tempo ao rolar). Agora cada faixa entra de uma vez, com um varrimento da esquerda para a direita
     (`clip-path` na faixa; `web/app/mundo/mundo.css`, `.mn-r-faixa > svg`);
  2. os números animados (valor e lugar de Portugal) faziam redesenhar a página inteira, incluindo o
     globo, cerca de 50 vezes por cada mudança de indicador. Agora só o número se redesenha
     (`Contador` em `web/components/mundo/PortugalNoMundo.tsx`), e o globo e o retrato estão em `memo`;
  3. o ficheiro `/dados/mundo.json` (830 KB, 321 KB comprimido) carregava-se logo ao abrir. Agora só se
     pede quando o gráfico "Ao longo dos anos" se aproxima do ecrã.
- Resultado: tarefas longas ao abrir de 1 674 ms para cerca de 360 ms; ao rolar a página, de 3 254 ms e
  36 imagens lentas para cerca de 250 ms e 7; arrastar o globo a 60 imagens por segundo.
- Verificado também: o site é estático (HTML feito na compilação e servido pela CDN da Vercel, com
  compressão Brotli em HTML e JSON); não há base de dados; os valores em tempo real das fontes (INE,
  Eurostat, BPstat) só se pedem depois de a página estar à vista e não a bloqueiam.
- Os 16 simuladores têm agora o botão Partilhar também no canto do resultado
  (`web/components/simuladores/PartilharResultado.tsx`; a página diz o título com `<ComPartilha>`), além
  do botão do topo. A imagem é a mesma: o resultado e os dados escolhidos.
- Páginas dos concelhos: o mapa do distrito ficou maior (coluna de 440 px em vez de 360 px), afastado do botão
  Partilhar, com o recorte a seguir a forma do distrito (até 2,4 de largo por 1 de alto, sem faixas vazias) e o
  mapa do país por baixo, ao lado da legenda, para não tapar nenhum concelho (`web/components/concelho/MapaDistrito.tsx`).
- Página inicial: "Atualizações recentes" (6 entradas) ao lado de "Acompanhar os dados" (calendário de
  publicações, comparar, esta semana em números, estado de atualização, fontes), com os títulos e as linhas
  alinhados; o RSS passou para a nota por baixo das atualizações.

## Botão Partilhar em todas as páginas, com imagem para as redes sociais (14 dez., fim da tarde)

- Cada página tem agora o botão Partilhar ao lado do caminho (na inicial, ao lado de "Indicadores
  principais"): copia a ligação, guarda ou envia uma imagem PNG feita com os dados da própria página.
  São 860 páginas com o botão; só ficam sem ele as vistas por endereço (`/indicadores/ver`, `eurostat`,
  `bportugal`, `fonte`) e o comparador, que já têm a partilha dos gráficos.
- O cartão de cada página prepara-se na compilação (`web/lib/cartoes/`: `dia.ts`, `territorio.ts`,
  `mundo.ts`, `politica.ts`, `explorar.ts`) e é desenhado só quando se pede a imagem
  (`web/lib/imagemPartilha.ts`, carregado à parte). Formas: números com linha, barras com bandeiras ou
  símbolos dos partidos, hemiciclo, mapas por concelho, distrito e NUTS III, localizador (no continente, o
  continente; nos Açores e na Madeira, só o arquipélago, em grande), pontos no mapa, listas, faixas no
  tempo (Presidentes e Governos desde 1974), redes de metro e o resultado dos simuladores.
- A caixa do último valor de cada indicador (páginas próprias e as do INE, Eurostat e Banco de Portugal)
  tem também o botão: a imagem repete a caixa (o número, o período anterior e o homólogo com a seta e
  "melhorou"/"piorou", e a linha dos últimos períodos), na frequência que estiver escolhida no gráfico
  (`components/Destaque.tsx`, peça `ultimo` em `web/lib/imagemPartilha.ts`).
- Simuladores: a imagem lê no momento o formulário e o resultado que estão no ecrã
  (`web/lib/cartaoSimulador.ts`), com a mesma marcação nos 16 (`.sim-campos`, `.sim-resultado`).
- Em todas as imagens (as novas, as dos indicadores, mapas, rankings e tabelas, e as de pré-visualização
  das ligações): a conta @lusometropt com o logótipo do X no canto inferior esquerdo, por baixo da fonte
  e afastada dela (`ESPACO_CONTA_X`), sem caixa; à direita do rodapé, o símbolo, LUSÓMETRO e só
  "lusometro.pt" (sem o endereço da página). A largura da fonte no rodapé
  mede-se pela assinatura, para nunca se tocarem.
- Regras dos dados nas imagens: só valores oficiais; as contagens e somas (câmaras ganhas, diplomas
  promulgados, contratos) fazem-se só sobre os dados oficiais; as fontes de cada imagem são as dos valores
  mostrados (nos mapas, a do ficheiro por concelho ou distrito).

## Revisão final antes da divulgação: página Hoje, menu de cima, logótipos e auditoria (14 dez., tarde)

Página Hoje
- "Publicado hoje" estava incompleto: só contava as séries com período novo visto hoje ou com a data de
  publicação de hoje. Passa a contar também os valores revistos na recolha do dia (`recolhido_em` ou
  `revisoes[].detetada_em` de hoje), com a etiqueta "Valores revistos", e as datas passam para o dia de
  Lisboa (`diaDe` em lib/hoje.ts). Hoje eram 7; passam a 10.
- Nova secção "O que as fontes publicaram hoje", a toda a largura: cada indicador com o período, a linha
  dos últimos valores, o valor e a diferença face ao anterior; ao lado, o esperado hoje e amanhã. Por baixo,
  "Nas bases de dados das fontes": os indicadores sem página própria do INE (data do catálogo), do Eurostat
  e do Banco de Portugal (data da tabela na cópia) atualizados no dia, em listas que se abrem por fonte, e a
  hora a que o catálogo do INE foi lido.
- O catálogo do INE corre de madrugada (5h11 UTC), antes das publicações das 11h, e o GitHub atrasa ou
  salta corridas agendadas (a de hoje não correu até às 13h). Juntei uma segunda corrida nos dias úteis,
  às 11h41 UTC (`.github/workflows/catalogo-ine.yml`).
- Novos blocos, só com dados oficiais e sem indicadores calculados (só se ordena e conta): "O dia num
  relance" (faixa com os factos do dia e ligações para cada secção); o tempo medido agora (estação mais
  fria e mais quente na última hora com observações, IPMA); combustíveis nos postos (DGEG: intervalo de
  preços, postos por cêntimo e os três mais baratos, preços dos últimos 30 dias); água nas albufeiras
  (APA: último boletim, há um ano, bacias acima da média do mês); qualidade do ar (APA: estações com
  medições, ultrapassagens dos limiares horários legais do NO₂ e do ozono e o valor horário mais alto);
  "Neste dia" (posses e eleições desde o 25 de Abril, quando as há).
- Corrigido: no telemóvel a página ficava mais larga do que o ecrã (grelha sem `minmax(0, 1fr)`).

Menu de cima e rodapé
- Todas as páginas passam a estar na barra de cima, em menus com painel: Temas (com "Todos os
  indicadores"), Hoje (a página Hoje em destaque e as páginas do dia a dia), Território, Europa e mundo,
  Política (com "As leis da semana"), Explorar (o jogo, as histórias, a máquina do tempo, o ano em números,
  Desde o 25 de Abril, infográficos, comparar), Simuladores, Indicadores e Sobre. `MenuPainel` aceita vários
  começos de endereço e uma entrada em destaque. O rodapé usa as mesmas secções.

Logótipos
- Manifesto da aplicação (`app/manifest.ts`) com o símbolo do site (com as ilhas) em 192 e 512 px e uma
  versão para ícones recortados (`public/icones/`), para o ecrã principal do telemóvel.
- Bandeiras na lista "Outros países da UE" dos gráficos. Os símbolos dos partidos já estavam em todas as
  páginas com partidos. Não se usam logótipos de operadores nem de instituições (marcas registadas).

Auditoria
- HTML exportado: 0 ligações partidas, 0 textos estragados. 246 páginas no navegador (todas as páginas fixas
  e amostras de indicadores e concelhos), em computador e telemóvel: sem erros, sem pedidos falhados e sem
  transbordo horizontal. `npm audit`: 0 vulnerabilidades.
- axe: corrigidos os nomes acessíveis da árvore das contas das câmaras e o contraste do valor escolhido no
  modo escuro, o cabeçalho vazio das pirâmides do perfil dos deputados e o tamanho mínimo (24 px) das
  barras dos avisos na meteorologia.
- Segurança: o cabeçalho Permissions-Policy tinha `geolocation=()`, que desligava o "perto de si" nos
  combustíveis, hospitais e lojas do cidadão; passa a `geolocation=(self)`. As imagens estáticas (símbolos,
  bandeiras, brasões, fotografias, ícones) passam a ficar um dia em cache.

## Tempo de viagem de volta no caminho entre dois pontos (14 dez., 3h)

- O autor quer o tempo de viagem («antes dizia o tempo de viagem de um ponto ao outro»): o «sem horários» era não mostrar
  horas de partida nem viagens por dia. Voltam os minutos: no total de cada opção (grande, com «Direto / 1 mudança», as
  paragens e os metros a pé por baixo), em cada troço («5 estações, cerca de 10 min») e a pé («4 min, cerca de 290 m»).
  Nota: aproximados, sem a espera; viagem segundo o plano (dia útil, a meio do dia); a pé em linha reta + 25% a 4,7 km/h.
  Continuam fora as viagens por dia e as datas do dia de referência.

## Lugares conhecidos no mapa dos transportes e revisão das fontes (14 dez., 2h30)

- **Pedido do autor**: poder escolher o destino por lugares conhecidos (ex.: Estádio José Alvalade) sem adivinhar onde
  ficam. Fonte escolhida por ele: **Wikidata** (CC0; não é fonte oficial, mas não há fonte oficial com estes lugares
  para as duas áreas; os portais das câmaras só têm equipamentos municipais das duas cidades).
- `pipeline/pipeline/lugares.py` (recolha extra `lugares`, uma vez por semana) → `data/transportes/lugares-<região>.json`:
  consulta SPARQL com `wikibase:box` (caixa de cada região) e as classes de 14 tipos (estádio, aeroporto, estação de
  comboio, terminal fluvial, hospital, universidade, centro comercial, museu, mercado, teatro, praça, parque, praia,
  monumento), nome em português, sem os extintos (P576); um tipo por lugar (o primeiro da lista); mínimo de páginas na
  Wikipédia: 1 (3 nos monumentos, 2 nos parques, teatros e praias). Lisboa ~560 lugares, Porto ~270.
- No mapa: quadrados roxos (`--tr-lugar`), com nome abaixo de 25 m/píxel; todos abaixo de 5 m/píxel, os com 4 ou mais
  Wikipédias abaixo de 15 e os com 12 ou mais abaixo de 40; tocar abre um cartão com «Partir daqui / Chegar aqui». Na procura entram com o tipo («Estádio») e pesam
  mais do que as freguesias; escolher um ponto no mapa a menos de 150 m de um lugar dá-lhe o nome do lugar.
- **Revisão das fontes dos transportes** (pedido do autor): Carris Metropolitana CC BY 4.0 (repositório do GTFS; em
  dados.gov.pt o conjunto aparece sem licença indicada), Metro de Lisboa CC BY 4.0 (dados.gov.pt), STCP CC0 (portal do
  Porto), Metro do Porto sem licença escrita no portal atual (CC0 no antigo) e empresa pública de transportes, abrangida
  pela reutilização da Lei 26/2016 alterada pela Lei 68/2021 (transpõe a Diretiva 2019/1024, que inclui as empresas
  públicas); CAOP e águas de transição da APA CC BY 4.0; Wikidata CC0. Atribuição com ligação à licença e indicação das
  alterações no rodapé da página e em /fontes; sem logótipos dos operadores. Acrescentado aviso de que o caminho é uma
  indicação a confirmar no operador (página e termos).

## Transportes sem horários e linhas amarelas com texto a preto (14 dez., 2h)

- **Pedido do autor: nada de horários** em /transportes, só linhas, paragens e o caminho entre dois pontos. Saíram os
  minutos (por troço, a pé e no total), as viagens marcadas (cartão da linha, passos, lista do metro) e as notas sobre o
  horário e o dia de referência. A lista «As linhas com mais viagens» passou a «As linhas com mais paragens»; o cartão
  da linha mostra extensão, paragens e municípios; as opções do caminho mostram «Direto / 1 mudança», as linhas, as
  paragens e os metros a pé (em linha reta). O planeador continua a usar o plano (minutos e viagens do dia de
  referência) só para ordenar as opções, sem os mostrar.
- **Amarelo permitido, com texto a preto** (regra do autor: «como nos avisos amarelos da meteorologia»): `corSite` deixou
  de passar o amarelo a ocre e as rápidas da Carris Metropolitana a laranja; as insígnias amarelas (Linha Amarela do
  Metro de Lisboa, D do Metro do Porto, rápidas da Carris Metropolitana, série 500 da STCP) ficam com a cor do operador
  e o texto a #1b1b1b (`eAmarelo`, `tintaInsignia`); no mapa, as linhas amarelas têm uma margem escura (`bordaLinha`).

## Transportes públicos: metro de Lisboa e do Porto, STCP, mapa com terra e mar e caminho entre dois pontos (14 dez.)

- **Redes novas** (`pipeline/pipeline/redes_transportes.py` → `data/transportes/<rede>.json` e
  `<rede>-percursos.json`, recolha extra `redes_transportes`, uma vez por dia): o GTFS do Metro de Lisboa
  (metrolisboa.pt, também em dados.gov.pt com CC BY 4.0), do Metro do Porto (página de horários de metrodoporto.pt;
  empresa pública, sem licença escrita, regra da Lei 26/2016; o portal de dados abertos do Porto indicava CC0) e da
  STCP (dadosabertos.cm-porto.pt, CKAN, CC0; usa-se o ficheiro mais recente do conjunto). As plataformas contam como a
  estação; os traçados partilhados por duas linhas (B e Bx do Metro do Porto) servem as duas; sem extensão publicada,
  mede-se no traçado. Os nomes da STCP, todos em maiúsculas, passam a maiúsculas e minúsculas (`gtfs.nome_proprio`:
  «AV.ALIADOS» → «Av. Aliados», «S.TA» → «S.ta», siglas como EB, TIC, EN ficam). **O plano da STCP publicado acabou a
  26 de novembro de 2026**: o dia de referência recua para a última quarta-feira do plano e a página di-lo.
- **Leitura comum** (`pipeline/pipeline/gtfs.py`): dias com serviço (calendar + calendar_dates), dia de referência
  (próxima quarta-feira; num plano acabado, a última) e, numa só passagem por `stop_times.txt`, as paragens de cada
  linha e os **percursos** do dia de referência: sequência das paragens, minutos desde a primeira (da viagem que parte
  mais perto do meio-dia) e quantas viagens fazem esse percurso. A Carris Metropolitana passou a usá-la e grava
  também `carris-metropolitana-percursos.json` (~1 500 percursos, ~440 KB).
- **Nomes das paragens da Carris Metropolitana**: deixou de se usar o `tts_stop_name` quando o nome vem em maiúsculas
  (tinha acentos só de pronúncia: «Estevál», «Terminál», «Futeból»); usa-se o nome publicado com `nome_proprio`
  («Bº Esteval (R Eça Queiroz) R J Gomes Ferr»).
- **Mapa de base** (`web/scripts/mapa-base-transportes.py`, corre-se à mão; shapely e pyproj): terra = municípios da
  CAOP 2025 juntos menos as massas de água de transição da APA (shapefile do SNIAmb; sem elas o Douro ficava terra,
  porque a CAOP dá o rio ao Porto e a Gaia); limites entre municípios a partir dos troços da CAOP («Limite em Terra»
  entre freguesias de municípios diferentes), cortados à terra; nomes dos municípios e das freguesias (designação
  simplificada, com o município) no ponto mais afastado dos limites (polylabel). Caixas largas (Lisboa −10,05 a −7,85 /
  38,05 a 39,45; Porto −9,15 a −8,05 / 40,95 a 41,52) para não se ver o fim da terra num ecrã largo nem num telemóvel.
- **`/transportes`** reescrita (`components/transportes/Transportes.tsx`, `MapaTransportes.tsx`, `dadosRegiao.ts`,
  `planeador.ts`; `RedeCarris.tsx` apagado): Lisboa ou Porto (`#porto`), números das redes, **caminho entre dois
  pontos** (campos com sugestões de estações, paragens, freguesias e municípios; «No mapa»; toque longo ou botão direito
  no mapa; localização do navegador; trocar), mapa e listas (linhas de metro, linhas com mais viagens, mais compridas,
  paragens com mais linhas, por município). O título passou a «Transportes públicos» (início, rodapé, procura, tema).
- **O planeador** (`planeador.ts`, no browser): paragens a até 1 km da partida e da chegada (1,8 km se houver menos de
  três); uma viagem até cada paragem (A) e de cada paragem ao destino (B); sem mudanças, com uma mudança (a pé até
  350 m) e, só quando é bem melhor ou não há outro caminho, com duas. Ordena por minutos + 4 min por mudança + um peso
  para linhas com poucas viagens (480/viagens, até 25 min; não aparece nos minutos mostrados). A pé: linha reta × 1,25 a
  78 m/min. Mostra até quatro opções (inclui «só a pé» se não for muito pior). Testado em dados reais: Odivelas → Cais
  do Sodré dá Amarela + Verde em Campo Grande (27 min); Amadora Este → Aeroporto, Azul + Vermelha em São Sebastião;
  Trindade → Hospital São João, linha D direta (12 min). Calcula em 2–25 ms.
- **Mapa**: canvas com uma camada guardada (mais 30% à volta): ao arrastar e aproximar mexe-se a imagem já desenhada e
  só se volta a desenhar tudo quando o mapa para (140 ms). Um dedo arrasta, com inércia; dois aproximam; dois toques
  aproximam; botões + − e ver tudo; **ecrã inteiro** (Fullscreen API onde há; no iPhone, o mapa ocupa a janela).
  Camadas: mar, terra, costa, limites tracejados, autocarros finos, metro grosso com margem, paragens, estações; nomes
  sem se sobreporem (municípios; estações abaixo de 32 m/píxel; freguesias abaixo de 40; paragens de autocarro abaixo
  de 4,5, pedindo os nomes da Carris Metropolitana só então). Linhas pretas a cinzento (`corSite`); as amarelas, ver a
  entrada seguinte.
- Fontes, privacidade (localização também em /transportes), acessibilidade e o resumo da página atualizados.

## Carris Metropolitana, declaração de acessibilidade e textos legais revistos (14 dez., madrugada)

- **`/transportes`** (`pipeline/pipeline/carris_metropolitana.py` → `data/transportes/carris-metropolitana.json` e
  `carris-metropolitana-tracados.json`; `components/transportes/RedeCarris.tsx`): a rede da Carris Metropolitana a
  partir do GTFS oficial (api.carrismetropolitana.pt/gtfs, ~60 MB, licença CC BY 4.0), lido uma vez por dia nas recolhas
  extra. Mapa em canvas com as 12 799 paragens e o traçado das 711 linhas (o mais comprido de cada sentido,
  simplificado com Douglas-Peucker a ~15 m e codificado em "encoded polyline" a 1/10 000 de grau), que se desenham ao
  abrir; procurar uma linha pelo número (fica sozinha, com as paragens, e o mapa aproxima-se); tocar numa paragem
  mostra as linhas que lá param. Listas: linhas com mais viagens marcadas na próxima quarta-feira com horários (contagem
  das viagens do GTFS, nos dois sentidos), linhas mais compridas (`shape_dist_traveled`: uns operadores escrevem-no em
  km e outros em metros; acima de 300 passa a km), paragens com mais linhas e, por município, paragens e linhas.
- **Sem tempo real, por decisão do autor**: a posição dos autocarros (API v2 da Carris Metropolitana, sem licença
  escrita) ficou de fora; só se usa o GTFS, com licença CC BY 4.0. O browser não contacta a Carris Metropolitana.
- Cores: as da Carris Metropolitana, com o amarelo das linhas rápidas trocado por laranja; nas insígnias com o número,
  escurecidas o necessário para 4,5:1 com texto branco (`corInsignia`). O workflow "Dados" passou a aceitar
  `data/transportes` e `ignorar-publicacao.mjs` trata-o como dados.
- **Postos de carregamento (por fazer)**: a fonte oficial da rede nacional é o Ponto de Acesso Nacional do IMT
  (conjuntos 148, estáticos, e 149, dinâmicos, da MOBI.E); a consulta ao catálogo do PAN foi bloqueada por uma
  verificação automática de segurança e fica à espera de autorização do autor. O MOBI.Data não tem descarga nem
  licença indicada; os dados abertos de Lisboa só cobrem Lisboa.
- **`/acessibilidade`**: declaração de acessibilidade (WCAG 2.1 AA, parcialmente conforme, limitações conhecidas dos
  mapas em canvas e dos gráficos muito longos, avaliação com axe-core), ligada no rodapé, no Sobre, nos termos e no
  mapa do site.
- **Privacidade, termos, Sobre e FAQ revistos**: armazenamento local completo (tema, indicadores e concelhos guardados,
  animação de abertura em sessionStorage), localização usada só no navegador (combustíveis, hospitais, Lojas do
  Cidadão), pedidos diretos do navegador ao Eurostat e ao BPstat (e o INE pela função do alojamento), gráficos
  incorporados; nos termos, simuladores, independência face às entidades, logótipos e brasões, fotografias do Wikimedia
  Commons e contribuições voluntárias; no Sobre, a recolha quatro vezes por dia e a confirmação na fonte ao abrir; na
  FAQ, o botão Descarregar CSV (a resposta dizia que não havia) e as fontes todas.

## Revisão das recolhas: testes do GitHub, datas das séries encadeadas e número de indicadores estável (13 dez., meia-noite)

- **Testes do GitHub a falhar desde as 18h** (emails "Testes: Some jobs were not successful"): o `requirements-dev.lock`
  não tinha os pacotes acrescentados ao `requirements.lock` (`pyarrow`, da qualidade do ar, `pdfminer.six` e
  `cryptography`). Refeito com `uv pip compile requirements-dev.txt -c requirements.lock --generate-hashes
  --python-version 3.12`, mantendo as versões do pytest; os testes passam num Python 3.12 com esse ficheiro. Ao mudar
  o `requirements.lock`, refazer também o `requirements-dev.lock`.
- **Séries encadeadas com "verificado há 67 dias"**: as 64 séries `derivada`/`encadear` são refeitas em cada recolha,
  mas o ficheiro só se grava quando os valores mudam (para não haver commits inúteis); as datas de verificação que o
  site mostra passam a ser as da série mais recente da cadeia (`comVerificacaoDaOrigem` em `lib/dados.ts`).
- **O número de indicadores oscilava** (cerca de 990 num dia, 1 036 no seguinte): a recolha das cópias do INE apagava
  as cópias dos indicadores que tinham saído das listas por terem menos de 5 valores; sem cópia, o site voltava a
  mostrá-los no dia seguinte, a recolha copiava-os e saíam outra vez. `ine-codigos.json` publica agora
  `poucos_valores` (os que só falham o mínimo de valores) e `resumos_ine.py` mantém e renova essas cópias: entram
  sozinhos quando o INE publicar o 5.º valor.
- **Decisão do autor**: dos 44 que saíram, voltam os relevantes com valores (lista `SEM_MINIMO` em
  `lib/curadoriaIne.ts`, mínimo de 2 valores): remuneração média mensal de base, desemprego registado por 100
  habitantes, grau de abertura, despesa em I&D no PIB, óbitos infantis, mortalidade por acidentes rodoviários, óbitos
  por COVID-19, mortalidade por suicídio, consumo doméstico de eletricidade e gás natural por habitante e água
  captada. O ganho mensal NUTS 2024 fica de fora (o INE só o publica por quartis; o site já tem o ganho médio). Os
  que abrem vazios (sem valor para Portugal na escolha por omissão) ficam sempre de fora. Total: 1 003 indicadores.
- **Atrasadas**: as 6 séries com página em atraso são atrasos das fontes (SNS 24, cirurgias, consultas e dívida do
  SNS; vagas de emprego no Eurostat, onde Portugal ainda não enviou o 2.º e 3.º trimestres; despesa dos municípios
  em ambiente no INE). As recolhas das 6h, 11h, 14h e 19h e as recolhas extra estão em dia.
- **Página inicial mais leve**: os ladrilhos das séries diárias e semanais levam só os últimos 14 valores (bastam
  para a variação face ao período anterior); antes levavam um ano.
- **Auditoria de velocidade** (site publicado, telemóvel simulado: CPU 4× mais lenta, 4G lenta, sem cache; script
  com Playwright que lê FCP, LCP, CLS e o tempo bloqueado pelas tarefas longas): nas 16 páginas mais pesadas, primeiro
  conteúdo em 1,0–2,1 s, maior conteúdo em 1,2–2,7 s, CLS ≤ 0,09; tempo bloqueado de 190–490 ms na maioria. Piores:
  `/mundo` (1,4 s), `/eleicoes/legislativas` (0,7 s) e `/meteorologia` (0,65 s).
- **`/mundo`**: as contas do enxame e os ~6 000 pontos só se fazem quando cada faixa se aproxima do ecrã (`usePerto`
  em `components/mundo/movimento.ts`; antes eram todas ao abrir, 8 400 elementos), o enxame deixou de criar listas a
  cada tentativa, e o globo abre já virado para o país em vez de rodar 0,9 s a redesenhar os 154 países em cada
  imagem. Tempo bloqueado de cerca de 1,6 s para 0,3–0,4 s (medido localmente); 3 200 elementos ao abrir.
- **Por fazer, se for preciso**: as páginas dos combustíveis (433 kB comprimidos: as séries semanais dos 27 países
  desde 2005, duas vezes, para a comparação europeia) e `/indicadores` (488 kB) ganhariam com a comparação pedida só
  quando se abre.

## Desemprego registado por concelho, praias, óbitos por semana e a população no mundo (13 dez., noite)

- **Indicador "Desemprego registado"** (`pt.emprego.desemprego-registado`, `/indicadores/desemprego-registado`): o total
  do país no fim de cada mês desde 2013 (IEFP, Informação Mensal do Mercado de Emprego, quadro 3, com os Açores e a
  Madeira), com o mapa por concelho por baixo (os 278 do continente, Estatísticas Mensais por Concelhos) e a secção
  "Quem está inscrito": continente ou concelho à escolha, os números do mês, "se fossem cem pessoas" (sexo, idade,
  escolaridade, tempo de inscrição, o que procuram), os motivos de quem se inscreveu no mês, a evolução desde 2013 e
  os concelhos onde mais desceu e mais subiu num ano. Aparece também nas páginas de cada concelho.
  - Recolha: `pipeline/desemprego_registado.py` (em `extras`, de 6 em 6 horas; só descarrega os meses em falta).
    Lê ODS e XLSX só com a biblioteca padrão (há ficheiros com dezenas de MB por dentro; o pandas não está nas
    dependências). Confere: os quadros somam o total de cada concelho, a soma dos concelhos dá o continente da
    informação mensal, o país é continente + Açores + Madeira. Um concelho pode vir em duas regiões do IEFP (soma-se);
    os nomes ligam-se aos códigos por `pipeline/concelhos_pt.py` (os 308 municípios da CAOP 2025). Os motivos de
    inscrição até 2017 nem sempre somam os inscritos no mês: ficam como publicados.
  - A série entra pelo novo adaptador `iefp`, que lê `data/autarquias/desemprego-registado.json` (sem rede); o mapa
    fica em `data/mapas/pt.emprego.desemprego-registado.json`. Licença: Lei n.º 26/2016 (em `/fontes` e na ficha).
- **Indicador "Óbitos por semana"** (`pt.populacao.obitos-semanais`): Eurostat `demo_r_mwk_ts` (dados do INE), desde
  2000, com a secção "Ano a ano" (uma linha por ano, uma coluna por semana; as semanas com mais óbitos; o ano corrente
  contra o mínimo e o máximo dos dez anteriores). As semanas ISO do Eurostat ("2026-W40") passam a segunda-feira
  da semana (`periodos.normalizar`). Os óbitos diários da DGS continuam fora (sem dados abertos).
- **`/praias`**: as 334 praias com Bandeira Azul do continente num mapa (Turismo de Portugal, CC BY 4.0,
  `pipeline/praias.py`, uma vez por dia; os Açores e a Madeira não estão nessa lista), com filtros por tipo, procura,
  os concelhos com mais praias, o mar previsto e o índice ultravioleta (IPMA, os mesmos da Meteorologia) e a
  qualidade da água (águas balneares). Na página inicial, no rodapé, na procura e no tema Energia e ambiente.
- **Portugal no mundo**: junto à população de Portugal (Banco Mundial), a estimativa mais recente do INE, com a
  explicação da diferença no "i" (o Banco Mundial usa estimativas internacionais que podem não ter a revisão do INE).
- Ficaram de fora, depois de verificar: os relatórios mensais da ANSR (os termos proíbem reproduzir sem autorização),
  os tempos de espera de cada urgência (Portal do SNS, sem licença) e os exames nacionais por escola (os ficheiros
  abertos param em 2021).

## Desde o 25 de Abril: crónica, fita dos anos e fotografias (13 dez., mais tarde)

- A reprodução deixou de correr os 52 anos de seguida: a agulha anda até ao acontecimento seguinte (posse de um
  Presidente ou de um Governo, legislativas, presidenciais) e pára ali o tempo de se ler; a data grande mostra o dia
  do acontecimento e por baixo aparece a crónica ("O que mudou"), com a faixa (Belém, São Bento, Assembleia), a
  fotografia de quem tomou posse ou foi eleito, ou os símbolos do partido mais votado. Botão "2×" para mais depressa.
  Parada, a crónica mostra o último acontecimento até ao dia da agulha. Os textos vêm de `cronica()` em
  `lib/democracia.ts`, a partir dos mesmos dados.
- Fita dos anos (`components/eleicoes/FitaAnos.tsx`): anos e meses que se puxam para a frente e para trás, 1:1 com o
  dedo; ao soltar segue com a inércia do gesto e encaixa no acontecimento mais próximo; rodinha, toque e teclado
  (setas: um mês; Page Up/Down: um ano; cima/baixo: acontecimento seguinte/anterior). Substitui o cursor escondido
  da régua.
- Os botões com os anos das eleições ("75", "76"…) saíram, a pedido do autor: no lugar deles, dois botões para o
  acontecimento anterior e o seguinte (a agulha desliza até lá), e as eleições para a Assembleia aparecem na fita
  como pontos azuis maiores.
- No telemóvel, as contas passaram para depois da régua, para a data, a fita e a régua caberem juntas no ecrã. O
  ícone voltou ao azul dos outros.
- Fotografias dos Presidentes e dos primeiros-ministros (`lib/fotos.ts`, `components/Rosto.tsx`,
  `web/public/fotos/pessoas/`): só da Wikimedia Commons com licença livre (domínio público, CC BY, CC BY-SA ou
  reutilização com atribuição), recortadas à volta do rosto e reduzidas a 240 px. As de "uso restrito" da Wikipédia
  em português (Spínola, Costa Gomes, Soares e Sampaio nas fotos oficiais) e as de licença duvidosa ou só GFDL
  ficaram de fora; quem não tem uma fotografia de licença clara (Palma Carlos, Vasco Gonçalves, Pinheiro de
  Azevedo, Nobre da Costa, Mota Pinto, Sá Carneiro) aparece com as iniciais. O autor e a licença ficam no título de
  cada fotografia e em `/fontes#fotografias`. A página do Presidente da República passou a usar a fotografia oficial
  de António José Seguro (Presidência da República, CC BY 4.0) em vez da anterior, de origem desconhecida.

## Desde o 25 de Abril (13 dez., noite)

- `/eleicoes/democracia` ("Desde o 25 de Abril", no menu Política e na página inicial): uma régua do tempo de
  1974 até hoje com três faixas (Presidente da República, Governo e Assembleia), uma agulha que se arrasta, anda
  sozinha ("Ver desde 1974") ou salta para o dia de cada eleição. Para o dia escolhido: o Presidente, o Governo (com
  os símbolos dos partidos), a Assembleia em hemiciclo e quantos deputados eram dos partidos do Governo; as contas
  até esse dia (governos, primeiros-ministros, Presidentes, eleições) e uma linha por primeiro-ministro com os seus
  governos e os dias no cargo até ao dia escolhido.
- Dados (`lib/democracia.ts`): as datas de posse dos 31 governos (Portal do Governo, "Chefes do Governo desde 1821";
  o último confere-se com `data/parlamento/governo.json` ao compilar) e dos Presidentes (Presidência da República;
  os recentes vêm de `lib/presidente.ts`), escritas à mão; os partidos de cada Governo constitucional são os que
  tinham membros no Governo (os provisórios e os três de iniciativa presidencial não contam como de nenhum
  partido); os deputados vêm dos resultados do MAI. O CDS aparece como "CDS" antes de 1993.
- O hemiciclo arredonda as coordenadas a 4 casas: o servidor e o navegador podiam diferir na última casa dos senos
  e cossenos (aviso de hidratação no React).
- Ao preparar uma nova legislatura ou um novo Presidente: acrescentar o Governo em `GOVERNOS` (`lib/democracia.ts`)
  e o mandato em `PRESIDENTES` (`lib/presidente.ts`).

## O tempo nas estações, histórias com dados, máquina do tempo e imagens de partilha (13 dez., noite)

- **Valor ao tocar** (`components/DicaToque.tsx`, montado no layout): no telemóvel, um toque num elemento com `title`
  (ou com um `<title>` de SVG) mostra a dica num balão junto ao dedo; fecha com outro toque, ao deslizar ou ao fim de
  quatro segundos. Serve todos os gráficos do site que já tinham a dica do rato. As barras do alojamento local por
  ano passaram a ter dica.
- **Revisão no telemóvel** (78 páginas a 390 px, modo escuro): procura de textos que se tocam, coisas fora do ecrã e
  barras sem valor ao toque. Corrigido: o talão de "A minha inflação" (os nomes passam à linha de baixo em vez de
  ficarem cortados). O resto eram falsos alarmes (números que rolam, textos só para leitores de ecrã).
- **O tempo nas estações** (topo da Meteorologia): as observações horárias das estações automáticas do IPMA
  (`pipeline/pipeline/observacoes.py` → `data/meteorologia/observacoes.json`, em `extras`): temperatura, humidade,
  vento e rumo, chuva na hora, das últimas 24 horas, ~188 estações do continente, Açores e Madeira. Mapa com as
  ilhas em caixas, setas do vento no sentido para onde sopra, a barra das 24 horas que se arrasta ou se reproduz, os
  extremos da hora e as 24 horas da estação escolhida. A escala da temperatura acompanha as 24 horas (múltiplos de
  5 abaixo do mínimo e acima do máximo).
- **Histórias com dados** (`/historias`, `lib/historias.ts`, `components/historias/Historia.tsx`): "Da troika até
  hoje", "Um país que envelhece", "A eletricidade que vem do vento e do sol" e "O país que nos visita". O texto desce
  em passos e o gráfico, preso ao lado (no telemóvel, em cima), muda a cada passo: a linha desenha-se, as barras
  crescem. Os números dos textos saem das séries (máximos, mínimos, últimos valores, contagens de anos), por isso
  atualizam-se sozinhos; as frases que dependem dos dados só aparecem quando são verdade.
- **Máquina do tempo** (`/maquina-do-tempo`): uma fita de anos desde 1960 que se arrasta por baixo de uma agulha,
  anos marcados (1974, 1986, 1999, 2011, 2020) e 17 indicadores com o valor do ano ao lado do mais recente, numa
  régua do mínimo ao máximo da série. Séries mensais: valor de dezembro; trimestrais: 4.º trimestre; salário mínimo:
  1.º semestre. Nada se soma nem se faz média.
- **Imagens de partilha**: cartões próprios (`lib/og/cartao.tsx`, gerados ao compilar) para cada indicador (valor mais
  recente, período, fonte e a linha da série), cada tema, cada história e as páginas principais. O símbolo é o do
  rodapé. Letra: Archivo (OFL) em três instâncias fixas, em `lib/og`. Saiu o `twitter-image.png` geral: o X usa a
  imagem Open Graph de cada página. No `vercel.json`, as imagens geradas (sem extensão) vão como `image/png`.
- **Fica de fora**: os Açores na qualidade do ar. A lista das quatro estações dos Açores (WFS do Governo dos Açores,
  CC BY) não tem o código que a AEA usa nas medições e o portal regional está atrás de uma verificação anti-robô;
  ligar cada medição a uma estação seria adivinhar.

## Qualidade do ar, alojamento local e "Acha que sabe?" (13 dez., noite)

- `/qualidade-do-ar`: as médias horárias por validar de NO₂, PM10, PM2,5 e ozono em cada estação das redes da APA no
  continente, nas últimas 24 horas. `pipeline/pipeline/qualidade_ar.py` (em `extras`, para
  `data/meteorologia/qualidade-ar.json`) pede ao serviço de descarga da Agência Europeia do Ambiente (POST
  `ParquetFile/urls`, conjunto 1 = dados atualizados E2a) a lista dos ficheiros Parquet de Portugal, um por ponto de
  amostragem e poluente (~216 ficheiros, ~58 MB, lidos em paralelo com 6 ligações), e guarda só as últimas 24 horas
  com medição válida. As horas da AEA estão em UTC+1 e passam para UTC. O nome, o local e a rede de cada estação vêm
  da lista de estações da APA (conjunto de elevado valor em dados.gov.pt, zip com DBF); 51 estações com dados.
  O `rede.Cliente.obter` aceita agora `corpo_json` para consultas por POST que não mudam nada no servidor.
  Novo pacote: `pyarrow` (no lock com hashes). Licenças: política de dados da AEA (ODC-By) e HVD
  (Regulamento de Execução (UE) 2023/138), registadas em /fontes.
  A página: o mapa com duas lupas (à volta do Porto e de Lisboa), cada estação com a cor e um halo pelo valor da hora,
  a barra das 24 horas que se arrasta ou se reproduz, os seis valores mais altos da hora (reordenam-se a andar), a
  grelha estação × hora por rede, de norte a sul, e os quatro poluentes da estação escolhida. A cor é um só tom do
  zero a um número redondo perto dos valores mais altos (os 2 % acima ficam com a cor mais escura): não são
  escalões nem um índice. Os valores legais (DL 102/2010) só aparecem como referência; só se conta quantas
  estações passaram o valor-limite horário do NO₂ ou o limiar de informação do ozono.
  Fica de fora: os Açores e a Madeira (as estações aparecem na AEA, mas não na lista da APA, por isso sem nome
  nem local) e a rede do Centro, que não tinha estações nos dados atualizados.
- `/alojamento-local`: o Registo Nacional de Alojamento Local (Turismo de Portugal, CC BY 4.0), só contagens e
  somas por concelho e freguesia, sem nomes nem moradas (`pipeline/pipeline/alojamento_local.py`, lido no máximo
  uma vez a cada 20 horas, de `hub.arcgis.com`, para onde o portal do Turismo de Portugal redireciona).
- `/acha-que-sabe`: um jogo de dez perguntas com os dados do site (régua e linha para desenhar).
- Portugal no mundo: o PIB por habitante do Banco Mundial (NY.GDP.PCAP.PP.CD) passou a chamar-se "PIB por habitante
  em poder de compra", com a explicação da diferença para o PIB a taxas de câmbio de mercado.
- Escolas (InfoEscolas): continua fora. A única cópia aberta em dados.gov.pt é de 2020 e o portal atual não tem
  ficheiros para descarregar.

## Albufeiras, incêndios, dois simuladores e revisão de qualidade (13 dez.)

- `/albufeiras`: a água nas barragens do continente, do boletim semanal da APA (dados do SNIRH), recolhido por
  `pipeline/pipeline/albufeiras.py` (em `extras`, para `data/meteorologia/albufeiras.json`). Lê a primeira página de cada PDF com o pdfminer.six (posição de
  cada palavra): volume, capacidade, percentagem, variação da semana, albufeiras por escalão e, das 15 bacias, a
  percentagem e a média do mês desde 1990/91. Guarda todos os boletins desde outubro de 2025 (58 lidos de uma vez);
  cada recolha só lê os novos e experimenta o endereço habitual das segundas-feiras que a página da APA não liga.
  Um boletim cuja data do título não bate com a do ficheiro fica de fora (o de 23/2/2026 era o de 29/6). A página:
  a albufeira em corte com a água à altura do total e o número a flutuar à tona, a linha de há um ano, os 15 tubos de
  nível de norte a sul com a média do mês, o ano hidrológico (atual sobre o anterior, total ou bacia) e um quadrado
  por albufeira. Licença: Lei n.º 26/2016, com indicação da fonte (registado em /fontes).
- `/incendios`: a área ardida e o número de incêndios rurais desde 2001 (os dados do INE/ICNF que o site já tinha),
  os anos do fogo em barras com os incêndios por baixo, a grelha distrito × ano de norte a sul e onde ardeu no
  último ano.
- Simulador "A minha inflação" (`/simuladores/a-minha-inflacao`): a inflação do cabaz de cada pessoa com a taxa
  homóloga de cada uma das 13 classes do IHPC e os pesos do Eurostat (`pipeline/pipeline/inflacao_classes.py`,
  COICOP 2018; só meses com as 13 classes, sem a estimativa rápida). O resultado é um talão de compras.
- Simulador "Quanto sobe a minha renda" (`/simuladores/renda`): a renda com o coeficiente legal do ano e os
  coeficientes por aplicar dos três anos anteriores. Os coeficientes estão em `data/imi/coeficientes-rendas.json`, com o
  diploma de cada ano; `pipeline/pipeline/coeficiente_rendas.py` vigia a 2.ª série do Diário da República e junta o
  novo aviso do INE quando sai (avisa se não conseguir ler o valor).
- "Mundo" na barra de cima, a seguir a Europa. O menu numa só linha passou a começar nos 1320 px (antes 1240), para
  não passar da margem.
- Revisão de qualidade (axe-core em 73 páginas, telemóvel escuro e computador claro): o que estava esbatido com
  transparência (feriados passados, a linha do dia de Hoje, mudanças da hora) passou a cores com contraste; botões
  claros sobre o azul do modo escuro; matrizes do Parlamento e do Orçamento com uma escala que tem sempre contraste;
  tabelas com deslocamento horizontal focáveis pelo teclado; listas de definições e papéis ARIA corrigidos; o
  contador animado dos infográficos com texto para leitores de ecrã. As linhas dos gráficos e das miniaturas passaram
  a uma casa decimal, o que encolhe as páginas mais pesadas.

## Hoje redesenhada e bandeiras em todo o site (13 dez.)

- `/hoje` deixou de ser uma grelha de cartões. Por baixo do céu, a linha do dia: o que acontece hoje à hora a que
  acontece (primeira luz, nascer, Sol mais alto, pôr e última luz, a Lua, as fases da Lua, o Plenário, a mudança da
  hora), com o que já passou esbatido, a linha do "agora" e os sismos do dia em pontos; no telemóvel, uma lista com
  "Agora" no sítio certo. O tempo nas capitais ocupa a largura toda, com os avisos, o perigo de incêndio e o índice
  ultravioleta numa faixa de três colunas; os números do dia são um quadro escuro, uma linha por indicador (nome,
  linha do tempo, valor e variação); o resto em três colunas de jornal (publicações; Parlamento e Diário da
  República; Lua, sismos e calendário). Corrigido o caminho já feito pelo Sol no céu (seguia um arco errado).
- `components/BandeiraPais.tsx`: a bandeira de qualquer país ou território (as 278 do flag-icons em
  `public/bandeiras/mundo`), usada em Portugal no mundo, nas Migrações (listas, motivos, maior comunidade e mapa),
  no mapa do voto no estrangeiro das eleições e nas tabelas do comércio externo por país. As páginas da Europa
  continuam com as bandeiras do country-flags nas proporções oficiais.

## Menos ar de modelo: sumários e parede de azulejos (13 dez.)

- Revisão das páginas principais à procura de padrões genéricos. Mudou: os índices de /simuladores e /eleicoes e o
  "Explorar o Lusómetro" da página inicial deixaram de ser grelhas de cartões iguais e passaram a um sumário, como
  o de um anuário estatístico (`components/Sumario.tsx`): o nome, uma linha de pontos até a um número da página
  quando há (19 eleições, 308 concelhos, 14 simuladores) e o resumo, em duas colunas, por ordem alfabética. O
  "Explorar" ganhou Portugal no mundo; "Comparar indicadores" e "Fontes e metodologia", no fim da página inicial,
  seguem o mesmo desenho. Os estilos dos cartões escuros (`.atalho`) e dos cartões dos índices saíram.
- O painel de indicadores da página inicial é agora uma parede de azulejos: ladrilhos encostados, com uma junta fina e
  o vidrado por dentro; ao passar o rato, o ladrilho fica contornado em vez de saltar com sombra.

## Logótipos dos partidos em toda a política (13 dez.)

- `components/parlamento/SimboloGrupo.tsx`: o símbolo de um grupo parlamentar e o chip com o símbolo, sem estado
  (serve no servidor e no navegador). Usado no Parlamento (tabela dos grupos, matriz "Quem vota a favor de quem", com o
  símbolo na diagonal, Mesa, perfis, escrutínio), na agenda (comissões e presidentes), no Orçamento (votações, matriz,
  propostas aprovadas) e no simulador do método de Hondt (listas, junções de listas, contas de cada círculo).
- Eleições: o símbolo do partido mais votado na frase de abertura (legislativas, europeias, regionais), na legenda do
  gráfico da evolução e nos cartões das eleições do ano em "2026 em números". `Simbolos` aceita `soSimbolo` para não
  pôr a amostra de cor quando não há símbolo.

## Portugal no mundo: bandeiras e movimento (13 dez.)

- Bandeiras de todos os países (`web/public/bandeiras/mundo/*.webp`, 120×90, convertidas do pacote flag-icons, licença
  MIT, com `web/scripts/gerar-bandeiras.py`; as da Europa continuam a ser os SVG do country-flags). Aparecem na dica do
  retrato, na ficha, na barra do lugar (como marcas redondas), no cartão do país escolhido, na escada, no gráfico ao
  longo dos anos e na tabela. O mundo tem um pequeno globo.
- Retrato: os pontos chegam em onda quando cada faixa entra no ecrã e o valor de Portugal conta até ao número; passar
  o rato num país mostra-o com a bandeira em todas as faixas; as faixas podem ordenar-se pelo lugar de Portugal (do
  melhor para o pior), a deslizar para a nova posição. Carregar num ponto escolhe o indicador e esse país.
- Ficha: o valor e o lugar contam até ao número, o país escolhido aparece num duelo de barras com Portugal; a escada
  reordena-se a deslizar quando muda o indicador ou o grupo; as linhas do gráfico desenham-se e há uma leitura ano a
  ano ao passar o rato. Tudo respeita "reduzir movimento" (`components/mundo/movimento.ts`).
- Ícone novo (um alfinete sobre o globo), em vez das estrelas da União Europeia.

## Crédito automóvel, quanto custa ter carro e IMT (13 dez.)

- **Taxas da lei lidas das Finanças** (`pipeline/taxas_legais.py` → `data/imi/taxas-legais.json`, em todas as recolhas):
  as tabelas do artigo 17.º do Código do IMT (habitação própria e permanente, IMT Jovem, outra habitação, rústicos,
  outros urbanos e a taxa fixa dos não residentes) e as verbas 1.1, 17.1, 17.2 e 17.3 da Tabela Geral do Imposto do
  Selo, das páginas do Portal das Finanças. Verificações: sete escalões, limites a subir, tabela dos jovens a começar
  no 4.º escalão, taxas plausíveis; se a leitura falhar, fica o ficheiro anterior. `atualizado` só muda quando as
  taxas mudam. Os escalões das regiões autónomas são os do continente × 1,25 arredondados,
  iguais aos do Ofício Circulado 40129/2026.
- **`/simuladores/imt`**: IMT e imposto do selo na compra de uma casa, com o IMT Jovem (um ou os dois compradores,
  por quotas iguais, como no artigo 9.º), a dedução do imposto do selo dos jovens (artigo 7.º-A do Código do IS), as
  regiões autónomas, os não residentes e o imposto do selo do crédito à habitação. "A escada do IMT" (cada degrau é
  uma fatia do preço: a altura é a taxa, a área o imposto) e a mesma casa noutras situações. Conferido com as tabelas
  práticas da AT e com o exemplo do casal de 545 000 € (23 496,77 € de IMT).
- **`/simuladores/credito-automovel`**: prestação (método francês, com valor residual), imposto do selo (1,76 % sobre
  o crédito, 4 % sobre os juros e as comissões), comissões, seguro, MTIC e TAEG (taxa que iguala os fluxos, como no
  DL 133/2009). Para onde vai o dinheiro, capital e juros por ano e o plano mês a mês. As TAEG máximas do Banco de
  Portugal só têm ligação (o Portal do Cliente Bancário não deixa ler os dados automaticamente).
- **`/simuladores/custo-do-carro`**: combustível ao preço médio do país (Weekly Oil Bulletin), ao do posto mais
  barato do concelho (DGEG) ou ao que a pessoa escrever (elétricos), IUC com as contas do simulador do IUC, prestação
  do crédito (pode vir do simulador do crédito automóvel) e os custos que a pessoa escrever. Resultado por ano, por mês
  e por quilómetro, num conta-quilómetros. O seguro e a manutenção não têm dados oficiais, por isso não são estimados.
- **Urgências em tempo real**: não avançou. O Portal da Transparência do SNS só tem médias diárias por região (já no
  site); os tempos de cada hospital estão no Portal do SNS sem dados abertos nem licença de reutilização.
- "Outros simuladores", no fim de cada simulador, passa a usar a lista do menu (por ordem alfabética, com todos).

## Combustíveis posto a posto, hospitais do SNS, as leis da semana, Portugal no mundo e o método de Hondt (13 dez.)

- **`/combustiveis`** (`pipeline/combustiveis.py` → `data/autarquias/combustiveis.json`): o preço de sete
  combustíveis em cada posto do continente, da API do portal Preços dos Combustíveis Online da DGEG (lida em todas as
  recolhas; um posto por linha no ficheiro). As condições da DGEG pedem a DGEG como fonte, os preços tal como comunicados e
  a data e a hora da última atualização de cada preço: a página mostra-as em cada posto. Um totem com o mais barato
  de cada combustível (no continente, num concelho ou até 15 km de quem está a ver), um histograma com quantos
  postos há a cada cêntimo (os do concelho ou os de perto a escuro), o mapa com todos os postos e a lista dos mais
  baratos. Açores e Madeira ficam de fora (preços fixados pelos governos regionais).
- **`/hospitais`** (`pipeline/saude_hospitais.py` → `data/autarquias/saude-hospitais.json`): os 43 hospitais e
  ULS do continente com cinco indicadores do Portal da Transparência do SNS (API v1, a v2.1 falha muitas vezes):
  primeiras consultas a tempo, inscritos em cirurgia dentro do TMRG, dias de internamento antes da cirurgia,
  cirurgias em ambulatório e ocupação do internamento. Ficha de cada instituição com o lugar em cada indicador (uma
  tira com todas), o mais perto de quem está a ver e a lista de todas. As fraturas da anca ficaram de fora (só há
  contagens) e os utentes sem médico de família também (a API não respondeu).
- **`/diario-da-republica`** ("As leis da semana", `pipeline/diario_republica.py` →
  `data/parlamento/diario-republica.json`): os atos da 1.ª série com o sumário oficial, do canal RSS do Diário da
  República. O canal só tem o último dia: cada leitura junta os atos novos e ficam os dos últimos 60 dias. Cabeçalho de
  cada dia à maneira do Diário, barra com os tipos de ato e, a partir de três dias com dados, um gráfico com os atos de
  cada dia. Em `/hoje`, o cartão "No Diário da República".
- **`/mundo`** (`pipeline/mundo.py` → `data/paises/mundo.json` e `mundo-series.json`, CC BY 4.0): 32 indicadores do
  Banco Mundial (WDI) para todos os países do mundo (o valor mais recente de cada um, `mrnev=1`), com a UE e o mundo
  como referência, e as séries desde 1990 de 41 países (língua portuguesa, grandes economias, vizinhos). Ficam de fora
  os indicadores com o valor de Portugal com mais de quatro anos e os que o Banco Mundial apresenta como estimativas de
  modelos (população ativa da OIT, poluição do ar). A página tem o retrato (uma faixa por indicador com um enxame de
  pontos, um por país, à direita o melhor), o globo que se arrasta (centrado em Portugal, com inércia, roda até ao país
  escolhido) ou o mapa plano, o lugar de Portugal no mundo, na UE, nos países de língua portuguesa e nos de rendimento
  elevado, e a evolução ao lado de até três países.
- **`/simuladores/hondt`** (`lib/hondt.ts`, `lib/hondtCalc.ts`): as legislativas de 2009 a 2025 com passagem de votos
  entre listas, listas juntas e um círculo nacional; maiorias possíveis, contas de cada círculo e votos que faltaram
  para mais um deputado. Confere com os mandatos oficiais das seis eleições.
- **`/hoje`**: de junho a setembro, o cartão "Praias e rios" com as águas balneares da última época.
- **Dados mais frescos**: as recolhas que tinham um intervalo mínimo de 20 horas (Parlamento, comissões da AR, IMI,
  migrações, águas balneares, Portugal no mundo, hospitais) e os combustíveis (uma vez por dia) passam a ler a fonte
  em todas as recolhas (6h17, 11h17, 14h17 e 19h17). O intervalo que fica, de 2 horas, só evita repetir a leitura numa
  execução lançada à mão.
- **Ficou de fora**: a eletricidade em tempo real (os termos da REN não permitem reutilizar os dados, os preços do
  OMIE são da bolsa e a ENTSO-E exige um token; o autor decidiu não avançar) e os incêndios ativos (não há fonte
  oficial aberta em funcionamento).

## Agenda do Parlamento, migrações, Segurança Social, balcões, comparar até quatro e o Orçamento em números (13 dez.)

- **`/parlamento/agenda`** (`pipeline/parlamento_agenda.py` → `data/parlamento/agenda.json` e `comissoes.json`):
  a agenda da Assembleia (dados abertos, AgendaParlamentar), semana a semana, com a ordem do dia do Plenário, e as
  comissões com a composição por grupo, presidente, reuniões feitas e próxima reunião (lidas em todas as recolhas). Abre na
  primeira semana com alguma coisa por fazer. A página do Parlamento tem "Na agenda" e `/hoje` o próximo plenário.
  Os pontos das reuniões das comissões não se mostram (podem ter nomes de pessoas ouvidas).
- **`/servicos-publicos`** (`pipeline/servicos_publicos.py` → `data/autarquias/servicos-publicos.json`): as Lojas
  do Cidadão e os Espaços Cidadão abertos da lista da ARTE em dados.gov.pt (CC BY 4.0), num mapa do continente, com
  "os mais perto de mim" (calculado só no navegador) e a secção "Atendimento ao público" em cada concelho que tenha
  balcões na lista. A lista não tem as redes dos Açores e da Madeira nem nenhum balcão em concelhos como Beja,
  Bragança ou Portalegre: por isso não há lista de "concelhos sem balcão" e a secção do concelho só aparece quando há.
- **`/migracoes`** (`pipeline/migracoes.py` → `data/paises/migracoes.json`): estrangeiros residentes por
  nacionalidade (mapa do mundo com arcos), autorizações de residência por motivo, primeiras autorizações, aquisições
  da nacionalidade, pedidos de asilo e imigrantes e emigrantes, tudo do Eurostat (dados do INE e da AIMA), sem os
  valores marcados como estimativa. Sem valores por concelho (a AIMA não é acessível e o INE deixou essa série em 2023).
- **`/seguranca-social`** (`lib/segurancaSocial.ts`): as fichas de nove indicadores da Segurança Social por concelho
  (as mesmas cópias do INE das páginas dos indicadores), com a posição entre os 308 e uma fita com todos; mapas das
  taxas e valores médios; os extremos. O concelho fica no endereço (`?c=moura`).
- **Comparar até quatro** (`components/CompararTerritorios.tsx`): concelhos, distritos e regiões, dois a quatro de
  cada vez (`?a=&b=&c=&d=`), uma cor por lugar.
- **O Orçamento em números** (`pipeline/orcamento_estado.py` → `data/parlamento/orcamento-estado.json`,
  `components/orcamento/OrcamentoNumeros.tsx`): na página do Orçamento, a despesa da Administração Central por
  função, a receita, o saldo e a dívida previstos, do Orçamento aprovado (Entidade Orçamental, dados.gov.pt, CC BY
  4.0). A Entidade Orçamental só publica cada ano depois da promulgação: até lá, a página de 2027 mostra o de 2026,
  com aviso. As percentagens do PIB vêm umas vezes em fração e outras em percentagem; o pipeline põe-nas todas em
  percentagem. Precisa do `xlrd` (ficheiros .xls), já nos ficheiros de dependências com os hashes.
- **`/aguas-balneares`** (`pipeline/aguas_balneares.py` → `data/autarquias/aguas-balneares.json`): o número de águas
  balneares por concelho e por classe de qualidade (INE 0013292, com dados da APA). O INE não responde a partir do
  ambiente de desenvolvimento: a primeira leitura acontece na recolha das Actions; até haver dados, a página não
  aparece nas ligações, na procura nem no sitemap.
- Todas estas recolhas correm em `python -m pipeline extras` (no `dados.yml`); cada uma só lê de novo quando a fonte
  muda e, se falhar, ficam os dados anteriores.
- Exames nacionais por concelho e por escola ficaram de fora: os dados por escola só estão no portal InfoEscolas,
  sem ficheiros abertos nem condições de reutilização claras.

## Hoje, 2026 em números, regiões na Europa e Encontrar concelhos (13 dez.)

- **`/hoje`** (`lib/hoje.ts`, `components/hoje/Hoje.tsx`): o dia em Portugal. Faixa do céu com a noite, o
  crepúsculo civil e o dia (Sol e Lua em Lisboa, do USNO), a hora atual a andar; o tempo nas 20 capitais (mínima e
  máxima numa escala comum), avisos, perigo de incêndio, índice UV, os números diários e semanais, publicações de
  hoje e as próximas, calendário (feriados, fim de semana prolongado, mudança da hora, dias úteis), Lua, sismos das
  últimas 24 horas e a última sessão de votações. O pacote leva o dia da compilação e o seguinte: depois da
  meia-noite a página mostra o dia novo sem esperar pela compilação.
- **Sol em Lisboa**: `pipeline/lua.py` guarda também o nascer e o pôr do Sol e o crepúsculo civil (a mesma resposta
  do USNO), em `data/meteorologia/lua.json`.
- **`/ano/[ano]`** (`lib/ano.ts`, `lib/anos.ts`): "2026 em números" (e 2025). O ano ao lado do anterior em 16
  indicadores, os máximos e mínimos de sempre (séries com 10 anos ou mais, depois da última quebra), o lugar de
  Portugal entre os 27 (três primeiros ou três últimos), as eleições do ano e as contas das votações. O ano corrente
  aparece a partir de dezembro.
- **`/europa/regioes`** (`pipeline/regioes_ue.py` → `data/paises/regioes.json`, `lib/regioesUE.ts`,
  `components/europa/RegioesEuropa.tsx`): as nove regiões NUTS 2 entre as regiões da UE em 11 indicadores do
  Eurostat (sem valores estimados), enxame de pontos, mapa por quartos e matriz das posições. Recolha semanal com
  `python -m pipeline paises`. Sem fronteiras das regiões europeias (a licença do GISCO não permite uso comercial).
- **`/concelhos/encontrar`** (`app/dados/encontrar.json`, `components/concelho/EncontrarConcelhos.tsx`): até cinco
  indicadores, cada um com "mais alto" ou "mais baixo"; mostra os concelhos que ficam entre os 10, 25, 33 ou 50 %
  melhores em todos. Sem notas nem pesos (o autor não quis um ranking composto). Estado no endereço (`#i=…&f=25`).
- Ligações: cartões "Explorar" na página inicial, rodapé, procura, sitemap, `/europa` e `/concelhos`.

## Clareza para quem chega, espera nas urgências e acessibilidade (13 dez., madrugada)

- **Página inicial**: caixa de procura na abertura (abre a procura do cabeçalho, `components/CaixaProcura.tsx`);
  secção "Explorar o Lusómetro" logo a seguir aos indicadores principais, com as partes do site (Calendário,
  Concelhos, Fundos europeus, Infográficos, Meteorologia, Política, Portugal na Europa, Simuladores), que antes
  estavam no fim da página; no fim ficam só Comparar e Fontes. No telemóvel, o símbolo grande da abertura sai (o
  logótipo está no cabeçalho). O painel fica igual, mas cada tema só é desenhado quando se aproxima do ecrã
  (`content-visibility`).
- **Procura**: encontra também os 308 concelhos e os distritos (`lib/procura.ts`).
- **Páginas novas** `/simuladores` e `/eleicoes` (Política), com cartões de cada parte (`components/IndiceCartoes.tsx`).
- **Menu no telemóvel**: as entradas que não cabem esbatem-se à direita, para se perceber que o menu desliza.
- **Página de cada indicador no telemóvel**: o cartão do valor vem logo a seguir à explicação; o "Como interpretar"
  passa para depois do cartão.
- **Tempo de espera nas urgências** (`pt.saude.espera-urgencias`, diário desde nov. 2016, continente e as cinco
  regiões de saúde): Portal da Transparência do SNS, conjunto `monitorizacao-sazonal-csh` (CC BY), tempo médio entre
  a triagem e a primeira observação médica. Novo modo `diario` no adaptador `sns`. Os tempos de cada hospital hora a
  hora (portal do SNS) ficaram de fora: não têm licença de reutilização indicada.
- **Qualidade do ar em tempo real**: não entrou. O índice europeu da AEA junta dados não verificados com uma
  previsão do Copernicus, e a APA (QualAr) não publica os valores em tempo real com API e licença claras.
- **Acessibilidade e velocidade** (Lighthouse no telemóvel): títulos por ordem (o "Como interpretar" é h2), listas
  de números com `dd` em vez de `small`, contraste das cores dos votos, da Segurança Social no simulador do salário,
  das mulheres, das medalhas e das contagens nas páginas dos países, e barras dos dias de chuva com pelo menos
  24 px (deslizam no telemóvel). A tabela de valores das séries longas (diárias, semanais) só se desenha quando se
  abre: na página da taxa de câmbio efetiva, o tempo de bloqueio caiu de cerca de 6 s para 1 s (medido aqui).

## Cada país da UE: como se governa, comissário europeu, comités da UE e números do Eurostat (12 dez., noite)

- **"Como se governa"** (`components/europa/FichaPais.tsx`): o texto do sistema político da página de cada país
  no portal da UE (european-union.europa.eu, CC BY 4.0), o comissário europeu do país e a pasta, e os lugares no
  Comité Económico e Social Europeu e no Comité das Regiões Europeu. Recolhidos em `pipeline/pipeline/paises.py`
  (`ficha()`), com o resto da ficha, no passo semanal `paises`.
- **Quatro números do Eurostat** (`data/paises/numeros.json`, `numeros()` no mesmo ficheiro): idade mediana
  (demo_pjanind), nascimentos (demo_gind), pessoas com 100 anos ou mais (demo_pjan) e noites de hóspedes de fora
  do país (tour_occ_ninat), com o lugar do país entre os 27 e o valor de Portugal ao lado.
- As fotografias de lugares e pratos foram retiradas por decisão do autor (direitos de imagem).

## Cada país da UE de perto: satélite de dia e de noite, hora, distância, luz do dia e palavras (12 dez., noite)

- **Vistas do mapa da região** (`components/europa/VistasRegiao.tsx`): Mapa, Satélite e À noite. As imagens são
  da NASA (Blue Marble Next Generation e Black Marble 2016, pelo serviço GIBS), reprojetadas para o mesmo
  enquadramento do desenho (`web/scripts/extras-paises.py`, `public/paises/satelite`, 54 imagens, 4,7 MB) e só se
  pedem quando se escolhem.
- **"[País] de perto"** (`components/europa/CuriosidadesPais.tsx`): a hora na capital agora (números e mostrador,
  fuso, diferença para Lisboa; em Portugal, a hora dos Açores), a distância de Lisboa em linha reta com o arco no
  mapa da Europa, a luz do dia ao longo do ano na capital e em Lisboa (nascer e pôr do Sol do USNO no dia 21 de
  cada mês, `lib/extrasPaises.ts`) e "Três palavras para levar" (olá, obrigado e o brinde nas línguas oficiais,
  `lib/expressoesPaises.ts`).

## Dias para o Estado, investimento, concelhos favoritos e Portugal em cada país da UE (12 dez., noite)

- **Simulador "Até que dia trabalho para o Estado?"** (`/simuladores/dias-para-o-estado`, `lib/diaFiscalCalc.ts`,
  `components/simuladores/DiaFiscal.tsx`): IRS do ano (regras de 2026, `lib/irsCalc.ts`), Segurança Social (do
  trabalhador e, no custo para a empresa, da empresa), IVA do que se gasta, impostos nos combustíveis, IUC e IMI,
  passados a dias de 365 e a horas de um dia de 8 horas; o ano em quadrados, um por dia, e o dia do país (carga
  fiscal em % do PIB). Valores de partida oficiais: IVA por cada 100 € de consumo final (Eurostat, IVA cobrado e
  despesa de consumo final), taxa de poupança das famílias (Eurostat) e parte dos impostos no preço dos
  combustíveis (Weekly Oil Bulletin); séries sem página `simulador.*` no catálogo.
- **Simulador de investimento** (`/simuladores/investimento`, `lib/investimentoCalc.ts`): juros compostos mês a
  mês, entregas que sobem todos os anos, comissões, imposto de 28 % (todos os anos ou só no fim), inflação, a
  entrega mensal para chegar a um valor, a rentabilidade líquida, e a comparação com a conta à ordem, os
  depósitos e as OT (juros do Banco de Portugal).
- **Concelhos nos favoritos** (`lib/favoritos.ts`, `components/concelho/AcoesConcelho.tsx`,
  `components/MeusConcelhos.tsx`): guardados só no navegador; aparecem na página inicial e na dos concelhos.
- **Portugal e cada país da UE** (`components/europa/PortugalEPais.tsx`): o comércio de bens com Portugal (INE,
  com o lugar entre os destinos e os fornecedores) e os portugueses que lá vivem e os cidadãos do país que vivem
  em Portugal (Eurostat, migr_pop1ctz, no passo semanal `paises`: `data/paises/residentes.json`).

## Espaço das publicações na Vercel, mercados do Banco de Portugal e impostos da OCDE (12 dez., noite)

- **Espaço das publicações** (o plano gratuito da Vercel tem 10 GB para todas as publicações guardadas, e cada
  publicação guarda o site inteiro): de 760 MB para cerca de 550 MB por publicação.
  - As páginas de cada concelho e de cada indicador abrem-se por inteiro, com uma ligação simples
    (`components/Ligacao.tsx`, `lib/ligacoes.ts`); o ficheiro de navegação `<página>.txt` delas apaga-se depois da
    compilação (`web/scripts/depois-da-compilacao.mjs`, cerca de 180 MB).
  - A caixa "Outro concelho" pede a lista dos concelhos (`/dados/concelhos.json`) só quando se usa, e as listas
    de escolha só se desenham abertas.
  - Os desenhos dos mapas e das linhas de evolução vão em coordenadas relativas (`lib/caminho.ts`), com o mesmo
    desenho em metade do espaço.
- **Mercados financeiros**, quatro indicadores do BPstat: valor das ações cotadas e dos títulos de dívida emitidos
  em Portugal (com os setores em "Setores"), taxa de câmbio efetiva do euro (BCE, diária, desde 1999) e
  indicador de competitividade harmonizado de Portugal (BCE, mensal). O adaptador do BPstat aceita várias séries
  num pedido e um primeiro dia (`inicio`).
- **Impostos da OCDE**, com a comparação dos países da UE membros da OCDE: carga fiscal sobre o salário (tax
  wedge, Taxing Wages 2.1; passou dos indicadores sem página, onde ficam as outras situações familiares) e
  impostos sobre bens e serviços em % do PIB (Revenue Statistics 2.0). As versões antigas dos dados da OCDE
  paravam em 2022 e 2023.

## Mercados financeiros, símbolos dos partidos, presidentes das câmaras e mapas da Europa (12 dez.)

- **Tema novo "Mercados financeiros"** (`web/lib/temas.ts`, `Tema` em `pipeline/pipeline/modelos.py`): juro das
  obrigações a 10 anos (passou das Finanças públicas, com a comparação da Zona Euro), câmbio do euro face ao dólar
  e os câmbios do BCE sem página (passaram da Banca e crédito), e três indicadores novos do BCE, diários:
  stress nos mercados financeiros (CISS, Portugal e Zona Euro, desde 1999), curva de rendimentos AAA da Zona Euro
  (10 anos, com 2 e 30 anos em "Prazos"; 3 meses, 1, 5 e 20 anos em séries sem página que só servem para a secção
  "A curva", `components/CurvaRendimentos.tsx`) e €STR. Menos países e prazos para cada página não passar de
  cerca de 450 kB comprimidos.
- Ficaram de fora, por decisão do autor: dados do yfinance/Yahoo e APIs gratuitas de bolsa (uso pessoal, sem
  redistribuição; os índices pertencem a quem os calcula) e widgets da TradingView. A capitalização bolsista do
  Banco Mundial não entrou: Portugal não tem valores desde 2018.
- **Símbolos dos partidos** (`python -m pipeline simbolos`, `web/public/partidos`, `web/lib/simbolosPartidos.json`):
  o símbolo atual de cada partido, do sítio oficial do partido quando o do registo do Tribunal Constitucional já
  não é o usado (PS, PSD, IL, Livre, PAN, MPT, Volt); os outros do registo. Numa coligação mostram-se os símbolos
  de todos os partidos (a CDU com os do PCP e do PEV). Peça comum `Simbolos` em `components/eleicoes/Pecas.tsx`.
- **Presidente da câmara** na página de cada concelho (`data/autarquias/presidentes.json`, lido no passo
  `brasoes`, do Portal Autárquico da DGAL), com a lista mais votada nas últimas autárquicas.
- **Mapas**: o concelho no seu distrito, ampliado (`components/concelho/MapaDistrito.tsx`); cada país da UE na sua
  região, com vizinhos e capital (`lib/mapasPaises.ts`, gerado por `web/scripts/mapas-paises.py` a partir do
  Natural Earth); a comparação europeia nas páginas dos indicadores passou a ser a lista com bandeiras.
- **Recolha no repositório público**: a Vercel só publica commits cujo autor é o dono da conta; os commits de
  dados usam as variáveis AUTOR_NOME e AUTOR_EMAIL do repositório (endereço "noreply" do GitHub).

## Concelhos, distritos e regiões com todos os indicadores do INE do site (11 dez., tarde)

- **Que indicadores** (`territorioINE` em `web/lib/catalogoIne.ts`, lista em `/dados/ine-codigos.json`): todos os
  indicadores do INE do site com valores por concelho, região NUTS ou distrito, um por indicador (a versão com o
  território mais fino, também entre as versões de "Ver por"). Inclui os das páginas próprias que não tinham
  território (ex.: desemprego e emprego por região, empresas criadas, crimes registados e camas dos hospitais por
  concelho), que passam a mostrar a secção na própria página, e quatro do Eurostat com o mesmo indicador no INE
  (secção "Por região" na página do Eurostat). 311 indicadores; antes eram 234 candidatos.
- **Regiões**: os indicadores por concelho dão também o mapa das sub-regiões NUTS III (ou NUTS II), publicadas
  pelo INE no mesmo indicador (`*.regioes.json`), também nas páginas próprias (`pipeline/pipeline/mapas.py`).
- **Distritos**: os publicados pelo INE por distrito entram tal como publicados (método direto).
- **Pedido ao INE** (`pipeline/pipeline/mapas_ine.py`): sem a lista das áreas, que o INE recusa (HTTP 400 com os
  300 e tal códigos dos municípios); testado com respostas reais do INE.
- **Atualização**: os mapas e distritos das páginas próprias passam a ser refeitos também quando o catálogo do
  INE diz que o indicador territorial foi atualizado (antes, só quando mudava o valor nacional). O workflow Cópias
  do INE tem 40 minutos para os valores por território.
- **Metodologia**: como se atualizam os valores por território e a soma dos concelhos nos distritos.

## Páginas dos indicadores iguais para todos, favoritos e comparação para os 990, território (11 dez., tarde)

- **Cabeçalho igual em todas as páginas** (site, INE, Eurostat, Banco de Portugal, outras fontes): título,
  explicação, série (sem a fonte); à direita, um cartão com "Último valor" e o período, o número, as linhas
  "Período anterior" e "Período homólogo" (esta só nas séries infra-anuais), a evolução recente
  (`components/LinhaDestaque.tsx`, ocupa o espaço que sobra), a fonte e o estado. Por baixo do título, as
  ações (`components/AcoesIndicador.tsx`): favoritos, comparar, CSV e ver na fonte. A ligação da fonte nunca
  aponta para o endereço de dados (`lib/fonte.ts`; no INE descarregava um JSON).
- **Chaves dos indicadores** (`lib/chaves.ts`): página própria pelo endereço; `ine-`, `eu-`, `bp-`, `fonte-`
  e o código nos outros. Favoritos e `/comparar` aceitam todos (a série vem da cópia guardada).
- **Números do período** (em vez da "Leitura do período"): variação (nas séries sem ajustamento sazonal, face
  ao mesmo período do primeiro ano visível), máximo, mínimo, média e, quando há, face à UE e à referência.
  "Como interpretar" passou para o cabeçalho.
- **Comparação europeia**: a lista ordenada de todos os países abre-se sempre na própria página.
- **Explicações dos 489 indicadores do INE sem página própria**: `catalogo/ine-explicacoes.json`.
- **Temas**: cada indicador do INE num só tema (`temaDoGrupo`); o menu Temas, a página inicial, o rodapé, o
  Sobre e a metodologia contam os 990 (`lib/contagem.ts`). Ícone novo do Comércio externo (navio de carga).
- **Território** (`pipeline/pipeline/mapas_ine.py`, `python -m pipeline mapas-ine`, no workflow Cópias do
  INE): valores por concelho ou região dos indicadores do INE sem página própria (`data/mapas/ine.<código>.json`)
  e, nas contagens anuais que conferem, por distrito (`data/distritos/ine.<código>.json`). A lista vem de
  `/dados/ine-codigos.json` ("territorio"). O INE recusa pedidos fora do GitHub Actions, por isso os ficheiros
  aparecem com a primeira corrida.
- **Metodologia**: a tabela de estado tem os 990 indicadores.
- **Contagens que faltavam**: a página inicial (990 indicadores, 257 com comparação europeia), a página "Todos os
  indicadores" (990 já antes de carregar a lista completa) e as páginas dos temas.
- **Cartões e resumos**: a comparação diz "(período anterior)" ou "(período homólogo)", como nas páginas.

## Indicadores de outras fontes, temas e páginas dos indicadores (11 dez.)

- **Outras fontes sem página própria** (`catalogo/fontes-indicadores.json`, `pipeline/pipeline/fontes_indicadores.py`,
  `python -m pipeline fontes`): 24 séries do BCE (câmbio do euro face a seis moedas), da Comissão Europeia (GPL auto e
  gasóleo de aquecimento), do SNS (telemedicina, psicologia, urgências por cor da triagem), da OCDE (carga fiscal sobre
  o salário por agregado, horas trabalhadas) e do Banco Mundial (as cinco dimensões de governação que faltavam). Usam os
  adaptadores do pipeline; cópias em `data/fontes/<id>.json`, gravadas só quando os valores mudam. Página
  `/indicadores/fonte?c=<id>` (o mesmo componente das do Banco de Portugal, sem leitura em tempo real).
- **Temas novos**: Comércio externo, Turismo e Proteção social; todos os indicadores têm tema.
- **Páginas dos indicadores**: título, explicação, valor com o período anterior e o mesmo período do ano anterior (cada
  um com valor e variação); nas séries sem ajustamento sazonal, só a comparação homóloga diz se melhorou ou piorou.
  Sai "Como chegam os valores" e a frase do destaque; o estado da fonte passa a uma linha. Sem "Como interpretar", a
  leitura do período ocupa a largura toda.
- **Contagens** (`web/lib/contagem.ts`): rodapé, Sobre, página inicial e metodologia contam todos os indicadores.
- **Metodologia** reescrita, mais curta.

## Indicadores do Banco de Portugal sem página própria (11 dez.)

- **Catálogo** (`catalogo/bportugal-indicadores.json`): 61 séries do BPstat em 25 entradas nas listas (grupos com
  escolha na página): crédito ao consumo por tipo e TAEG, juros do stock de crédito, liquidez dos bancos, stress
  financeiro, pagamentos com cartão e transferências imediatas, crédito à habitação (prestação dos novos contratos,
  tipo de taxa, indexantes, renegociações), execução orçamental mensal e receitas fiscais do Estado, capacidade de
  financiamento por setor, património das famílias e situação financeira das empresas. Ficam de fora séries que o
  BPstat publica com dados de terceiros com licença própria (LSEG, Euronext).
- **Cópias** (`pipeline/pipeline/bportugal_indicadores.py`, `python -m pipeline bportugal`): `data/bportugal/<série>.json`
  com os períodos no formato do site; os metadados de todas as séries num pedido, os valores só das que o BPstat
  atualizou. Corre em cada recolha.
- **Página** `/indicadores/bportugal?c=<série>`: abre com a cópia; o destaque e o gráfico confirmam no BPstat
  (`fonte.urlValor`, como nas páginas do site); as outras séries do grupo para comparar no gráfico.
- **INE**: a curadoria conta só os períodos com valor na escolha por omissão; saem os 13 indicadores que só têm
  valores por região (ex.: índices de qualidade da água e do saneamento), que abriam vazios.

## Indicadores do Eurostat sem página própria (11 dez.)

- **Pedido do autor**: mais indicadores do Eurostat, com a comparação europeia, em português, e só o do Eurostat
  quando coincide com um do INE.
- **Catálogo** (`catalogo/eurostat-indicadores.json`, escolhido à mão): cerca de 117 indicadores com nome, tema e
  assunto em português (os assuntos são os mesmos nomes dos do INE quando coincidem), escolha por omissão, unidade e
  casas decimais quando o Eurostat não as diz. Dois tipos: tabelas principais do Eurostat (anuais) e consultas a
  bases de dados (`dataset` + `filtros` + `desde`) para as mensais e trimestrais, que nas tabelas principais só têm
  12 períodos (sentimento económico, inflação por componente, VAB e emprego por setor, investimento por ativo,
  custo do trabalho, deflator, taxas de investimento e de lucro). Indicadores parecidos juntam-se num "grupo", que
  aparece nas listas como um só, com a escolha na página (ex.: "Mortalidade por causa de morte", "Problemas nas
  casas", "Risco de pobreza por grupo da população"). Ficaram de fora: repetidos de páginas do site, nichos e os
  que só têm valores estimados pelo Eurostat para Portugal (pegada material, desperdício alimentar…).
- **Cópias** (`pipeline/pipeline/eurostat_indicadores.py`, `python -m pipeline eurostat`): `data/eurostat/<código>.json`,
  só os 27 países, a UE e a área do euro, e só os sinais úteis (quebra, provisório, estimado, previsão, imputado).
  Corre em cada recolha do workflow Dados (4 vezes por dia); só pede o que o índice do Eurostat diz que mudou.
- **Página** `/indicadores/eurostat?c=<código>` (`components/baseDados/IndicadorEurostat.tsx`, `lib/eurostat.ts`):
  abre com a cópia (0,2 s) e confirma no Eurostat com um só pedido (períodos desde o último guardado, todos os
  países); Portugal em destaque, gráfico com os países da UE para comparar, "Na União Europeia" (posição entre os
  27) e ficha técnica; descarregar em CSV. Sem estimativas: os valores que o Eurostat marca como estimados,
  previstos ou imputados não aparecem nos países (nas médias europeias aparecem assinalados).
- **Regra de entrada** (`entraNoSiteEU`): Portugal com pelo menos 5 valores oficiais e o último recente (anuais: dos
  últimos 3 anos). Avaliada em cada compilação.
- **Listas**: páginas dos temas ("Mais indicadores", junto com os do INE, por assunto), Todos os indicadores (também
  com o filtro "Com comparação europeia") e procura. Os do INE que medem o mesmo (ex.: consumo de energia primária,
  intensidade da pobreza, confiança na construção, no comércio e nos serviços) saem das listas e a página do INE
  abre a do Eurostat (`NO_EUROSTAT` em `web/lib/catalogoIne.ts`).

## Outros países também em tempo real (11 dez.)

- Autor: "os indicadores do Eurostat só estão a mostrar os últimos valores para Portugal e não para os restantes
  países". Era assim: em tempo real só a série principal (Portugal) de cada vista; os outros países esperavam pela
  recolha. Agora as séries de comparação do Eurostat no gráfico (`usarVistasVivas` em `components/Explorador.tsx`)
  também se atualizam, e os pedidos de todos os países do mesmo indicador juntam-se num só (`eurostatEmLote` em
  `lib/vivo.ts`: geo=PT&geo=ES&…, desde o período mais antigo pedido). As secções "Portugal entre os 27" e
  "Na União Europeia" continuam com os valores guardados (atualizados quatro vezes por dia).

## Curadoria dos indicadores do INE e páginas que abrem com os valores guardados (11 dez.)

- **Pedido do autor**: retirar os indicadores que não acrescentam nada, com muito poucos valores ou repetidos (ex.: a
  abstenção, que está na secção das eleições), e que tudo abra logo, sem ficar à espera do INE.
- **Curadoria** (`web/lib/curadoriaIne.ts`): só periodicidade mensal, trimestral, semestral ou anual; assuntos do INE
  fora do âmbito (balanços agrícolas, pesca, estações meteorológicas, cultura e desporto, sociedade da informação,
  finanças das câmaras…); nalguns assuntos só os principais; nomes de pormenor técnico (tábuas de mortalidade,
  respostas detalhadas dos inquéritos de conjuntura, dados operacionais das empresas de transporte…); menos de 5
  valores na cópia guardada. De 2 257 indicadores do INE sem página própria ficam 541 (1 045 códigos com as versões).
- **Abrir logo**: a página de um indicador do INE mostra a cópia guardada assim que a lê (antes esperava 1,2 s) e troca-a
  pela resposta do INE quando chega. As listas já o faziam.
- **Cópias só do que o site mostra**: o site publica `/dados/ine-codigos.json` (lista e todos os códigos); a recolha das
  cópias lê-o (`codigos_do_site` em `resumos_ine.py`), copia primeiro os das listas e apaga as cópias dos que saíram.
  Com cerca de 1 000 códigos, a corrida diária de 40 minutos chega para todos. (Saiu `catalogo/ine-prioridade.json`.)
- **Um indicador, uma página**: um código do INE que pertence a uma página do site (o mesmo indicador) abre essa página
  (ex.: `/indicadores/ver?c=0012097` → Casas licenciadas).
- Resultado no site publicado (11 dez., 2h45): 512 indicadores do INE nas listas (os de menos de 5 valores saíram com as
  cópias), 537 com cópia; as linhas dos temas mostram os valores em 0,2 s.

## Recolha quatro vezes por dia e falhas do INE (11 dez., madrugada)

- **INE a recusar ligações**: por volta das 2h o INE deixou de aceitar ligações da Vercel durante alguns minutos (cada
  tentativa falhava ao fim de ~10 s) e uma página sem cópia guardada ficava "A carregar…" e depois dava erro (autor:
  "Abstenção nas eleições para a Assembleia da República"). A função passou a desistir logo numa ligação recusada (sem
  novas tentativas), com 12 s por tentativa e 18 s no total (`maxDuration` 30 s); o browser desiste aos 20 s e mostra
  a cópia. "Outros indicadores" na página de um indicador do INE usam só as cópias (sem pedidos ao INE), para não
  multiplicar pedidos por cada página aberta.
- **Cópias de todos os indicadores**: a corrida manual de "Cópias do INE" aceita até 170 minutos (`minutos`), para
  completar as 6 722 cópias depressa; a diária continua com 40.
- **Recolha 4 vezes por dia** (decisão do autor, para caber nos 2 000 minutos gratuitos do GitHub Actions): 6h17, 11h17,
  14h17 e 19h17 de Lisboa (trabalho `horario` em `dados.yml`; o cron-job.org pode continuar a chamar de hora a hora,
  mas só estas horas recolhem). Janelas de publicação dos dados: 0h-9h, 9h-13h, 13h-17h e 17h-24h. Os valores novos
  continuam a chegar aos visitantes em tempo real pelo browser.

## Indicadores do INE em tempo real, sem mensagens de espera e sem duplicados (11 dez.)

Substitui o que a secção seguinte diz sobre as mensagens "A confirmar no INE" e sobre a cópia na Vercel.

- **Pedido do autor**: valores em tempo real (não à noite quando o INE publicou de manhã), sem textos como "a confirmar
  com o INE", rápido como os outros sites, sem duplicados, sem passar os limites da Vercel (ISR Reads, espaço dos
  deployments), e respeitar as condições de utilização do INE.
- **Função `web/api/ine.mjs`** (Vercel Function, Node, em JavaScript ESM: um `.ts` saía com `export` num ficheiro
  CommonJS e falhava com "Unexpected token 'export'"; região `cdg1`, Paris, a mais perto do INE): `/fonte/ine/metadados` e `/fonte/ine/valores` passam a ir para ela
  (`vercel.json`, `rewrites`). Pede ao INE com tempo limite de 50 s, devolve a resposta sem os cookies do INE e a CDN
  guarda-a: 10 minutos fresca, até uma hora servida de imediato enquanto se renova (`CDN-Cache-Control: s-maxage=600,
  stale-while-revalidate=3000`). Um valor novo do INE aparece no site em minutos (no máximo uma hora). Só aceita
  `varcd` (7 algarismos), `lang`, `op` e `Dim1`…`Dim99`; avarias passageiras do INE e tempos esgotados não se guardam.
  O INE responde às vezes 502 a um pedido e bem logo a seguir: a função tenta até três vezes (0,4 s e 0,8 s de
  intervalo) dentro dos 50 s.
  `robots.txt` fecha `/fonte/` e `/api/` aos robôs.
- **Sem mensagens de espera**: a página do indicador pede ao INE (via função); se a resposta não chegar em 1,2 s mostra
  a cópia guardada do site (`data/ine`, renovada todos os dias) e troca-a pela do INE quando chega, sem avisos. Saíram
  "Confirmado no INE", "Valores lidos no INE…", "A confirmar…". Textos de carregamento: "A carregar…".
- **Listas** (temas, Todos os indicadores, Outros indicadores): mostram logo a cópia e pedem ao INE só os valores do
  último período (um pedido por indicador, sem metadados: `resumoAtualizado` em `lib/ine.ts`); se o INE já tiver um
  período que a cópia não tem, pedem o resumo completo. Sem cópia, pedem tudo ao INE. No máximo três pedidos ao mesmo
  tempo.
- **Limites do INE**: o INE responde 429 (pedidos a mais) quando recebe muitos pedidos seguidos do mesmo endereço (os da
  Vercel são partilhados por todos os visitantes). A função faz no máximo quatro pedidos ao INE ao mesmo tempo por
  instância e, num 429, tenta só mais uma vez depois de 1,5 s (ou da espera que o INE pedir, até 2 s); o browser não
  repete pedidos com 429/503/504. A CDN guarda as respostas, por isso cada pedido igual só vai ao INE uma
  vez em cada 10 minutos.
- **Condições do INE**: dados reutilizáveis com a licença CC BY 4.0, com a fonte identificada (cada página diz
  "Fonte: INE, <operação estatística>" e liga à metainformação e ao indicador no INE).
- **Duplicados**: o mesmo indicador do INE junta-se num só nome, com as versões no "Ver por", quando só difere em:
  parênteses com série, metodologia, base, ajustamento ou unidade (também no meio do nome: "Carga embarcada (t) nos
  aeroportos"); " - bruto", " - ajustado de efeitos de calendário (e de sazonalidade)", "deflacionado"; "nos últimos
  N meses"; uma parte da população ("Taxa de desemprego da população com idade entre 20 e 64 anos" → "Taxa de
  desemprego"); uma idade no meio do nome; a grafia antes do Acordo Ortográfico ("Efectivo"). Versões em unidades
  diferentes dizem "em toneladas", "em euros"… Fica só a versão nas regiões NUTS mais recentes (2013 < 2024 < 2024 com
  geografia de 2025), comparando também o título. Os valores da Área Euro e da UE que o INE republica não entram (as
  comparações europeias vêm do Eurostat). Um grupo que corresponde a uma página do site sai de todas as listas: mesmo
  nome, mesmo núcleo do nome (sem "Indicador de", "Taxa de"…), algum código usado pela página (também os das versões
  NUTS antigas) ou a lista `MESMO_QUE` em `lib/catalogoIne.ts` (equivalentes de páginas que leem o Eurostat, ex.
  "Limiar de risco de pobreza" → "Limiar de pobreza"). Hoje: cerca de 2 270 nomes do INE fora das páginas do site.
- **Cópias do INE** (`data/ine`): os que o INE atualiza renovam-se no dia seguinte (data do catálogo); os outros ao fim
  de 30 dias (`DIAS_ATE_RENOVAR`). Ver a secção da curadoria, acima, para que códigos se copiam.
- **"Ver por outras desagregações"** nas páginas do site saiu (`VerPor.tsx` apagado): confundia (autor: "parece estar
  tanta coisa duplicada").
- **Espaço dos deployments**: sem pré-carregamento de páginas (`components/Ligacao.tsx`, `prefetch={false}`), por isso
  `scripts/depois-da-compilacao.mjs` apaga os ficheiros `__next.*` (3 008 ficheiros, 225 MB): cada publicação passa de
  470 MB para cerca de 360 MB. Cópias do INE e catálogo contam como "dados" na regra das 6 horas
  (`ignorar-publicacao.mjs`). `vercel.json` com `"framework": null` e `outputDirectory: out`: site estático, sem ISR
  (ISR Reads ficam a zero). O autor deve pôr a retenção dos deployments no mínimo (Settings → Deployment Retention).

## Indicadores do INE rápidos: cópia guardada, confirmação no INE em segundo plano (10 dez.)

- **Problema** (autor: "o site está muito lento a pedir os valores ao INE"): cada página esperava pelo INE (metadados e
  valores) antes de mostrar o número. Medido pelo site publicado: umas vezes 1 segundo, outras 30 a 45 segundos por
  pedido, ou erro 502. Os sites rápidos guardam uma cópia; agora o Lusómetro também.
- **Cópia guardada** (`pipeline/pipeline/resumos_ine.py`, `python -m pipeline resumos-ine --minutos 40`): de cada
  indicador do INE mostrado no site, os metadados com todos os períodos e só a categoria por omissão nas outras
  dimensões, e os valores dessa escolha em todos os períodos, quase como o INE os devolve. `data/ine/<código>.json`
  (1 a 10 kB; cerca de 30 MB ao todo). Workflow "Cópias do INE" uma vez por dia (5h41 UTC, depois do catálogo, que
  passou a diário): primeiro os sem cópia, depois os que o INE atualizou (data do catálogo), depois os de cópia com mais
  de 7 dias; recusados ficam marcados e repetem-se ao fim de 7 dias. A primeira volta completa leva duas ou três
  corridas (pode correr-se à mão). Depois de `next build`, `scripts/depois-da-compilacao.mjs` copia-as para
  `/dados/ine/<código>.json`.
- **No site**: a página do indicador mostra logo a cópia (número, gráfico, tabela) e confirma no INE em segundo plano
  ("Valores lidos no INE a …; A confirmar no INE…" → "Confirmado no INE às …", ou "O INE não respondeu agora…" com
  "Tentar de novo"). As outras escolhas e o mapa continuam pedidos na hora. As listas (temas, Todos os indicadores,
  outros indicadores) usam só a cópia (`resumoINE` em `lib/ine.ts`); sem cópia, pedem ao INE.
- **Pedidos ao INE**: tempo limite de 20 segundos; sem a segunda via direta ao INE (o browser bloqueia-a); um pedido
  partilhado por duas partes da página já não falha quando uma delas desiste (antes dava "O INE não respondeu" falso).
  A cópia de uma hora na Vercel não funciona porque o INE devolve cookies (Set-Cookie); fica por resolver.
- **Mapa "Por concelho"**: o pedido deixou de levar a lista de áreas (120 códigos davam "ORA-06502 ... buffer too
  small"); sem a lista, o INE devolve todas de uma vez.
- **Regiões NUTS**: quando uma versão existe nas regiões NUTS de 2013 e de 2024, fica só a de 2024; os nomes dizem
  "regiões NUTS de 2024"; "O que são as regiões NUTS?" junto ao "Ver por" e na ficha técnica (`NotaNUTS.tsx`).
- **Ligação à página do site**: a faixa "Este indicador também tem uma página no Lusómetro" saiu; o caminho no topo
  passa a ter a página do site (ex.: Portugal / População / Taxa de nupcialidade). O "Ver por outras desagregações"
  das páginas do site já não repete as versões que a própria página mostra (série, mapa, comparações).
- **Permilagens** (‰) comparam-se pela diferença, em pontos, como as percentagens.
- **Vercel** (verificado a 10 dez.): 3 569 visualizações e 1 045 visitantes nos últimos 30 dias, sem custos; os
  limites do plano gratuito (1 milhão de pedidos e 100 GB por mês) estão longe. O espaço dos deployments (cerca de
  480 MB cada) é o que mais conta: manter a retenção curta.

## Sem indicadores parados, período do número grande e melhorou/piorou nos do INE (10 dez.)

- **Indicadores que deixaram de ser atualizados** (pedido do autor: "retira aqueles que nunca mais sofreram
  atualizações ou que estão há muito tempo sem se atualizarem"): saem do site os do catálogo do INE cujo último período
  está atrasado para a periodicidade, à data da compilação (`continuaAtualizado` em `lib/ine.ts`; meses depois do fim do
  último período: mensais 12, trimestrais 15, semestrais 18, anuais 36, bienais 48, ..., decenais 144, não periódicos
  72; ex.: um anual cujo último valor é de 2022 já não aparece; os Censos de 2021 ficam até ao fim de 2033). Saem também
  as projeções. Ficam 6 729 de 13 295 (2 849 nomes; Todos os indicadores: 3 029). Os retirados continuam a abrir pelo
  código, mas não estão em nenhuma lista nem em "Ver por". Nos temas deixou de haver o grupo "séries que já não são
  atualizadas"; as listas de cada assunto estão por ordem alfabética.
- **De que período é o número grande** (pergunta do autor: "o valor grande corresponde ao período homólogo ou ao período
  anterior?"): por baixo do número, "Valor do 2.º trimestre de 2026"; nas taxas de variação homólogas (inflação, PIB,
  preço das casas...), "Variação de outubro de 2026 face a outubro de 2025" (`taxaFace` da série, pela explicação). A
  variação diz o período comparado por extenso e a relação: "face ao 1.º trimestre de 2026 (trimestre anterior)",
  "face a outubro de 2025 (mesmo mês do ano anterior)", "face à taxa de setembro de 2026 (mês anterior)"
  (`comparacaoExplicita` em `lib/frases.ts`). A linha da fonte deixou de repetir o período.
- **Melhorou/piorou nos indicadores do INE**: pelo nome, com regras na ordem de `REGRAS_POLARIDADE` (`lib/ine.ts`) e os
  mesmos critérios das páginas do site (desemprego, pobreza, mortalidade, crime, acidentes, preços, rendas, dívida e
  envelhecimento a subir é pior; emprego, rendimentos, PIB, esperança de vida, escolaridade, exportações, investigação,
  nascimentos e turismo a subir é melhor; beneficiários, importações, despesa, casamentos, migrações, inquéritos de
  opinião sem juízo). Hoje: 396 nomes com "a subir é melhor", 215 com "a subir é pior", os outros sem juízo. As taxas de
  variação do INE comparam-se com a taxa do período anterior.

## Valores lidos na fonte ao abrir e todos os indicadores nas listas do site (10 dez.)

- **Valores em tempo real** (pedido do autor: "quero que os valores atualizem em tempo real e não todas as segundas nem
  a cada 6 horas"): os indicadores com página própria continuam com os valores guardados pela recolha (abrem logo e
  servem de reserva), mas cada página e cada cartão pedem à fonte o último valor quando aparecem no ecrã
  (`web/lib/vivo.ts`): INE pela ligação `url_valor` da série (sem período, só o último), Eurostat (JSON-stat com os
  filtros da série, desde o último período guardado) e Banco de Portugal (BPstat, metadados da série e depois os
  valores). Os períodos novos juntam-se no fim e os revistos substituem os guardados; ficam de fora as estimativas e
  qualquer valor fora de proporção com a série (mais de 20 vezes o maior valor guardado). A escala da série aplica-se
  (`fonte.escala`). Uma só leitura por série, partilhada por todos os sítios da página, no máximo quatro de cada vez.
  O estado dos dados diz "Fonte consultada agora, às HH:MM". Séries sem ligação direta (BCE, OCDE, SNS, DGEG,
  Banco Mundial, calculadas) ficam com os valores da recolha. Usado no destaque, no gráfico (`Explorador`, série
  principal de cada vista), nas linhas dos temas, nos cartões de Todos os indicadores e no início (momento e painel;
  `components/NumerosVivos.tsx`). CSP: `connect-src` com www.ine.pt, ec.europa.eu e bpstat.bportugal.pt.
- **Os outros 13 mil indicadores**: os 13 295 do catálogo do INE (catálogo completo, incluindo os que já não são
  atualizados), sem valores guardados no site: são lidos na fonte quando aparecem no ecrã. O catálogo semanal é só a
  lista dos nomes (`python -m pipeline catalogo-ine` lê `xml_indic.jsp?opc=2&lang=PT` e grava
  `catalogo/ine-indicadores.json`, 2,5 MB; workflow "Catálogo do INE", segundas às 5h11 UTC; recusa respostas com menos
  de 10 000 indicadores).
- **Sem referências ao INE fora da página do indicador** (pedido do autor: "a pessoa quando entra dentro da página do
  indicador é que vê a fonte"): os indicadores entram nas listas do site como os outros, sem secção nem página à parte.
  A página `/base-de-dados` foi retirada; os cartões de Todos os indicadores deixaram de mostrar a fonte.
  - Temas: secção "Mais indicadores" depois dos que têm página própria, por assunto (grupos que se abrem), com procura e
    as séries que já não são atualizadas à parte; a contagem do cabeçalho soma todos.
  - Todos os indicadores: 5 443 juntos (depois, 3 029, sem os que deixaram de ser atualizados) (377 com página própria e os outros, um por nome), com os mesmos cartões;
    mostram-se 120 de cada vez ("Mostrar mais"), ou 24 por tema na ordem por tema. Os filtros da evolução e da
    comparação europeia só existem para os de página própria.
  - Procura do site: os outros indicadores juntam-se quando a caixa abre (`/dados/catalogo.json`, carregado só nessa
    altura), depois das páginas do site.
  - **Um indicador por nome** (pedido do autor: "ao invés de termos muitos indicadores com o mesmo nome, devíamos
    integrá-los todos no mesmo nome e depois dentro desse indicador podíamos ver por local de residência, sexo, etc."):
    os 13 295 do INE têm 5 272 nomes diferentes (título sem a unidade e sem a série, "(Série 2021)";
    `agruparCatalogo` em `lib/ine.ts`). Nas listas e na procura há um só indicador por nome, que abre a versão mais
    recente; na página, "Ver por" escolhe entre as versões (as escolhas de cada uma, ex.: "Local de residência e sexo",
    com a série, a periodicidade e o último período por baixo; com procura quando são muitas; mantém o território
    escolhido). Os grupos com o mesmo nome de uma página do site, ou com uma versão já usada numa página (206), não
    aparecem à parte: essa página tem "Ver por outras desagregações" com as versões (`gruposNoSite` e
    `versoesDaPagina` em `lib/catalogoIne.ts`; `components/baseDados/VerPor.tsx`).
- **Temas**: os temas do INE entram nos temas do site por `TEMA_DO_SITE` em `web/lib/catalogoIne.ts` (ex.:
  Conjuntura/Mercado de trabalho em Emprego e rendimentos; Empresas/Instituições de crédito em Banca e crédito;
  Comunicações em Ciência e digital). Os 7 sem tema no INE têm tema por código (`TEMA_POR_CODIGO`: analfabetismo em
  Educação, vendas de alojamentos em Habitação); um sem tema que apareça de novo só entra na procura.
- **Página de cada um**: `/indicadores/ver?c=<código>` (uma só página estática para todos, não indexada), com a mesma
  estrutura das outras: cabeçalho (título, número grande com a variação e a frase, estado dos dados), índice das
  secções, "Evolução" com as escolhas de cada dimensão e o gráfico do site, "Por concelho"/"Por região" com o mapa
  (quando o território são NUTS ou concelhos; os últimos 5 períodos), ficha técnica com a fonte e "Outros indicadores"
  do mesmo assunto. O título perde a unidade no fim ("Taxa de desemprego (%)" → "Taxa de desemprego").
- **Sem duplicados**: `codigosNoSite()` junta os códigos do INE que as páginas do site já usam (série principal, versões
  antigas, vistas, comparações, mapa e distritos). Hoje são 341; não aparecem nas listas e, na página genérica, há uma
  ligação para a página do site. Só se deteta pelo código: um indicador do Eurostat no site com um equivalente do INE
  (ex.: taxa de desemprego) não conta como duplicado.
- **Pedidos ao INE**: `/fonte/ine/metadados` e `/fonte/ine/valores` (reencaminhados pela Vercel para `pindicaMeta.jsp` e
  `pindica.jsp`, com cópia de uma hora na CDN: `vercel.json`) e, se essa via falhar, direto ao INE. Períodos em lotes de
  150, três pedidos de cada vez. Erros do INE com HTTP 200 ("Sucesso": "Falso") passam a aviso na página, com "Tentar
  de novo".
- **Por confirmar depois de publicar**: se o INE aceita os pedidos vindos da Vercel e dos browsers (daqui do ambiente de
  trabalho o INE responde 403 a tudo) e se o reencaminhamento guarda a cópia de uma hora. A leitura do Eurostat e do
  BPstat foi testada com as séries reais (valores iguais aos guardados); a do INE só com uma imitação da API.

## Espaço na Vercel e alarmes da recolha (10 dez.)

- Problema: o espaço de deployments da Vercel chegou a 11,76 GB de 10 GB (plano gratuito). Cada publicação guardava
  cerca de 815 MB e, com a recolha de hora a hora, o site publicava-se quase todas as horas. Acima de 10 GB a Vercel
  apaga logo as publicações antigas e pode bloquear publicações novas.
- Publicações: código publica logo; só dados, no máximo uma vez por janela de 6 horas de Lisboa (0h, 6h, 12h, 18h);
  só horas de verificação, só se a última publicação tiver mais de 24 horas; documentação, pipeline e workflows não
  publicam. Nos últimos dias, passaria de cerca de 10 para 3 publicações por dia útil.
- Tamanho de cada publicação: de 815 MB para 455 MB. O índice da caixa «Procurar» (85 kB) ia dentro de todas as
  páginas, quatro vezes cada (HTML e ficheiros de navegação): passou para /procura.json, pedido só quando a caixa se
  abre. As cópias `__next._full.txt` (iguais a `<página>.txt`, que o browser nunca pede na exportação estática) são
  apagadas depois da compilação (`web/scripts/depois-da-compilacao.mjs`, chamado pelo `npm run build`; vercel.json
  passa a indicar `buildCommand`). Testado com navegação real: as mudanças de página continuam sem recarregar.
- Alarme: a recolha só fica vermelha quando a série principal de uma página falha há 3 dias ou mais (ou o pipeline
  pára com um erro). As outras falhas aparecem no resumo da execução e numa issue do GitHub, "Séries com falhas na
  recolha", aberta, comentada ou fechada às segundas pelo workflow "Resumo das falhas".
- As falhas de hoje eram só uma série: empresas gazela da Irlanda (em % das empresas), acrescentada a 7 dez.; o
  Eurostat só tem estimativas para a Irlanda. Saiu da comparação, como já estava no número de gazelas.
- Auditoria dos valores: a falha de 8 dez. era um falso alarme (o Eurostat publicou investigadores de 2025 às 23h e a
  auditoria correu às 4h37, antes da recolha das 6h17). Um valor publicado pela fonte há menos de 36 horas passa a
  "a_recolher" e não deixa a auditoria vermelha.
- Fica a fazer pelo autor, no painel da Vercel: Settings > Build and Deployment > Deployment Retention Policy, com o
  prazo mais curto em todos os tipos de deployment.

## Salário líquido: termos e aspeto (8 dez., publicada)

- Subsídio de alimentação: "Em cartão", "Com a remuneração" ou "Não tenho" (também nas propostas a comparar).
- Termos de recibo de vencimento: remuneração base, abonos, total ilíquido, descontos, total de descontos, líquido a
  receber; subsídio de alimentação (cartão) e (remuneração) à parte. "Por mês" e "por ano" em vez de "num mês normal".
- O resultado passa a ser um recibo: líquido a receber por mês e por ano em destaque, abonos e descontos com subtotais e
  dupla linha antes do líquido, e uma tabela "Ao longo do ano" em vez dos quatro cartões.
- Para onde vai o dinheiro: "Gasto total para a empresa" (sem texto por baixo), "Trabalhador recebe" e "O Estado recebe",
  os três com o valor a deslizar; legenda com remuneração líquida e subsídio de alimentação separados.
- Aumento e bruto a pedir: entrada e destaque lado a lado e uma tabela por baixo (atual, com o aumento, diferença; por mês
  e por ano), com os valores a deslizar.
- Aspeto de todos os simuladores: campos com fundo claro, contorno fino e cantos de 8 px; resultado sem o fundo azul e sem
  cartões dentro de cartões; números de apoio separados por linhas; "Outras situações" numa só lista com separadores.

## Salário líquido: mais situações (8 dez., publicada)

- **Regiões**: tabelas de retenção I a VII de 2026 do continente (Despacho n.º 233-A/2026), dos Açores (Despacho
  n.º 1179/2026, tabelas em imagem no PDF, transcritas à mão) e da Madeira (Despacho n.º 19/2026 da Secretaria Regional
  das Finanças, com a Declaração de Retificação n.º 10/2026, texto da Circular n.º 2/2026 da AT). Novembro de 2026 a
  metade nas três (Despachos n.º 12523-A/2026, 12610-A/2026 e 434/2026). Conferidas com a coluna da taxa efetiva no
  limite de cada escalão (119 de 123 iguais; as 4 restantes são o 1.º escalão das tabelas V, que a coluna calcula sem
  dependentes, e uma gralha do despacho dos Açores, tabela VII a 6 916 €, onde a taxa e a parcela dão 10,0 % e a coluna diz
  9,8 %). Salário mínimo de 2027 para a retenção provisória: 970 €, 1 018,50 € nos Açores (mais 5 %) e 980 € na Madeira
  (o de 2027 ainda não foi fixado).
- **Deficiência** (60 % ou mais): tabelas IV a VII; dependentes com deficiência (+84,82 €, ou +42,41 € casado dois
  titulares) e cônjuge (+135,71 €); taxa da empresa de 11,9 % como opção (contrato sem termo, capacidade inferior a 80 %).
- **IRS Jovem** (CIRS 12.º-B e 99.º-F, n.º 4): 100/75/50/25 %; taxa do salário inteiro aplicada à parte não isenta;
  cada pagamento isenta até 1/14 de 55 IAS (IAS 537,13 € em 2026; 555,39 € previsto para 2027).
- **Trabalho suplementar** (CT 268.º e 271.º): horas em dias úteis (com os dias), em descanso ou feriado, horário semanal;
  acréscimos maiores acima das 100 horas no ano (contados mês a mês); retenção autónoma a metade da taxa efetiva do mês
  (CIRS 99.º-C, n.º 8); Segurança Social. No ano, 11 meses (não em agosto).
- **Prémio**: soma-se à remuneração do mês para a retenção (CIRS 99.º-C, n.º 2); Segurança Social só se for regular
  (CRC 47.º); opção de isenção de IRS e Segurança Social até 6 % do salário base anual (regime do OE, aumento salarial do
  EBF 19.º-B).
- **Outros descontos** por mês (quota sindical, etc.): saem do líquido, não mudam a retenção; no "Para onde vai o
  dinheiro" ficam do lado de quem trabalha.
- Formulário: "Residência" (continente, Açores, Madeira) e cinco "Outras situações" fechadas por omissão, com o estado à
  vista. Não se usa `<details>`: no Chrome, o conteúdo do `<details>` corta as listas pendentes.
- Verificado: exemplos de 2026 ao cêntimo; exemplo publicado de horas extra (2 000 €, 40 h: 30,29 € por 2 h em dia útil,
  34,62 € num domingo); líquido nunca desce quando o bruto sobe em 108 combinações (2 anos × 3 regiões × deficiência ×
  3 situações × 0, 1 e 3 dependentes).

## Simuladores (8 dez., publicada)

- Novo menu **Simuladores** no cabeçalho e no rodapé (`/simuladores`), com cinco páginas:
  - **Salário líquido** (`/simuladores/salario-liquido`, `web/lib/salarioCalc.ts`): mês normal, meses dos subsídios,
    mês a mês e ano; retenção de IRS pelas tabelas I, II e III do continente (Despacho n.º 233-A/2026; novembro de 2026
    a metade, Despacho n.º 12523-A/2026; menos 1 p.p. com três ou mais dependentes); subsídios com retenção autónoma e
    duodécimos com a parte proporcional (CIRS, art. 99.º-C); Segurança Social 11 %; subsídio de alimentação em dinheiro
    ou cartão (limites 6,15 € e 10,455 € em 2026). Comparar duas propostas, aumento e cálculo inverso (bissecção).
    O simulador principal é o de **2026** (título, descrição e cartão da página dos simuladores, como o IMI 2026).
    **Para onde vai o dinheiro**: custo para a empresa (salário, subsídios, subsídio de alimentação e Segurança Social
    da empresa, 23,75 %, Código dos Regimes Contributivos, art. 53.º) e o que o Estado recebe (IRS retido e as duas
    partes da Segurança Social), no ano ou num mês normal, com barra repartida e legenda; também na tabela mês a mês,
    no comparador, no aumento e no cálculo inverso. Não entra o seguro de acidentes de trabalho.
    **2027 provisório**: tabelas de 2026, salário mínimo de 970 € e limites anunciados (6,45 € e 10,965 €). Para o
    salário mínimo de 2027 não aparecer com IRS, a retenção provisória começa nos 970 € com o declive inicial das
    tabelas de 2026, 45 cêntimos por euro (`retencaoAno`); o líquido nunca desce quando o bruto sobe (verificado de
    800 € a 25 000 € nas três situações). **Por fazer quando a AT publicar as tabelas de 2027 (em 2026 foi a 6 de
    janeiro): pôr as tabelas novas em `REGRAS["2027"]` e tirar o "provisório".** Fica de fora: IRS Jovem, deficiência,
    Açores e Madeira.
  - Conferido com exemplos publicados (1 500 € → IRS 168,17 € e líquido 1 166,83 €, e 1 600 €, ao cêntimo; 1 787 €
    com um dependente e 2 078 € casado com dois dependentes, a um cêntimo, por arredondamento) e com as taxas efetivas
    no limite de cada escalão das tabelas I e III.
  - **Crédito à habitação** (`/simuladores/credito-habitacao`): prestação constante (método francês), crédito novo ou
    em curso, taxa fixa ou Euribor (média mensal do BCE, já recolhida) + spread, imposto do selo de 4 % sobre os juros
    quando não é habitação própria; variação da taxa com cursor e tabela; capital e juros por ano.
  - **IMI** (`/simuladores/imi`): o simulador do IMI do ano mais recente (2026, pago em 2027), com o ano bem
    identificado; sem taxa de 2026 publicada, usa a de 2025 e avisa; concelho escrito com lista; pergunta se é
    habitação própria e permanente antes dos dependentes (IMI familiar). Taxas de cada município desde 2003 (Portal das
    Finanças), mapa ligado ao simulador. Recolha: `python -m pipeline imi`, em todas as recolhas; deduções e taxas
    por freguesia nos três anos mais recentes (de novo quando a taxa muda e uma vez por semana); nomes das freguesias
    corrigidos com os das autárquicas (a AT perde os acentos). Reprodução só para fins não comerciais, com a fonte.
  - **Poder de compra** (`/simuladores/inflacao`): taxas médias anuais do IPC (INE), de 2000 ao último ano completo;
    resumo do poder de compra, quatro indicadores, caminho do valor, conta ano a ano e tabela do IPC. Coincide com o
    serviço de atualização de valores do INE (1 000 € de 2010 = 1 320,53 € em 2025).
  - **Escudos e euros** (`/simuladores/escudos`): 200,482; atalhos (meio conto a 1 000 contos) que preenchem o campo.
- `MapaTerritorio` aceita período e área escolhidos de fora, classes de cor próprias e conteúdo extra no quadro.
- `ignorar-publicacao.mjs`: `data/imi` conta como dados; "detalhes_em" é uma data de verificação.
- **ERSAR (encargo de referência de 10 m³ de água, saneamento e resíduos): não acrescentado.** Os conjuntos abertos da
  ERSAR em dados.gov.pt só têm os indicadores RASARP dos resíduos, não os tarifários; as páginas com o encargo de
  referência não indicam licença de reutilização e não se conseguiram ler de forma automática (certificado incompleto
  no servidor). Fica para quando houver um ficheiro aberto com licença clara.

## Eleições: segunda revisão (8 dez., publicada)

- Percentagens como nos sítios do MAI: sobre o total de votantes (brancos e nulos contam); só as
  presidenciais de 2026 são sobre os votos válidos, porque é o que esse sítio mostra
  (`sobreValidos()` em `lib/eleicoesCalc.ts`). Conferido com o campo "percentage" de todos os
  ficheiros JSON do MAI (2009 a 2025). A maioria absoluta sem mandatos conta sobre os votos válidos.
  Duas casas decimais na tabela e na frase do mais votado.
- Mapa do mundo em TopoJSON (`lib/mapaMundo.ts`, com d3-geo e topojson-client): os países de cada
  grupo do MAI juntam-se numa só forma, sem fronteiras por dentro. Sem o contorno de foco do
  navegador; carregar num bloco escolhe-o sempre.
- Ordem: resultados, freguesias, evolução (com participação, brancos e nulos em cartões maiores),
  mapas. Caixas da participação com a explicação de cada número pequeno; ao lado da tabela quando
  há muitas candidaturas.
- Movimento: linhas da tabela deslizam (FLIP), barras crescem, números deslizam (`lib/useAnimado.ts`),
  o mapa aproxima-se suavemente, o hemiciclo muda em onda, o simulador enche e acende nos 116.
  Respeita "reduzir movimento".
- Pictogramas a azul, sem fundo: hemiciclo de pontos, pessoa à mesa, doze estrelas, ilhas do
  símbolo, câmara.

## Eleições: revisão (8 dez., publicada)

- Pedidos do autor: pictogramas próprios por tipo na página /eleicoes (sem números), anos sempre em
  lista pendente, território com total, só o território nacional, só o estrangeiro, Europa e fora
  da Europa e cada país, mapa do mundo com os votos no estrangeiro, menos espaço vazio, todas as
  candidaturas (sem "outras"), cor própria para cada partido, candidatos presidenciais com a cor
  do partido que os apoia, carregar num partido para ver onde ganhou, coligações com o nome e as
  cores de todos os partidos, títulos claros nas autárquicas, procurar ao escrever (distrito,
  concelho, freguesia) e resultados por freguesia.
- Cores e partidos (`web/lib/partidos.ts`): uma cor por partido (a mais próxima da do partido, sem
  amarelo; variante para o tema escuro), geradas como variáveis CSS (`cssCores()`, no layout das
  eleições e no histórico da Câmara). Uma sigla de coligação desfaz-se nos partidos ("L.PS" → Livre
  e PS); lidera o de maior peso eleitoral (ordem da lista), que dá a cor do mapa (com riscas dos
  parceiros) e onde conta nas somas. A CDU (PCP-PEV) é uma coligação permanente, com cor própria.
  Candidatos presidenciais: cor e apoio em `CANDIDATOS` (independentes com cores próprias).
- Diferença para a eleição anterior: por partido, com as coligações que lidera (`diferencas()` em
  `lib/eleicoesCalc.ts`), porque as siglas das coligações mudam de eleição para eleição.
- Estrangeiro por país: `mai.paises_json`/`paises_novo` descem pelos continentes até ao país (os
  consulados ficam de fora); "restantes países" ficam como grupos (XEU, XAF, XAM, XAS, XAA). As
  somas por país conferem com o total do estrangeiro em todas as eleições. Mapa do mundo:
  `web/lib/mapaMundo.ts` (Natural Earth 1:110 milhões, projeção Equal Earth, gerado uma vez com
  world-atlas, world-countries e d3-geo) e `web/lib/paisesMundo.ts` (nomes e continentes).
- Freguesias (desde 2009, só nos sítios JSON): `python -m pipeline eleicoes --freguesias [TIPO[/ID]]`
  grava `data/eleicoes/freguesias/<tipo>/<id>/<distrito>.json` (autárquicas com CM, AM e AF). Leva
  perto de duas horas da primeira vez; depois só faz as que faltam. No site:
  `/dados/eleicoes/freguesias/<tipo>/<id>/<distrito>`, carregado ao escolher um concelho.
- Páginas: resultados com a tabela à esquerda e, ao lado, o hemiciclo com um simulador de maioria
  (legislativas), "onde ficou à frente" (círculos, concelhos, países ou freguesias) e a evolução da
  participação, da abstenção, dos brancos e dos nulos; mapas de Portugal e do mundo lado a lado;
  freguesias em cartões. Nas autárquicas, ao lado do mapa, as câmaras ganhas em cada distrito.
- Não feito: logótipos dos partidos (não há uma fonte livre com todos) e resultados anteriores a
  1999 (a fonte oficial seria a CNE, que o autor excluiu).

## Eleições: legislativas, presidenciais, europeias, regionais e autárquicas (8 dez., por publicar)

- Decisão final do autor: os dados vêm dos sítios de resultados do MAI (eleicoes.mai.gov.pt) para
  onde o Portal do Eleitor aponta em "Eleições passadas"; nada da CNE. São os resultados do
  escrutínio provisório (noite da eleição). O Portal só tem sítios a partir de 1999: legislativas
  1999 a 2025 (10), presidenciais 2001 a 2026 (7 votações, com as duas voltas de 2026), europeias
  2004 a 2024 (5), autárquicas 2001 a 2025 (7) e regionais da Madeira 2007 a 2025 (7) e dos Açores
  2024 (as outras regionais não têm sítio de resultados no Portal). Os referendos ficaram de fora.
- Pipeline: `python -m pipeline eleicoes` (pasta `pipeline/pipeline/eleicoes/`: `mai.py` lê os
  cinco formatos dos sítios, HTML de 1999 a 2006 e JSON de 2009 em diante; `gerar.py` tem a lista
  das eleições). Guarda tudo em `data/brutos/eleicoes/mai` (com `--rede` volta a descarregar) e
  grava `data/eleicoes/{legislativas,presidenciais,europeias,autarquicas}.json`, com o país, os
  distritos e os 308 concelhos. Não corre na recolha automática.
- Lacunas dos próprios sítios: legislativas de 1999, 2002 e 2005 sem os círculos da emigração (226
  deputados); legislativas de 2011 com o estrangeiro só no total; presidenciais de 2001 e 2006 e
  europeias de 2004 sem o estrangeiro; autárquicas de 2005 sem os mandatos; até 2013 os grupos de
  cidadãos só com um número romano. Os mandatos dos círculos e das câmaras conferem com o método
  de Hondt (só o Seixal em 2009 não confere, como publicado).
- Site: `/eleicoes` e uma página por tipo; legislativas, presidenciais e europeias numa vista comum
  (`components/eleicoes/Nacional.tsx`): eleição, território (país, distrito, região, estrangeiro,
  círculos da emigração) e concelho; hemiciclo quando há mandatos; mapa por distrito ou por
  concelho; evolução. Autárquicas (`Autarquicas.tsx`): ano, órgão, distrito e concelho. Os
  resultados por concelho de cada eleição são ficheiros estáticos em `/dados/eleicoes/<tipo>/<id>`.
  Regionais em `/eleicoes/regionais` (`Regional.tsx`): região, eleição, círculo (nos Açores, cada
  ilha e a compensação) e concelho, com o mapa dos concelhos da região. Histórico da Câmara na
  página de cada concelho. Candidatos às presidenciais com cor própria, a
  mesma em todas as eleições (sem as cores dos partidos); nas listas, cada coligação conta na força
  que a encabeça (`lib/partidos.ts`). Cabeçalho: o botão de procurar fica só com a lupa a partir de
  1240 px, para o menu caber.

## Planeador: vários períodos, mínimo por período e imagem do plano (8 dez., por publicar)

- Novas escolhas: número de períodos de férias (1 a 6), mínimo de dias de férias seguidos em cada
  um e "um período com 10 dias úteis seguidos" (Código do Trabalho, artigo 241.º, n.º 8; ligado por
  omissão, só conta com 10 ou mais dias). Os botões não deixam pedir combinações impossíveis.
- `otimizarFerias` (lib/calendario.ts): programação dinâmica exata sobre os dias úteis do período
  (k períodos, dia útil j, dias gastos n, já há período longo ou não). Maximiza o total de dias de
  descanso; em empate, menos dias de férias e, depois, mais cedo. Conferida contra a força bruta em
  600 casos ao acaso (todos iguais); o pior caso (dois anos, 6 períodos, 30 dias) leva ~30 ms.
- O plano: resumo com o total, linha do tempo com os períodos e os feriados, um cartão por período
  com o calendário; com um só período, também "Outras boas opções". Partilhar: ligação com as
  escolhas (`periodos`, `minimo`, `regra` no endereço) e imagem PNG (`lib/imagemFerias.ts`, com a
  moldura das outras imagens do site).

## Calendário redesenhado e cabeçalho (8 dez., por publicar)

- Cabeçalho: "UM PAÍS EM DADOS" fica numa só linha (o menu aperta um pouco a partir de 1240 px).
- Estilos do Calendário em `web/app/calendario/calendario.css` (carregados só nessas páginas, por
  `app/calendario/layout.tsx`). Os dias têm quatro estados: férias (azulejo cheio), feriado
  (quadriculado de azulejo), fim de semana (pedra) e dia útil.
- Escolhas: data com um mês em calendário no mesmo estilo das listas do site, com os feriados
  marcados (`EscolherData.tsx`); concelho na lista com procura do site (`EscolherPais`), por
  distrito; região e Carnaval (Sim/Não) em botões em grupo.
- Planeador: cada opção em calendário por semanas, com legenda; sem a lista de datas escrita (fica
  só para leitores de ecrã). Pontes em cartões com a faixa de dias.
- Feriados: próximo feriado em destaque, lista em duas colunas com a marca de hoje, cartões para
  os fins de semana prolongados e as pontes, e "Mês a mês" com o calendário de cada mês e os dias
  úteis (substitui as barras).
- Calendário e Mudança da hora: contagem decrescente ao segundo para a próxima mudança
  (`Tempo.tsx`, um temporizador que para com o separador escondido) e relógios de ponteiros.

## Menu Calendário: feriados, planeador de férias e mudança da hora (7 dez., por publicar)

- Novo menu "Calendário" no cabeçalho (`/calendario`), com quatro páginas: Feriados, Planeador de
  férias, Mudança da hora e Publicações (o antigo calendário das publicações passou para
  `/calendario/publicacoes`; as ligações da FAQ, da página Sobre e da página inicial foram
  atualizadas).
- Tudo é calculado no navegador a partir de regras (`web/lib/calendario.ts`): Páscoa pelo
  algoritmo de Meeus/Jones/Butcher; 13 feriados obrigatórios (Código do Trabalho, art. 234.º);
  Carnaval e feriado municipal facultativos (art. 235.º), o Carnaval só conta se o utilizador o
  ligar; Açores (Segunda-feira do Espírito Santo) e Madeira (2 de abril, 1 de julho, 26 de
  dezembro); mudança da hora no último domingo de março e de outubro à 1h00 UTC (00:00 locais
  nos Açores em março e 01:00 em outubro). Anos de 2026 em diante.
- Feriados: próximo feriado, tabela do ano, fins de semana prolongados, pontes e dias úteis por
  mês. Planeador: período, dias de férias a gastar, até cinco opções com os dias a marcar e o
  total de dias seguidos de descanso. A escolha fica no endereço (`?local=`, `&carnaval=1`).
- Feriados municipais (`web/lib/feriados-municipais.json`, 308 concelhos), a partir das duas
  listas que o autor indicou e de 67 datas conferidas pelas câmaras. Por decisão do autor, o site
  não indica fonte nem ligação para os feriados municipais; a página diz só que são fixados por
  cada assembleia municipal, que os pode mudar.
- Datas por confirmar (as duas listas não coincidem): Ponte de Lima (4 de março ou 20 de
  setembro), Vila Pouca de Aguiar (16 de maio ou 22 de junho), Calheta, na Madeira (24 de junho
  ou 25 de novembro) e Praia da Vitória (11 de agosto ou 20 de junho). O site usa a primeira.

## Média da UE estimada no gráfico PIB per capita e desigualdade (7 dez.)

- Decisão do autor: o gráfico de dispersão tem de ter a média da UE em todos os anos. A média
  da UE da parte do rendimento dos 10 % mais ricos só existe desde 2010 e, de 2014 a 2018, o
  Eurostat só a publica como estimativa (23,9; 23,9; 23,7; 23,6; 23,8 %).
- Exceção à regra de só valores definitivos, só para essa média: `Variantes.com_estimativas:
  [EU27_2020]` na entrada `pt.rendimentos.quota-10-mais-ricos` (a variante passa a ter
  `Fonte.aceitar_estimativas`; as observações levam `estimativa: true`). Os países continuam
  sem estimativas.
- O gráfico passa a ir de 2010 a 2025 (antes de 2010 não há média da UE a 27). Nos anos com a
  média estimada, a linha vai mais clara, o rótulo diz "(estimativa)" e há uma nota; o mesmo na
  imagem para partilhar e na tabela.
- Nos gráficos de linhas, os valores estimados aparecem com um círculo vazio, "estimativa da
  fonte" na caixa do cursor, "e" na tabela e uma nota por baixo do gráfico.
- 194 testes no pipeline.

## Gráficos de linhas: os anos sem valor deixam de ficar escondidos (7 dez.)

- Os gráficos de linhas ligavam o último valor antes de uma falha ao primeiro depois dela,
  como se houvesse valores pelo meio (ex.: a média da UE da parte dos 10 % mais ricos ia de
  2013 a 2019 numa curva, sem valores de 2014 a 2018; o controlo da corrupção passava por cima
  de 1997, 1999 e 2001). Havia falhas assim em 786 séries (sobretudo comparações europeias).
- Agora a linha interrompe-se, as pontas ligam-se por um pontilhado claro, um valor sozinho
  entre falhas aparece como um ponto, e a caixa do cursor diz "sem valor" para a linha com
  falha nesse período. O mesmo nas imagens para partilhar (`comFalhas`, em `lib/periodos.ts`).
  Nas séries diárias e semanais não se assinalam falhas (fins de semana e feriados).

## Gráfico PIB per capita e desigualdade: animação, partilha e ligações (7 dez.)

- Botão para ver a evolução ano a ano (de 2005 até ao último ano, 1,2 s por ano, as bandeiras
  deslizam de um ano para o outro), cursor dos anos ao lado da lista pendente e o ano em grande
  no fundo do gráfico. Com "reduzir movimento", os anos mudam sem deslizar.
- (Substituído no mesmo dia: ver «Média da UE estimada no gráfico PIB per capita e desigualdade».)
- Partilhar: copiar a ligação (`/europa?ano=2019#pib-e-desigualdade` abre esse ano e desce até
  ao gráfico) e guardar a imagem (PNG com título, frase sobre Portugal, quadrantes, fonte e notas).
- Ligação para o gráfico na secção «Na União Europeia» das páginas do PIB per capita e da
  Desigualdade.
- Correção: na página Europa, uma ligação com `#` para uma secção da página voltava ao topo.

## Recolha lançada pelo cron-job.org (7 dez.)

- O agendamento do GitHub (`schedule`) atrasava as execuções horas (1 a 3 h em outubro, 5 a 9 h
  no fim de novembro) e saltava a maioria; a 7 dez. não correu nenhuma das 15 previstas.
- O autor criou no cron-job.org (grátis) uma tarefa que chama
  `POST /repos/pedr0miguel02/dadospt/actions/workflows/dados.yml/dispatches` com `{"ref":"main"}`,
  ao minuto 17, das 6h às 20h de Lisboa, de segunda a sexta. Chave do GitHub "fine-grained" só
  com "Actions: read and write" neste repositório, válida até 7 dez. 2027. Teste às 16h12: a
  recolha arrancou no mesmo segundo.
- No `dados.yml` fica só uma execução agendada pelo GitHub por dia útil (12h43 UTC), de reserva.
- A renovar até dez. 2027: a chave e, ao mesmo tempo, o cabeçalho `X-GitHub-Api-Version`
  (2022-11-28 está descontinuada desde mar. 2026 e deixa de funcionar a 10 mar. 2028).

## Empresas gazela, controlo da corrupção, PIB per capita em euros e PIB per capita e desigualdade (7 dez., por publicar)

- Verificado antes de fazer (fontes oficiais e APIs gratuitas, condições de reutilização):
  - Startups: as estatísticas oficiais não definem "startup". A medida oficial mais próxima e
    comparável na UE são as empresas gazela (jovens de elevado crescimento) do Eurostat, `bd_hg`
    (reutilização livre). Novo indicador `empresas-gazela`: % das empresas com 10 ou mais
    trabalhadores (`ENT_HGRWR_YNG_PC`) e vista Número (`ENT_HGRW_YNG_NR`), indústria, construção
    e serviços de mercado. Portugal só tem valores de 2021 a 2024, e o Eurostat marca quebra de
    série em todos esses anos (por isso não há "melhorou/piorou"). Na vista Número sai a
    Irlanda, que só tem estimativas.
  - PIB per capita: nova vista "Em €" (`nama_10_pc`, `CP_EUR_HAB`, preços correntes, sem PPC);
    "Em € PPC por habitante" passou a "Em € PPC" (e a unidade a "€ PPC").
  - PSI: não entra. A Euronext reserva os direitos dos dados dos índices e exige acordo de
    licença para os reproduzir ou redistribuir, também em fim de dia ("after midnight"); a série
    do BPstat é dado de terceiros (Euronext), fora da política de reutilização do SEBC.
  - Corrupção: o índice da Transparency International continua fora. A página de direitos de
    autor da TI diz que o CPI e os conjuntos de dados têm CC BY 4.0, mas a lista desses
    conjuntos só vai até 2020 e os relatórios do CPI de 2021 a 2025 dizem CC BY-ND 4.0: só com
    confirmação escrita da TI (copyright@transparency.org). Entrou em vez dele o controlo da
    corrupção dos Worldwide Governance Indicators do Banco Mundial (`GOV_WGI_CC_SC`, pontuação
    de 0 a 100, 1996 a 2025, sem 1997, 1999 e 2001), com licença CC BY 4.0, pela API de
    indicadores do Banco Mundial (novo adaptador `bancomundial`). Não há média da UE.
    `/indicadores/corrupcao` reencaminha agora para `/indicadores/controlo-da-corrupcao`.
- Desigualdade: nova vista "Rendimento dos 10 % mais ricos" (`ilc_di01`, D10, `SHARE`).
- Página Europa: gráfico de dispersão "PIB per capita e desigualdade" (`RiquezaDesigualdade`),
  com as bandeiras dos 27 países, o PIB per capita em € PPC na vertical e a parte do rendimento
  dos 10 % mais ricos na horizontal; as linhas tracejadas são a média da UE do Eurostat (os
  quatro quadrantes). Escolha do ano (anos com Portugal, a UE e 85 % dos países), eixos iguais
  em todos os anos, valores ao passar ou tocar e tabela.
- Banco Mundial nas Fontes, nas licenças (CC BY 4.0), no rodapé e na página Sobre. Ligação
  exata ao valor: a API do indicador para o país e o ano. Verificação só na janela de
  publicação (mais a semanal).
- 193 testes.

## Verificação de todos os indicadores várias vezes por dia, ligações exatas e auditoria (7 dez.)

- **Problema** (autor): a taxa de desemprego estava em setembro (5,6 %) quando o Eurostat já tinha
  outubro (5,7 %) e tinha revisto setembro para 5,5 %. Causa: a "janela de publicação" (perguntar
  só perto da data esperada) falha quando a fonte publica antes do previsto.
- **Índices de atualização** (`pipeline/indice.py`): em cada execução (de hora a hora nos dias
  úteis) pede-se o índice do Eurostat (dia da última atualização de cada dataset; o Eurostat só
  atualiza às 11h e às 23h de Bruxelas) e os metadados do BPstat (hora da última atualização de
  cada série). Todas as séries destas fontes ficam verificadas de hora a hora e só se descarregam
  as que mudaram. INE: todas as séries depois das 11h, 14h e 19h (o INE não tem índice; de hora a
  hora não cabia nos 2000 minutos grátis do GitHub, repositório privado por decisão do autor).
  BCE, OCDE, SNS e DGEG: todas, de hora a hora. Pedidos em paralelo entre fontes diferentes (um
  de cada vez em cada fonte). Mapas e distritos só se refazem quando os dados mudam.
- **Ligações exatas**: cada indicador tem `url_valor`, que abre na fonte só essa série, já
  filtrada (INE: API sem período, devolve o último valor com os nomes das escolhas; Eurostat: API
  com os filtros, desde o último período do site; BPstat: página da série; séries encadeadas: a
  série mais recente da cadeia). O "Fonte:" junto ao número abre essa ligação; a ficha técnica tem
  "Último valor na fonte" com o valor tal como a fonte o publica (sem mudança de escala).
- **Casas decimais da fonte**: 55 indicadores do INE e do Eurostat sem mudança de escala passaram
  a mostrar as casas decimais da fonte (ex.: aumento das rendas 5,15 % em vez de 5,2 %), para o
  valor se encontrar tal e qual na fonte.
- **Auditoria** (`python -m pipeline auditar`, workflow `auditoria.yml` às segundas e quintas):
  compara o último valor de cada indicador com a fonte pela ligação exata. Eurostat: 163/163 iguais
  em 7 dez. (depois da recolha). INE: corre no GitHub (o INE não responde a partir daqui).
- **Erro corrigido**: "Furto de veículos ou de peças" usava o código ICCS0502 (todos os furtos,
  722 por 100 mil hab.); passou a ICCS05021 (furto de veículos a motor ou de peças, 78,5).
- **Posição face ao exterior**: filtro `partner: WRL_REST` explícito (a ligação abria 4 parceiros).
- **Gás natural por origem**: todas as origens desde 2014 (12, incluindo a não especificada). As
  7 que existiam eram as 7 maiores (Trindade e Tobago tem 1,5 % do total), mas faltava dizê-lo.
- **Partes do total** (`parte_do_total` nas variantes): origens, destinos, tipos de bens e de
  serviços, setores, fontes, combustíveis, dimensão das empresas, ULS e hospitais. Ao escolher uma
  parte, a linha do total sai do gráfico e da tabela (com uma nota); volta ao tirar as partes. As
  listas destas partes aparecem pela ordem do peso nos últimos cinco anos.
- **Barras e área sempre disponíveis**, com quaisquer comparações, regiões ou frequências.

## Gráficos, juízos, Europa, tabela das fontes e recolha de hora a hora (4 dez.)

- **Tipos de gráfico**: Linhas, Barras e Área aparecem sempre. Só ficam desligados (com a razão ao
  passar o rato) com as regiões no gráfico, com mais de 8 linhas, com linhas de frequências
  diferentes (barras) ou sem valores suficientes. Barras lado a lado até 8 linhas; área: uma por
  linha, do zero ao valor, também com valores negativos. A imagem para partilhar faz o mesmo.
- **Eixo do tempo**: cada rótulo fica no meio do seu período (o "2020" debaixo da barra de 2020;
  numa série mensal, no meio dos doze meses), em vez de na fronteira entre anos. Trimestres e
  semestres com rótulos próprios ("2.º trim."). Também no Comparar e nas imagens.
- **Juízos** (decisão do autor): passaram de neutros a "subir = melhorou" a intensidade
  exportadora, o investimento direto estrangeiro, as empresas em atividade, a produção de vinho
  e de azeite, os espetadores de cinema e de teatro, os visitantes de museus e os livros
  editados. Concentração bancária e crédito a taxa variável ficam neutros.
- **Peso da habitação no rendimento**: pela regra das fontes, passou para o Eurostat
  (`ilc_lvho08a`, mediana da carga das despesas em habitação), com a comparação com os 27, a UE e
  a Zona Euro. Os valores de Portugal são iguais aos do INE em todos os anos (2004 a 2025). O mapa
  por região NUTS continua com os dados do INE.
- **Imagens do ranking europeu**: as barras começam logo a seguir ao nome mais comprido e acabam
  logo antes do valor mais largo.
- **Fontes e metodologia**: a tabela do estado de atualização ordena-se por qualquer coluna
  (indicador, tema, fonte, periodicidade, último período, publicado, verificado, estado).
- **Recolha de hora a hora** nos dias úteis (6h a 20h UTC). Dentro da janela de publicação, em vez
  de perguntar de 8 em 8 horas, pergunta-se logo a seguir à hora a que cada fonte publica: o
  Eurostat atualiza a base de dados às 11h e às 23h de Bruxelas (dito pelo próprio Eurostat), o
  INE publica às 11h de Lisboa (e pergunta-se também de 4 em 4 horas, para atualizações fora de
  hora); nas fontes sem hora conhecida (SNS, DGEG, BCE, Banco de Portugal, OCDE), em cada
  execução. Um valor do Eurostat ou do INE entra no site na execução seguinte à publicação
  (cerca de 15 minutos depois, se o GitHub não atrasar). Verificação semanal repartida (120
  pedidos por execução) e tempo máximo de 30 minutos de pedidos por execução (a de 4 dez. de
  manhã foi cancelada aos 90 minutos). Quando nenhuma fonte foi consultada, o passo "gravar" não
  arranca; a Vercel ignora os commits em que só mudou a hora da verificação. Estimativa: cerca de
  1000 a 1200 minutos de GitHub Actions por mês (o plano gratuito de um repositório privado
  inclui 2000; num repositório público não há limite).
- **Falhas que davam email todos os dias**: a rede ferroviária deixou de pedir Chipre e Malta
  (não têm caminho de ferro) e os doutorados de Chipre passaram a ser aceites (o mínimo da
  validação era 10 e Chipre teve 5 em 2005).

## Limites da Vercel Hobby: site exportado como ficheiros estáticos (4 dez.)

- Aviso da Vercel (4 dez.): ISR Reads 1M/1M, Fast Origin Transfer 7,75/10 GB, Deployment Storage
  4,59/5 GB. Causa: as páginas eram servidas da cache ISR, contada em unidades de 8 KB, e cada
  deployment novo (cerca de 60 por mês, com as atualizações dos dados) começa com a cache vazia,
  por isso cada página grande (ex.: um concelho com cerca de 1 MB) custava dezenas de leituras.
- Solução: `output: "export"` em `web/next.config.ts`. O site é o mesmo, mas publicado como
  ficheiros simples servidos pela CDN (sem ISR). Os redirecionamentos e os cabeçalhos de segurança
  passaram para `web/vercel.json` (com `cleanUrls`); `robots.ts` e `sitemap.ts` têm
  `dynamic = "force-static"`. Para ver localmente: `npm run build` e `npx serve out`.
- Deployment Storage: definir na Vercel uma retenção curta dos deployments antigos.

## Aumento das rendas: dados conferidos e "Onde está na fonte" (2 dez.)

- **Aumento das rendas**: recolhidos de novo do INE os 934 valores mensais (janeiro de 1949 a
  outubro de 2026, indicador 0014647, «Rendas efetivamente pagas pela habitação»): nenhum
  diferente dos do site. Outubro de 2026: 5,15 % (no site, 5,2 %). Na vista anual a série acaba
  em 2025 porque 2026 ainda não está completo.
- **Onde está na fonte** (ficha técnica, séries do INE): a ligação do INE abre o quadro com as
  escolhas por omissão (o total e os grandes grupos), onde a categoria da série muitas vezes não
  aparece. A ficha técnica diz agora o que escolher em «Alterar condições de seleção» (ex.:
  «Consumo individual por objetivo»: Rendas efetivamente pagas pela habitação). Os nomes vêm dos
  metadados do INE (`python -m pipeline na-fonte`, em `catalogo/na-fonte-ine.json`; correr depois
  de acrescentar séries do INE).
- **Noutras frequências**: o valor de dezembro de uma série oficial (ex.: a taxa de variação média
  anual) deixa de dizer "calculada pelo Lusómetro": é um valor publicado pela fonte.

## Comparar indicadores: escrever o nome e o mesmo indicador duas vezes (2 dez.)

- **Escolha do indicador**: a lista pendente do navegador (onde o que se escrevia não aparecia e
  só saltava para nomes começados pelas primeiras letras) passa a ser uma caixa onde se escreve
  o nome e a lista vai encolhendo (`components/EscolherPais.tsx`, a mesma dos concelhos e dos
  países), agrupada por tema, com as setas, Enter e Esc.
- **Procura**: cada palavra escrita tem de aparecer, por qualquer ordem e sem acentos ("casas
  rendimento", "inflacao"); os rótulos das vistas também contam ("gasóleo sem impostos" encontra
  o preço do gasóleo). Vale também para as outras caixas do site com esta procura.
- **O mesmo indicador duas vezes**: um indicador com várias maneiras de o ver ("Ver como" na
  página dele) mostra o mesmo "Ver como" por baixo da caixa, e pode escolher-se dos dois lados com
  vistas diferentes: o preço da gasolina com e sem impostos, a taxa de juro do BCE da facilidade
  de depósito e de refinanciamento, a esperança de vida dos homens e das mulheres. Na morada:
  `va=1`/`vb=1`. `/dados/serie/<slug>` passa a trazer as séries de todas as vistas.
- **Nomes com siglas**: "Inflação e PIB nominal" em vez de "Inflação e pIB nominal" nos títulos
  em que o segundo nome passa a minúscula.

## Vista anual do preço das casas face ao rendimento (2 dez.)

- **Preço das casas face ao rendimento**: passa a ter a vista anual, com a série anual que a
  OCDE publica no mesmo conjunto de dados (`pt.habitacao.precos-rendimento.anual`, FREQ = A, os
  mesmos 25 países, de 1970 a 2025 conforme o país). É a média dos quatro trimestres, calculada
  pela OCDE (confere com os valores trimestrais); o site não calcula nada. Na comparação europeia,
  cada país mostra a sua série anual. A ficha técnica cita a série anual em "Noutras frequências".
- **Nota por baixo do gráfico**: "publicados pela fonte (OCDE)" em vez de "publicados pelo
  OCDE", para ficar certo com qualquer fonte (a OCDE, a Comissão Europeia, o INE).

## Símbolo animado na página inicial, no cabeçalho e na página Sobre (2 dez.)

- **Página inicial**: o mapa de Portugal a azul ao lado do título saiu; no lugar dele está o
  símbolo do Lusómetro em grande, animado. Saíram `components/MapaPortugal.tsx` e os estilos do
  mapa; `lib/mapaPortugal.ts` fica, porque é a base dos desenhos das ilhas do mapa dos distritos.
- **Animação nova do símbolo** (`components/MarcaViva.tsx`), a mesma no cabeçalho, na página
  inicial e na página Sobre: a fronteira, depois a costa (0,4 s depois), cada uma em 1,5 s com uma
  curva suave nas duas pontas, e por fim as ilhas; ao passar o rato, as ilhas sobem em onda. Só
  começa quando a página acaba de carregar e o navegador fica livre (com a página ainda a
  montar-se, o traço avançava aos saltos: quadros de 50 a 100 ms medidos no primeiro meio
  segundo); até lá o símbolo fica escondido. Numa mudança de página dentro do site, espera da
  mesma forma. O tracejado não se repete no fim do caminho (deixava uma ponta à vista). Sem
  JavaScript (noscript no layout) ou com "reduzir movimento", o símbolo aparece já desenhado.
- **Símbolo (em todo o site)**: a fronteira passa a começar e a acabar um pouco por baixo da costa
  (sobre o traçado da costa, junto a Caminha e à foz do Guadiana). Em grande via-se uma falha no
  canto onde as duas cores se encontravam; agora o encontro é um corte limpo. A tamanho do
  cabeçalho não se nota diferença; as imagens de partilha também usam o caminho novo.

## Concelhos, Distritos e Regiões; comparador num só gráfico (1 dez., publicado)

- **Separadores novos no menu**: Concelhos, Distritos e Regiões (também no rodapé e no mapa do
  site). O menu fica numa só linha a partir de 1240 px; abaixo disso passa para a segunda linha
  (como no telemóvel), e `--cabecalho` passa a 112 px.
- **/concelhos, /distritos, /regioes**: como a página Europa, a lista dos indicadores por tema e,
  ao lado, o mapa do escolhido (`components/ExplorarTerritorio.tsx`, com `#slug` no endereço). Os
  valores carregam-se só ao escolher: `/dados/mapa/<id>` e `/dados/distrito/<id>`, ficheiros
  estáticos. 72 indicadores por concelho, 17 por distrito, 14 por região NUTS. Quando duas páginas
  mostram o mesmo mapa (ex.: ganho médio no salário médio), aparece uma só (`lib/territorio.ts`).
- **Página de cada concelho (308) e de cada distrito (20)**: procura com escrita (a mesma caixa da
  escolha do país, agora com textos à escolha), mapa pequeno com o território em destaque
  (`Localizador.tsx`), e por tema cada indicador com o valor mais recente publicado para o
  território, o período, a posição entre todos com valor nesse período (1.º = o mais alto, num
  traço) e o valor do país (ou do continente). Os distritos somados a partir dos concelhos dizem-no
  na linha. Ligações: concelho para o seu distrito e para os outros concelhos do distrito; distrito
  para os seus concelhos. Os dois concelhos chamados Lagoa ficam "Lagoa (Faro)" e "Lagoa (Açores)".
  As regiões NUTS não têm página própria (14 indicadores, divisões de 2013 e de 2024 misturadas).
- **Comparador**: vista "Num só gráfico" (por omissão) além de "Em dois gráficos". Com a mesma
  unidade, um só eixo; com unidades diferentes, o segundo indicador no eixo da direita, com as
  marcas alinhadas (mesmo número de intervalos, passos redondos), a unidade por cima de cada eixo
  e "eixo da esquerda/direita" na legenda. A imagem para partilhar também tem os dois eixos
  (`desenharImagem` aceita `y2`, `marcasY`, `marcasY2`, `tituloEixo2` e `eixo: "dir"` por linha).
  `?vista=separados` no endereço guarda a outra vista.

## Lista de valores em colunas e escolha do período como a do país (1 dez., publicado)

- **"Valores de todos os concelhos/distritos"** saiu do painel à direita do mapa (abria uma
  coluna enorme e deixava vazio o espaço por baixo do mapa) e passou para baixo do mapa, a toda a
  largura, em colunas (4 nos concelhos, 3 com 30 áreas ou menos, 1 no telemóvel), com a posição,
  a cor da classe, o nome e o valor; a área escolhida no mapa fica destacada na lista.
- **Escolha do período** (`SeletorPeriodo.tsx`) com o aspeto da escolha do país: caixa branca
  com seta, lista que abre por baixo (a mais recente primeiro; nos dados mensais, trimestrais e
  semestrais agrupada por ano, ex.: "2026 · setembro, agosto…"), setas anterior/seguinte ao lado.
  Padrão "combobox só de escolha" da WAI-ARIA: setas, Home/End, PageUp/PageDown, Enter, Esc, e
  escrever um ano salta para ele.

## Mapas e distritos com mais anos, seletor de período em lista (1 dez., publicado)

- **Mais períodos**: mapas e distritos guardam, por omissão, 30 anos (ou anos letivos), 40
  trimestres, 36 meses ou 20 semestres (`PERIODOS_POR_FREQUENCIA` em `pipeline/modelos.py`); antes
  ficavam só os últimos 4 a 6. Os mapas por região NUTS ficam com o que a versão atual tem.
- **Versões anteriores por concelho** (`anteriores` nos blocos `mapa` por concelho e `distritos`
  com soma de concelhos): o INE publica cada indicador numa tabela por versão das NUTS (ex.:
  2021-2025, 2011-2023, 1992-2013); os códigos dos municípios não mudam, por isso juntam-se. A
  versão atual vale nos anos que tem; das anteriores só os anos que faltam. A citação diz
  "indicadores A, B e C, juntos por concelho". Ex.: natalidade e envelhecimento por concelho
  2011-2025 (antes 2021-2025), ganho médio 2004-2024, enfermeiros 2002-2025, saldo natural por
  distrito 1996-2025, RSI por distrito 2007-2025.
- **Só se juntam versões que coincidem**: auditoria de todos os pares nos anos em comum
  (`/tmp/audita_versoes.py`); par com menos de 90 % dos concelhos iguais (diferença ≤ 0,5 %) não
  entra e a cadeia para aí (`~/ine/out/versoes_maus.json`). Ficaram de fora sobretudo
  as estimativas de população anteriores à revisão pós-Censos 2011 (taxas e índices
  demográficos até 2010), médicos (a versão de 2021 em diante difere), resíduos, pensão média,
  IRS e receitas das câmaras por habitante, consumo de eletricidade, e a mortalidade por causas
  antes de 2002 (CID-9). Scripts: `versoes_concelho.py` (procura, mesmo título, mesmas dimensões
  e frequência), `mapa_bloco.anteriores_uteis` (escolhe e corta), `distritos_anteriores.py`.
- **Salário médio**: o INE só publica a remuneração bruta mensal média por trabalhador para o
  país (0011131, 0011137 e afins: nenhuma tabela por região, distrito ou concelho), e uma média
  não se pode somar por distritos. A página passou a ter o mapa "Por concelho" do ganho médio
  mensal (Quadros de Pessoal, 0012656), com o nome da medida no mapa.
- **Seletor de período** (`web/components/SeletorPeriodo.tsx`): em vez dos botões, uma lista
  (mais recente primeiro) com setas anterior/seguinte; serve os mapas por concelho, região e
  distrito.
- Valores com escala (ex.: exportações em milhões) arredondados a 12 algarismos significativos,
  sem restos de vírgula flutuante.

## Comparação com a Pordata, séries mais longas e 11 indicadores novos (1 dez., publicado)

- **Pordata**: catálogo de Portugal percorrido (1056 quadros, 109 subtemas, fontes e anos de cada
  um) e comparado com as 364 páginas; folha "Pordata e Lusómetro: indicadores e fontes" nos
  artefactos do autor. Em 117 indicadores iguais a Pordata começava 5 ou mais anos antes. A Pordata
  junta publicações antigas e séries de várias entidades; só alargamos onde há série oficial.
- **Páginas antigas alargadas** com versões anteriores do INE (`~/scripts/cadeias3.py`
  procura-as; `aplicar_cadeias_antigas.py` reescreve a página como `derivada`): população
  residente e índice de envelhecimento desde 1970 (séries longas nacionais 0001223 e 0001272),
  saldo migratório desde 1991 (quebra em 2011), visitantes de museus desde 1950, capturas de
  pescado desde 1969, retenção no básico e conclusão do secundário desde 2000, diplomados desde
  1994, vinho e azeite desde 1995, pensionistas e pensão média desde 1990 (quebra em 2017, série
  nova da Segurança Social), subsídio de desemprego desde 1990, prestação e juro do crédito à
  habitação desde 2003 (quebra em 2009), valor das vendas por m² desde 2016 (quebra em 2019),
  dormidas desde 2006 (hotelaria até 2012, quebra em 2013) e taxa de atividade desde 1998
  (quebra em 2011). Eurostat: consumo final de energia (`nrg_bal_c`, desde 1990) e autoestradas
  (`road_if_motorwa`, desde 1970), em vez das tabelas resumidas de 10 anos.
- **Quebra de 2021 nas migrações**: emigrantes e imigrantes com `quebras: ["2021"]` (o INE mudou a
  forma de estimar; a Pordata assinala o mesmo).
- **Indicadores novos (11)**: esperança de vida aos 65 anos, mortalidade neonatal e salário mínimo
  (Eurostat, com comparação europeia; o salário mínimo volta ao site porque o Eurostat o atualiza
  sozinho, a 12 meses), mortalidade materna, médicos inscritos na Ordem (desde 1970), enfermeiros
  por mil habitantes (mapa por concelho), despesa dos municípios em ambiente (mapa), condenados em
  tribunal (desde 1990), pescadores matriculados (desde 1969), alunos e professores do ensino não
  superior (mapas). Escritos em `novos_pordata_spec.py`, gerados por `gerar_novos_ine.py`.
- **Contexto histórico**: os nomes dos acontecimentos já não se sobrepõem nos gráficos longos; o
  que não cabe fica só com a faixa e o nome ao passar o rato.
- **Preço das casas face ao rendimento, 182 → 181**: revisão da OCDE a 30 nov. (1.º e 2.º
  trimestres de 2026, também noutros países), registada na página em "valores revistos".
- **Auditoria**: 401 páginas a 360 e 1280 px sem erros de carregamento nem ligações internas
  partidas; acessibilidade (axe) sem violações nas páginas principais e nas novas; títulos e
  descrições únicos; 324 de 332 ligações para as fontes respondem (as 6 do Portal da Transparência
  do SNS não se conseguem testar daqui); ordem alfabética conferida.

## Séries longas nos indicadores novos e "LUSÓMETRO" nas imagens (1 dez., publicado)

- **O erro**: nos 84 indicadores novos usei só a versão do INE com a divisão territorial de 2024
  (NUTS 2024), que em muitos começa em 2021 ou 2023, sem juntar as versões anteriores do mesmo
  indicador (NUTS 2013, 2002, 2001). O autor reparou na taxa de natalidade (só desde 2021, quando
  a Pordata a mostra desde 1960).
- **Como se procurou**: catálogo completo do INE, incluindo os indicadores que deixaram de ser
  atualizados (`xml_indic.jsp?opc=2`, 225 versões antigas com o mesmo título);
  `~/scripts/cadeias2.py` descarrega cada uma (cache em `~/ine/cache_series`)
  e classifica a junção com a versão seguinte; `plano_cadeias.py` guarda as correções à mão;
  `gerar_novos_ine.py` gera as versões (`<id>.v<indicador>`, sem página, `descontinuada: true` nas
  antigas) e a página com `adaptador: derivada`, `metodo: encadear`.
- **Junções por versão** (`juncoes: {id: tipo}` no adaptador derivada, com testes):
  `contigua` (sem anos em comum, só mudou o indicador, sem quebra), `revista` (o primeiro ano em
  comum coincide e os seguintes foram revistos pela fonte: vale a versão nova) e `quebra` (a fonte
  mudou o método ou a base: da antiga só os anos antes de a nova começar, com a linha de quebra de
  série no gráfico). Sem `juncoes`, continua a exigir que todos os anos em comum coincidam.
- **Resultado**: 33 indicadores juntos com versões anteriores (ex.: farmácias desde 1991, ganho
  médio desde 2000, mortalidade por cancro e por doenças cardiovasculares desde 1992, salário
  líquido desde 1998, intensidade exportadora desde 1995). Com quebra de série marcada: salário
  líquido (2011, o INE mudou o Inquérito ao Emprego), intensidade exportadora (2011 e 2021),
  consumo doméstico de eletricidade (2020) e peso do turismo (2021, nova base da conta satélite).
- **Eurostat com comparação europeia**: taxa de natalidade (demo_gind, desde 1960) e taxa de
  pobreza persistente (ilc_li21, desde 2007, ano do inquérito). O mapa por concelho da natalidade
  continua do INE e diz a fonte.
- **Continuam curtos porque a fonte só começa aí**: prestação social para a inclusão (2017, criada
  nesse ano), acidentes de viação e gravidade (2014 e 2018; as versões antigas não têm o total do
  país), alojamento turístico (ocupação, RevPAR, sazonalidade, receitas: inquérito novo a partir
  de 2017, as séries antigas são só da hotelaria), touradas (2018), carros usados importados (2019),
  insegurança alimentar (2019), vacinação (2017), IRS (2015).
- **Imagens de partilha**: o nome passou a "LUSÓMETRO" igual ao do topo do site (mesma cor, letra
  e tamanho; `desenharAssinatura` em `lib/imagemGrafico.ts`, usado também nos rankings e tabelas).
- 173 testes do pipeline a passar.

## Indicadores novos do INE, mapas por concelho e por região, ordem alfabética (1 dez., publicado)

- **Ordem alfabética em todo o site** (`lib/ordem.ts`, ordem portuguesa que ignora acentos:
  "Área ardida" no A, "Índice…" no I): `paginas()` sai já ordenada, por isso os temas, os painéis
  da página inicial, a página Europa, o comparador, os relacionados e as fontes seguem-na.
  "Todos os indicadores" abre de A a Z ("Por tema" e "Atualização mais recente" continuam no menu
  Ordenar). Ficam com a sua ordem: os 6 indicadores principais, as atualizações recentes e o
  calendário (data), a procura (relevância) e os ordenamentos de países (valor). A ordem dos temas
  não mudou. A página Europa abre no primeiro indicador da lista.
- **Análise do catálogo do INE**: 4 100 indicadores no catálogo público; 3 300 por usar, periódicos
  e com dados de 2024 ou mais recentes; 1 536 conceitos distintos sem os técnicos; lista de 118 que
  fazem sentido (folha "Indicadores do INE para o Lusómetro", nos artefactos do autor).
- **84 páginas novas**, todas do INE (sem comparação europeia), geradas por
  `~/scripts/novos_ine_spec.py` e `gerar_novos_ine.py` (secção "NOVOS INDICADORES DO INE"
  no fim do catálogo), com o que é e como se calcula, como se lê e a fonte; nas medidas parecidas
  com outras do site, a explicação diz em que diferem (ganho médio dos Quadros de Pessoal face ao
  salário médio, Gini do IRS face ao Gini do Eurostat). Quando o INE tem uma série nacional mais
  longa, o gráfico usa-a e o mapa usa o indicador por concelho (ex.: taxa de mortalidade desde
  1970). Muitos indicadores por concelho só começam em 2021 ou 2023 (NUTS 2024). Grupos de
  comparação: idade média ao primeiro casamento "Por sexo" e taxa de resolução dos processos "Por
  tipo de processo". Ficaram de fora 7 da lista: índice de desenvolvimento regional (Portugal é
  sempre 100), emprego em empresas estrangeiras, sobrevivência das empresas e idade média à morte
  (1 ou 2 anos), desemprego registado por região (repete o do IEFP), casas sem frescura e casas com
  infiltrações (2 anos na série atual).
- **Fontes** (decidido pelo autor): uma página pode ter o valor principal do Eurostat e um mapa do
  INE, desde que nunca no mesmo gráfico; o mapa diz o que mede quando não é o próprio indicador.
- **Mapas por concelho e por região** (`pipeline/mapas.py`, campo `mapa` no catálogo, ficheiros em
  `data/mapas`, também no fluxo `dados.yml`): 81 páginas, 67 por concelho, 10 por NUTS III e 4 por
  NUTS II (46 concelho e 10 NUTS em páginas novas; 21 e 4 em páginas que já existiam, entre elas o
  preço por m², as rendas, a avaliação bancária, as casas vendidas, a pensão média e o PIB per
  capita). Valores tal como publicados, sem somas. A versão das NUTS (2013 ou 2024) sai dos códigos
  do INE. `cobertura` diz que parte das áreas precisa de valor (avaliação bancária 0,45; rendas
  0,75; espetáculos 0,7; bilhetes 0,55); as outras ficam a cinzento. Tirados por terem poucos
  concelhos ou códigos antigos: camas e ocupação dos hospitais, reabilitação, vacinação e
  escolarização no secundário.
- **Geometria** (`lib/mapaConcelhos.ts`, `lib/mapaNuts.ts`, `lib/mapaTerritorio.ts`): os 308
  concelhos da CAOP 2025 (continente, Açores e Madeira), sem ilhéus com menos de 3 km²,
  simplificados com mapshaper (0,5 % no continente, 1 % nas ilhas) no enquadramento do mapa dos
  distritos; as NUTS são os concelhos agrupados (NUTS III e II de 2013 e de 2024). Nos mapas por
  concelho, os Açores e a Madeira ficam em caixas maiores e os três grupos dos Açores aproximam-se.
  Scripts em `~/geo` (`gerar_geo.py`, `props.py`, `caminhos.py`). Os desenhos carregam-se
  só no navegador (import dinâmico).
- **Componentes**: `MapaTerritorio` serve os distritos (`PorDistrito`), os concelhos e as NUTS
  (`PorTerritorio`); secções "Por concelho" (`#concelhos`) e "Por região" (`#regioes`). Imagem de
  partilha `desenharMapaTerritorio`, com as dez áreas mais altas e as dez mais baixas quando há
  mais de 30. Escala de cores: quando os números redondos juntam classes (valores próximos), os
  limites passam a um passo à medida dos quintis (ex.: 1 150, 1 250, 1 300, 1 400 €); os mapas por
  distrito não mudam.
- **Verificação**: 229 imagens de partilha sem falhas (todas as páginas com mapa e as novas);
  páginas sem erros nem texto cortado a 360 e 1 280 px; sem palavras partidas nos hífenes; sem
  problemas de acessibilidade (axe) nas páginas testadas.

## Revisão geral: fontes, comparações, partilha e gráficos (30 nov., noite, publicado)

- **Regra das fontes** (confirmada pelo autor): com comparação europeia, Eurostat para todos os
  países, Portugal incluído; sem comparação, INE. Nada de misturar fontes na mesma comparação
  (ex.: IPC do INE com o IHPC dos outros países). Verificado nas 148 comparações: Portugal e os
  outros países vêm sempre da mesma fonte e do mesmo conjunto de dados.
- **Comparação europeia em mais 11 indicadores** que eram só de Portugal mas já vinham do
  Eurostat: empresas ativas, saldo comercial de bens, consumo de eletricidade, consumo final de
  energia, novos doutorados, rede ferroviária, autoestradas, variação de existências, pedidos de
  asilo, emprego na agricultura e população estrangeira (os 27 países, sem total da UE, por serem
  valores absolutos; consumo final e rede ferroviária com séries `europa.*` próprias, porque já têm
  variantes de outra dimensão). A dívida pública no estrangeiro ficou sem comparação: o Eurostat
  só a tem por trimestre para 8 países (há um valor anual para todos em `gov_10dd_ggd`).
  Continuam no Eurostat sem comparação: gás por origem, carros por combustível, emprego por
  dimensão das empresas e causas de morte.
- **Gráficos**: as médias da UE e da Zona Euro já não aparecem ligadas ao abrir; o tipo escolhido
  (barras, área) mantém-se ao alargar o período (barras sem limite de períodos, mais finas e sem
  intervalo quando o espaço é curto); nas barras, os provisórios dizem "Barras mais claras" (na
  página e na imagem), nas linhas e na área "Tracejado".
- **PIB real** com frequência anual (Eurostat, preços de 2020, também para os países da UE). O
  PIB nominal em variação face a um ano antes fica sem comparação: o Eurostat não publica a
  variação nominal por país.
- **Secção "Na União Europeia" acompanha a vista escolhida** (`europeusDe`, evento
  `lusometro:vista` entre o Explorador e a `EuropaFaixa`): a imagem de partilha mostra o
  ordenamento dessa vista; nas vistas que não estão na página Europa, a lista completa abre na
  própria página. Medidas por vista em `MEDIDA_EUROPA` com a chave `indicador#n`.
- **Âmbito UE ou Zona Euro** decidido pelos países comparados (há países fora do euro: é UE).
  Corrigido "Na Zona Euro" no PIB per capita, nível de vida e produtividade, que passam a ter a
  média da UE (100). 11 comparações passaram da Zona Euro de 20 países para a atual, de 21 (com a
  Bulgária, desde janeiro de 2026).
- **Verificação**: 447 imagens de partilha geradas em todas as páginas sem falhas; páginas sem
  texto partido, sem "NaN", sem ligações quebradas; ordenamentos europeus sem problemas.

## Mais mapas por distrito, barras em quase todos os gráficos e PIB na Europa (30 nov., tarde, publicado)

- **Mapas**: o azul mais escuro é sempre o valor mais alto, também no modo escuro (as mesmas cores
  nos dois modos). Limites redondos nas classes e números com todos os algarismos.
- **17 indicadores com mapa por distrito** (mais 11: nascimentos, óbitos, violência doméstica,
  dormidas, fogos concluídos, fogos licenciados, beneficiários do RSI e do subsídio de desemprego,
  alunos no ensino superior e diplomados, por ano letivo, e praticantes federados). Campo
  `frequencia` nos distritos (anual ou letivo; os indicadores mensais e trimestrais usam os totais
  anuais por concelho). Em todos, o total dos distritos coincide com o valor do indicador.
  Ficaram sem mapa, por o total não coincidir: crimes registados (cerca de 7 % sem concelho),
  exportações e importações (cerca de 13 % sem concelho), visitantes de museus (concelhos em
  segredo estatístico) e pensionistas (a tabela por concelho só conta residentes: 2,92 milhões
  contra 3,05). Taxas e percentagens não se somam e o INE não as publica por distrito. A
  densidade populacional fica sem mapa (decisão do autor).
- **Barras**: com uma linha até 400 valores à vista, com duas até 120 períodos, com três ou
  quatro até 72. Ao abrir, 276 dos 280 indicadores deixam escolher barras (138 também área); os
  4 restantes são diários ou semanais (euro-dólar, gasolina, gasóleo, taxa do BCE).
- **PIB nominal e PIB real com comparação europeia** (`europa.pib.nominal`, `.anual`,
  `europa.pib.volume`; só os 27 países, sem total da UE, que em euros esmagava Portugal no
  gráfico). Pela regra das fontes, o gráfico principal passou para o Eurostat: o nominal tem os
  mesmos valores do INE; o real passa a preços de 2020 (era 2021). Apagadas as 126 "revisões"
  falsas que a troca de fonte criou no PIB nominal.
- **Decidido depois** (o autor preferiu não misturar): usar o INE para Portugal e o Eurostat
  para os outros países sempre que os valores de Portugal coincidem. Verificado nos indicadores
  trocados hoje: iguais no PIB nominal, crescimento do PIB (o INE já tem o 3.º trim. 2026),
  desemprego, preço das casas e dívida (Banco de Portugal); quase iguais (até 0,1) nos divórcios
  e na mortalidade infantil; diferentes na inflação (IPC contra IHPC; o INE também publica o
  IHPC), no saldo migratório e no PIB real (preços de 2021 contra 2020).

## Distritos, fontes, álcool, partilha e tipos de gráfico (30 nov., publicado)

- **Regra das fontes** (decisão do autor): só Portugal → INE; com comparação europeia → fonte
  europeia. Passaram para o Eurostat no gráfico principal: inflação (IHPC, `prc_hicp_minr`),
  desemprego (`une_rt_m`/`_q`/`_a`, 15 a 74 anos), crescimento do PIB (`namq_10_gdp`), preço das
  casas (`prc_hpi_q`), saldo orçamental (`gov_10a_main`, agora anual), dívida pública
  (`gov_10q_ggdebt`), divórcios e mortalidade infantil. Passaram para o INE: saldo migratório
  (0008269 + 0013179 encadeados; começa em 2011, o Eurostat vinha desde 1960) e PIB real (0013430,
  base 2021). Saiu a variante `PT: Portugal (IHPC)` de `europa.precos.ihpc`. O saldo natural fica
  no Eurostat (valores iguais aos do INE, que só os publica desde 2011). Ficam no Eurostat, sem
  equivalente no INE com o mesmo conceito ou período: saldo comercial de bens (o INE não publica o
  saldo), variação de existências, emprego na agricultura, consumo de eletricidade (INE só anual),
  autoestradas (INE só continente), rede ferroviária, pedidos de asilo, carros por combustível, gás
  por origem, empresas ativas, emprego por dimensão, novos doutorados, dívida no estrangeiro. Por
  verificar: causas de morte, consumo final de energia, população estrangeira.
- **Por distrito** (secção nova em 6 indicadores: população, saldo migratório, saldo natural,
  incêndios rurais, área ardida, produção de vinho). Campo `distritos` no catálogo e
  `pipeline/distritos.py`: `direto` (o INE publica por distrito) ou `soma_concelhos` (soma dos
  concelhos, conferida com o total publicado, diferença ≤ 0,5 %); `continente: true` só com os 18
  distritos (incêndios e área ardida, cujo valor principal é o do continente); `unidade`/`casas`
  próprias (valores com todos os algarismos). Ficheiros em `data/distritos/`, refeitos na recolha
  automática (o workflow `dados.yml` passa a levar essa pasta). Mapa com escala de azuis
  (`components/PorDistrito.tsx`, geometria em `lib/mapaDistritos.ts`, da CAOP 2025 com as
  fronteiras comuns alinhadas; Açores e Madeira ampliados em caixas), classes com limites redondos
  perto dos quintis e o zero quando há valores dos dois lados (`lib/escalaMapa.ts`), quadro com o
  distrito escolhido (preso ao fundo do ecrã no telemóvel), legenda, lista de todos os valores e
  imagem para partilhar (`desenharMapaDistritos`). A procura encontra estes indicadores pelo nome
  do distrito. A densidade populacional fica sem mapa (o INE não a publica por distrito).
- **Consumo diário de álcool** (indicador novo, Eurostat `hlth_ehis_al1e`, pessoas com 15 ou mais
  anos, 2014 e 2019, com a UE).
- **Partilha**: botão Partilhar em cada indicador da página Europa e da faixa europeia (imagem com
  bandeiras, `lib/imagemRanking.ts`), na pirâmide etária e em cada painel do comparador. Nas
  imagens dos gráficos, a unidade sai do subtítulo e passa por extenso para cima do eixo
  (`unidadeExtensa` em `lib/formato.ts`).
- **Tipos de gráfico**: escolha "Gráfico" (Linhas, Barras, Área) quando faz sentido (barras com 1
  a 4 linhas e até 80 períodos; área com uma linha sem negativos); somas anuais abrem em barras;
  parâmetro `grafico` no endereço.
- **Cores**: países com cor fixa já não se repetem no mesmo gráfico (`estiloDe` em `lib/cores.ts`
  salta as cores dos países fixos do grupo; duas cores novas, castanho e oliva).
- **Unidades**: 57 indicadores com a população de referência na unidade (ex.: "% das pessoas com 16
  ou mais anos", "% da população ativa").
- **Correções**: ficha técnica "Noutras frequências" numa frase por método; "Na União Europeia"
  abre a página Europa no início; escolher país no telemóvel (Safari e Chrome); sugestões da
  procura só com resultados.

## Unidades e variações revistas em todo o site (26 nov., publicado)

- Listas dos temas: a unidade aparece sempre completa e passa para a linha seguinte quando é
  comprida (antes cortava-se à primeira palavra: "2,35 por", "214 mil"); só uma unidade com uma
  palavra maior do que a coluna e que comece por "%" ou "€" fica com o símbolo (`components/Resumos.tsx`).
- Variação curta igual nas listas e nos ladrilhos (`variacaoCurta` em `lib/ladrilho.ts`): "p.p."
  nas percentagens, "pontos" nos saldos e escalas; nas diferenças na própria unidade, a unidade só
  vai junto quando é curta ou quando a escala muda face ao valor.
- "p.p." também no topo de cada indicador; "pontos percentuais" nas frases (`palavraPontos` em
  `lib/formato.ts`, `palavraDiferenca` em `lib/frases.ts`).
- Valores em "pessoas" com as casas decimais do catálogo (pessoas por agregado: 2,4, e não 2).
- "euros por …" sempre como "€ por …"; índices com a base ao lado do número ("85,0 (UE = 100)"),
  só o número no texto corrido; escalas "pontos (0 a 100)" só como "pontos" nas frases; sem
  parênteses dentro de parênteses nas unidades ("índice, 2015 = 100", "saldo, em pontos").
- O sinal de igual não parte no fim da linha ("(= 100)") e os intervalos com hífen entre algarismos
  também não ("20-34").

## Conta do X e bandeiras na página Europa (25 nov., publicado)

- Conta do site no X: https://x.com/lusometropt (`X_URL` e `X_CONTA` em `web/lib/site.ts`). Botão
  "Siga o Lusómetro no X" no rodapé de todas as páginas e no bloco de contacto da página Sobre;
  `twitter:site` nos metadados e `sameAs` no JSON-LD da página inicial. Logótipo do X em
  `components/IconeX.tsx` (Simple Icons, CC0).
- Página Europa: bandeira redonda ao lado de cada país (circle-flags, licença MIT, ficheiros em
  `web/public/bandeiras`, crédito em Fontes > Licenças); bandeira da UE na média da UE e círculo
  com o símbolo do euro na Zona Euro.
- Nos 43 indicadores europeus com unidade só "%", uma linha "O que mede: …" diz a que se refere a
  percentagem, segundo a definição oficial da série comparada (`web/lib/medidasEuropa.ts`): na página
  Europa, na secção "Na União Europeia" de cada indicador e na lista "Portugal entre os 27" dos temas.
- Intervalos com hífen entre algarismos ("20-34") também deixam de partir no fim da linha.

## Títulos claros nas imagens partilhadas e país com procura (25 nov., publicado)

- Imagens partilhadas: quando a linha principal não é Portugal (um país, uma parte de um todo, um
  hospital ou ULS), o título diz o conjunto (ex.: "Importações de bens de Portugal, por país") e
  o nome de cada linha fica só na ponta dela, mesmo com uma linha (`tituloGrupo` no Explorador,
  `rotularSempre` na imagem). Com até 5 linhas deixa de haver legenda por cima do gráfico.
  "Portugal." no subtítulo também quando o gráfico só tem partes de Portugal; nunca nas séries
  da Zona Euro (Euribor, BCE, câmbio).
- Séries por país e por tipo do comércio externo e do gás natural com nomes que dizem de quem
  são ("Exportações de bens de Portugal, destino: Espanha"; `variantes.nome` no catálogo). Linha
  do total chamada "Total" junto dos tipos (`rotulo_categoria`), e também na inflação, esperança
  de vida, eletricidade renovável e dívida pública detida no estrangeiro.
- Escolha do país com procura: escreve-se o nome ou percorre-se a lista
  (`components/EscolherPais.tsx`, padrão combobox).

## Comércio externo reorganizado e nome do indicador fixo (25 nov., publicado)

- Páginas de comércio externo: o gráfico de cima tem só o total e "Por tipo"; tudo o que é por
  país passou para a secção "Por país". Aí escolhe-se um país e juntam-se até mais 4; abre na
  frequência anual (todos os países); os principais países e os blocos (UE, fora da UE, regiões)
  também têm os meses. Nos países com as duas séries, a vista anual usa o valor anual oficial.
- Tabela de todos os países: ordena por valor, nome ou variação (um segundo clique inverte) e
  partilha-se por ligação (ano, ordem e país no endereço) ou por imagem PNG
  (`lib/imagemTabela.ts`).
- Ao descer uma página de indicador, o nome aparece na barra fixa das secções e leva ao topo. Em
  ecrãs estreitos essa barra fica agora por baixo do cabeçalho de duas linhas (112 px).

## Comércio externo por país, dois temas novos e 30 indicadores (25 nov., publicado)

- Comércio externo, quatro páginas: Exportações de bens (já existia) e, novas, Importações de bens,
  Exportações de serviços e Importações de serviços.
  - Bens (INE, 0001400 e 0001397): por mês, 20 países e a UE e fora da UE ("Por destino" /
    "Por origem") e os 7 tipos de bens das Grandes Categorias Económicas. Um só pedido ao INE por
    fluxo serve a página, os países e os tipos (o tempo de resposta do INE cresce com o número de
    períodos, não com o de países).
  - Reino Unido: GB até 2020; desde 2021 o INE publica XU (sem a Irlanda do Norte). São duas séries
    e não se somam; GB está marcada como descontinuada (`variantes.descontinuadas`). O INE devolve
    0 nos meses em que um código não se aplica: `zeros_sem_valor` trata esses zeros como sem valor.
  - Todos os países, por ano (INE 0005720 e 0005719, 228 países desde 2000, `lote_dim2: 60`,
    `periodos_por_pedido: 4`): secção "Por país" com gráfico do país escolhido e tabela ordenável,
    com procura, ano, variação face ao ano anterior e linha dos últimos 15 anos
    (`components/PorPais.tsx`; grupos com título "Todos os países").
  - Serviços (Banco de Portugal, BPstat, balança de pagamentos): total, 12 tipos e 19 países ou
    regiões por mês, e cerca de 60 países por ano. As variantes do BPstat mudam o número da série
    (`dimensao: serie`, com `sufixos` legíveis).
- Temas novos: Cultura e desporto (cinema, teatro, museus, livros, emprego cultural, praticantes
  federados) e Agricultura e pescas (pesca descarregada, vinho, azeite, emprego). Proteção social
  no tema Emprego e rendimentos (despesa em % do PIB, pensionistas, pensão média, subsídios de
  desemprego, RSI). Outros: nupcialidade, nascimentos fora do casamento, população estrangeira,
  aquisição de nacionalidade, consumo privado e público em % do PIB, viagens dos residentes,
  trabalho a tempo parcial, limiar de pobreza, acidentes de trabalho mortais, casa sem aquecimento
  adequado, impostos ambientais.
- Ficaram de fora, porque os valores recentes de Portugal são estimativas do Eurostat: agricultura
  biológica (desde 2021), taxa de circularidade (2024) e repartição modal dos passageiros.
- Glossário: Balança de pagamentos, Comércio intra-UE e extra-UE, Grandes Categorias Económicas.

## Glossário, FAQs e Sobre reformulados (24 nov., publicado)

- Glossário: 78 termos em `lib/glossario.ts`, com as definições alinhadas com as explicações dos
  indicadores; procura sem acentos, filtro por área, índice de letras, "ver também" e ligações aos
  indicadores. Oito esquemas animados (`components/DiagramaTermo.tsx`) para os conceitos de leitura,
  sem dados reais. Dados estruturados DefinedTermSet.
- FAQs: 30 perguntas em cinco categorias (`lib/faq.ts`), acordeão animado, procura, abrir/fechar
  todas, ligação direta (`/faq#id` abre a pergunta), índice lateral e dados estruturados FAQPage.
- Sobre: símbolo desenhado, números do site a rolar (`numerosDoSite()` em `lib/dados.ts`), percurso
  de cada número, indicadores por fonte, os 13 temas, usos, princípios e contacto.
- Inflação (IPC, IHPC, subjacente e por grupos de produtos): deixou de ser avaliada face ao objetivo
  de 2 % do BCE; passou a `menos_melhor` (a taxa sobe, piorou; desce, melhorou), por decisão do
  autor. A linha de referência de 2 % no gráfico mantém-se.
- `components/Revelar.tsx`: marca os blocos quando entram no ecrã, para as animações de entrada
  (nada fica escondido sem JavaScript nem com "reduzir movimento").

## Novidades (24 nov., publicado)

- Revisões da fonte na página de cada indicador (valores antes e depois, sem calcular diferenças;
  casas decimais suficientes para a diferença se ver). Retiradas as 40 revisões gravadas numa
  execução manual (rentabilidade das empresas); as restantes vêm todas de recolhas automáticas com
  o mesmo pedido à fonte. O pipeline guarda agora `assinatura_fonte` e não regista como revisão o
  que vem de uma mudança no catálogo.
- Calendário (`/calendario`): datas indicativas, por semana e por mês, sem os indicadores diários.
- Glossário (`/glossario`), FAQs (`/faq`) e página Sobre (`/sobre`).
- "Os meus indicadores": guardados no navegador (localStorage), na página inicial; política de
  privacidade atualizada.
- Comparar dois indicadores (`/comparar?a=…&b=…`): dois gráficos, cada um na sua escala, mesmo
  eixo do tempo, cursor partilhado (rato e setas do teclado); ligação em cada indicador.
- Ligações novas no rodapé e na página inicial; sitemap com as páginas novas.

## Revisão completa (24 nov., publicada)

- Fontes e licenças: confirmadas as condições de cada fonte (INE, OCDE: CC BY 4.0; Eurostat e
  Comissão Europeia: reutilização livre com fonte e alterações indicadas; BCE e Banco de Portugal:
  política de reutilização do SEBC, com fonte e sem alterar os dados, que NÃO abrange dados de
  terceiros; SNS: sem licença própria, Lei n.º 26/2016). Cada indicador tem na ficha técnica a
  linha «Condições de reutilização» (`web/lib/licencas.ts`); o capítulo Licenças da página Fontes
  foi reescrito com as ligações. Euribor: dados da LSEG publicados pelo BCE; o EMMI só permite uso
  sem licença para fins não comerciais (nota na ficha, nas Fontes e nas imagens partilhadas).
- Saíram, por decisão do autor, os dados de terceiros sem autorização de reutilização: PSI (fonte
  Euronext Lisbon), Euro Stoxx 50 (NYSE Euronext/STOXX), juro diário das OT (LSEG; a página
  `juro-obrigacoes-10-anos` volta à média mensal do BCE) e o índice de perceção da corrupção (a
  Transparency International publica-o com CC BY-ND 4.0, sem obras derivadas; o site dizia por
  engano CC BY 4.0). Saiu também o adaptador `ti`. `/indicadores/bolsa-de-lisboa` e
  `/indicadores/corrupcao` reencaminham para os temas.
- Diário da República retirado da página inicial e do rodapé (já não há valores fixados por decreto).
- Segurança: Next.js 16.4.0 → 16.4.6 (corrigia uma vulnerabilidade crítica de execução remota de
  código e mais 9); certifi 2026.7.22 → 2026.11.20 no pipeline (com hashes). Cabeçalhos HTTP,
  GitHub Actions e histórico do repositório sem problemas.
- Textos: ortografia de todas as páginas verificada com o dicionário pt-PT (sem erros); página de
  erro geral (`app/global-error.tsx`) em português; Fontes e README dizem agora «várias vezes por
  dia útil».
- Acessibilidade (axe): contraste do cinzento secundário (`--tinta-3` #5d6774) e do verde/vermelho
  das variações (#147447 e #af402d) acima de 4,5:1; nome acessível do logótipo e das listas
  pendentes; o bloco de novidades do topo da página inicial deixou de ser uma região repetida.

## Depois da 19.ª ronda (24 nov., publicado)

- Despesa pública por função (velhice, saúde, educação, polícia, defesa, habitação, transportes):
  quando se liga outra despesa no gráfico, a linha azul passa a dizer que despesa é (ex.:
  «Velhice (Portugal)»), em vez de só «Portugal». Campo novo no catálogo: `rotulo_categoria`.
- Cores das categorias nos gráficos: a cor de Espanha deixou de ser a da primeira categoria (a
  saúde e Espanha apareciam com a mesma cor); nova ordem verde, magenta, azul-petróleo, laranja,
  roxo.
- PSI: o Banco de Portugal só publica o índice por mês (as taxas das OT é que são diárias). O PSI
  saiu depois do site, na revisão completa.
- Domínio: lusometro.vercel.app reencaminha (308) para www.lusometro.pt; no Search Console há a
  propriedade de domínio lusometro.pt (registo TXT na Amen), com o sitemap novo e a alteração de
  endereço pedida na propriedade antiga. A página inicial passa a ter os dados estruturados
  `WebSite` (nome «Lusómetro»), para a Google mostrar o nome do site em vez do endereço.

## 19.ª ronda (23 nov.): mercados, atividade, comércio, clima e corrupção

- Mercados, só valores oficiais (sem cotações ao minuto, por decisão do autor): juro diário das
  OT a 10 anos (Banco de Portugal, série 12099459; a página `juro-obrigacoes-10-anos` passa a abrir
  no diário e a média mensal do BCE, com os países da Zona Euro, fica como vista), índice PSI
  mensal com a vista Euro Stoxx 50 (BPstat 12560131 e 12560132), câmbio euro/dólar diário (BCE,
  EXR) e taxa de juro do BCE diária (facilidade de depósito, vista refinanciamento; FM).
- Economia: indicador coincidente da atividade (vista consumo privado), remessas dos emigrantes
  (vistas enviadas e saldo, com as séries anuais oficiais), produção automóvel (C29) e mineira (B)
  do Eurostat com a Europa, importações de gás natural com linhas por origem (nrg_ti_gasm),
  variação de existências (P52, anual oficial), hóspedes como vista das dormidas, exportações de
  bens com linhas por destino (um só pedido ao INE com os 8 países; sem Reino Unido, que não é da
  UE) e, na inflação, linhas de bens e serviços e dos 13 tipos de despesa (estes numa lista para
  escolher, como os países).
- Emprego: taxa de vagas de emprego (Eurostat `jvs_q_r21`, NACE 2.1, B-T; o `jvs_q_nace2` parou em
  2025). População: pedidos de asilo. Habitação: aumento das rendas (IPC, rendas efetivas, com a
  média anual oficial). Energia e ambiente: temperatura média e precipitação anuais (INE/IPMA),
  Continente e 8 estações.
- Justiça: índice de perceção da corrupção (Transparency International), a única fonte não oficial,
  aceite pelo autor e dita como tal na página e na Metodologia. Novo adaptador `ti` (lê o Excel da
  edição mais recente, em formato "strict"; a página do CPI bloqueia pedidos automáticos).
- Saíram, por decisão do autor, os valores fixados por decreto ou portaria, que teriam de ser
  atualizados à mão (sem subscrição paga não há tarefa agendada que o faça): o salário mínimo
  (com a vista «Na Europa»; `/indicadores/salario-minimo` redireciona para o tema Emprego e
  rendimentos) e, antes de serem publicados, a idade da reforma e as taxas do IRC, do IRS e do IVA.
  A tarefa agendada semanal criada para eles foi apagada.
- Pedidos de 24 nov.: desemprego dos imigrantes (Eurostat `lfsa_urgacob`, nascidos no
  estrangeiro, 15-74 anos, com a Europa e com Portugal por país de nascimento; sem Bulgária,
  Roménia e Eslováquia, sem dados recentes), taxa de analfabetismo (INE, Censos 1878-2021, por
  sexo) e taxa de divórcio (INE 0001292, desde 1970, com os países da UE do Eurostat; sem a média
  da UE, que parou em 2016). O risco de pobreza e as empresas que usam inteligência artificial já
  existiam. Os gráficos com poucos valores nos últimos 10 anos (Censos) abrem com a série toda.
- Esperança de vida por sexo (linhas «Por sexo» em Portugal e vistas «Homens» e «Mulheres» com a
  Europa) e, no divórcio, a vista «Por cada 100 casamentos» (Eurostat DIVMARPCT: 47,1 em 2023,
  o valor que o autor viu no Eurostat).
- Nenhuma palavra se parte com hífen no fim da linha: sem hifenização automática nos títulos, e as
  palavras compostas ("recém-diplomados", "nados-vivos") levam o carácter invisível U+2060 depois
  do hífen (`web/lib/texto.ts`; tira-se nos títulos para os motores de busca, na partilha e na
  procura). O tamanho do título baixa para a palavra mais comprida caber no ecrã (`--letras`).
  Nos cartões, uma unidade com palavra muito comprida fica só com o símbolo ("%"). A lista
  «Outros países da UE» abre para a esquerda quando não cabe à direita (fazia a página deslizar
  para o lado em tablets).
- Não entrou: índice de terrorismo (decisão do autor).

## 18.ª ronda (23 nov.): painel e despesa com a velhice

- Página inicial: saiu o resumo do painel (contagens "melhoraram, pioraram, estáveis, neutros", a
  barra e a nota), que o autor achou confuso. Os quadrados por tema ficam como estavam. Apagado
  `web/components/FiltroPainel.tsx`, que deixou de ser usado.
- Experimentado e posto de lado, por decisão do autor: comparar todos os indicadores com o mesmo
  período um ano antes, com os dois valores à vista em cada quadrado e na página de cada
  indicador. As comparações ficam como estavam (as do catálogo, campo `comparacao`).
- Novo indicador "Despesa pública com a velhice" (COFOG 10.2 do Eurostat, `gov_10a_exp`): em % da
  despesa pública, com a vista em % do PIB, os países da UE e, no gráfico, outras despesas do
  Estado para comparar (educação, transportes, polícia, defesa, habitação e serviços coletivos).
  A soma das "outras cinco" de um gráfico que circulou não entra, por ser uma conta nossa.
- Despesa pública por função (COFOG), o mesmo gráfico em cada tema, com as rubricas do gráfico que o
  autor trouxe mais a saúde: velhice (Finanças públicas), saúde (Saúde), educação (Educação: a
  página existente passa a abrir em % da despesa pública, com a vista em % do PIB), transportes
  (Transportes), polícia e defesa (Justiça e segurança) e habitação e serviços coletivos
  (Habitação). Cada página: % da despesa pública, vista em % do PIB, países da UE e o grupo "Outras
  despesas do Estado" com as outras seis (`pt.financas.despesa-por-funcao`). Novo campo
  `comparar_sem` no catálogo, para tirar a própria rubrica do grupo. Zona Euro a 21 nestas séries.
  Experimentadas e retiradas a pedido do autor: família e crianças, ambiente, desemprego e
  "segurança e justiça" (a função inteira; ficou só a polícia, como no gráfico).
- A despesa com a velhice fica sem avaliação (polaridade neutra), por decisão do autor: sobe e
  desce também por razões que não são melhores nem piores (a pandemia, cortes noutras despesas, o
  PIB nominal).
- PIB per capita: nova vista "Em € PPC por habitante" (Eurostat `nama_10_pc`, CP_PPS_EU27_2020_HAB),
  o valor absoluto em paridades de poder de compra, com os países da UE e a média da UE. Unidade
  "€ PPC", como na despesa por aluno.
- Gráficos: o eixo vertical passa a mostrar a unidade monetária, como já fazia com o "%":
  "900 €" nas séries em euros ("euros", "euros por ...") e "35 000 € PPC" nas séries em € PPC.
- Revisão geral (23 nov.): as 248 páginas verificadas no computador e no telemóvel (estado, erros na
  consola, ligações, valores em falta, transbordo). Corrigido: no telemóvel, os botões de comparação
  com nomes longos alargavam a página (despesa pública e carga fiscal) e a tabela da Repartição
  escondia os valores; a diferença em valor absoluto aparecia sem escala nem unidade (saldo comercial:
  "−4757" passa a "−4,76 mil milhões de €", como o número grande); o eixo dos preços dos
  combustíveis passa a mostrar "€"; descrições para os motores de busca encurtadas a cerca de 155
  caracteres (primeira frase da explicação e fonte); esperança de vida com atraso típico de 435 dias
  (o Eurostat publica o ano t em março de t+2), estava marcada como atrasada.
- Corrigido o atraso típico das séries COFOG (despesa por função e despesa pública em educação):
  o Eurostat publica os valores do ano t em fevereiro do ano t+2, por isso 420 dias, e não 120 ou
  260 (estavam marcadas como atrasadas).

## 17.ª ronda (21 nov.): sugestões de um revisor e novas fontes

Página inicial e textos (pontos 1 a 3 do revisor; o ponto 4 ficou para depois)
- Abertura mais curta: "N indicadores sobre Portugal. M com comparação europeia." e um bloco
  "Atualizações recentes" com as 3 últimas, com ligação para a lista completa.
- Frases novas para os preços das casas (diz a taxa, a do trimestre anterior e se o ritmo abrandou
  ou acelerou) e para a frase genérica ("Subiu face ao mês anterior, quando era X").
- Quebra de série sem avaliação: o cartão mostra só "quebra de série" e a frase diz que a fonte
  mudou o método entre os dois períodos. `estadoDe` passou para `lib/variacao.ts`, partilhado.
- Ficou como estava, por decisão do autor: melhorou/piorou nos preços das casas, carga fiscal e
  despesa pública (menos é melhor) e a avaliação dos anos de vida saudável apesar da quebra.

Novas fontes (todas com recolha automática)
- OCDE (adaptador `ocde`, SDMX em CSV): preço das casas face ao rendimento (índice 2015 = 100),
  24 países da UE.
  Lida com `adapters/sdmx.py`: E e F (estimativa, previsão) não entram; P provisório; B quebra.
- BIS (peso das prestações no rendimento das famílias): chegou a ser preparado, mas o autor
  decidiu retirá-lo. É uma média de todas as famílias, com e sem dívidas (5,9 % em 2026), e
  dava uma ideia errada do esforço de quem tem crédito.
- Eurostat `nrg_cb_pem`: origem da eletricidade (hídrica, eólica, solar, biomassa, gás, petróleo,
  carvão) em % da produção, como comparação na página da eletricidade renovável.
- Comissão Europeia, Weekly Oil Bulletin (adaptador `petroleo`): gasolina 95 e gasóleo, com e sem
  impostos, 27 países, média da UE e da Zona Euro, desde 2005. O adaptador lê a página do boletim,
  segue a ligação do ficheiro "Prices History" (o endereço muda) e lê o Excel com a biblioteca
  padrão. Euros por 1000 litros passam a euros por litro (`escala: 0.001`). Nova frequência
  `semanal` no pipeline e no site (o período é a segunda-feira a que os preços se referem).
- Portal da Transparência do SNS (adaptador `sns`): utentes sem médico de família. O conjunto
  antigo (até jun. 2026) foi descontinuado; o novo (desde jul. 2026) usa as regras novas de
  elegibilidade: quebra de série em 2026-07. O portal não publica total nacional: o total de
  Portugal continental é a soma das unidades (decisão do autor, explicada na página e em /fontes).
  Cada ULS (39, desde jan. 2024) tem a sua série, numa secção "Por ULS" com lista por região,
  gráfico da ULS escolhida e tabela de todas as ULS no último mês.
- Mais indicadores (Eurostat): médicos e enfermeiros em exercício por 100 mil habitantes (Portugal
  só desde 2021; Espanha só tem estimativas e fica de fora), camas nos hospitais e posição de
  investimento internacional (% do PIB, com o limiar de -35 % da Comissão Europeia).
- Sugestões de um amigo do autor e mais alguns indicadores (todos com recolha automática):
  salário real (OCDE, salário médio anual a preços constantes, com a linha sem descontar a
  inflação ligada por omissão e uma vista em poder de compra para comparar 21 países da UE);
  peso da indústria na economia; saldo comercial de bens (Eurostat tet00002, desde 2014, com
  exportações e importações); pessoas em casa própria; empresas em atividade (Eurostat bd_size,
  só desde 2021); idade mediana; diferença salarial entre homens e mulheres; trabalhadores em
  risco de pobreza; trabalho a partir de casa (sem a Croácia: valores impossíveis na fonte).
- Segunda lista do amigo do autor (13 indicadores): alunos por professor (vistas 3.º ciclo e
  secundário), emprego dos recém-diplomados (vistas secundário e superior, meta europeia de 82 %),
  consumo final de energia por setor, polícias por 100 mil habitantes, salário mediano por hora
  (inquérito de 4 em 4 anos), horas de trabalho por semana (vistas tempo completo e parcial),
  pessoas por agregado, emprego e valor acrescentado por dimensão das empresas (só desde 2021),
  automóveis por mil habitantes, mercadorias por comboio (com repartição estrada/ferrovia),
  repartição da receita fiscal por tipo (na página da carga fiscal), saúde boa ou muito boa,
  concentração bancária (BCE, CR5) e especialistas em TIC.
- Terceira lista do amigo (26 indicadores): saldo natural (vista por mil habitantes), densidade
  populacional, população com 65 ou mais anos (com repartição 0-19, 20-64 e 65+, as faixas que o
  Eurostat publica), taxa de investimento das empresas, despesa pública por aluno (PPC, 4 níveis),
  professores com 50 ou mais anos, pressão sobre a água (WEI+), produtividade energética, águas
  balneares excelentes (costeiras e interiores), dívida pública detida pelo estrangeiro (% do PIB,
  com a parte dos residentes; só Portugal, a fonte não tem a divisão para os outros países), prazo
  médio da dívida, garantias do Estado, crédito à habitação a taxa variável (BCE), principais causas
  de morte, doença prolongada, vacinação contra a gripe, serviços públicos pela internet, empresas
  na nuvem, diplomados em ciências e engenharia, rede ferroviária, autoestradas, nível de preços
  (UE = 100), salário anual a tempo inteiro, satisfação com a vida, juízes e roubos.
  Não incluídos: empresas exportadoras e de elevado crescimento (séries descontinuadas ou só em
  números absolutos difíceis de ler), alunos em vias profissionais e idade do parque automóvel
  (só números absolutos), pagamentos com cartão e critérios de crédito (sem série simples), taxa
  de resolução dos processos (só no painel europeu da justiça, em PDF).
- Quarta lista do amigo (11 indicadores): furtos em casas, furto de veículos ou de peças,
  agressões graves, violência sexual (vistas violação e agressão sexual), crime ou vandalismo na
  zona de residência (inquérito de 3 em 3 anos desde 2020), casas com internet, empresas com
  incidentes de segurança informática (de 2 em 2 anos), novos doutorados, orçamento público para
  investigação por habitante, banca pela internet e carros por tipo de combustível.
  Não incluídos (sem série oficial com acesso automático): criminalidade violenta e grave (RASI,
  em PDF), burlas informáticas e tráfico (DGPJ), passageiros de autocarro, pontualidade dos
  comboios, passageiros nos portos e carga aérea, cobertura 5G (DESI), prazo dos novos créditos,
  crédito automóvel, TAEG, caixas automáticos, cirurgias fora do tempo máximo (ERS), consultas,
  duração dos internamentos (série do Eurostat terminou em 2021), obesidade e fumadores (inquérito
  de 5 em 5 anos).
- Saúde, Portal da Transparência do SNS (10 indicadores novos; o autor aceitou, para estes dados,
  a mesma exceção dos utentes sem médico de família: o total do país é a soma das unidades,
  assinalada em cada página e em /fontes): atendimentos nas urgências (com vistas por tipo de
  urgência e secção "Por hospital"), pessoas à espera de cirurgia ("Por hospital", desde 2015),
  consultas nos centros de saúde (presenciais, não presenciais e ao domicílio, "Por ULS"),
  consultas, cirurgias e partos nos hospitais, trabalhadores do SNS (médicos, internos e
  enfermeiros), linha SNS 24 (chamadas, taxa de atendimento e tempo de espera; valores
  nacionais publicados, sem soma), dívida vencida do SNS a fornecedores (com pagamentos em atraso e
  dívida total) e despesa do SNS com medicamentos nas farmácias (com a parte paga pelos utentes).
  Os dados dos hospitais (urgências, consultas, cirurgias, partos) são publicados acumulados desde
  janeiro: usa-se só dezembro, que é o total do ano, e por isso estes indicadores são anuais (o ano
  em curso aparece quando sair dezembro). O adaptador `sns` ganhou: campo da data (`data`), vários
  campos num só pedido (dimensão `medida`), conjuntos em formato longo (`chave`), `anual` e nomes
  curtos das unidades ("Unidade Local de Saúde de Braga, EPE" → "Braga"; IPO e Hospital de Cascais
  à parte). A secção "Por ULS" passou a servir também para hospitais (grupo com título "Hospital").
  A linha SNS 24 tem publicação irregular (último mês: junho de 2026): pode aparecer como atrasada.
  Não incluídos: percentagens que o portal só dá por hospital (primeiras consultas e cirurgias
  dentro do tempo máximo, cesarianas em % dos partos, triagem de Manchester), porque o valor do
  país exigiria um rácio calculado por nós; transplantes e ocorrências do INEM (só por órgão ou por
  tipo, sem total).
- Botão "Partilhar" em cada gráfico (sugestão do amigo do autor): "Copiar ligação" abre a mesma
  vista (vista, frequência, período e comparações: `?anos=10&com=es`, ou `?de=2019-03&ate=2023-06`
  para um período arrastado; as ligações antigas só com anos continuam a funcionar) e "Guardar
  imagem" cria um PNG de 1200 x 675 (16:9, a dobrar para ecrãs nítidos) desenhado de raiz num canvas
  a partir dos dados do gráfico (`web/lib/imagemGrafico.ts`): título, lugar, unidade e período,
  legenda, linhas, fonte, as notas do gráfico (agregação, soma do SNS, provisórios, quebras) e a
  assinatura do Lusómetro com o endereço do site. A imagem é sempre clara, mesmo no modo escuro. Em
  telemóveis aparece também "Enviar imagem" (partilha do sistema: WhatsApp, LinkedIn...), com a
  ligação no texto. O botão de período escolhido mantém-se ao mudar de vista ou de frequência.
- Lista de indicadores económicos do amigo do autor (8 páginas novas ou vistas, todas automáticas):
  crescimento real do PIB por habitante (vista na página do PIB per capita, Eurostat nama_10_pc),
  rendimento disponível real das famílias (ajustado, por habitante: variação anual e índice 2010 = 100,
  a base publicada pelo Eurostat; a base 2015 = 100 sugerida seria uma conta nossa), investimento em %
  do PIB, investimento direto estrangeiro em % do PIB (Eurostat tipsbp90, valores anuais como saem;
  a média móvel de 3 anos sugerida seria uma conta nossa; sem média da UE, que o Eurostat não publica),
  peso das remunerações no PIB (com salários e contribuições dos empregadores), quota nas exportações
  mundiais (variação em 5 anos com o limiar de -6 % da Comissão Europeia; vistas bens, serviços e % do
  total mundial), preços na produção industrial (mercado nacional, com vistas energia e bens de
  consumo; a vista sem energia ficou de fora porque o Eurostat a imputa para Portugal) e receitas do
  turismo (Banco de Portugal, série 12511581, mensal, corrigida de sazonalidade).
- Contributos para o crescimento do PIB: chegou a ser feito (barras por trimestre na página do PIB) e foi retirado a pedido do autor.
- A posição de investimento internacional, também sugerida, já existia (Posição face ao exterior).
- Fim do tema "Portugal na Europa" (decisão do autor): PIB per capita, nível de preços e consumo
  individual por habitante passaram para Economia; rendimento líquido mediano e custo do trabalho
  para Emprego e rendimentos; preço da eletricidade e do gás para Energia e ambiente (ao lado dos
  combustíveis); satisfação com a vida para População. O salário mínimo na Europa e o salário médio
  anual na Europa deixaram de ter página: são a vista «Na Europa» do salário mínimo nacional e do
  salário médio (vista principal «Em Portugal»). A página /europa passou a contar também as
  comparações europeias que estão numa vista (campo `vista` em `indicadoresEuropeus`, com a nota de
  série harmonizada quando a página é de fonte nacional); com isso entrou também o salário real em
  poder de compra. Redirecionamentos permanentes em `web/next.config.ts`: /temas/europa → /europa,
  /indicadores/salario-minimo-na-europa → /indicadores/salario-minimo?vista=1 e
  /indicadores/salario-anual-na-europa → /indicadores/salario-medio?vista=1. O tema `europa`
  continua válido no pipeline para as séries só de comparação (europa.*), que não têm página.
- Novo campo `intervalo` no catálogo: séries publicadas de N em N períodos (o salário mediano,
  de 4 em 4 anos). O próximo valor espera-se N períodos depois e os anos pelo meio não são lacunas.
- Não incluídos, por exigirem contas nossas ou por falta de série oficial: floresta em % do
  território, ocupação das prisões em %, peso das PME em %, saldo primário, publicações por milhão
  de habitantes, balcões por 100 mil habitantes e residentes nascidos no estrangeiro em % (o
  conjunto do Eurostat que parecia servir dá a repartição por idades, não o peso na população).
  A lotação das prisões já existia como comparação na página dos reclusos.
- O salário real "trimestral" do INE (ex.: +4,9 % nominal, +1,5 % real) só aparece no texto dos
  destaques, não na base de dados: por isso a fonte é a OCDE, anual.
- Nova secção "Repartição" nas páginas: grupos com título "Por cada 100 ..." (percentagens do
  total publicadas pela fonte) saem do gráfico principal e aparecem numa tabela com Portugal, a
  União Europeia e Espanha, e num gráfico da evolução de cada parte em Portugal. Usada na despesa
  pública por função (COFOG), no valor acrescentado por setor e na ocupação da casa.
- Não incluídas: previsões da AMECO (são previsões).
- O preço da gasolina e do gasóleo são as páginas mais pesadas (cerca de 440 KB comprimidas,
  muitos valores semanais de 29 séries); se for preciso, encurtar o histórico das comparações.

## 16.ª ronda (17 nov.): estatísticas de visitas

- Vercel Web Analytics ligado no projeto (plano Hobby: 50 000 eventos por mês, grátis; se passar,
  a recolha pára até ao ciclo seguinte, sem custos) e `@vercel/analytics` 2.0.1 com `<Analytics />`
  em `app/layout.tsx`. Sem cookies; o script e os envios ficam no próprio domínio (a CSP não mudou).
- Política de privacidade (novo ponto 4, "Estatísticas de visitas") e termos de utilização
  atualizados: o site deixou de dizer que não recolhe dados de quem o visita.
- O projeto passou para uma pasta local do autor.

## 15.ª ronda (20 out.): falhas da recolha automática

Entre 14 e 19 out. todas as execuções acabaram "falhadas" (os dados das outras séries foram
gravados na mesma). Causas, vistas nos registos e numa recolha completa a 20 out.:

- **França, resíduos urbanos e reciclagem (Eurostat, atualização de 15 out.)**: 2016 a 2023
  passaram a vir marcados como estimativas e 2024 como valor oficial (com quebra de série). As
  estimativas não entram, e a validação lia os anos em falta como uma resposta incompleta.
  Agora os períodos que a fonte só publica como estimativa não contam como em falta
  (`periodos_estimados()` + `validar(..., estimados)`). 2024 passa a aparecer; 2016 a 2023 não.
- **INE, avarias passageiras**: respostas com HTTP 200 mas vazias ou com o erro
  "jdbc/conexaoBDDDS" (base de dados do INE). Eram lidas como "código errado". Agora o adaptador
  pede de novo (pausas de 3 e 10 s) e, se persistir, conta como fonte indisponível.
- **Croácia, PIB per capita e produtividade em PPC (Eurostat, 19 out.)**: o Eurostat deixou de
  publicar os índices UE27 = 100 da Croácia (os valores em PPC continuam). Fica no catálogo, com
  o último valor publicado; se não voltar, sai destas duas comparações.
- **Alertas**: cada série falhada guarda `datas.falha_desde` (só aparece no ficheiro enquanto a
  falha dura) e volta a ser tentada na execução seguinte. O pipeline só termina com código 1 (e
  o GitHub só envia o email) quando uma série falha há `DIAS_ATE_ALERTA` = 3 dias ou mais.
- GitHub Actions: tempo máximo da recolha de 45 para 90 min (a verificação semanal de 14 out.
  demorou 39 min, quase todo à espera do INE).

## 14.ª ronda (12 e 13 out.): publicação automática e juros na Zona Euro

- A recolha automática fazia o commit dos dados, mas a Vercel não publicava: a opção "Skip
  deployments when there are no changes to the root directory" estava ligada e os commits de
  dados só mexem em `data/`. Desligada (Vercel > Settings > Build and Deployment > Root Directory).
- Horário da recolha passou para os minutos 17 (07:17, 12:17 e 18:17 em Lisboa no verão): o
  GitHub atrasa ou salta execuções agendadas nas horas de maior carga.
- Juro das obrigações a 10 anos: comparação alargada a toda a Zona Euro (BCE, série IRS), com a
  média da Zona Euro. Fora do euro os juros estão noutras moedas e não se comparam diretamente.
  A Eslovénia fica de fora: desde jan. 2025 o BCE só publica estimativas para ela.
- Catálogo: `variantes.sufixos` permite usar no id o código do site quando a fonte usa outro
  (BCE: GR → el, U2 → ea). Site: comparações só da Zona Euro dizem "Na Zona Euro", usam a média
  da Zona Euro como referência e não entram no bloco "Portugal entre os 27".

## 13.ª ronda (9 out., noite): verificação de segurança e preparação do lançamento

- Pipeline: uma fonte com erro inesperado já não interrompe a execução (fica registada como falha
  e as outras continuam); redirecionamentos só em https e para as fontes oficiais (máx. 3);
  respostas limitadas a 64 MB; cubos JSON-stat limitados a 5 milhões de células; domínio e
  dataset do BPstat validados antes de entrarem no URL; datas de publicação só aceites em ISO
  8601; ids e slugs do catálogo só com caracteres simples; limites de validação nas 6 séries
  NUTS das empresas. Mais 4 testes (rede).
- GitHub Actions: recolha dividida em dois trabalhos ("recolher" só com leitura; "gravar" sem
  instalar nada e só com ficheiros JSON verificados); dependências com hash
  (`requirements.lock`, `requirements-dev.lock`, sem versões publicadas há menos de duas semanas);
  ações fixas por SHA (checkout 6.1.0, setup-python 6.3.0, upload-artifact 6.0.0,
  download-artifact 7.0.0, setup-node 6.5.0); testes só com permissão de leitura; autor dos
  commits de dados via `GIT_AUTHOR_*`, com o bot como "committer".
- Site: página de erro (`app/error.tsx`); termos de utilização (`/termos`); contacto no rodapé;
  imagem de partilha (1200×630), `apple-icon.png` e `favicon.ico`; canonical na página inicial;
  título próprio e `noindex` na página 404; cabeçalhos COOP e CORP (a imagem de partilha e os
  ícones ficam acessíveis a outros sites); Permissions-Policy alargada.
- Telemóvel: verificadas todas as páginas a 320 e 375 px. Corrigido: o gráfico gerado no servidor
  a 720 px alargava a página antes de o JavaScript medir o ecrã (agora encolhe com `viewBox`); a
  ficha técnica e os títulos longos ("envelhecimento") transbordavam a 320 px; o painel de países
  e a lista "Ordenar" saíam do ecrã.
- `.gitignore`: `.env*`, `.vercel/`, `*.pem`, `*.key`.

## 12.ª ronda (9 out., tarde): PIB real e nominal, sentido dos indicadores, frequências e textos

- **PIB**: "PIB" passou a "PIB nominal" (slug `pib-nominal`), com a vista "Variação face a um ano
  antes" (crescimento nominal, INE 0013429); página nova "PIB real" (`pib-real`, Eurostat,
  volume a preços de 2020, trimestral e anual). Os textos de todos os indicadores ligados ao PIB
  dizem se são reais ou nominais.
- **Sentido (melhorou/piorou)**: carga fiscal, despesa pública, óbitos e violência doméstica
  passaram a ter sentido (subir = piorar); PIB nominal, compras pela internet, passageiros nos
  aeroportos e mercadorias nos portos, subir = melhorar. Depósitos, casas vendidas e lucro dos
  bancos passaram a neutros. Anos de vida saudável: diz "melhorou/piorou" mesmo com a quebra de
  série de 2024 (campo `avaliar_apesar_da_quebra`, decisão do autor), com a mudança de método
  assinalada no ladrilho e no gráfico.
- **Frequências** (campo `frequencias` no catálogo; `lib/periodos.ts`, `naFrequencia`): numa
  frequência mais baixa mostra-se a série oficial dessa frequência (inflação e IPC por
  componentes: taxa média dos últimos 12 meses em dezembro; PIB e componentes: taxas anuais do
  Eurostat, também para os 27; desemprego, subutilização, desemprego de longa duração, taxa de
  atividade e salário médio: séries trimestrais e anuais do INE; desemprego jovem, taxa de
  emprego e contratos a prazo: Eurostat; preço das casas: taxa média anual do INE; Euribor:
  médias trimestrais e anuais do BCE; avaliação bancária: valor anual do INE; clima económico:
  média dos valores mensais sem média móvel). Taxas de juro de novas operações, juro implícito e
  prestação da casa ficam só mensais; a rendibilidade das empresas só trimestral. Ex.: em 2021 o
  crescimento oficial do PIB foi 5,6 %, e a média das taxas trimestrais daria 5,95 %.
- **Textos**: revisão de todas as páginas (65 com correções: clareza, real/nominal, perguntas
  que não batiam certo com o número, dados que contradiziam o texto). Seta das taxas de variação:
  "face à taxa do mês anterior". Comparação com o período certo quando a fonte salta anos
  ("face a 2023"). Frases do PIB e da inflação corrigidas para valores negativos. Quebras
  documentadas pela fonte e não assinaladas nos dados entram no catálogo (`quebras`).
- **Gráficos**: o eixo não desce abaixo de zero em séries que nunca são negativas; os rótulos
  das linhas já não ficam cortados.

## 11.ª ronda (9 out.): mapas

- **Página inicial**: o mapa de pontos saiu; voltou o mapa anterior, agora sem as divisões dos
  distritos: o continente numa só forma, os Açores e a Madeira, a cheio, num azul que escurece de
  norte para sul (`MapaPortugal.tsx`, desenho em `lib/mapaPortugal.ts`, gerado da CAOP 2025).
  Entra de norte para sul (uma cortina de orla esbatida) e no fim passa uma onda pela costa.
- **Página Europa**: mapa da Europa ao lado do título (`MapaEuropa.tsx`, `DicaMapa.tsx`, desenho
  em `lib/mapaEuropa.ts`, fronteiras da Natural Earth, em domínio público, simplificadas, em
  projeção azimutal de áreas iguais centrada em 10° E, 52° N). Portugal a azul (no modo escuro,
  azul claro com um halo), os outros Estados-membros a cinzento-azulado, os restantes países
  mais claros, com legenda. Entra a partir de Portugal, país a país por distância a Lisboa; ao
  passar o rato sobre um Estado-membro aparece o nome. Chipre aparece como uma só ilha.
- Na metodologia, as licenças citam a Natural Earth.

## 10.ª ronda (9 out., madrugada): abertura, Zona Euro e leitura por frequência

- **Página inicial**: título "Portugal, número a número" e, ao lado, o mapa de Portugal e ilhas
  em pontos, sem texto (`MapaPortugal.tsx`, `LenteMapa.tsx`, `lib/mapaPontos.ts`).
- **"Portugal entre os 27" saiu da página inicial** e passou para a página de cada tema, com os
  indicadores do tema que têm dados de pelo menos 20 Estados-membros (os pontos aparecem quando a
  secção entra no ecrã).
- **"Área do euro" passou a "Zona Euro"** em todo o site (catálogo, metadados das séries, textos).
- **Europa**: a unidade aparece uma vez, por cima da coluna dos valores; as barras só têm o número.
- **"Como interpretar" acompanha a frequência do gráfico** (`ComoInterpretar.tsx`): ao passar
  para trimestral, semestral ou anual, diz o que é cada valor (média, total ou valor no fim do
  período) e usa `como_ler_agregado` (campo novo no catálogo) quando o texto nativo fala do mês
  ou do trimestre. 31 textos revistos para não dependerem da frequência.

## 9.ª ronda (9 out., madrugada): só valores publicados pelas fontes

Decisão do autor: nenhum indicador calculado por nós, e o site fica só com Portugal e a Europa.
- **Saíram os distritos todos**: página `/distritos`, perfis por distrito, separador "Por
  distrito", mapa, filtro e marcas "Distritos", geometria CAOP dos distritos, soma de municípios
  no adaptador do INE (e os testes respetivos).
- **Saíram as 43 páginas calculadas**: as 40 "por habitante" criadas para os distritos, o
  salário real, o saldo natural e o diferencial face à Alemanha (e o índice do IPC que só servia o
  salário real). O adaptador `derivada` ficou só com `encadear` (juntar versões da mesma série).
- **Saíram os 12 indicadores do Portal da Transparência do SNS** (urgências, consultas,
  cirurgias, tempos de espera, médicos e enfermeiros do SNS, utentes sem médico de família,
  dívidas, cesarianas): o portal publica por instituição e o total era somado por nós. O
  adaptador `sns` foi retirado. Saúde fica com 6 indicadores do Eurostat.
- **Salário mínimo a partir de 2002**: os valores anteriores eram conversões nossas de escudos.
- **Página inicial**: o mapa deu lugar a "Portugal entre os 27" (`web/components/PortugalEntre27.tsx`):
  PIB per capita, desemprego, inflação, dívida pública, preço das casas e eletricidade
  renovável, um eixo por indicador com os 27 países (valores do Eurostat tal como publicados; a
  posição é só a ordem). O "salário real" dos indicadores principais passou a "salário médio".
- **Metodologia**: o capítulo "Cálculos próprios" passou a "Tratamento dos dados" (o que o site
  faz: juntar versões, mostrar a variação, mudar a frequência no gráfico a pedido).
- Continua a ser feito pelo site, à vista: a variação face ao período de comparação e, quando o
  leitor muda a frequência do gráfico, a média, o total ou o valor no fim do período.

## 8.ª ronda (9 out.): mais 20 indicadores por distrito (retirados na 9.ª ronda)

- **Novos, por tema** (somas de municípios do INE, 20 de 20 distritos no último período; cada
  um com página nacional calculada da mesma forma):
  - Economia: receitas do alojamento turístico por habitante; carros novos por mil habitantes.
  - Emprego e rendimentos: pensionistas da Segurança Social; rendimento declarado depois do IRS,
    por habitante (no país coincide com o valor do INE, 10 794 € em 2024).
  - Finanças públicas (antes sem nenhum): IRS liquidado por habitante; taxa média de IRS (11,7 %
    em 2024, igual ao INE); despesa das câmaras municipais em cultura.
  - Habitação: peso da reabilitação nos edifícios licenciados; área habitável média das casas
    novas licenciadas.
  - Saúde: hospitais. Educação: estudantes do ensino superior; alunos no ensino privado.
  - Empresas: saldo de sociedades (novas menos dissoluções). Banca: levantamentos Multibanco;
    balcões de bancos. Energia e ambiente: consumo doméstico de eletricidade; recolha seletiva
    (25 % em 2024, igual ao INE). Transportes: feridos graves. Digital: televisão por
    subscrição. Justiça e segurança: bombeiros.
- **Página dos distritos**: ao escolher um indicador, a vista desce até ao mapa se ele estiver
  fora do ecrã (com 54 indicadores a escolha ficou alta). A legenda do mapa diz "mais clara" no
  modo escuro, onde a escala de cor se inverte.
- **Rejeitados nesta pesquisa**: comércio a retalho e capacidade de alojamento (municípios
  confidenciais, 8 e 15 de 20 distritos); investimento das empresas e exportações (sem
  municípios); receitas e despesas das câmaras (Penedono confidencial em 2021 a 2023, sem total
  do país); parque habitacional (o INE parou em 2022); poder de compra per capita (no país vale
  sempre 100, não faz sentido como página nacional). O consumo doméstico de eletricidade começa
  em 2011: a versão NUTS 2002 não coincide com a de 2013 nos anos comuns.
- **`npm run dev` sem dados antigos**: o servidor de desenvolvimento guardava os dados lidos até
  ser reiniciado (era por isso que o PC mostrava a lista antiga de distritos). Agora, quando o
  `data/estado.json` muda, esquece as leituras e basta recarregar a página (`web/lib/dados.ts`).
- Gerador das entradas do catálogo: `/tmp/dist3/gerar3.py` (não fica no
  repositório).

## 7.ª ronda (8 out., noite): nome, listas pendentes e mais distritos

- **Nome**: Lusómetro, com o subtítulo "Um país em dados" (mesma letra, tamanho e cor do nome,
  sem negrito). Símbolo: o contorno de Portugal com as ilhas (`web/components/Marca.tsx`).
- **Listas pendentes** iguais ao menu Temas (`web/components/ListaPendente.tsx`): ordenar a
  lista de indicadores, escolher o indicador na Europa (telemóvel) e os outros países da UE.
- **Mapa da página inicial**: classes fixas de 0 a 3 000 milhares de pessoas, sem os nomes
  dos arquipélagos.
- **Faixa europeia**: caixa com o país, o valor e o lugar ao passar o rato, o dedo ou as setas.
- **20 indicadores novos com valores por distrito** (somas de municípios do INE): VAB e volume
  de negócios por pessoa ao serviço, compras com cartão, empresas e novas sociedades,
  rendimento declarado por agregado, subsídios de desemprego, RSI, trabalhadores por conta de
  outrem, médicos, enfermeiros, farmácias, alunos por professor, Multibanco, banda larga fixa,
  acidentes com vítimas, gás natural, despesa ambiental dos municípios e crimes contra as
  pessoas e contra o património. Cada um tem página nacional calculada da mesma forma.
  Pesquisa das fontes em `/tmp` (não fica no repositório): habitação e finanças públicas sem
  candidato que cumpra as regras (vendas com "-" que escondem contagens; despesa municipal sem
  total do país em 2021 a 2023 por causa de Penedono).
- **Sem CSV para descarregar**: nenhuma licença o exige; retirada a rota e as ligações.

## 6.ª ronda (8 out.): distritos, novos temas, redesenho e textos profissionais

- **Distritos em vez de NUTS II.** Página `/distritos` (mapa CAOP 2025, ordenação, escolha do
  indicador), uma página por distrito com a posição entre os 20, e um painel "Por distrito" na
  página de cada indicador que o tenha. Indicadores: população, envelhecimento, dependência de
  idosos, natalidade, mortalidade, saldo natural, casas licenciadas e construídas, dormidas,
  crimes, mortes na estrada, área ardida, consumo de eletricidade e resíduos urbanos.
- **Perderam o detalhe regional** (o INE não os publica por distrito nem por município):
  desemprego, emprego, taxa de atividade, PIB per capita, preço por m², rendas, avaliação bancária,
  transações, retenção no básico e conclusão no secundário.
- **Quatro temas novos:** energia e ambiente, transportes, ciência e digital, justiça e
  segurança (31 indicadores).
- **Redesenho:** identidade "Portugal em dados oficiais" no cabeçalho (silhueta do continente),
  pictograma por tema, mapa animado na abertura, menu de temas com resumos, procura de
  indicadores, temas e distritos, índice fixo em cada indicador, anterior e seguinte,
  "Todos os indicadores" com filtros e ordenação, indicador ao acaso, calçada no rodapé.
- **"O que vai sair nas próximas semanas" saiu** da página inicial: em vez disso, "Atualizações
  recentes" (datas que as fontes indicam). Nos indicadores, a próxima data aparece como
  "indicativa, segundo o calendário habitual da fonte".
- **Textos:** metodologia e política de privacidade reescritas em tom institucional; revisão
  independente de todos os textos dos indicadores (erros corrigidos no PIB, IHPC, dormidas,
  rácio de transformação, homicídios, mapa judiciário, poupança, PPC, entre outros); frases
  repetidas eliminadas; "zona euro" passou a "área do euro".
- **Juízos:** receita, despesa, carga fiscal, prestações sociais, despesa com pessoal, óbitos,
  emigrantes e novos empréstimos às empresas passaram a neutros (subir ou descer não é, por
  si, bom ou mau).
- **Dados:** o Eurostat "i" (valor imputado) e os códigos "|C" e "|N" passam a ser tratados
  como estimativas (não entram). Somas por distrito mais completas (ver README, "Distritos").
- **Segurança:** Content-Security-Policy e outros cabeçalhos em `web/next.config.ts`.

## O que mudou no redesenho (7 out.)

- Gráficos interativos: período à escolha (botões e faixa arrastável), frequência à escolha
  (mensal/trimestral/semestral/anual, só com períodos completos), comparações com países,
  média da UE (ligada por omissão), zona euro e regiões; acontecimentos marcantes; nota
  automática "O que mostra este período"; estado guardado no endereço para partilhar.
- Cada indicador explica "O que é" e "Como ler o número" (ex.: preço das casas: a percentagem
  é a variação face ao mesmo trimestre do ano anterior, com um exemplo em euros). Alguns
  indicadores têm também outra forma de ver (ex.: índice do preço das casas, 2025 = 100).
- "Como citar" passou a "Fonte" (entidade, indicador, link).
- Unidades legíveis: população em milhões, dívida em mil milhões de euros, etc.
- Novas páginas: /regioes (mapa NUTS II) e /europa (ranking); pirâmide etária animada.
- Aviso do `npm run dev` sobre "multiple lockfiles" resolvido (`turbopack.root` em
  `web/next.config.ts`). O `package-lock.json` da raiz do projeto pode ser apagado.
- Os testes automáticos (GitHub Actions) passaram a verificar também o site.

## 2.ª ronda (7 out.)

- Página inicial nova (3.ª versão): a pergunta ao lado do mapa de Portugal por região
  (desemprego, preço das casas, rendas, riqueza por pessoa, população), e os seis números
  do momento numa grelha. Nas cores do resto do site.
- Menu Temas fecha ao mudar de página; só modo claro e escuro, com transição em círculo.
- "Melhorou/piorou" acrescentado onde é claro: carga fiscal (sobe = piorou), saldo natural,
  envelhecimento, nascimentos, Euribor e juro do crédito à habitação (sobem = piorou), juro
  dos depósitos, salário mínimo, casas construídas e licenciadas. (Na 4.ª ronda, preços das
  casas e rendas passaram a "sobe = piorou".)
- Sem travessões longos nos textos do site (incluindo os nomes "X (Zona euro)").
- O número do topo acompanha a frequência e a vista escolhidas no gráfico.

## 3.ª ronda (7 out., tarde)

- Página inicial: o mapa saiu. A abertura é agora um painel com todos os indicadores por tema
  (ladrilhos com a cor de melhorou, piorou, igual ou neutro) e contagens que filtram o painel.
- Comparações com os 27 países da UE (antes eram 6 escolhidos à mão): botões fixos para a UE,
  a zona euro e Espanha; os outros escolhem-se numa lista (até 4 de cada vez, cada um com a sua cor).
  O ranking em /europa passou a ter todos os países (os que ainda não publicaram são indicados).
- 27 indicadores novos: inflação subjacente, preços da energia, preços dos alimentos, vendas no
  comércio a retalho, exportações de bens (mensal), desemprego jovem, subutilização do trabalho,
  risco de pobreza, desigualdade (Gini), poupança das famílias, investimento público, pensões e
  prestações sociais, despesa com pessoal do Estado, esperança de vida, filhos por mulher,
  emigrantes, imigrantes, prestação média da casa, juro médio do crédito à habitação, juro e
  montante dos novos empréstimos às empresas, juro do crédito ao consumo, rendibilidade dos
  bancos, crédito face aos depósitos, salário mínimo na Europa, preço da eletricidade, nível de
  vida material (consumo por pessoa, UE = 100). Total: 84 indicadores.
- Cada indicador diz no topo se está em dia, quando foi verificado e quando sai o próximo valor;
  /fontes explica como funciona a verificação. Script `atualizar-dados.bat` para o PC.
- Ficou de fora o indicador coincidente do Banco de Portugal: é um modelo de previsão da
  atividade, não um valor medido (regra "sem estimativas").
- Saúde e educação: feitos na 5.ª ronda.

## 4.ª ronda (7 out., noite)

- Juízos claros em mais 17 indicadores. Sobe = melhorou: PIB, população, transações de casas,
  depósitos, poupança das famílias, lucro dos bancos, novos empréstimos às empresas. Sobe =
  piorou: receita e despesa pública, prestações sociais, despesa com pessoal, preço das casas,
  preço por m², avaliação bancária, rendas, emigrantes. Inflação subjacente: o bom é perto de 2 %.
  Ficam neutros só 7: importações, saldo migratório, imigrantes, crédito à habitação, crédito,
  crédito ao consumo, crédito face aos depósitos (subir ou descer depende do contexto).
- Fontes revistas para ter mais dados:
  - Óbitos e nascimentos passaram de anuais (Eurostat) a **mensais do INE**, desde 1995/1996
    até ao último mês publicado. O INE publica-os em três versões (NUTS 2002, 2013 e 2024) e uma
    série mensal recente; o pipeline junta-as (`metodo: encadear`) só se coincidirem nos meses
    em comum. Conferido: as somas anuais dão os totais oficiais (2025: 87 764 nascimentos,
    121 817 óbitos).
  - Saldo natural: agora mensal, calculado por nós (nascimentos − óbitos, `metodo: diferenca`).
  - População empregada e população ativa: passaram de trimestrais a **mensais com ajuste
    sazonal** do INE (0007977 e 0010064, dos 16 aos 74 anos, desde 1998). As regiões continuam
    a vir do inquérito trimestral (`regioes.emprego`).
  - Novo parâmetro do adaptador INE `mes_na_dimensao` (indicadores anuais com o mês numa
    dimensão) e novo método derivado `diferenca`.
- SICO (DGS, óbitos diários): não usado. Os valores são todos provisórios, não há API nem
  ficheiros para descarregar; o INE publica os óbitos mensais como estatística oficial.
- Ficaram como estavam, depois de procurar alternativas: taxa de atividade (trimestral; a
  mensal tem outra base de idades que não bate com as regiões), finanças públicas anuais
  (Eurostat, para comparar com a UE), depósitos e crédito (trimestrais do BPstat desde 2008).
- Eixos dos gráficos com a mesma escala em todos os rótulos (não mistura "−5000" com "−10 mil").

## 5.ª ronda (7 out., noite): saúde, educação e mais indicadores

- **Saúde (18 indicadores).** Do Portal da Transparência do SNS (mensais, só continente):
  utentes sem médico de família, consultas nos centros de saúde e nos hospitais, idas às
  urgências, cirurgias, lista de espera para cirurgia e % dentro do prazo, primeiras consultas a
  tempo, cesarianas, médicos e enfermeiros no SNS, dívidas em atraso. Do INE e do Eurostat
  (anuais, com os 27 países): anos de vida saudável, mortalidade infantil, cuidados médicos por
  satisfazer, mortes evitáveis, despesa em saúde, saúde paga do próprio bolso.
- **Educação (11).** Eurostat com metas da UE para 2030: abandono escolar precoce, jovens com
  curso superior, adultos com o secundário, jovens que não estudam nem trabalham, pré-escolar,
  adultos a aprender, despesa pública em educação. DGEEC (via INE, por ano letivo e por região):
  chumbos e desistências no básico, sucesso no secundário, alunos no ensino superior, diplomados.
- **Outros temas (16).** Contas com o exterior, taxa de emprego, contratos a prazo, privação
  material severa, diferença face aos juros alemães, idosos por pessoa em idade ativa, idade da
  mãe ao primeiro filho, casa que pesa demasiado, casas sobrelotadas, custo de construir casa,
  dívidas das famílias, preço do gás, rendimento típico, custo de uma hora de trabalho,
  produção na construção, confiança na indústria.
- **Quebras de série** assinaladas no gráfico e sem juízo por cima delas (ver README).
- **Utentes sem médico de família:** a ACSS mudou a contagem em julho de 2026 (deixou de contar os
  utentes sem contacto há mais de 5 anos e os não residentes). Juntámos as duas séries com uma
  quebra assinalada; não há meses em comum para confirmar a ligação.
- **Nível de vida material** passou para `prc_ppp_ind_1`: o Eurostat deixou de atualizar o
  `prc_ppp_ind` em 2025 (o indicador estava parado em 2023).
- Ranking europeu arrumado por tema (eram 45 botões seguidos).
- Verificação independente: os 46 indicadores novos conferidos um a um com as fontes (sem erros).

### A confirmar
- (Os dados do SNS saíram na 9.ª ronda; a dúvida sobre a licença do portal deixou de se pôr.)

## Decidido: valores provisórios ficam como a fonte os publica

O Eurostat marca como provisória toda a dívida trimestral da Alemanha desde 2018 (e por
isso a média da UE e da zona euro). Decisão do autor (out. 2026): manter os valores tal como
estão publicados, assinalados como provisórios. Não se troca de série nem se escondem valores;
quando a fonte os tornar definitivos, o pipeline atualiza-os sozinho.

## A rever por ti

- Política de privacidade (`web/app/privacidade/page.tsx`): falta só o nome do responsável e o
  email. Conservação dos registos e transferência para os EUA já preenchidas com base na
  documentação da Vercel (plano Hobby: registos visíveis durante 1 hora; Vercel certificada no
  Quadro de Proteção de Dados UE-EUA). O acordo de tratamento de dados (DPA) da Vercel só cobre
  os planos Pro e Enterprise, por isso no Hobby a base da transferência é a certificação.

## Regras de dados decididas nesta fase

- **Só valores oficiais publicados.** Valores marcados pela fonte como estimativa ou previsão
  não entram (Eurostat "e/f/s", BCE "E/F", INE "estimado"); entram quando sai o valor final.
  Valores provisórios oficiais entram, assinalados (tracejado no gráfico).
  Por isso: IPC definitivo (não a estimativa rápida), PIB das contas completas (não a
  estimativa a 30 dias), IHPC de PT/ES sem a estimativa rápida de setembro. Desemprego,
  emprego e população ativa mensais do INE entram: são estatísticas oficiais (o último mês
  vem como provisório e assim aparece).
- **Nunca escolher entre valores contraditórios.** Se a fonte der dois valores para o mesmo
  período, o período fica sem valor (caso real: saldo orçamental 2000-T1, ver catálogo).
- **Comparação certa:** séries sem ajuste sazonal comparam com o mesmo período do ano
  anterior (campo `comparacao: ano_anterior`): remuneração, dívida, óbitos, nascimentos.
  Desemprego, emprego e população ativa mensais já vêm sem efeitos sazonais: comparam com o mês anterior.
- **Fonte obrigatória:** cada série confirmada tem `fonte.citacao` (o catálogo recusa
  sem ela); o site mostra-a como "Fonte".
- **Desemprego mensal com ajuste sazonal (INE 0007983)**: é o valor oficial definitivo
  publicado mensalmente, não a estimativa provisória; as regiões usam o Inquérito trimestral.
- **Séries que a fonte deixou de atualizar** (`descontinuada: true`, ex.: empresas em NUTS 2013)
  ficam pelo histórico e não aparecem como atrasadas.
- **Zona euro no Eurostat**: o desemprego mensal usa EA21 (composição atual), não EA20.
- **Sem cálculos nossos (9 out. 2026):** só valores publicados; as versões sucessivas da mesma
  série juntam-se só se coincidirem nos períodos comuns.

## Licenças confirmadas

- INE: CC BY 4.0, citando "Instituto Nacional de Estatística, IP - Portugal", indicador e período.
- Eurostat: reutilização livre, também comercial, citando a fonte.
- BCE: reutilização livre citando a fonte; modificações indicadas.
- Banco de Portugal: reutilização permitida citando a fonte, sem alterar a informação.
- Euribor® (EMMI): uso não comercial de dados com ≥24 h de atraso. O site cumpre (gratuito,
  sem publicidade, médias mensais do BCE). **Se algum dia houver receitas, pedir licença ao EMMI.**
- Diário da República: diplomas legais, de uso livre.
- OCDE: acesso aberto, CC BY 4.0 (política de 1 jul. 2024), citando a fonte.
- Comissão Europeia (Weekly Oil Bulletin): reutilização livre citando a fonte (Decisão 2011/833/UE).
- Portal da Transparência do SNS: os conjuntos não indicam licença; reutilização de informação do
  setor público citando a fonte (Lei n.º 26/2016).
- Banco Mundial (Worldwide Governance Indicators): CC BY 4.0, citando a fonte.

## O que aprendemos sobre as fontes

INE
- Catálogo completo de indicadores: `https://www.ine.pt/ine/xml_indic.jsp?opc=2&lang=PT` (lento, ~15 MB).
- Sem `Dim1` só vem o último período; o adaptador pede a lista de períodos aos metadados e
  depois os dados em lotes de 200. Metadados dizem a data da última atualização.
- Sinais: `&` = provisório, `§` = coeficiente de variação elevado, `x` = não disponível.
- Atenção a códigos: o IPH tem "H.1" nos metadados mas "H1" nos dados e no filtro.
- Remunerações: "trimestres terminados em cada mês" → `mes_para_trimestre: true`.
- Anomalia a comunicar ao INE: indicador 0009797 tem dois valores para 2000-T1 e não tem 2006-T1.

Banco de Portugal (BPstat)
- Sem pesquisa de séries na API: listar os datasets de um domínio e ler `extension.series`.
- Todas as observações vêm com estado "F", que no BPstat é o estado normal (não "forecast").
- A data de atualização certa é a da série (`/series/?series_ids=`), não a do dataset.

Eurostat e BCE
- IHPC: usar `prc_hicp_minr` (COICOP 2018); os datasets antigos pararam em dez. 2025.
- Euribor no BCE começa em 1994, mas antes de 1999 são reconstruções: começamos em 1999.

Salário mínimo (retirado do site em nov. 2026)
- Tabela da DGERT com links para os diplomas; omite o ano 2000 (DL 573/99, 63 800$00),
  confirmado no Diário da República. Links ELI (`data.dre.pt/eli/...`) a partir de 1991;
  PDFs em `files.dre.pt` para 1974-1990 (digitalizados, conferidos por OCR).

## A verificar quando as fontes publicarem

- IPC de setembro (INE) e IHPC de setembro (Eurostat): devem entrar sozinhos.
- Fim de outubro: ver se a estimativa rápida do PIB do 3.º trimestre aparece no indicador
  0013431. Se aparecer sem sinal de estimativa, é preciso travá-la (regra "sem estimativas").

## Ideias para depois

- Indicadores locais (municípios) onde fizer sentido, por exemplo rendas e preço por m².
- Um resumo mensal automático ("o que mudou este mês"), escrito por regras.
- Partilha de um gráfico como imagem.

Decisões ainda em aberto: estatística de visitas. Decidido: repositório privado; nome Lusómetro;
email lusometropt@outlook.pt; sem o nome do autor no site.
