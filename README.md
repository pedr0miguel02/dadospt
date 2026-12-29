# Lusómetro

Um retrato vivo de Portugal feito só com dados oficiais (INE, Banco de Portugal, Eurostat, BCE,
Comissão Europeia, Portal da Transparência do SNS, OCDE e Banco Mundial), tal como as fontes os publicam: o site
não calcula indicadores próprios (as únicas somas, decididas e explicadas, são os totais nacionais
dos dados do SNS, que o portal só publica por unidade).
O plano completo do produto está no documento "Análise e plano do produto".

## Como está organizado

```
catalogo/series.yaml     O que mostramos e onde ir buscar cada série (o ficheiro que mais vais editar)
catalogo/manual/         Séries introduzidas à mão, cada valor com o link para o diploma oficial
pipeline/                Python: recolhe, valida e grava os dados
data/series/*.json       Os dados validados, um ficheiro por série (escritos pelo pipeline)
data/estado.json         Resumo do estado de todas as séries (para a página /fontes)
web/                     O site (Next.js), gerado a partir de data/
.github/workflows/       Recolha automática (3× por dia útil) e testes
docs/historico.md        Histórico das decisões e alterações, ronda a ronda (para retomar o trabalho)
```

Quase todos os dados são guardados antes de o site ser publicado (a exceção são os valores mais recentes de alguns
indicadores, a meteorologia e o mapa dos transportes em direto, `docs/em-movimento.md`). O pipeline corre no GitHub Actions,
grava os ficheiros em `data/`, e a Vercel publica o site sempre que esses ficheiros mudam.

## Estado atual

- **Pipeline** completo e testado (194 testes): adaptadores para INE, BPstat, Eurostat, BCE,
  OCDE, Banco Mundial, Weekly Oil Bulletin da Comissão Europeia, Portal da Transparência do SNS,
  séries manuais (CSV com o link para o diploma de cada valor; nenhuma em uso desde nov. 2026,
  quando saíram os valores fixados por decreto) e séries encadeadas (versões
  sucessivas da mesma série oficial, sem calcular valores novos);
  validação; janela de publicação; fallback para o último valor válido; só valores oficiais
  (estimativas das fontes são descartadas); uma série que falha volta a ser tentada na
  execução seguinte e só gera alerta se falhar há 3 dias ou mais. As revisões da fonte ficam
  registadas em cada série; se a diferença vier de uma mudança no catálogo (outro pedido,
  seletor, escala ou frequência), o valor é substituído sem ser registado como revisão
  (`assinatura_fonte`).
- **Catálogo**: 249 indicadores com página própria em 13 temas (economia, emprego e
  rendimentos, finanças públicas, habitação, população, saúde, educação, empresas, banca e
  crédito, energia e ambiente, transportes, ciência e digital, justiça e segurança), mais as
  comparações com os 27 países da UE (reunidas na página Europa) e as séries oficiais de cada frequência,
  num total de 5 750 séries com todo o histórico.
- **Site**: página inicial com o símbolo do Lusómetro animado, os indicadores principais e o painel
  de todos os indicadores (cor = melhorou, piorou, estável ou neutro); páginas por tema (com
  "Portugal entre os 27" para os indicadores com dados da UE) e por indicador (evolução, na União
  Europeia, revisões da fonte, ficha técnica, botão "Guardar nos meus indicadores"); lista de
  todos os indicadores com filtros; mapa da Europa e ranking europeu; comparar dois indicadores
  (`/comparar`, dois gráficos com o mesmo eixo do tempo e cursor partilhado; escreve-se o nome do
  indicador para o encontrar, e um indicador com várias vistas pode escolher-se duas vezes, por exemplo
  o preço da gasolina com e sem impostos); menu Calendário (feriados nacionais, regionais e
  municipais, planeador de férias, mudança da hora e próximas publicações, com datas indicativas); menu Eleições
  (legislativas, presidenciais, europeias, regionais e autárquicas desde 1999, com os resultados do escrutínio provisório
  dos sítios do MAI indicados no Portal do Eleitor: `data/eleicoes`, gerado à mão com `python -m pipeline
  eleicoes`; a Câmara de cada concelho também na página do concelho); menu Simuladores (salário líquido de 2026 e
  2027, em `web/lib/salarioCalc.ts`, com as tabelas de retenção de IRS a substituir todos os anos quando a AT as publica;
  crédito à habitação com a Euribor do BCE; IMI com as taxas da Autoridade Tributária por concelho e por ano:
  `data/imi/taxas.json`, gerado por `python -m pipeline imi` na recolha automática, no máximo uma vez por dia; poder de
  compra com a inflação média anual do INE desde 2000; conversor de escudos e euros); glossário; FAQs; página Sobre;
  metodologia; política de privacidade; termos de utilização; procura (tecla "/" ou Ctrl+K);
  modo claro e escuro. "Os meus indicadores" ficam só no navegador (localStorage) e aparecem na
  página inicial, com os valores de `/dados/indicadores.json`; a comparação lê
  `/dados/serie/<slug>`. Os dois são ficheiros estáticos gerados na compilação.

