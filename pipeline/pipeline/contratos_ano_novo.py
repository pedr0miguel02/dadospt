"""A passagem de ano nos contratos públicos: fogo de artifício, concertos, palcos e concertos de Ano Novo, desde 2012. Lê-se na mesma passagem de
contratos_lupa.py, com a leitura de contratos_natal.py.

Um contrato entra quando o objeto fala da passagem de ano, do réveillon, da festa de fim de ano ou do Ano Novo. Ficam de fora o fim do ano letivo,
o material «até ao final do ano», as campanhas de segurança rodoviária e de saúde, as viagens e as corridas. Muitos contratos juntam o Natal ou o
Carnaval à passagem de ano, e o registo não separa os valores: levam uma marca (`junto`), para se poderem contar à parte.

A noite é a de 31 de dezembro do ano `época`: num contrato de «2025/2026», 2025. Sem os dois anos escritos, vale a data; de janeiro a março, o ano
anterior. Um contrato para várias passagens de ano conta inteiro na primeira.

Saída: data/contratos/passagem-de-ano.json, com as colunas de natal.json e, no fim, 1 se o contrato junta outras festas.
"""

from __future__ import annotations

import re
from pathlib import Path

from .contratos_natal import Natal

FICHEIRO = "passagem-de-ano.json"
CATEGORIAS = ["fogo", "concertos", "palco", "producao", "mesa", "seguranca", "divulgacao", "luzes", "anonovo", "outros"]
_SIM = re.compile(r"passage[mn]s?\s+d(?:[eo]\s+|[’'´`]\s*|\s+)ano\b|\br[ée]ve?i?ll?i?on\b|passagem\s+(?:de|do|para)\s+20\d\d\s*(?:[/-]|para|a)\s*(?:20)?\d\d", re.I)
_FIM = re.compile(r"\b(?:fim|final|fins)\s+d(?:[eo]\s+|[’'´`]\s*)ano\b", re.I)
_NOVO = re.compile(r"\bano\s+(?:novo|bom)\b|\bnovo\s+ano\b", re.I)
_NOITE = re.compile(r"\b31\s+(?:de\s+)?dezembro\b", re.I)
_FESTA = re.compile(r"fogo|pirot|piromus|concerto|espet[áa]c|espect[áa]c|festa|festej|festiv|comemora|celebra|anima[çc]|art[íi]st|m[úu]sic|\bbanda\b|orquestra|palco|\bdj\b|atua[çc]|actua[çc]|baile|jantar|\bceia|catering|"
                    r"\bgala\b|programa|evento|ilumina|\bnatal\b|bailado|[óo]pera|\bsom\b|\btenda|\bshow\b|teatro|\bcoro\b|brinde|cabaz|dan[çc]a|\bdrones?\b|produ[çc][ãa]o", re.I)
_NOITE_FESTA = re.compile(r"fogo\s+de|pirot|piromus|concerto|espet[áa]c|espect[áa]c|\bartista|\bbaile|\bshow\b|atua[çc][ãa]o|actua[çc][ãa]o", re.I)
_PERIODO = re.compile(r"(?:\b(?:a|at[ée]|e|ao)|[-–])\s*(?:o\s+)?(?:dia\s+)?31\s+(?:de\s+)?dezembro|per[íi]odo|1\s+de\s+janeiro\s+a", re.I)
_FORA = re.compile(
    r"at[ée]\s+(?:ao|o|a)?\s*(?:fim|final)\s+d[eo]\s+ano|\bano\s+(?:escolar|lec?tivo|econ[óo]mico|civil|fiscal|judicial|acad[ée]mico|hidrol|agr[íi]col|anterior)|(?:fim|final)\s+de\s+ano\s+(?:escolar|lec?tiv)|rodovi|\bansr\b|covid|f[ée]rias|"
    r"finalistas|\balunos\b|agrupamento\s+de\s+escolas|medicament|comprimid|\bcomp\b|\bmg\b|pacemaker|pr[óo]tese|consignação|\bviage(?:m|ns)\b|corrida|\btrail\b|s[ãa]o\s+silvestre|teambuilding|encontro\s+de\s+final|\blivro\b|\bposta(?:l|is)\b|"
    r"campanha\s+de\s+publicidade\s+(?:internacional|online)|subcampanha|res[íi]duos\s+urbanos|ofertas\s+institucionais", re.I)
_QUEM_FORA = re.compile(r"seguran[çc]a\s+rodovi|dire[çc][ãa]o-geral\s+da\s+sa[úu]de|unidade\s+local\s+de\s+sa[úu]de|centro\s+hospitalar|hospital|agrupamento\s+de\s+escolas|escola\s+(?:b[áa]sica|secund)|servi[çc]os\s+sociais", re.I)
_QUEM_FESTA = re.compile(r"munic[íi]p|c[âa]mara|freguesi|egeac|turismo|cultur", re.I)
_JUNTO = re.compile(r"\bnatal\b|natal[íi]ci|carnaval|p[áa]scoa|25\s+de\s+abril|s[ãa]o\s+martinho|butelo|em\s+honra|festas?\s+d[aeo]s?\s+(?:cidade|vila|concelho)|"
                    r"\be\s+(?:d[aeo]\s+)?(?:passagem|fim|final)\s+d[eo]|e\s+eventos\s+a\s+realizar|final\s+four|cantar(?:es)?\s+(?:[àa]s|aos|d[eo])|\breis\b", re.I)
