"""Mais dados abertos da Assembleia da República, para as páginas do Presidente e do Parlamento.

- Decretos da Assembleia enviados ao Presidente da República (diplomas aprovados + eventos das
  iniciativas): promulgações, vetos e decretos à espera de decisão → data/parlamento/presidente.json
- Registo biográfico dos deputados em funções, só em totais (sexo, idade, habilitações, profissões,
  legislaturas) → data/parlamento/perfil.json
- Perguntas dos deputados ao Governo (respostas e prazos) e petições (assinaturas e situação)
  → data/parlamento/escrutinio.json
- Propostas de alteração ao Orçamento do Estado (pipeline/orcamento.py) → data/parlamento/orcamento.json
- Promulgações e vetos de diplomas do Governo anunciados pela Presidência (pipeline/presidencia.py)
  → data/parlamento/presidencia.json

Tudo em números e listas de documentos oficiais; nada de dados pessoais além do que a AR publica
sobre os deputados, e mesmo esses só em totais (os nomes de quem assina petições não saem daqui).
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import date, datetime
from pathlib import Path

from .rede import Cliente

BASE = "https://www.parlamento.pt"
PAGINAS_EXTRA = {
    "diplomas": (BASE + "/Cidadania/Paginas/DADiplomasAprovados.aspx", "Diplomas"),
    "biografico": (BASE + "/Cidadania/Paginas/DARegistoBiografico.aspx", "RegistoBiografico"),
    "requerimentos": (BASE + "/Cidadania/Paginas/DAPerguntasRequerimentos.aspx", "Requerimentos"),
    "peticoes": (BASE + "/Cidadania/Paginas/DAPeticoes.aspx", "Peticoes"),
}
TAMANHO_EXTRA = 120 * 1024 * 1024
URL_DIPLOMA = BASE + "/ActividadeParlamentar/Paginas/DetalheDiplomaAprovado.aspx?BID={id}"
URL_PETICOES = BASE + "/Cidadania/Paginas/DAPeticoes.aspx"
PRAZO_RESPOSTA = 30  # dias (Regimento da Assembleia da República)

# Níveis de habilitação do registo biográfico da AR (HabTipoId), do mais alto para o mais baixo
NIVEIS = [
    (15, "Doutoramento"),
    (14, "Mestrado"),
    (16, "Pós-graduação"),
    (13, "Licenciatura"),
    (12, "Ensino secundário"),
    (11, "Ensino básico"),
    (10, "Ensino básico"),
    (9, "Ensino básico"),
]


def _data(v) -> str | None:
    v = (v or "").strip() if isinstance(v, str) else None
    return v[:10] if v and re.match(r"\d{4}-\d{2}-\d{2}", v) else None


def _palavras(t: str) -> set[str]:
    t = unicodedata.normalize("NFD", (t or "").lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    return {p for p in re.findall(r"[a-z0-9]+", t) if len(p) > 3}


def _int(v) -> int:
    try:
        return int(float(v))
    except (TypeError, ValueError):
        return 0


# --- Decretos e Presidente da República -----------------------------------------------------------

def _nome_da_lei(lei: dict) -> str:
    # A letra vem à parte («19» e «B»): as leis publicadas em suplemento no mesmo dia repetem o número
    return f"{lei.get('Tipo')} n.º {lei.get('Numero')}{'-' + lei['Numero2'] if lei.get('Numero2') else ''}/{lei.get('AnoCivil')}"


def _ligar_leis(res: list[dict], leis: list[dict]) -> None:
    """Leis publicadas: a lei que partilha iniciativas com o decreto, publicada depois da promulgação,
    com o título mais parecido (uma iniciativa pode dar origem a mais de um decreto)."""
    nomes = {r["lei"]["nome"] for r in res if r.get("lei")}
    usadas = {lei.get("Id") for lei in leis if _nome_da_lei(lei) in nomes}
    for r in sorted(res, key=lambda r: (r["decisao"] is None, r["data"] or r["envio"] or r["publicado"])):
        if r["decisao"] == "veto" or r.get("lei"):
            continue
        desde = r["data"] or r["envio"] or r["publicado"]
        ids = {i["id"] for i in r["iniciativas"]}
        candidatas = []
        for lei in leis:
            if lei.get("Id") in usadas or not ids & {str(i.get("IniId")) for i in lei.get("Iniciativas") or []}:
                continue
            pub = min((d for d in (_data(p.get("pubdt")) for p in lei.get("Publicacao") or []) if d), default=None)
            if not pub or pub < desde:
                continue
            a, b = _palavras(r["titulo"]), _palavras(lei.get("Titulo") or "")
            semelhanca = len(a & b) / max(1, len(a | b))
            candidatas.append((-semelhanca, pub, lei))
        if candidatas:
            _, pub, lei = min(candidatas, key=lambda c: (c[0], c[1]))
            usadas.add(lei.get("Id"))
            url = next((p.get("URLDiario") for p in lei.get("Publicacao") or [] if p.get("URLDiario")), None)
            r["lei"] = {
                "nome": _nome_da_lei(lei),
                "publicada": pub,
                "url": re.sub(r"^http://", "https://", url) if url else None,
            }
            if r["decisao"] is None:
                # A lei foi publicada, logo o decreto foi promulgado, mas a AR não registou a data
                r["decisao"] = "promulgacao"


def decretos(diplomas: list[dict], iniciativas: list[dict]) -> list[dict]:
    """Os decretos da Assembleia (um por número) e o que o Presidente da República decidiu.

    Um decreto vetado que a Assembleia reaprova volta a Belém com outro número (a "2.ª versão");
    os eventos das iniciativas não dizem a que número pertencem, por isso cada decreto fica com o
    primeiro envio e a primeira decisão depois da sua publicação no Diário da Assembleia."""
    ini = {str(i.get("IniId")): i for i in iniciativas if i.get("IniId") is not None}
    leis = [x for x in diplomas if x.get("Tp") in ("L", "O")]
    res: list[dict] = []
    for x in diplomas:
        if x.get("Tp") != "D" or not x.get("Numero"):
            continue
        ids = [str(i.get("IniId")) for i in x.get("Iniciativas") or [] if str(i.get("IniId")) in ini]
        pubs = sorted(d for d in (_data(p.get("pubdt")) for p in x.get("Publicacao") or []) if d)
        if not ids or not pubs:
            continue
        publicado = pubs[0]
        eventos = sorted({
            (d, e.get("Fase") or "", (e.get("ObsFase") or "").strip())
            for i in ids for e in ini[i].get("IniEventos") or [] if (d := _data(e.get("DataFase")))
        })
        envio = next((d for d, f, _ in eventos if f.startswith("Envio para promulgação") and d >= publicado), None)
        desde = envio or publicado
        decisao = next(((d, f, o) for d, f, o in eventos if d >= desde and (f.startswith("Promulgação") or f == "Veto (Receção)")), None)
        r = {
            "numero": int(x["Numero"]),
            "titulo": re.sub(r"\s+", " ", x.get("Titulo") or "").strip(),
            "url": URL_DIPLOMA.format(id=x.get("Id")) if x.get("Id") else None,
            "iniciativas": [
                {"id": str(i.get("IniId")), "tipo": ini[str(i.get("IniId"))].get("IniDescTipo"), "nr": str(i.get("IniNr") or "")}
                for i in x.get("Iniciativas") or [] if str(i.get("IniId")) in ini
            ],
            "publicado": publicado,
            "envio": envio,
            "decisao": None,
            "data": None,
        }
        if decisao:
            d, f, obs = decisao
            r["data"] = d
            if f.startswith("Veto"):
                r["decisao"] = "veto"
                r["tribunal_constitucional"] = "tribunal constitucional" in obs.lower()
            else:
                r["decisao"] = "promulgacao"
        res.append(r)
    _ligar_leis(res, leis)
    # Depois de um veto: o decreto seguinte com as mesmas iniciativas
    por_ini: dict[str, list[dict]] = defaultdict(list)
    for r in res:
        for i in r["iniciativas"]:
            por_ini[i["id"]].append(r)
    for r in res:
        if r["decisao"] == "veto":
            seguintes = {s["numero"]: s for i in r["iniciativas"] for s in por_ini[i["id"]] if s["publicado"] > r["data"]}.values()
            if seguintes:
                # A primeira publicada depois do veto; entre as do mesmo dia, a de título mais parecido
                a = _palavras(r["titulo"])
                melhor = min(seguintes, key=lambda s: (s["publicado"], -len(a & _palavras(s["titulo"])) / max(1, len(a | _palavras(s["titulo"])))))
                r["nova_versao"] = melhor["numero"]
    res.sort(key=lambda r: -r["numero"])
    return res


def juntar_decretos(antes: list[dict], diplomas: list[dict], iniciativas: list[dict], conhecidas: list[dict]) -> list[dict]:
    """Os decretos com as iniciativas lidas agora e os das que o ficheiro deixou de trazer (ver parlamento.juntar_anteriores).

    Os destes ficam como estavam; um decreto novo de uma delas entra sem envio nem decisão, que só vêm nas iniciativas. Em
    qualquer dos casos, a lei publicada mostra que o decreto foi promulgado."""
    lidas = {str(i.get("IniId")) for i in iniciativas}
    sem_fases = [{"IniId": i["id"], "IniDescTipo": i["tipo"], "IniNr": i["nr"], "IniEventos": []} for i in conhecidas if i["id"] not in lidas]
    todos: dict[int, dict] = {}
    for lista in (decretos(diplomas, iniciativas), antes, decretos(diplomas, sem_fases)):
        for r in lista:
            todos.setdefault(r["numero"], r)
    res = sorted(todos.values(), key=lambda r: -r["numero"])
    _ligar_leis(res, [x for x in diplomas if x.get("Tp") in ("L", "O")])
    return res


# --- Registo biográfico (só totais) -----------------------------------------------------------------

def _idade(nascimento: str, hoje: date) -> int | None:
    try:
        n = date.fromisoformat(nascimento[:10])
    except (TypeError, ValueError):
        return None
    return hoje.year - n.year - ((hoje.month, hoje.day) < (n.month, n.day))


def _profissao(t: str) -> str:
    """O texto declarado, arrumado: sem espaços a mais e com a primeira letra maiúscula."""
    t = re.sub(r"\s+", " ", (t or "").strip())
    return t[:1].upper() + t[1:].lower() if t.isupper() else t[:1].upper() + t[1:]


def _formas_masculinas(textos: list[str]) -> dict[str, str]:
    """Juntar as duas formas de uma profissão quando ambas aparecem ("Advogada" e "Advogado",
    "Professora" e "Professor"): a feminina passa a contar com a masculina. "Jurista" fica igual."""
    existentes = {t.lower() for t in textos}
    res = {}
    for t in set(textos):
        p = t.split(" ")
        if p[0].endswith("a") and len(p[0]) > 3:
            for m in (p[0][:-1] + "o", p[0][:-1]):
                alt = " ".join([m] + p[1:])
                if alt.lower() in existentes:
                    res[t] = alt
                    break
    return res


def perfil(biografico: list[dict], deputados: list[dict], hoje: date) -> dict:
    """Totais dos deputados em funções: sexo, idade, habilitações, profissões e legislaturas."""
    por_id = {str(_int(x.get("CadId"))): x for x in biografico if x.get("CadId") is not None}
    grupos: dict[str, Counter] = defaultdict(Counter)
    idades: dict[str, Counter] = {"F": Counter(), "M": Counter()}
    niveis: dict[str, Counter] = defaultdict(Counter)
    profissoes: dict[str, Counter] = defaultdict(Counter)
    nomes_prof: dict[str, Counter] = defaultdict(Counter)
    legislaturas = Counter()
    estreantes: Counter = Counter()
    com_registo = 0
    declaradas: list[tuple[str, str]] = []
    for d in deputados:
        x = por_id.get(str(d.get("id")))
        g = d.get("grupo") or ""
        if not x:
            continue
        com_registo += 1
        s = x.get("CadSexo") if x.get("CadSexo") in ("F", "M") else None
        grupos[g][s or "?"] += 1
        i = _idade(x.get("CadDtNascimento") or "", hoje)
        if s and i is not None and 18 <= i < 100:
            idades[s][min(i // 10 * 10, 70)] += 1
        habs = {_int(h.get("HabTipoId")) for h in x.get("CadHabilitacoes") or [] if h.get("HabEstado") == "C"}
        nivel = next((n for t, n in NIVEIS if t in habs), "Sem informação")
        niveis[nivel][s or "?"] += 1
        prof = _profissao(x.get("CadProfissao") or "")
        if prof:
            declaradas.append((prof, s or "?"))
        legs = {(l.get("LegDes") or "").strip() for l in x.get("CadDeputadoLegis") or [] if l.get("LegDes")}
        n = len(legs) or 1
        legislaturas[min(n, 6)] += 1
        if n == 1:
            estreantes[g] += 1
    masculinas = _formas_masculinas([p for p, _ in declaradas])
    for p, s in declaradas:
        m = masculinas.get(p, p)
        profissoes[m.lower()][s] += 1
        nomes_prof[m.lower()][m] += 1
    top = sorted(profissoes.items(), key=lambda kv: (-sum(kv[1].values()), kv[0]))[:10]
    return {
        "deputados": com_registo,
        "grupos": {g: {"F": c["F"], "M": c["M"], "estreantes": estreantes[g]} for g, c in grupos.items()},
        "idades": [{"de": a, "F": idades["F"][a], "M": idades["M"][a]} for a in range(20, 80, 10)],
        "habilitacoes": [
            {"nivel": n, "F": niveis[n]["F"], "M": niveis[n]["M"]}
            for n in ["Doutoramento", "Mestrado", "Pós-graduação", "Licenciatura", "Ensino secundário", "Ensino básico", "Sem informação"]
            if sum(niveis[n].values())
        ],
        "profissoes": [{"nome": nomes_prof[k].most_common(1)[0][0], "F": c["F"], "M": c["M"]} for k, c in top if sum(c.values()) >= 3],
        "legislaturas": [{"n": n, "deputados": legislaturas[n]} for n in range(1, 7)],
        "data_referencia": hoje.isoformat(),
    }


# --- Perguntas ao Governo e petições ------------------------------------------------------------------

def _pasta(entidade: str) -> str:
    """ "Ministra da Saúde" → "Saúde"; "Ministro de Estado e das Finanças" → "Finanças"."""
    t = re.sub(r"\s+", " ", entidade or "").strip()
    t = re.sub(r"^(Ministr[oa]|Secret[áa]ri[oa] de Estado)\s+", "", t)
    t = re.sub(r"^(de Estado e|Adjunt[oa] e)\s+", "", t)
    t = re.sub(r"^(para a|para o|da|das|do|dos|de)\s+", "", t)
    return t[:1].upper() + t[1:]


def perguntas(requerimentos: list[dict], hoje: date, areas_de: dict[str, str] | None = None) -> dict:
    """Perguntas dos deputados ao Governo: quantas cada ministério recebeu, quantas respondeu e em
    quanto tempo (o Regimento dá 30 dias, prorrogáveis), e quantas fez cada grupo parlamentar."""
    areas_de = areas_de or {}
    por_area: dict[str, Counter] = defaultdict(Counter)
    por_grupo: Counter = Counter()
    por_mes: Counter = Counter()
    total = 0
    for x in requerimentos:
        if x.get("Tipo") != "Pergunta":
            continue
        total += 1
        for g in {a.get("GP") for a in x.get("Autores") or [] if a.get("GP")}:
            por_grupo[g] += 1
        entrada = _data(x.get("DtEntrada"))
        if entrada:
            por_mes[entrada[:7]] += 1
        for d in x.get("Destinatarios") or []:
            ent = (d.get("nomeEntidade") or "").strip()
            if not ent or d.get("retirado") == "S" or d.get("devolvido") == "S":
                continue
            if ent.startswith("Primeir"):
                area = "Primeiro-Ministro"
            else:
                area = areas_de.get(re.sub(r"^Ministra\b", "Ministro", ent)) or areas_de.get(ent)
                if not area:
                    # Um cargo que já não existe com esse nome: a área do Governo atual que o contém
                    pasta = _pasta(ent)
                    contem = {a for a in areas_de.values() if pasta.lower() in a.lower()}
                    area = contem.pop() if len(contem) == 1 else pasta
            enviado = _data(d.get("dataEnvio")) or _data(x.get("DataEnvio")) or entrada
            if not enviado:
                continue
            prazo = PRAZO_RESPOSTA + (_int(d.get("prazoProrrogacao")) if d.get("prorrogado") == "S" else 0)
            respostas = sorted(r for r in (_data(r.get("dataResposta")) for r in d.get("respostas") or []) if r)
            c = por_area[area]
            c["recebidas"] += 1
            if respostas:
                dias = (date.fromisoformat(respostas[0]) - date.fromisoformat(enviado)).days
                c["no_prazo" if dias <= prazo else "fora_do_prazo"] += 1
                c["dias_total"] += max(dias, 0)
            elif (hoje - date.fromisoformat(enviado)).days > prazo:
                c["sem_resposta"] += 1
            else:
                c["a_correr"] += 1
    areas = [
        {"area": a, **{k: c[k] for k in ("recebidas", "no_prazo", "fora_do_prazo", "sem_resposta", "a_correr")}}
        for a, c in por_area.items()
    ]
    areas.sort(key=lambda a: -a["recebidas"])
    return {
        "total": total,
        "areas": [a for a in areas if a["recebidas"] >= 5],
        "outras": sum(a["recebidas"] for a in areas if a["recebidas"] < 5),
        "grupos": dict(sorted(por_grupo.items(), key=lambda kv: -kv[1])),
        "meses": [{"mes": m, "n": n} for m, n in sorted(por_mes.items())],
        "prazo": PRAZO_RESPOSTA,
    }


def peticoes(lista: list[dict]) -> dict:
    """Petições à Assembleia: assinaturas (pelos limiares da lei: mais de 1000, 2500 e 7500) e
    situação. Só o assunto e os números: os nomes de quem apresenta a petição ficam de fora."""
    bandas = Counter()
    situacoes = Counter()
    itens = []
    for p in lista:
        n = _int(p.get("PetNrAssinaturas"))
        situacoes[(p.get("PetSituacao") or "Sem informação").strip()] += 1
        bandas["ate_1000" if n <= 1000 else "ate_2500" if n <= 2500 else "ate_7500" if n <= 7500 else "mais_7500"] += 1
        itens.append({
            "nr": str(p.get("PetNr") or ""),
            "assunto": re.sub(r"\s+", " ", p.get("PetAssunto") or "").strip(),
            "assinaturas": n,
            "entrada": _data(p.get("PetDataEntrada")),
            "situacao": (p.get("PetSituacao") or "").strip(),
        })
    itens.sort(key=lambda i: (-i["assinaturas"], i["entrada"] or ""))
    return {
        "total": len(lista),
        "assinaturas": sum(i["assinaturas"] for i in itens),
        "bandas": {k: bandas[k] for k in ("ate_1000", "ate_2500", "ate_7500", "mais_7500")},
        "situacoes": dict(sorted(situacoes.items(), key=lambda kv: -kv[1])),
        "mais_assinadas": itens[:12],
    }


# --- Recolha ------------------------------------------------------------------------------------------

def _descarregar(cliente: Cliente, chave: str, sigla: str):
    from .parlamento import _ler_json
    from .parlamento_ficheiros import ficheiro

    s, url = ficheiro(cliente, *PAGINAS_EXTRA[chave])
    if s != sigla:
        raise ValueError(f"{chave}: legislatura {s} em vez de {sigla}")
    return _ler_json(cliente.obter(url, tamanho_maximo=TAMANHO_EXTRA).texto)


def atualizar(cliente: Cliente, iniciativas: list[dict], sigla: str, deputados: list[dict], agora: datetime, pasta: Path,
              gravar, areas_de: dict[str, str] | None = None, conhecidas: list[dict] | None = None) -> None:
    """Grava presidente.json, perfil.json e escrutinio.json. Cada parte é independente: se uma fonte
    falhar, fica a versão anterior desse ficheiro."""
    hoje = agora.date()
    carimbo = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
    comum = {"fonte": "Assembleia da República", "legislatura": sigla, "atualizado": carimbo}

    def tentar(nome: str, funcao) -> None:
        try:
            dados = funcao()
        except Exception as e:  # noqa: BLE001 - as outras partes continuam
            print(f"Parlamento ({nome}): não foi possível atualizar ({str(e)[:200]}); fica a versão anterior.")
            return
        gravar(pasta / f"{nome}.json", {**dados, **comum})
        print(f"Parlamento ({nome}): atualizado.")

    def presidente():
        diplomas = _descarregar(cliente, "diplomas", sigla)
        antigo = pasta / "presidente.json"
        antes = json.loads(antigo.read_text(encoding="utf-8")) if antigo.exists() else {}
        lista = juntar_decretos(antes.get("decretos", []) if antes.get("legislatura") == sigla else [], diplomas, iniciativas, conhecidas or [])
        if len([d for d in lista if d["decisao"]]) < 1:
            raise ValueError("sem decisões nos decretos")
        return {"decretos": lista, "url": PAGINAS_EXTRA["diplomas"][0]}

    def perfil_deputados():
        p = perfil(_descarregar(cliente, "biografico", sigla), deputados, hoje)
        if p["deputados"] < 200:
            raise ValueError(f"registo biográfico com {p['deputados']} deputados em funções")
        return {**p, "url": PAGINAS_EXTRA["biografico"][0]}

    def escrutinio():
        rq = perguntas(_descarregar(cliente, "requerimentos", sigla), hoje, areas_de)
        pt = peticoes(_descarregar(cliente, "peticoes", sigla))
        if rq["total"] < 1:
            raise ValueError("sem perguntas")
        return {"perguntas": rq, "peticoes": pt, "url_perguntas": PAGINAS_EXTRA["requerimentos"][0], "url_peticoes": URL_PETICOES}

    def orcamento():
        from . import orcamento as oe
        novo = oe.recolher(cliente)
        # Com o endereço de um só Orçamento guardado, os outros anos ficam como estavam
        saida = pasta / "orcamento.json"
        antes = json.loads(saida.read_text(encoding="utf-8"))["orcamentos"] if saida.exists() else []
        return {**novo, "orcamentos": oe.juntar(antes, novo["orcamentos"])}

    def presidencia():
        from . import presidencia as pr
        return pr.recolher(cliente, pasta / "presidencia.json")

    tentar("presidente", presidente)
    tentar("perfil", perfil_deputados)
    tentar("escrutinio", escrutinio)
    tentar("orcamento", orcamento)
    tentar("presidencia", presidencia)


def areas_do_governo(caminho: Path) -> dict[str, str]:
    """Cargo → área de governo, a partir de data/parlamento/governo.json (Portal do Governo)."""
    if not caminho.exists():
        return {}
    g = json.loads(caminho.read_text(encoding="utf-8"))
    res = {}
    for m in (g.get("membros") or []) + (g.get("saidas") or []):
        if m.get("cargo") and m.get("area"):
            res[re.sub(r"^Ministra\b", "Ministro", m["cargo"])] = m["area"]
            res[m["cargo"]] = m["area"]
    return res
