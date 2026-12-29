# Em movimento (`/em-movimento`)

Mapa dos transportes públicos em direto, com itinerários. Nenhuma fonte pede chave e nenhum serviço usado é pago.

## De onde vem cada coisa

| O quê | Fonte | Como chega à página |
|---|---|---|
| Posições: Carris Metropolitana, Metro de Lisboa, Fertagus, Transtejo Soflusa, MobiCascais, UNIR, Horários do Funchal, CAM, SIGA Rodoeste, Flaviamobil | TML, plataforma GO (CC BY 4.0) | `web/api/veiculos.mjs`, por `/fonte/veiculos/{lx,po,ma,at}.json` |
| Posições da Carris | GTFS-Realtime da Carris (Lei n.º 26/2016, com indicação da fonte) | idem |
| Posições da STCP | Porto Digital (CC0) | idem |
| Horários de todas as empresas | GTFS da TML, da Carris e da STCP; CP e Metro do Porto de `data/transportes` | `pipeline/pipeline/viagens.py` → ramo `horarios` → `web/api/horarios.mjs`, por `/fonte/horarios.bin` |
| Avisos das empresas | TML, plataforma GO | `web/api/avisos.mjs`, por `/fonte/avisos.json` |
| Freguesias | Direção-Geral do Território (CAOP 2025) | dentro de `sitios.bin` |
| Mapa de fundo, ruas a pé, prédios, nomes de sítios, desenho das linhas de metro | OpenStreetMap (ODbL), pelos mosaicos do OpenFreeMap (esquema OpenMapTiles) | `web/mapa-base/*.bin`, `web/public/em-movimento/` |

A CP e o Metro do Porto não publicam a posição dos comboios: circulam pelo horário. O Metro de Lisboa e a Fertagus passam também a circular pelo horário se as
posições faltarem. O crédito ao OpenStreetMap tem de estar sempre visível no mapa.

## Como funciona

- **Posições**: pedidas de 15 em 15 segundos por zona à vista (30 com o país inteiro), só com a página aberta e à frente. Depois de vinte minutos sem ninguém mexer, fica em
  pausa. A CDN guarda cada resposta 14 segundos: haja uma pessoa ou mil, cada fonte recebe o mesmo número de pedidos.
- **Encostar ao percurso** (`motor.js`, `situa`): o código da viagem (24 bits, `codigo()` em `veiculos.mjs` e em `viagens.py`) diz o percurso. Sem ele, escolhe-se o percurso da
  linha que melhor explica as últimas posições. Os que não encostam a nenhum mostram-se na posição GPS.
- **Movimento** (`vivo.js`): cada veículo é mostrado com o atraso com que as suas posições chegam (12 a 90 segundos), medido um a um, para nunca recuar nem saltar.
- **Hora**: a de Lisboa, pelo relógio do aparelho; se este estiver errado mais de 45 segundos, acerta-se pelo do servidor (`relogio.js`).
- **Itinerários** (`motor.js`, `planeia`): procura por rondas (RAPTOR) com os horários do dia escolhido, e a pé por uma grelha de dez metros tirada das ruas. Corre num *worker*, no
  aparelho. Confirmado com um segundo cálculo independente: cerca de 6 000 pedidos ao acaso em quatro dias diferentes, sem diferenças na hora de chegada (até doze veículos por viagem).
- **Horários**: o ficheiro traz nove dias (de ontem a daqui a sete). A tarefa `horarios-transportes.yml` corre às 3h35 e às 15h35 (UTC) e substitui o ramo `horarios`, que tem sempre um só
  commit. Se vier incompleto (mínimos em `MINIMOS`), não se publica e fica o anterior.
- **Política de segurança**: usa-se a versão do MapLibre que não cria programas a partir de texto. O leitor de mosaicos e o motor são copiados por `web/scripts/mapa-base.mjs` para
  `public/em-movimento/gerado/`, em pastas com a soma de verificação no nome. Esse guião corre antes de compilar e de `npm run dev`; depois de mudar `motor.js` em desenvolvimento, é preciso
  corrê-lo outra vez.

## O que pode falhar

- **Número das linhas da Carris**: nas posições vem o número interno (199) e não o do autocarro (736). A tabela está em `routes.txt` e vai no ficheiro dos horários (`rotas`). Sem correspondência, o
  autocarro aparece sem número.

- **Fim do ano**: vários calendários acabam a 31 de dezembro (em 2026: STCP, UNIR e Flaviamobil). Para o Metro de Lisboa e a Fertagus usa-se então o horário de `data/transportes`; para as outras
  empresas, a página diz que não há viagens publicadas para esse dia. As posições em direto continuam: guarda-se o desenho das linhas da última semana com horário. A recolha compara com o ficheiro
  anterior para distinguir um calendário que acabou de uma recolha incompleta.
- **Feriados**: uma empresa que não preveja o feriado no calendário (tem tantas viagens como no mesmo dia da semana seguinte) fica sem horário nesse dia, em vez de mostrar viagens que não existem. Em
  2026, é o caso do Metro do Porto a 1 de janeiro.
- **Limites do alojamento**: cada visita descarrega entre 4 e 8 MB na primeira vez (os horários são 3 MB; a pesquisa de ruas e os itinerários, mais 3 MB, só quando se usam). A resposta de uma função não pode passar de 4,5 MB: a tarefa recusa um ficheiro acima de
  4,3 MB.