## Como funcionam os gráficos (`web/components/Explorador.tsx`)

- Escolher o período: botões (1, 5, 10, 20 anos, tudo) ou arrastar a faixa por baixo do gráfico.
- Escolher a frequência (mensal, trimestral, semestral, anual). Numa frequência mais baixa do que
  a publicada mostra-se a série oficial dessa frequência quando a fonte a publica (campo
  `frequencias` no catálogo: a inflação anual é a taxa média anual do INE, o crescimento anual do
  PIB é a taxa anual do Eurostat, o desemprego trimestral e anual é o do Inquérito ao Emprego). Só
  se calcula quando o resultado é exato por definição (`agregacao`: soma de fluxos, fim do período
  de stocks, média de índices); taxas de variação nunca se calculam por média, e sem série oficial
  essa frequência fica indisponível. Só entram períodos completos, e o gráfico diz sempre se os
  valores são publicados ou calculados.
- Comparar com a média da UE (ligada por omissão), a Zona Euro, Espanha e, na lista "Outros
  países da UE", qualquer um dos outros países (até quatro de cada vez).
- Linhas ligeiramente suavizadas (curva monótona: passa por todos os valores publicados e
  nunca inventa picos), valores provisórios a tracejado, contexto histórico a sombreado.
- Nota "Leitura do período selecionado" escrita por regras (`web/lib/frases.ts`), nunca por IA.
- O número grande no topo da página acompanha o gráfico: ao passar para anual, mostra a média
  (ou o total, ou o valor no fim do ano) do último ano completo, e diz como foi calculado.
- O estado do gráfico fica no endereço (ex.: `/indicadores/inflacao?freq=anual&de=2005&ate=2025&com=es,eu27_2020`),
  para se poder partilhar exatamente aquela vista.
- Tabela com todos os valores (sem ficheiros para descarregar: as fontes oficiais já os disponibilizam).

## Quebras de série e anos letivos

- Quando a fonte muda o método (Eurostat assinala "b"; ou duas versões juntas com
  `metodo: encadear` e `quebra: true`), a observação fica com `quebra: true`. O gráfico mostra
  uma linha vertical a pontilhado, a legenda explica, e o site não diz "melhorou/piorou" entre
  dois valores separados por uma quebra (nem conta recordes por cima dela).
- Frequência `letivo` para os dados das escolas (DGEEC, no INE): o ano letivo 2024/2025 guarda-se
  como 2025 e aparece como "ano letivo 2024/25".

## Só valores publicados (decidido a 9 out. 2026)

- Não há indicadores calculados por nós: nada de taxas por habitante, somas de municípios ou de
  instituições, rácios, diferenças ou valores deflacionados. O adaptador `derivada` só junta
  versões da mesma série oficial (`metodo: encadear`), depois de confirmar que coincidem.
- Por isso saíram os distritos (o INE quase não publica valores por distrito), as 43 páginas
  calculadas (taxas por habitante, salário real, saldo natural, diferencial face à Alemanha), os
  dados do Portal da Transparência do SNS (vêm por instituição e o total teria de ser somado) e os
  valores do salário mínimo anteriores a 2002 (fixados em escudos). Em nov. 2026 saíram também
  os valores fixados por decreto ou portaria (salário mínimo, idade da reforma e taxas de impostos),
  que teriam de ser atualizados à mão.
- O site continua a mostrar a variação face ao período de comparação. Quando o leitor escolhe
  uma frequência mais baixa no gráfico, mostra-se a série oficial dessa frequência; só há cálculo
  quando é exato por definição (somas de fluxos, fim do período, médias de índices), e nunca
  médias de taxas de variação (decidido a 9 out. 2026, ver metodologia).
