"""Cópia guardada de cada indicador do catálogo do INE, para o site abrir logo.

O site mostra cerca de 6 700 indicadores do INE sem página própria (ver web/lib/ine.ts). Pedir
tudo ao INE quando alguém abre a página deixa o leitor à espera (o INE às vezes demora dezenas de
segundos, ou não responde). Por isso, aqui guarda-se, de cada indicador, a escolha que a página
mostra ao abrir: os metadados com todos os períodos e só a categoria por omissão de cada outra
dimensão (Portugal no território, o total nas outras), e os valores dessa escolha em todos os
períodos. O site mostra esta cópia de imediato e confirma no INE em segundo plano.

Grava data/ine/<código>.json, com as respostas do INE quase como vêm (só sem os campos que o site
não usa), para o site as ler com o mesmo código com que lê as respostas pedidas na hora:

    {"codigo": "0008074", "lido": "2026-12-10T22:00:00Z", "atualizado_catalogo": "2026-11-30",
     "meta": {...pindicaMeta.jsp...}, "valores": [{"Dados": {...}}, ...]}

Um indicador que o INE recusa fica com {"codigo", "lido", "erro"}, para não se repetir a cada hora.

Quando o INE muda as regiões (NUTS de 2013 para as de 2024), a base ou a CAE, publica o mesmo indicador com um
código novo, que começa com dois a quatro anos, e deixa de atualizar o antigo. A cópia do novo leva então, em
"antes", os períodos anteriores do antigo (ver encadear), se nos períodos em comum os valores forem os mesmos.

Quais se pedem, por esta ordem, até ao fim do tempo dado: os que ainda não têm cópia; os que o
INE atualizou depois da cópia (pela data do catálogo); os de cópia mais antiga, se passar de
DIAS_ATE_RENOVAR. Os que deixaram de ser atualizados ou são projeções saem (as mesmas regras que
continuaAtualizado em web/lib/ine.ts).

    python -m pipeline resumos-ine --minutos 45
"""

from __future__ import annotations

import json
import os
import re
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .adapters import RespostaInesperada
from .adapters.ine import URL, URL_META, _AvariaINE, _indicador, _periodos
from .rede import Cliente, FonteIndisponivel, PedidoInvalido

PASTA = Path("data") / "ine"
PERIODOS_POR_PEDIDO = 150
# Os indicadores que o INE atualiza renovam-se no dia seguinte (data do catálogo); os outros, por segurança, ao
# fim de 30 dias (com 7 dias, os cerca de 6 700 indicadores não cabiam nos 40 minutos diários).
DIAS_ATE_RENOVAR = 30
DIAS_ATE_REPETIR_ERRO = 7
TRABALHADORES = 3

# Meses, depois do fim do último período, até um indicador contar como deixado de atualizar
# (igual a MESES_SEM_ATUALIZAR em web/lib/ine.ts).
MESES_SEM_ATUALIZAR = {
    "Mensal": 12, "Mensal acumulado": 12, "Semanal": 12, "Trimestral": 15, "Semestral": 18, "Anual": 36,
    "Bienal": 48, "Trienal": 60, "Quadrienal": 72, "Quinquenal": 84, "Sexenal": 96, "Decenal": 144,
    "Não periódica": 72,
}

CAMPOS_META = ("IndicadorCod", "IndicadorNome", "Periodic", "UnidadeMedida", "Potencia10", "PrecisaoDecimal", "Nota",
               "DataUltimaAtualizacao", "DataUltimoAtualizacao")
CAMPOS_CATEGORIA = ("dim_num", "categ_cod", "categ_dsg", "categ_ord", "categ_nivel")
CAMPOS_VALOR = ("geocod", "valor", "ind_string", "sinal_conv", "sinal_conv_desc")
RE_DIM = re.compile(r"^dim_\d+$")


# --- Que indicadores ---------------------------------------------------------------------------

