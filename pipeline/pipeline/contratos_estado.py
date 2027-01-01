"""Os contratos dos três últimos anos, um a um, na forma mais curta que ainda permite refazer toda a análise (contratos_lupa.py).

Porque existem estes ficheiros: a análise compara três anos de contratos, e os ficheiros do IMPIC que os têm saem cerca de uma vez por
semana e nem sempre se conseguem descarregar. Guardados assim, a análise refaz-se todos os dias com os contratos que entretanto se
publicaram no Portal BASE (contratos_base.py), pelas mesmas funções e com o mesmo resultado que daria um ficheiro com todos.

Ficam em base-<ano do ficheiro>-<mês><a ou b>.json (a quinzena da assinatura). Cada um traz as suas listas de nomes e de textos, e cada contrato é:
[número no BASE, publicação, assinatura, valor, procedimento, tipos de contrato, número do procedimento, artigo invocado, regime, NUTS da
entidade, entidade, vencedores, CPV, preço pago, prazo em dias, preço-base, concorrentes, convidadas, objeto, causa da alteração do preço].
O procedimento, os tipos, o artigo, o regime, a NUTS e a causa são lugares em «textos»; a entidade e as empresas, em «nomes» ([NIF, nome]).
Nos concorrentes e nas convidadas vem primeiro quantos são ao todo; -1 quer dizer que ainda não se sabe (um concurso ou uma consulta prévia
lidos na exportação do Portal BASE, que não os traz).

As pessoas singulares nunca têm nome: um vencedor é -1, e um concorrente ou um convidado só conta. Nos contratos com pessoas singulares, o
objeto também não se guarda, porque muitas vezes traz o nome.
"""

from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

from .contratos import _coletiva, _lista, _num, nome_certo

PREFIXO = "base-"
OBJETO = 140
CAUSA = 160
SINGULAR = -1


class Tabelas:
    def __init__(self) -> None:
        self.nomes: list[list[str]] = []
        self.textos: list[str] = []
        self._n: dict[tuple[str, str], int] = {}
        self._t: dict[str, int] = {}

    def nome(self, nif: str, nome: str) -> int:
        i = self._n.get((nif, nome))
        if i is None:
            i = self._n[(nif, nome)] = len(self.nomes)
            self.nomes.append([nif, nome])
        return i

    def texto(self, t: str) -> int:
        i = self._t.get(t)
        if i is None:
            i = self._t[t] = len(self.textos)
            self.textos.append(t)
        return i


def compactar(c: dict, t: Tabelas) -> list:
    """Um contrato com os campos do ficheiro do IMPIC (ou de contratos_base.como_no_ficheiro) → a linha que se guarda."""
    from .contratos_lupa import CONCORRENTE, PRAZO_MAXIMO, _nome, nif_valido

    def quem(nif: str | None, nome: str | None) -> int:
        """O lugar da empresa em «nomes», ou SINGULAR. As empresas sem NIF português válido entram pelo nome."""
        nif = (nif or "").strip()
        nif = nif if nif_valido(nif) else ""
        return t.nome(nif, _nome(nome)) if _coletiva(nif, nome or "") else SINGULAR

    adj = (_lista(c.get("adjudicante")) or [None])[0]
    nif = ((adj or {}).get("nifEntContrato") or "").strip()
    venc = [quem(x.get("nifEntContrato"), x.get("descEntContrato")) for x in _lista(c.get("adjudicatarios"))]
    conc = _lista(c.get("concorrentes"))
    sabidos = sorted({i for x in conc if isinstance(x, str) and (m := CONCORRENTE.match(x)) and nif_valido(m[1]) and (i := quem(m[1], m[2])) >= 0})
    conv = _lista(c.get("entidadesConvidadas"))
    chamados = sorted({i for x in conv if isinstance(x, dict) and nif_valido((x.get("NIPCEntidade") or "").strip()) and (i := quem(x["NIPCEntidade"], x.get("Entidade"))) >= 0})
    prazo = c.get("prazoExecucao")
    num = lambda v: int(x) if (x := round(_num(v), 2)) == int(x) else x  # noqa: E731
    return [
        str(c.get("idcontrato") or ""), (c.get("dataPublicacao") or "")[:10], (c.get("dataCelebracaoContrato") or "")[:10], num(c.get("precoContratual")), t.texto((c.get("tipoprocedimento") or "").strip()),
        t.texto("|".join(_lista(c.get("tipoContrato")))), str(c.get("idprocedimento") or ""), t.texto(c.get("fundamentacao") or ""), t.texto(c.get("regime") or ""), t.texto(((adj or {}).get("NUTsCod") or c.get("regiaoDoLocal") or "")[:3]),
        t.nome(nif if nif_valido(nif) else "", _nome(adj.get("descEntContrato"))) if adj else -1, venc, ((_lista(c.get("CPV")) or [{}])[0].get("cpvID") or "")[:8], num(c.get("PrecoTotalEfetivo")),
        prazo if isinstance(prazo, int) and 0 < prazo < PRAZO_MAXIMO else 0, num(c.get("precoBaseProcedimento")),
        [-1] if c.get("porAbrir") else [len(conc), *sabidos], [-1] if c.get("porAbrir") else [len(conv), *chamados],
        "" if SINGULAR in venc else _nome(c.get("objectoContrato"))[:OBJETO], t.texto(_nome(c.get("CausasAlteraPreco"))[:CAUSA]),
    ]