- PIB: "PIB nominal" (preços correntes, INE trimestral e Eurostat anual), "PIB real" (volume, a
  preços de 2020, Eurostat) e "Crescimento real do PIB"; o crescimento nominal é uma vista do PIB
  nominal.

## Desenho

Cinza-pedra claro e azul quase negro, com o azul de azulejo para Portugal nos gráficos; sem
amarelo (nem na seleção de texto): as escolhas do leitor marcam-se a azul-escuro. O símbolo
(`web/components/Marca.tsx`) é o contorno de Portugal continental, tirado da CAOP e simplificado,
com os Açores e a Madeira à esquerda: a fronteira terrestre a
azul-escuro e a costa a azul. No cabeçalho, ao lado do título da página inicial e na página Sobre,
desenha-se com a mesma animação (`web/components/MarcaViva.tsx`: a fronteira, a costa e as ilhas, a
começar quando a página acaba de carregar; sem animação com movimento reduzido). O ícone do separador do navegador (`web/app/icon.svg`) é só o contorno do continente. A página inicial abre com "Portugal, número a número" e, ao lado, o mesmo símbolo em grande,
animado (ao passar o rato, as ilhas sobem em onda). Seguem-se os seis indicadores principais e o painel com todos os
indicadores, por tema (`web/components/FiltroPainel.tsx`). Na página Europa, um mapa da Europa (`web/components/MapaEuropa.tsx`, desenho em
`web/lib/mapaEuropa.ts`, fronteiras da Natural Earth em projeção azimutal de áreas iguais) mostra
Portugal a azul entre os outros Estados-membros; os países entram a partir de Portugal, por ordem
de distância a Lisboa. Cada tema tem um pictograma próprio
(`web/components/IconeTema.tsx`). Uma única família tipográfica (Archivo, com largura variável:
larga nos títulos, estreita nos números), servida pelo próprio site. Os tokens de cor e de
movimento estão no início de `web/app/globals.css`.

Na metodologia, o índice lateral numera os capítulos, segue a leitura (a linha enche-se e uma
barra desliza para o capítulo atual) e leva a cada capítulo com rolagem suave.

Navegação: menu de temas com o resumo de cada um, procura de indicadores e temas,
índice fixo em cada indicador, ligações "anterior" e "seguinte" que percorrem todos os
indicadores tema a tema, e um botão para abrir um indicador ao acaso.

Movimento (sempre como resposta a uma ação, e desligado com "reduzir movimento"):
números que rolam como um conta-quilómetros (`components/Rolo.tsx`), números que voam da
lista para a página do indicador e páginas que entram a subir (View Transitions,
`components/Pagina.tsx`), troca de tema em círculo a partir do botão (`components/TrocaTema.tsx`),
pastilha que desliza nos seletores do gráfico, menus e detalhes que abrem com animação.
Só há dois modos, claro e escuro; na primeira visita segue o sistema.

## Acrescentar uma série (o método da Fase 0)

Para cada indicador novo:

1. Descobrir o código na fonte e ver o que ela devolve:
   ```
   cd pipeline
   python -m pipeline sondar ine varcd=0014648 'dimensoes={"Dim2":"PT","Dim3":"T"}'
   python -m pipeline sondar eurostat dataset=prc_hicp_minr 'filtros={"geo":["PT"],"coicop18":"TOTAL","unit":"RCH_A"}'
   python -m pipeline sondar bce fluxo=FM chave=M.U2.EUR.RT.MM.EURIBOR3MD_.HSTA
   ```
   Códigos do INE: catálogo completo em `https://www.ine.pt/ine/xml_indic.jsp?opc=3&lang=PT`.
2. Preencher no catálogo o código, o `seletor` (que dimensões escolhem a série), o
   `url_publica` e o `atraso_tipico_dias` (calendário de difusão da fonte).
3. Confirmar a licença de reutilização da fonte e escrever `fonte.citacao`.
4. Mudar para `por_confirmar: false` e correr `python -m pipeline executar --serie <id>`.
5. Conferir à mão o último valor contra o site da fonte.

O adaptador do INE já foi confirmado com respostas reais (out. 2026). O do BPstat foi
escrito a partir da documentação; a estrutura exata das respostas (nomes de campos, formato
dos períodos, sinais convencionais) tem de ser confirmada com respostas reais nesta fase.

