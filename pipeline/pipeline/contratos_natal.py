"""O Natal nos contratos públicos: iluminações, festas, cabazes, prendas e almoços, desde 2012. Lê-se na mesma passagem de contratos_lupa.py.

Um contrato entra quando o objeto fala do Natal; o que não é de festa fica de fora: exames pré-natais, férias e pausas letivas, refeições
escolares, a praia dos Reis Magos. A categoria sai das palavras do objeto (`categoria`), pela ordem em que estão. A época é a do ano escrito
no objeto ou, sem ele, a da data do contrato; de janeiro a março, a do ano anterior. Um contrato para vários anos conta inteiro no primeiro.

As pessoas singulares não aparecem pelo nome, como nos outros ficheiros dos contratos: nesses, o objeto também não sai.

Saída: data/contratos/natal.json. Cada contrato é [número no BASE, publicação, assinatura, época, categoria, entidade, empresa (-1 pessoa singular,
-2 vários, -3 de outro país), valor, objeto, locais, ano do ficheiro do BASE].
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from .contratos_recentes import locais

DIA = re.compile(r"\d{4}-\d{2}-\d{2}")
CATEGORIAS = ["luzes", "festas", "cabazes", "prendas", "mesa", "divulgacao", "outros"]
_NATAL = re.compile(r"\bnatal\b|\bnatal[íi]ci[oa]s?\b", re.I)
_FORA = re.compile(
    r"(?:pr[ée]|neo|p[óo]s|peri)[\s-]*(?:e\s+(?:neo|p[óo]s)[\s-]*)?natal|sa[úu]de\s+natal|torre\s+natal|casa\s+natal\b(?!\s+20)|natal\s*[,/-]\s*(?:rn|brasil|lisboa|faro)|f[ée]rias|interrup[çc]|pausas?\s+letiva|"
    r"refei[çc][õo]es\s+escolares|seguran[çc]a\s+rodovi|covid|confec?cionadas\s+aos\s+diversos|transporte\s+escolar|a[ée]re[ao]\b|viagem\s+e\s+alojamento|l[íi]ngua\s+portuguesa\s+em\s+natal|aeron[áa]utica", re.I)
# «Natal» também é nome de pessoa: entre um nome próprio e um apelido não é a festa
_PESSOA = re.compile(r"\b(?:ana|ant[óo]nio|artur|carlos|fernando|francisco|joana|jo[ãa]o|jorge|jos[ée]|lu[íi]s|manuel|maria|m[áa]rio|martim|miguel|paulo|pedro|rui|teresa)\s+natal\s+(?!em\b|de\b|d[ao]s?\b|na\b|no\b|e\b)[a-zà-ú]{3,}", re.I)
_CATEGORIA = [
    ("luzes", re.compile(r"ilumina|\bluz|luminos|ornament|decora|enfeit|[áa]rvores?\s+de\s+natal|pinheiro|estrelas?[\s-]+de[\s-]+natal|pres[ée]pio|instala[çc][ãa]o\s+p[úu]blica", re.I)),
    ("cabazes", re.compile(r"cabaz|apoio\s+(?:alimentar|social)|carenciad|bacalhau|g[ée]neros|bens\s+aliment|produtos\s+aliment|frutos\s+secos|azeite|\bmantas", re.I)),
    ("prendas", re.compile(r"prenda|brinqued|lembran[çc]a|\bofertas?\b|oferecer|cart(?:ão|ao|ões|oes)[\s-]*(?:presente|oferta|natal)|vales?\b|voucher|presentes?\b|brindes?|gift|bolo[\s-]*rei|bolos?[\s-]*rei|livros?\b|jogos?\b|puzzle|chocolate", re.I)),
    ("mesa", re.compile(r"almo[çc]o|jantar|\bceia|refei[çc]|catering|lanche|conv[íi]vio|restaura[çc][ãa]o", re.I)),
    ("festas", re.compile(r"anima[çc]|concerto|espet[áa]culo|espect[áa]culo|festa|festej|festival|programa|mercad|feira|vila[\s-]+natal|cidade\s+natal|terra\s+natal|aldeia|comboio|carross|pista|gelo|evento|insufl|parada|desfile|teatro|teatral|circo|\bsom\b|sonor|palco|tenda|stand|cinema|"
                          r"fim\s+d[eo]\s+ano|passagem\s+de\s+ano|ano\s+novo|pai\s+natal|m[úu]sic|banda|\bcoro\b|choir|gospel|orquestra|art[íi]st|\bgrupo\b|atua[çc]|m[áa]gic|divers[ãa]o|divers[õo]es|dinamiza|m[áa]quina|casinh|quiosque|bilhete|ingresso|"
                          r"l[úu]dic|cen[áa]ri|cenogr|mapping|photobooth|ateli|oficina|workshop|pirot|artif[íi]cio|estruturas?\b|duende|recreativ|contrata[çc][ãa]o\s+de|natal\s+(?:em|na|no)\s", re.I)),
    ("divulgacao", re.compile(r"publicid|publicit|campanha|divulga|promo[çc]|comunica[çc]|impress|gr[áa]fic|cartaz|postais|postal|filme|v[íi]deo|fotogr|\bspots?\b|r[áa]dio|televis|imprensa|design|marketing|an[úu]ncio|convites", re.I)),
]


def categoria(objeto: str) -> str:
    return next((c for c, r in _CATEGORIA if r.search(objeto)), "outros")


def e_de_natal(objeto: str) -> bool:
    return bool(_NATAL.search(objeto)) and not _FORA.search(objeto) and not _PESSOA.search(objeto)


def epoca(objeto: str, dia: str) -> int:
    """O ano escrito no objeto, se for o da data ou um dos vizinhos; senão, o da data (no primeiro trimestre, o anterior)."""
    ano, mes = int(dia[:4]), int(dia[5:7])
    escritos = [int(x) for x in re.findall(r"\b(20[12]\d)\b", objeto) if ano - 1 <= int(x) <= ano + 1]
    if escritos:
        return min(escritos)
    return ano - 1 if mes <= 3 else ano


class Natal:
    """`antes`: o que já estava guardado, para não perder os anos que não se voltam a ler. Os contratos dos ficheiros dos anos
    `reler` saem, porque esses ficheiros se leem outra vez por inteiro. contratos_ano_novo.py usa a mesma leitura, com outras regras."""

    CATEGORIAS = CATEGORIAS

    def entra(self, texto: str, dia: str, quem: str) -> bool:
        return e_de_natal(texto)

    def epoca(self, texto: str, dia: str) -> int:
        return epoca(texto, dia)

    def categoria(self, texto: str) -> str:
        return categoria(texto)

    def extra(self, texto: str) -> list:
        return []

    def __init__(self, antes: dict | None = None, reler: tuple[int, ...] = ()) -> None:
        self.linhas: dict[str, tuple] = {}
        for c in (antes or {}).get("contratos") or []:
            if c[10] in reler:
                continue
            n = antes["nomes"]
            self.linhas[c[0]] = (c[0], c[1], c[2], c[3], self.CATEGORIAS[c[4]], tuple(n[c[5]]), c[6] if c[6] < 0 else tuple(n[c[6]]), c[7], c[8], [antes["locais"][x] for x in c[9]], c[10], *c[11:])

    def juntar(self, c: dict) -> None:
        from .contratos_lupa import _coletiva, _lista, _nome, _num, chave, nif_valido

        texto = f"{c.get('objectoContrato') or ''} {c.get('descContrato') or ''}"
        ident, pub, adj, valor = str(c.get("idcontrato") or ""), (c.get("dataPublicacao") or "")[:10], _lista(c.get("adjudicante")), _num(c.get("precoContratual"))
        if not ident or not adj or not DIA.fullmatch(pub) or not valor:
            return
        dia = (c.get("dataCelebracaoContrato") or "")[:10]
        dia = dia if DIA.fullmatch(dia) else ""
        if not self.entra(texto, dia or pub, adj[0].get("descEntContrato") or ""):
            return
        venc = _lista(c.get("adjudicatarios"))
        semnome = [x for x in venc if not _coletiva(x.get("nifEntContrato") if nif_valido(x.get("nifEntContrato")) else "", x.get("descEntContrato") or "")]
        empresa = (-1 if any((x.get("codPaisEntContrato") or "PRT") == "PRT" for x in semnome) else -3) if semnome else -2 if len(venc) != 1 else (chave(venc[0]), _nome(venc[0].get("descEntContrato")))
        objeto = "" if semnome else _nome(c.get("objectoContrato")) or _nome(c.get("descContrato"))
        self.linhas[ident] = (ident, pub, dia, self.epoca(texto, dia or pub), self.categoria(texto), (chave(adj[0]), _nome(adj[0].get("descEntContrato"))), empresa,
                              round(valor), objeto if len(objeto) <= 140 else objeto[:139].rstrip() + "…", locais(c)[:8], int(c.get("Ano") or (dia or pub)[:4]), *self.extra(texto))

    def resumo(self) -> dict:
        nomes: dict[tuple, int] = {}
        sitios: dict[str, int] = {}

        def quem(x) -> int:
            return x if isinstance(x, int) else nomes.setdefault(x, len(nomes))

        linhas = [[*r[:4], self.CATEGORIAS.index(r[4]), quem(r[5]), quem(r[6]), r[7], r[8], [sitios.setdefault(x, len(sitios)) for x in r[9]], *r[10:]]
                  for r in sorted(self.linhas.values(), key=lambda r: (r[1], r[0]), reverse=True)]
        return {"categorias": self.CATEGORIAS, "nomes": [list(x) for x in nomes], "locais": list(sitios), "contratos": linhas}


def ler_guardado(pasta: Path, nome: str = "natal.json") -> dict | None:
    f = pasta / nome
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else None
