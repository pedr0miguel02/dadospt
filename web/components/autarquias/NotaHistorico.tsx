/** O texto sobre a mudança de 2020 e os preços, igual nas páginas das contas. */
export function NotaHistorico({ todas = false }: { todas?: boolean }) {
  return (
    <>
      A receita cobrada e a despesa paga em cada ano, das contas de gerência que a DGAL publica. As contas de 2003 a 2019 seguem o
      POCAL e as de 2020 em diante o SNC-AP; a classificação económica é a mesma nas duas épocas. As rubricas mais recuadas são as de
      cima; as que a DGAL só separa mais tarde começam nesse ano (o Fundo de Equilíbrio Financeiro, o Fundo Social Municipal e a
      participação no IRS existem desde 2007). Os valores são os de cada ano, sem descontar a inflação. A receita não inclui o saldo
      do ano anterior. O investimento por tipo junta as obras em bens da câmara e em bens de domínio público (rubricas 07.01 e 07.03).
      {todas && " «Todas as câmaras» é a soma das contas publicadas."}
    </>
  );
}