## Atualizar os dados no teu computador

No site publicado, a recolha corre sozinha no GitHub, de hora a hora nos dias úteis (das 6h17 às 20h17 de Lisboa). Quem a lança é o cron-job.org, que chama a API do GitHub com uma chave limitada a "Actions: read and write" neste repositório (expira a 7 dez. 2027: renovar antes e, nessa altura, passar o cabeçalho `X-GitHub-Api-Version` de 2022-11-28, que o GitHub deixa de aceitar em mar. 2028, para a versão atual); o agendamento do GitHub fica só como reserva, uma vez por dia útil, porque atrasava as execuções horas e saltava a maioria. Todas as séries são verificadas várias vezes por dia: Eurostat e Banco de Portugal em cada execução, pelos índices de atualização destas fontes (`pipeline/indice.py`); INE depois das 11h, 15h e 19h; BCE, OCDE, SNS e DGEG em cada execução; Banco Mundial na janela de publicação e na verificação semanal. A auditoria (`python -m pipeline auditar`, às segundas e quintas no GitHub) compara o último valor de cada indicador com a fonte; a verificação semanal de revisões reparte-se por várias execuções (no máximo 120 pedidos e 30 minutos de pedidos por execução). A Vercel só publica o site quando há dados novos, ou 12 horas depois da última publicação (`web/scripts/ignorar-publicacao.mjs`), e não quando só mudou a hora da verificação. No teu computador,
os dados só mudam quando os vais buscar: faz duplo clique em `atualizar-dados.bat` (na primeira
vez, corre antes `pip install -r requirements.txt` na pasta `pipeline`). Com o `npm run dev` a
correr, basta recarregar a página: o site deteta que o `data/estado.json` mudou e lê os dados de
novo. Cada indicador mostra no topo quando foi verificado e se está em dia.

## Comandos

```
# Pipeline (a partir de pipeline/)
pip install -r requirements-dev.txt
python -m pytest                       # testes
python -m pipeline catalogo            # valida o catálogo
python -m pipeline na-fonte            # onde está cada série do INE no quadro do INE (depois de acrescentar séries)
python -m pipeline executar            # execução normal
python -m pipeline executar --forcar   # ignora a janela de publicação
python -m pipeline eleicoes [--rede]   # resultados eleitorais dos sítios do MAI para data/eleicoes
python -m pipeline eleicoes --freguesias [TIPO[/ID]]   # resultados por freguesia (desde 2009)
python -m pipeline imi [--forcar]      # taxas de IMI por município e ano (Portal das Finanças) para data/imi

# Site (a partir de web/)
npm install                            # sempre que package.json mudar
npm run dev                            # http://localhost:3000
npm run typecheck                      # verifica o código
npm run build
```

## Publicar

0. O email de contacto público (política de privacidade, termos de utilização e rodapé) está em
   `web/lib/site.ts`: `lusometropt@outlook.pt`. O site é mantido a título pessoal e não indica o
   nome do autor.
1. O repositório é público (pedr0miguel02/dadospt): no GitHub, as Actions dos repositórios públicos não
   têm limite de minutos. Os commits usam o endereço "noreply" do GitHub, nunca um email pessoal.
2. Em Settings > Secrets and variables > Actions > Variables, definir `CONTACTO_PROJETO` =
   `lusometropt@outlook.pt` (email que vai no User-Agent dos pedidos às fontes).
3. Se a Vercel deixar de publicar os commits automáticos dos dados (no plano gratuito, nos repositórios
   privados, só publica commits do dono da conta), definir também `AUTOR_NOME` e
   `AUTOR_EMAIL` com o nome e o email da conta do GitHub (o endereço "noreply" em Settings > Emails):
   os commits de dados passam a ter o dono como autor (o bot do GitHub continua como "committer").
4. Na Vercel, importar o repositório com **Root Directory = `web`**.
5. Nada a definir para o endereço: no `vercel.app` o site usa o endereço de produção que a Vercel indica
   (`web/lib/site.ts`). Só com domínio próprio é preciso definir `NEXT_PUBLIC_URL_SITE`.
6. No GitHub, em Settings > Code security, ligar os **Dependabot alerts** (avisos por email quando uma
   dependência tem uma falha de segurança conhecida; não abre pedidos de alteração sozinho).