_CATEGORIA = [
    ("seguranca", re.compile(r"^.{0,60}\bservi[çc]os?\s+(?:de\s+)?(?:vigil[âa]n|seguran[çc]|limpeza|preven[çc])", re.I)),
    ("palco", re.compile(r"^.{0,45}\b(?:aluguer|loca[çc][ãa]o|fornecimento\s+tempor[áa]rio)\b.{0,90}(?:palco|\bsom\b|\bluz|tenda|estrutura|gerador|equipament|ecr[ãa]|audiovis)", re.I)),
    ("anonovo", re.compile(r"concerto\w*\b.{0,60}\b(?:ano\s+novo|novo\s+ano|ano\s+bom)|(?:gala|recital|[óo]pera|bailado|orquestra|filarm[óo]nica)\b.{0,40}\b(?:de|do)\s+(?:ano\s+novo|novo\s+ano)|ano\s+novo.{0,30}(?:orquestra|filarm|sinf[óo]nic)", re.I)),
    ("fogo", re.compile(r"\bfogo|pirot|piromus|\bdrones?\b|v[íi]deo\s*mapping", re.I)),
    ("luzes", re.compile(r"ilumina[çc](?:[ãa]o|[õo]es)\s+(?:de\s+natal|decorat|festiv|ornament|p[úu]blica|das?\s+festa|das?\s+quadra|natal)|motivos\s+decorativos|decora[çc]|ornament", re.I)),
    ("concertos", re.compile(r"concerto|espet[áa]c|espect[áa]c|art[íi]st|\bbandas?\b|\bdj'?s?\b|atua[çc]|actua[çc]|\bbaile|anima[çc][ãa]o|m[úu]sic|\bshow\b|\bgrupo\b|orquestra|cachet|\btour\b|\bcantor|contrata[çc][ãa]o\s+d[eoa]s?\s+(?!servi|bens|meios|equip|seguran|empresa|alug|loca|palco|som)[A-ZÀ-Ý]", re.I)),
    ("seguranca", re.compile(r"seguran[çc]a|vigil[âa]ncia|limpeza|sanit[áa]ri|\bwc|bombeiro|ambul[âa]ncia|socorro|preven[çc][ãa]o|barreiras?|veda[çc]|policiament|evacua", re.I)),
    ("palco", re.compile(r"palco|\bsom\b|\bluz(?:es)?\b|sonor|\btendas?\b|gerador|ecr[ãa]|estruturas?|contentor|camarim|camarins|aluguer|loca[çc][ãa]o|audiovis|el[ée]tric|el[ée]ctric|v[íi]deo", re.I)),
    ("mesa", re.compile(r"jantar|\bceia|catering|refei[çc]|almo[çc]o|bebidas?|espumante|champ|\bpassas\b|\bbar\b|restaura[çc]", re.I)),
    ("divulgacao", re.compile(r"divulga|promo[çc]|publicid|publicit|campanha|comunica[çc]|impress|gr[áa]fic|cartaz|transmiss|r[áa]dio|\brfm\b|televis|design|identidade", re.I)),
    ("producao", re.compile(r"produ[çc]|organiza[çc]|realiza[çc]|programa|evento|festa|festej|comemora|celebra|dinamiza", re.I)),
]


def categoria(objeto: str) -> str:
    return next((c for c, r in _CATEGORIA if r.search(objeto)), "outros")


def _limpo(texto: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", texto))


def e_passagem(objeto: str, dia: str, quem: str) -> bool:
    t = _limpo(objeto)
    if _FORA.search(t) or _QUEM_FORA.search(quem):
        return False
    if _SIM.search(t):
        return True
    epoca_da_festa = dia[5:] >= "10-15" or dia[5:] <= "01-31"
    if _FIM.search(t) or _NOVO.search(t):
        return bool(_FESTA.search(t)) or (epoca_da_festa and bool(_QUEM_FESTA.search(quem)))
    return bool(epoca_da_festa and _NOITE.search(t) and _NOITE_FESTA.search(t) and not _PERIODO.search(t))


def epoca(objeto: str, dia: str) -> int:
    """O ano da noite de 31 de dezembro: o primeiro de dois anos seguidos escritos no objeto («2025/2026», «24-25»), se for o da data ou um dos
    vizinhos; senão, o da data (até março, o anterior)."""
    ano, mes = int(dia[:4]), int(dia[5:7])
    for a, b in re.findall(r"\b(?:20)?([12]\d)\s*(?:[/_–-]|para|a)\s*(?:20)?([123]\d)\b", objeto):
        if int(b) == int(a) + 1 and abs(2000 + int(a) - ano) <= 1:
            return 2000 + int(a)
    return ano - 1 if mes <= 3 else ano


class AnoNovo(Natal):
    CATEGORIAS = CATEGORIAS

    def entra(self, texto: str, dia: str, quem: str) -> bool:
        return e_passagem(texto, dia, quem)

    def epoca(self, texto: str, dia: str) -> int:
        return epoca(texto, dia)

    def categoria(self, texto: str) -> str:
        return categoria(texto)

    def extra(self, texto: str) -> list:
        return [int(bool(_JUNTO.search(_limpo(texto))))]


def ler_guardado(pasta: Path) -> dict | None:
    from .contratos_natal import ler_guardado as ler
    return ler(pasta, FICHEIRO)
