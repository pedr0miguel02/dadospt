# Em movimento (`/em-movimento`)

Mapa dos transportes públicos em direto, com itinerários. Nenhuma fonte pede chave e nenhum serviço usado é pago.

## De onde vem cada coisa

| O quê | Fonte | Como chega à página |
|---|---|---|
| Posições: Carris Metropolitana, Metro de Lisboa, Fertagus, Transtejo Soflusa, MobiCascais, UNIR, Horários do Funchal, CAM, SIGA Rodoeste, Flaviamobil | TML, plataforma GO (CC BY 4.0) | `web/api/veiculos.mjs`, por `/fonte/veiculos/{lx,po,ma,at}.json` |
| Posições da Carris | GTFS-Realtime da Carris (Lei n.º 26/2016, com indicação da fonte) | idem |
| Posições da STCP | Porto Digital (CC0) | idem |
| Horários de todas as empresas | GTFS da TML, da Carris e da STCP; CP e Metro do Porto de `data/transportes` | `pipeline/pipeline/viagens.py` → ramo `horarios` → `web/api/horarios.mjs`, por `/fonte/horarios/` |
| Avisos das empresas | TML, plataforma GO | `web/api/avisos.mjs`, por `/fonte/avisos.json` |
| Greves | Metro de Lisboa, Metro do Porto e Conselho Económico e Social; acertos à mão em `data/transportes/greves.json` | `greves_transportes.py` → `indice.json` (campo `greves`) |
| Freguesias | Direção-Geral do Território (CAOP 2025) | dentro de `web/mapa-base/sitios.bin` |
| Mapa de fundo, ruas a pé, prédios, nomes de sítios, desenho das linhas de metro | OpenStreetMap (ODbL), pelos mosaicos do OpenFreeMap (esquema OpenMapTiles) | `web/mapa-base/*.bin`, `web/mapa-base/redes.json` |

A CP e o Metro do Porto não publicam a posição dos comboios: circulam pelo horário. O Metro de Lisboa e a Fertagus passam também a circular pelo horário se as
posições faltarem. O crédito ao OpenStreetMap tem de estar sempre visível no mapa.

## Como funciona

- **Posições**: pedidas de 20 em 20 segundos por zona à vista (30 com o país inteiro ou depois de três minutos sem ninguém mexer), só com a página aberta e à frente. Ao fim de
  quinze minutos sem ninguém mexer, fica em pausa. A CDN guarda cada resposta 19 segundos: haja uma pessoa ou mil, cada fonte recebe o mesmo número de pedidos.
- **Poucos pedidos por visita**: o plano gratuito do alojamento tem um limite mensal de pedidos à CDN. Por isso os mosaicos vêm em blocos de vizinhos com até 400 KB (`juntarMosaicos`, em
  `web/scripts/mapa-base.mjs`), com um bloco só para o que se vê ao abrir em Lisboa e outro para o Porto, e as redes de metro e de comboio vêm dentro do índice do mapa.
- **Encostar ao percurso** (`motor.js`, `situa`): o código da viagem (24 bits, `codigo()` em `veiculos.mjs` e em `viagens.py`) diz o percurso. Sem ele, escolhe-se o percurso da
  linha que melhor explica as últimas posições. Os que não encostam a nenhum mostram-se na posição GPS.
- **Movimento** (`vivo.js`): cada veículo é mostrado com o atraso com que as suas posições chegam (12 a 90 segundos), medido um a um, para nunca recuar nem saltar.
- **Hora**: a de Lisboa, pelo relógio do aparelho; se este estiver errado mais de 45 segundos, acerta-se pelo do servidor (`relogio.js`).
- **Itinerários** (`motor.js`, `planeia`): procura por rondas (RAPTOR) com os horários do dia escolhido, e a pé por uma grelha de dez metros tirada das ruas. Corre num *worker*, no
  aparelho. Confirmado com um segundo cálculo independente: cerca de 6 000 pedidos ao acaso em quatro dias diferentes, sem diferenças na hora de chegada (até doze veículos por viagem).
- **Horários**: oito dias, a começar no próprio, divididos em partes para cada visita só descarregar o que usa. A parte «base» tem o metro, os comboios e os barcos de todo o país; as outras
  (`lx`, `po`, `ma`, `at`) têm os autocarros e os elétricos de cada zona. Cada parte tem três tipos de ficheiro: `rede` (paragens, percursos e desenho), um por dia (viagens) e `pe` (transbordos a pé,
  só para itinerários). `indice.json` diz quais são. O nome de cada ficheiro leva a soma de verificação do conteúdo, por isso pode ficar guardado no browser e na CDN. O motor junta as partes numa
  só rede à medida que chegam (`garante`, em `motor.js`).
- **Quando se descarrega**: ao abrir, a base e a zona à vista; outra zona, quando se vai para lá; outro dia, quando se escolhe. Num itinerário entre zonas vêm as das duas pontas e, nas viagens
  compridas, as de Lisboa e do Porto se ficarem a caminho. Com o país inteiro à vista, ou só com metro, comboios ou barcos no mapa, as dos autocarros não se pedem.
- **Recolha**: a tarefa `horarios-transportes.yml` corre às 3h35 e às 15h35 (UTC) e substitui o ramo `horarios`, que tem sempre um só commit. Se vier incompleta (mínimos em `MINIMOS`), não se publica
  e fica a anterior. As partes da publicação anterior mantêm-se até à seguinte, para quem tem a página aberta; se uma já não existir, a página lê o índice outra vez e recomeça.