def fim_do_periodo(codigo: str) -> tuple[int, int] | None:
    """Ano e mês em que acaba o último período ("S5A20263" → (2026, 9))."""
    if m := re.fullmatch(r"S3A(\d{4})(\d{2})", codigo) or re.fullmatch(r"S18A(\d{4})(\d{2})", codigo):
        return int(m[1]), int(m[2])
    if m := re.fullmatch(r"S5A(\d{4})([1-4])", codigo):
        return int(m[1]), int(m[2]) * 3
    if m := re.fullmatch(r"S6A(\d{4})([12])", codigo):
        return int(m[1]), int(m[2]) * 6
    if m := re.fullmatch(r"S13A(\d{4})(\d{2})(\d{2})", codigo):
        return int(m[1]), int(m[2])
    if m := re.match(r"1A(\d{4})(\d{2})", codigo):
        return int(m[1]), min(12, -(-int(m[2]) * 100 // 435))
    anos = [int(a) for a in re.findall(r"(?:19|20)\d{2}", codigo)]
    return (max(anos), 12) if anos else None


def no_site(catalogo: dict, i: list, hoje: datetime) -> bool:
    """O indicador continua a ser atualizado e não é uma projeção (os que o site mostra)."""
    if re.search(r"proje[cç][õo]es", i[1], re.I):
        return False
    f = fim_do_periodo(i[5])
    if not f:
        return False
    meses = hoje.year * 12 + hoje.month - (f[0] * 12 + f[1])
    return meses <= MESES_SEM_ATUALIZAR.get(catalogo["periodicidades"][i[3]], 36)


def _ler(caminho: Path) -> dict | None:
    try:
        return json.loads(caminho.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def _outra_categoria(g: dict) -> bool:
    """Uma cópia com uma categoria que já não é a escolhida por omissão: a secção T das atividades económicas em vez do total, ou o
    1.º quartil em vez da mediana (as recolhas até 28 de dezembro de 2026)."""
    for grupo in ((g.get("meta") or {}).get("Dimensoes") or {}).get("Categoria_Dim") or []:
        for lista in grupo.values():
            for c in lista or []:
                if str(c.get("dim_num")) not in ("1", "2") and str(c.get("categ_cod", "")).strip() == "T" \
                        and str(c.get("categ_nivel") or "1") != "1" and "tot" not in str(c.get("categ_dsg", "")).lower():
                    return True
                if str(c.get("categ_dsg", "")).strip() == "1.º quartil":
                    return True
    return False


def tarefas(catalogo: dict, pasta: Path, hoje: datetime, prioridade: frozenset[str] = frozenset(),
            so_estes: frozenset[str] | None = None) -> tuple[list[str], list[Path]]:
    """Códigos a pedir, por ordem de prioridade, e ficheiros de indicadores que já não estão no site.

    `so_estes`: os códigos que o site mostra (ver codigos_do_site); os outros não se copiam e as cópias
    que existam saem. Entre os que ainda não têm cópia e os que o INE atualizou, vêm primeiro os das
    listas do site (`prioridade`)."""
    vivos = {i[0]: i for i in catalogo["indicadores"] if no_site(catalogo, i, hoje) and (so_estes is None or i[0] in so_estes)}
    sem_copia, atualizados, antigos = [], [], []
    for codigo, i in vivos.items():
        g = _ler(pasta / f"{codigo}.json")
        if not g:
            sem_copia.append(codigo)
            continue
        lido = datetime.fromisoformat(str(g.get("lido", "1970-01-01T00:00:00+00:00")).replace("Z", "+00:00"))
        if g.get("erro"):
            if hoje - lido > timedelta(days=DIAS_ATE_REPETIR_ERRO):
                antigos.append((lido, codigo))
        elif str(i[6]) > str(g.get("atualizado_catalogo", "")) or _outra_categoria(g):
            atualizados.append(codigo)
        elif hoje - lido > timedelta(days=DIAS_ATE_RENOVAR):
            antigos.append((lido, codigo))
    retirar = [f for f in pasta.glob("*.json") if f.stem not in vivos] if pasta.exists() else []
    primeiro = lambda lista: [c for c in lista if c in prioridade] + [c for c in lista if c not in prioridade]
    return primeiro(sem_copia) + primeiro(atualizados) + [c for _, c in sorted(antigos)], retirar


# --- O pedido de cada indicador ----------------------------------------------------------------

def categoria_por_omissao(num: int, categorias: list[dict]) -> str:
    """Portugal no território, o total nas outras; senão a primeira do nível mais largo (igual a
    categoriaPorOmissao em web/lib/ine.ts)."""
    cods = {str(c.get("categ_cod", "")).strip() for c in categorias}
    if num == 2 and "PT" in cods:
        return "PT"

    def nivel(c: dict) -> int:
        try:
            return int(c.get("categ_nivel") or 1)
        except ValueError:
            return 1

    def ordem(c: dict) -> tuple[int, str]:
        try:
            return int(c.get("categ_ord") or 0), str(c.get("categ_cod", ""))
        except ValueError:
            return 0, str(c.get("categ_cod", ""))

    minimo = min(nivel(c) for c in categorias)
    largas = [c for c in categorias if nivel(c) == minimo]
    # O código «T» é o total, exceto nas atividades económicas (CAE), em que é a secção T e o total é «TOT»:
    # só conta quando está no nível mais largo
    if any(str(c.get("categ_cod", "")).strip() == "T" for c in largas):
        return "T"
    # Nos quartis, a mediana; nas outras, a primeira do nível mais largo
    mediana = [c for c in largas if str(c.get("categ_dsg", "")).strip() == "2.º quartil"]
    return str((mediana or sorted(largas, key=ordem))[0].get("categ_cod", "")).strip()


def _categorias(meta: dict) -> dict[int, list[dict]]:
    por_dim: dict[int, dict[str, dict]] = {}
    for grupo in (meta.get("Dimensoes") or {}).get("Categoria_Dim") or []:
        for chave, lista in (grupo or {}).items():
            # O INE às vezes escreve o código com pontos («7112.1») e só aceita nos pedidos de valores o
            # código sem eles, que é o que vai no nome do grupo («Dim_Num3_71121»): usa-se esse.
            do_grupo = re.match(r"^Dim_Num\d+_(.+)$", str(chave))
            for c in lista or []:
                try:
                    num = int(c.get("dim_num"))
                except (TypeError, ValueError):
                    continue
                cod = str(c.get("categ_cod") or "").strip()
                if do_grupo and do_grupo.group(1) != cod and do_grupo.group(1) == re.sub(r"[.\s]", "", cod):
                    c = {**c, "categ_cod": do_grupo.group(1)}
                    cod = do_grupo.group(1)
                if cod:
                    por_dim.setdefault(num, {}).setdefault(cod, {k: c[k] for k in CAMPOS_CATEGORIA if k in c})
    return {n: list(d.values()) for n, d in por_dim.items()}


def resumo(cliente: Cliente, codigo: str, atualizado_catalogo: str, agora: datetime) -> dict:
    """Metadados e valores da escolha por omissão, em todos os períodos."""
    meta = _indicador(cliente.obter(URL_META, params={"varcd": codigo, "lang": "PT"}))
    categorias = _categorias(meta)
    if not categorias.get(1):
        raise PedidoInvalido("metadados sem a lista de períodos")
    escolhas = {n: categoria_por_omissao(n, cats) for n, cats in categorias.items() if n >= 2 and cats}
    # Metadados como o INE os escreve, com todos os períodos e só a categoria escolhida nas outras
    guardar_meta = {k: meta[k] for k in CAMPOS_META if k in meta}
    guardar_meta["Dimensoes"] = {
        "Descricao_Dim": (meta.get("Dimensoes") or {}).get("Descricao_Dim") or [],
        "Categoria_Dim": [{f"Dim_Num{n}": [c for c in cats if n == 1 or str(c.get("categ_cod", "")).strip() == escolhas.get(n)]}
                          for n, cats in sorted(categorias.items())],
    }
    periodos = _periodos(meta)
    valores = []
    for i in range(0, len(periodos), PERIODOS_POR_PEDIDO):
        params = {"op": "2", "varcd": codigo, "lang": "PT", "Dim1": ",".join(periodos[i:i + PERIODOS_POR_PEDIDO])}
        params.update({f"Dim{n}": cod for n, cod in escolhas.items()})
        dados = _indicador(cliente.obter(URL, params=params)).get("Dados")
        if not isinstance(dados, dict):
            raise PedidoInvalido("resposta sem 'Dados'")
        valores.append({"Dados": {rotulo: [{k: v for k, v in reg.items() if k in CAMPOS_VALOR or RE_DIM.match(k)} for reg in regs or []]
                                  for rotulo, regs in dados.items()}})
    return {"codigo": codigo, "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), "atualizado_catalogo": atualizado_catalogo,
            "meta": guardar_meta, "valores": valores}


def _gravar(caminho: Path, dados: dict) -> None:
    caminho.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=caminho.parent, suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, separators=(",", ":"))
    os.chmod(tmp, 0o644)
    os.replace(tmp, caminho)


# --- O mesmo indicador com um código novo ----------------------------------------------------------

# Diferença máxima, nos períodos em comum, entre a versão antiga e a nova (o INE só revê a nova)
TOLERANCIA_ENCADEAR = 0.005
# Unidades que o INE escreve com a escala errada (também usadas pelo site)
CORRECOES = json.loads((Path(__file__).resolve().parents[2] / "web" / "lib" / "ine-correcoes.json").read_text(encoding="utf-8"))
TOTAIS = {"portugal", "total", "hm", "tot"}


def _sem_versao(texto: str) -> str:
    """Nome ou dimensões sem o que muda de versão para versão: a série, a base, as NUTS e a CAE."""
    t = re.sub(r"\((?:s[ée]rie|base) [^)]*?-\s*", "(", texto.lower())
    t = re.sub(r"\((?:s[ée]rie|base) \d{4}\)", "", t)
    t = re.sub(r"\(nuts[^)]*\)", "", t)
    t = re.sub(r"cae rev\.?\s*\d", "cae", t)
    return re.sub(r"[\s,.\-–]+", " ", t).strip()


def _por_omissao(g: dict) -> dict[int, dict]:
    """A categoria que a cópia tem em cada dimensão (a do território é a 2)."""
    return {n: cats[0] for n, cats in _categorias(g["meta"]).items() if n >= 2 and cats}


def _valores(g: dict) -> dict[str, float]:
    """Rótulo do período → valor da cópia."""
    r = {}
    for bloco in g.get("valores") or []:
        for rotulo, regs in (bloco.get("Dados") or {}).items():
            for reg in regs or []:
                try:
                    r[rotulo.strip()] = float(str(reg.get("valor", "")).replace(",", "."))
                except ValueError:
                    continue
    return r


def anteriores(novo: dict, antigo: dict) -> dict | None:
    """Os períodos do código antigo anteriores aos do novo, escritos como os do novo; None se os dois não forem o mesmo.

    São o mesmo quando têm a mesma unidade e a mesma escolha por omissão e, em todos os períodos em comum, o mesmo valor. Se as
    dimensões não forem as mesmas (o novo tem forma jurídica em vez de escalão de pessoal), só contam se mostrarem o total."""
    a, b = _por_omissao(antigo), _por_omissao(novo)
    nome = lambda c: _sem_versao(str(c.get("categ_dsg", "")))  # noqa: E731
    mesmas = set(a) == set(b) and all(nome(a[n]) == nome(b[n]) for n in b)
    if not mesmas and not all(nome(c) in TOTAIS for c in [*a.values(), *b.values()]):
        return None
    escala = lambda g: str(CORRECOES.get(g["codigo"], {}).get("potencia", g["meta"].get("Potencia10") or 0))  # noqa: E731
    if escala(antigo) != escala(novo) or any(str(antigo["meta"].get(k)) != str(novo["meta"].get(k)) for k in ("UnidadeMedida", "Periodic")):
        return None
    va, vb = _valores(antigo), _valores(novo)
    comuns = va.keys() & vb.keys()
    if len(comuns) < (1 if mesmas else 2) or any(abs(va[p] - vb[p]) > TOLERANCIA_ENCADEAR * max(abs(va[p]), abs(vb[p])) for p in comuns):
        return None
    # A ordem dos períodos é a data em que começam («20220101»)
    ordem = lambda c: str(c.get("categ_ord", ""))  # noqa: E731
    if not all(re.fullmatch(r"\d{8}", ordem(c)) for g in (antigo, novo) for c in _categorias(g["meta"])[1]):
        return None
    primeiro = min(map(ordem, _categorias(novo["meta"])[1]))
    herdado = antigo.get("antes") or {}
    periodos = [c for c in [*(herdado.get("periodos") or []), *_categorias(antigo["meta"])[1]] if ordem(c) < primeiro]
    nomes = {str(c.get("categ_dsg", "")).strip() for c in periodos}
    # Escritos como os do novo: o território e as outras dimensões com os códigos dele
    codigos = {"geocod" if n == 2 else f"dim_{n}": c["categ_cod"] for n, c in b.items()}
    dados = {}
    for bloco in [*(herdado.get("valores") or []), *(antigo.get("valores") or [])]:
        for rotulo, regs in (bloco.get("Dados") or {}).items():
            if rotulo.strip() in nomes and regs:
                dados[rotulo] = [{**{k: v for k, v in reg.items() if k in CAMPOS_VALOR}, **codigos} for reg in regs]
    if not dados:
        return None
    return {"codigo": antigo["codigo"], "periodos": sorted(periodos, key=ordem), "valores": [{"Dados": dados}]}


def encadear(raiz: Path) -> int:
    """Junta às cópias dos códigos novos os períodos anteriores do código que substituíram; devolve quantas mudaram."""
    catalogo = json.loads((raiz / "catalogo" / "ine-indicadores.json").read_text(encoding="utf-8"))
    pasta = raiz / PASTA
    versoes: dict[tuple, list] = {}
    for i in catalogo["indicadores"]:
        if fim_do_periodo(i[5]) and (pasta / f"{i[0]}.json").exists():
            versoes.setdefault((_sem_versao(i[1]), i[3]), []).append(i)
    mudaram = 0
    for grupo in versoes.values():
        if len(grupo) < 2:
            continue
        # Do que acaba mais cedo para o que acaba mais tarde: o do meio já leva o que herdou
        grupo.sort(key=lambda i: (fim_do_periodo(i[5]), str(i[6]), i[0]))
        for n, i in enumerate(grupo):
            novo = _ler(pasta / f"{i[0]}.json")
            if not novo or novo.get("erro") or not novo.get("meta"):
                continue
            melhor = None
            for j in grupo[:n]:
                antigo = _ler(pasta / f"{j[0]}.json")
                if fim_do_periodo(j[5]) == fim_do_periodo(i[5]) or not antigo or antigo.get("erro") or not antigo.get("meta"):
                    continue
                r = anteriores(novo, antigo)
                if r and (not melhor or len(r["periodos"]) > len(melhor["periodos"])):
                    melhor = r
            if melhor and melhor != novo.get("antes"):
                _gravar(pasta / f"{i[0]}.json", {**novo, "antes": melhor})
                mudaram += 1
    return mudaram


URL_CODIGOS = "https://www.lusometro.pt/dados/ine-codigos.json"


def codigos_do_site(cliente_fabrica=Cliente) -> tuple[frozenset[str], frozenset[str] | None]:
    """Os códigos do INE que o site publicado mostra (web/app/dados/ine-codigos.json): os das listas
    e todos. Sem resposta do site, não se restringe nada (copia-se tudo, como antes).

    "Todos" inclui os que só ficam de fora por terem poucos valores ("poucos_valores"): a cópia desses
    mantém-se e renova-se. Se se apagasse, o site voltava a mostrá-los no dia seguinte (sem cópia não se
    sabe quantos valores têm) e o número de indicadores oscilava de um dia para o outro."""
    try:
        with cliente_fabrica() as cliente:
            dados = json.loads(cliente.obter(URL_CODIGOS).texto)
        lista = frozenset(dados["lista"])
        todos = frozenset(dados["todos"]) | frozenset(dados.get("poucos_valores") or [])
        if len(todos) < 100:
            raise ValueError("lista de códigos curta demais")
        return lista, todos
    except Exception:  # noqa: BLE001 — o site em baixo não deve parar as cópias
        return frozenset(), None


def atualizar(raiz: Path, minutos: float, trabalhadores: int = TRABALHADORES, cliente_fabrica=Cliente) -> dict:
    """Pede ao INE as cópias em falta ou antigas até acabar o tempo; devolve as contas."""
    catalogo = json.loads((raiz / "catalogo" / "ine-indicadores.json").read_text(encoding="utf-8"))
    pasta = raiz / PASTA
    agora = datetime.now(timezone.utc)
    prioridade, so_estes = codigos_do_site(cliente_fabrica)
    fila, retirar = tarefas(catalogo, pasta, agora, prioridade, so_estes)
    for f in retirar:
        f.unlink()
    datas = {i[0]: str(i[6]) for i in catalogo["indicadores"]}
    fim = time.monotonic() + minutos * 60
    contas = {"pedidos": len(fila), "gravados": 0, "recusados": 0, "sem_resposta": 0, "retirados": len(retirar)}
    trinco = threading.Lock()
    proximo = iter(fila)

    def trabalhar() -> None:
        with cliente_fabrica() as cliente:
            while time.monotonic() < fim:
                with trinco:
                    codigo = next(proximo, None)
                if codigo is None:
                    return
                momento = datetime.now(timezone.utc)
                try:
                    dados = resumo(cliente, codigo, datas.get(codigo, ""), momento)
                    chave = "gravados"
                except PedidoInvalido as e:
                    dados = {"codigo": codigo, "lido": momento.strftime("%Y-%m-%dT%H:%M:%SZ"), "erro": str(e)[:300]}
                    chave = "recusados"
                except (FonteIndisponivel, _AvariaINE, RespostaInesperada):
                    with trinco:
                        contas["sem_resposta"] += 1
                    continue
                # Os períodos herdados do código antigo ficam (a cópia do antigo pode já ter saído)
                if "erro" not in dados and (antes := (_ler(pasta / f"{codigo}.json") or {}).get("antes")):
                    dados["antes"] = antes
                _gravar(pasta / f"{codigo}.json", dados)
                with trinco:
                    contas[chave] += 1

    with ThreadPoolExecutor(trabalhadores) as ex:
        for f in [ex.submit(trabalhar) for _ in range(trabalhadores)]:
            f.result()
    contas["encadeados"] = encadear(raiz) if pasta.exists() else 0
    contas["com_copia"] = sum(1 for f in pasta.glob("*.json") if not (_ler(f) or {}).get("erro")) if pasta.exists() else 0
    return contas
