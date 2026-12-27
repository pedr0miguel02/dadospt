# Contas dos partidos: como se atualizam

A página `/contas-dos-partidos` lê `data/temas/contas-partidos.json`, transcrito à mão das contas anuais que os partidos entregam à Entidade das Contas e Financiamentos Políticos (junto do Tribunal
Constitucional). A lista de cada ano está em `https://www.tribunalconstitucional.pt/tc/contas_eleicoes-partidos-AAAA.html`, com um PDF por partido. Muitos são digitalizados e cada partido usa o seu modelo.

## Regras

- **O valor de um ano é o do documento desse ano** (a coluna do ano, nunca a do ano anterior). Se o partido trocou o documento por uma versão corrigida, vale a que está publicada.
- Se o documento do ano seguinte traz outro valor para o mesmo ano, esse valor vai em `cor` (rendimentos, resultado, ativo) e a página mostra os dois.
- Um ano sem contas entregues só tem valores se o documento seguinte os trouxer, com `prox: 1` e uma `nota`.
- `R`, `G` e `res` são os totais; `r` e `g` as parcelas. Todas em euros, arredondadas. **A soma das parcelas tem de dar o resultado publicado e o ativo tem de ser igual aos fundos mais o passivo**; as
  exceções são erros do próprio documento e têm uma `nota`.
- Um rendimento que o documento não separa por origem fica em `conjunto` («sem separação por origem»), nunca repartido por estimativa.
- `entrega`: «s» (entregues), «n» (não entregues), a data de entrega quando foi depois de 31 de maio do ano seguinte e a data da versão corrigida, tal como a Entidade das Contas as escreve na lista.
- Todos os partidos têm o mesmo tratamento e aparecem pela ordem do valor ou por ordem alfabética. Não se guardam nomes de contabilistas nem de tesoureiros.

## Categorias

| Chave | Linhas do documento |
|---|---|
| `estado` | Subvenção pública anual, subvenções regionais |
| `campanhaEstado` | Subvenções de campanha |
| `filiados`, `eleitos` | Quotas e contribuições de filiados; contribuições de candidatos e representantes eleitos |
| `donativos`, `angariacao` | Donativos; angariações de fundos |
| `campanhaOutros` | Donativos, angariação de fundos e bens cedidos para campanhas |
| `transferencias` | Contribuições do próprio partido para as campanhas (o mesmo valor está nos gastos) |
| `vendas`, `outros` | Vendas e serviços; outros rendimentos, juros e subsídios de outras entidades |
| `conjunto` | «Subsídios, doações e legados», «Rendimentos da atividade corrente» e campanhas sem separação |
| gastos | `pessoal`, `servicos` (fornecimentos e serviços externos), `campanhas`, `depreciacoes`, `juros`, `outros` |

`pipeline/tests/test_contas_partidos.py` confere as somas, os endereços e a ligação entre anos.