- **Ruas**: os nomes estão num ficheiro por zona e as quadrículas a pé em quadrados de cerca de sete quilómetros. A pesquisa procura na zona do mapa, nas estações de todo o país e num ficheiro pequeno
  com as localidades, os aeroportos e os cais das outras zonas; só vai às ruas das outras zonas se não encontrar nada ou se a pessoa pedir.
- **Tipos de transporte**: os botões por baixo das zonas deixam no mapa só o metro, os comboios, os autocarros, os elétricos ou os barcos (`escolheModo`, em `nucleo.js`).
- **Política de segurança**: usa-se a versão do MapLibre que não cria programas a partir de texto. O leitor de mosaicos e o motor são copiados por `web/scripts/mapa-base.mjs` para
  `public/em-movimento/gerado/`, em pastas com a soma de verificação no nome. Esse guião corre antes de compilar e de `npm run dev`; depois de mudar `motor.js` em desenvolvimento, é preciso
  corrê-lo outra vez.

## O que pode falhar

- **Número das linhas da Carris**: nas posições vem o número interno (199) e não o do autocarro (736). A tabela está em `routes.txt` e vai na rede de Lisboa (`rotas`). Sem correspondência, o
  autocarro aparece sem número.
- **Códigos de viagem repetidos**: o código tem 24 bits e, em cada dia, cerca de uma dúzia de viagens tem o mesmo código que outra de outra linha. O percurso só serve se for o da linha que vem na posição.

- **Fim do ano**: vários calendários acabam a 31 de dezembro (em 2026: STCP, UNIR e Flaviamobil). Para o Metro de Lisboa e a Fertagus usa-se então o horário de `data/transportes`; para as outras
  empresas, a página diz que não há viagens publicadas para esse dia. As posições em direto continuam: guarda-se o desenho das linhas da última semana com horário. A recolha compara com o ficheiro
  anterior para distinguir um calendário que acabou de uma recolha incompleta.
- **Feriados**: uma empresa que não preveja o feriado no calendário (tem tantas viagens como no mesmo dia da semana seguinte) fica sem horário nesse dia, em vez de mostrar viagens que não existem. O Metro
  do Porto tem um só horário para domingos e feriados: nesse caso usa-se o do domingo.
- **Greves**: os metros e os comboios que circulam pelo horário apareceriam no mapa como se nada fosse. `greves_transportes.py` lê os avisos duas vezes por dia, com os horários: as notícias do Metro de Lisboa
  (API do WordPress), as doze notícias mais recentes do Metro do Porto (são numeradas) e as decisões do Tribunal Arbitral sobre serviços mínimos no site do Conselho Económico e Social, que cobrem a CP, a Carris, a
  STCP e a Transtejo Soflusa. Os textos que aparecem são nossos, com ligação ao original. As viagens só saem do mapa e dos itinerários (`fora`) quando a própria empresa diz que o serviço para ou que quase todas as
  linhas fecham, e no máximo quatro dias seguidos; nos outros casos há só o aviso. Uma greve suspensa deixa de aparecer. Se uma fonte falhar, ficam os avisos que dela já estavam publicados e os horários seguem.
  A página de greves (`/greves`) não serve para isto: a DGERT publica contagens mensais, sem empresas nem dias.
- **Greves escritas à mão** (`data/transportes/greves.json`): para pormenores que a leitura não apanha, como as horas em que a CP para. Substituem o que foi lido sobre a mesma empresa e os mesmos dias. `aviso` é o
  período em que a faixa aparece e `sem_horario` são os períodos sem viagens. Ao enviar o ficheiro, a tarefa dos horários corre e o mapa fica certo em cerca de dez minutos, sem publicar o site. O mapa de
  `/transportes` lê as greves do mesmo índice.
- **Paragens noutro ponto do país**: um código trocado no horário põe uma paragem a dezenas de quilómetros, no meio de uma viagem. Essa paragem sai (`sem_paragens_impossiveis`).
- **Desenhos oficiais que não passam na paragem**: no Alto Tâmega há linhas que param em aldeias onde o desenho não entra. O percurso vai até à paragem e volta.
- **Limites do alojamento**: a primeira visita descarrega cerca de 2,1 MB em Lisboa (1,1 MB são horários); ir depois ao Porto soma 0,5 MB de horários e à Madeira 0,3 MB. Um itinerário em Lisboa
  soma mais 1,2 MB (transbordos, ruas a pé e nomes). Quem volta noutro dia descarrega as viagens desse dia e a base não muda; as redes de
  Lisboa e do Porto mudam quase todos os dias, porque só trazem os percursos com viagens nos oito dias. A resposta de uma função não pode
  passar de 4,5 MB: a tarefa recusa ficheiros acima de 4,3 MB.

## Horas em cada paragem

Ao tocar num veículo, o cartão mostra a distância e a hora de cada paragem até ao fim da viagem. A conta é feita em `horas()` (`motor.js`): o tempo de viagem do horário oficial entre a última posição recebida e
cada paragem, mais o avanço ou o atraso desse momento. Um veículo parado na primeira paragem espera pela hora de partida. Nos comboios da CP e no Metro do Porto, que não publicam posições, são as horas do horário.