7. Opcional e gratuito: um serviço de monitorização (por exemplo, UptimeRobot) a pedir a página
   inicial de 5 em 5 minutos e a avisar por email se o site deixar de responder.

## Segurança e manutenção

- **Recolha em dois passos** (`.github/workflows/recolha.yml`, chamado por `dados.yml`): o trabalho que instala dependências e
  fala com as fontes não pode escrever no repositório; o que faz o commit não instala nada e só
  aceita ficheiros JSON válidos em `data/series/` e `data/estado.json`.
- **Dependências do pipeline fixas** em `pipeline/requirements.lock` e `requirements-dev.lock`, com
  hash de cada pacote (`pip install --require-hashes`). Para atualizar: na pasta `pipeline`,
  `uv pip compile requirements.txt --generate-hashes --python-version 3.12 -o requirements.lock`
  (e o mesmo para `requirements-dev`), correr os testes e fazer commit. As do site estão fixas no
  `web/package-lock.json` (`npm ci`).
- **Ações do GitHub fixas por SHA** (com a versão em comentário). Para atualizar, trocar o SHA pelo
  da nova versão publicada em github.com/actions.
- **Vigia da segurança** (`.github/workflows/seguranca.yml`, todas as manhãs): confirma de fora os cabeçalhos, os
  scripts, os endereços fechados, a versão publicada, o certificado, o domínio e as vulnerabilidades conhecidas das
  versões usadas. Se falhar, o GitHub avisa por email e o resumo da execução diz o que é.
- **Scripts reconhecidos**: depois da compilação, cada página recebe a lista dos scripts que essa compilação escreveu
  (resumo SHA-256, em `web/scripts/depois-da-compilacao.mjs`); o browser não corre mais nenhum. Um script novo escrito
  numa página entra na lista sozinho; atributos como `onclick="…"` em HTML não funcionam.
- **Funções do servidor** (`web/api/`): recusam parâmetros desconhecidos e limitam os pedidos por visitante. Testes em
  `web/testes/` (`npm test`).
- **Instalação sem scripts**: a Vercel e os testes instalam os pacotes com `npm ci --ignore-scripts`, para um pacote
  comprometido não poder correr código ao instalar-se.
- **Pedidos às fontes** (`pipeline/pipeline/rede.py`): só https, redirecionamentos apenas para as
  fontes oficiais (no máximo 3), respostas limitadas a 64 MB, e uma fonte com defeito nunca impede
  as outras de serem atualizadas.
- **Cópias e reposição**: o histórico do Git é a cópia de segurança de tudo (código, catálogo e
  dados). Para voltar atrás no site: na Vercel, Deployments > a versão anterior > Instant Rollback
  (imediato); no código ou nos dados, `git revert` do commit com problemas. Os dados também se
  reconstroem do zero a partir das fontes com `python -m pipeline executar --forcar`.
- **Custos**: a Vercel Hobby é gratuita e não cobra excedentes, mas se um limite for ultrapassado
  a Vercel pode pausar o site (erro 503) até o autor pedir para o reativar. Por isso o site é
  exportado como ficheiros estáticos (`output: "export"`, pasta `web/out/`): a Vercel serve-os
  diretamente da CDN, sem leituras da cache ISR nem Fast Origin Transfer. Na Vercel, manter a
  retenção de deployments antigos curta (Settings > Security > Deployment Retention Policy), porque
  cada atualização dos dados cria um deployment novo e todos ocupam Deployment Storage. No GitHub, sem método de pagamento ou
  com o orçamento das Actions a 0 (Settings > Billing and licensing > Budgets), as Actions param ao
  esgotar os minutos gratuitos em vez de cobrar.

## Regras que não se quebram

- Nenhum número inventado: se uma fonte falhar, mostra-se o último valor válido e a sua data.
- Nunca se confundem período de referência, data de publicação e data de recolha.
- Frases de contexto escritas por regras (`web/lib/frases.ts`), nunca geradas por IA.
- Cada número mostra a sua fonte (entidade, indicador e link).
- Sem cookies de rastreio, sem pedidos a terceiros a partir do browser.
- Cabeçalhos de segurança e redirecionamentos em `web/vercel.json` (Content-Security-Policy só com recursos do
  próprio site, X-Frame-Options, HSTS, Referrer-Policy, Permissions-Policy, Cross-Origin-Opener-Policy
  e Cross-Origin-Resource-Policy).