def contrato(r: list, nomes: list, textos: list) -> dict:
    """O contrário de `compactar`: o contrato com os nomes dos campos do ficheiro."""
    def gente(i: int) -> dict:
        return {"nifEntContrato": nomes[i][0], "descEntContrato": nome_certo(*nomes[i])} if i >= 0 else {"nifEntContrato": "", "descEntContrato": ""}

    return {
        "idcontrato": r[0], "dataPublicacao": r[1], "dataCelebracaoContrato": r[2], "precoContratual": r[3], "tipoprocedimento": textos[r[4]], "tipoContrato": [x for x in textos[r[5]].split("|") if x],
        "idprocedimento": r[6], "fundamentacao": textos[r[7]], "regime": textos[r[8]], "adjudicante": [{**gente(r[10]), "NUTsCod": textos[r[9]]}] if r[10] >= 0 else [], "adjudicatarios": [gente(i) for i in r[11]],
        "CPV": [{"cpvID": r[12]}] if r[12] else [], "PrecoTotalEfetivo": r[13], "prazoExecucao": r[14] or None, "precoBaseProcedimento": r[15],
        "concorrentes": [f"{nomes[i][0]}-{nomes[i][1]}" for i in r[16][1:]] + [""] * (r[16][0] - len(r[16]) + 1),
        "entidadesConvidadas": [{"NIPCEntidade": nomes[i][0], "Entidade": nomes[i][1]} for i in r[17][1:]] + [{}] * (r[17][0] - len(r[17]) + 1),
        "objectoContrato": r[18], "CausasAlteraPreco": textos[r[19]], **({"porAbrir": True} if r[16][0] < 0 else {}),
    }


class Estado:
    """Guarda os contratos à medida que os ficheiros anuais se leem (o mesmo papel de Recentes ou de Alteracoes em ler_ano)."""

    def __init__(self) -> None:
        self.meses: dict[tuple[int, str], tuple[Tabelas, list[list]]] = defaultdict(lambda: (Tabelas(), []))

    def juntar(self, ano: int, c: dict) -> None:
        dia = c.get("dataCelebracaoContrato") or c.get("dataPublicacao") or ""
        t, linhas = self.meses[(ano, (dia[5:7] or "00") + ("b" if dia[8:10] > "15" else "a"))]
        linhas.append(compactar(c, t))

    def gravar(self, pasta: Path, feitos: dict[int, str], anos: list[int]) -> None:
        """Escreve os anos lidos e apaga os que já saíram da janela de três anos. `feitos`: até que dia vai o ficheiro de cada ano."""
        from .parlamento import _gravar

        escritos = set()
        for (ano, mes), (t, linhas) in sorted(self.meses.items()):
            nome = f"{PREFIXO}{ano}-{mes}.json"
            escritos.add(nome)
            _gravar(pasta / nome, {"ano": ano, "ate": feitos[ano], "nomes": t.nomes, "textos": t.textos, "contratos": sorted(linhas, key=lambda r: (r[0].zfill(12)))})
        lidos = {ano for ano, _ in self.meses}
        for f in pasta.glob(f"{PREFIXO}20*.json"):
            ano = int(f.name[len(PREFIXO):][:4])
            if f.name not in escritos and (ano in lidos or ano not in anos):
                f.unlink()


def anos_guardados(pasta: Path) -> list[int]:
    return sorted({int(f.name[len(PREFIXO):][:4]) for f in pasta.glob(f"{PREFIXO}20*.json")})


def ler(pasta: Path, anos: list[int] | None = None):
    """(ano do ficheiro, até que dia ele vai, contrato), um a um. `anos`: só esses."""
    for f in sorted(pasta.glob(f"{PREFIXO}20*.json")):
        if anos is not None and int(f.name[len(PREFIXO):][:4]) not in anos:
            continue
        d = json.loads(f.read_text(encoding="utf-8"))
        for r in d["contratos"]:
            yield d["ano"], d["ate"], contrato(r, d["nomes"], d["textos"])
