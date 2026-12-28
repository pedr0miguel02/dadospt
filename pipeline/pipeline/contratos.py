"""Contratos públicos do Portal BASE (IMPIC), publicados em dados.gov.pt: um ficheiro por ano, com
todos os contratos registados. Os ficheiros são grandes (centenas de MB por ano, em JSON dentro de
um ZIP), por isso lêem-se contrato a contrato, sem carregar o ano inteiro em memória, e guardam-se só
totais por ano: procedimentos, tipos de contrato, entidades que contratam, empresas contratadas,
municípios e os maiores contratos.

Só saem daqui nomes de empresas e outras pessoas coletivas contratadas; as pessoas singulares (e os
adjudicatários sem NIF de pessoa coletiva) contam só nos totais, sem nome. Os fornecedores de outro país não têm NIF
português: ficam com o nome quando ele tem a forma jurídica de uma empresa; os restantes contam à parte.

Saída: data/contratos/contratos.json.
"""

from __future__ import annotations

import io
import json
import os
import re
import tempfile
import unicodedata
import zipfile
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "contratos" / "contratos.json"
API = "https://dados.gov.pt/api/1/datasets/contratos-publicos-portal-base-impic-contratos-de-2012-a-2026/"
PAGINA = "https://dados.gov.pt/pt/datasets/contratos-publicos-portal-base-impic-contratos-de-2012-a-2026/"
URL_CONTRATO = "https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id={id}"
TAMANHO_ZIP = 400 * 1024 * 1024
TOPO = 15


def _num(v) -> float:
    try:
        x = float(v)
    except (TypeError, ValueError):
        return 0.0
    return x if x == x and 0 <= x < 1e12 else 0.0


def _lista(v) -> list:
    return v if isinstance(v, list) else [v] if v else []


# Sem NIF, só conta como empresa um nome com a forma jurídica escrita. «SA» sozinho não chega: há pessoas com esse apelido (Sá), e
# «Câmara» também é apelido; tem de vir com pontos, com vírgula antes ou, na câmara, com «municipal» ou «de comércio».
COLETIVA = re.compile(
    r"\b(lda|limitada|unipessoal|s\.?l\.?u?|gmbh|ltd|limited|inc|llc|b\.?v|sas|s\.?p\.?a|ag|plc|cooperativa|crl|"
    r"associa[çc][ãa]o|funda[çc][ãa]o|instituto|universidade?|universidad|munic[íi]pio|c[âa]mara\s+(?:municipal|de\s+com[ée]rcio)|freguesia|"
    r"sociedade|companhia|empresa|group|grupo)\b|,\s*s\.?\s?a\b|\bs\.\s?a\b",
    re.I,
)


def _coletiva(nif: str, nome: str) -> bool:
    """Uma empresa ou outra pessoa coletiva: NIF começado por 5, 6, 9, 71 ou 72 ou, sem NIF publicado,
    um nome com a forma jurídica. Tudo o resto (pessoas singulares, empresários em nome individual,
    heranças) conta só nos totais, sem nome."""
    d = re.sub(r"\D", "", nif or "")
    if len(d) == 9:
        return d[0] in "569" or d[:2] in ("71", "72")
    return not d and bool(COLETIVA.search(nome or ""))


# Formas jurídicas de outros países, só para fornecedores com outro país no registo: em português, algumas confundem-se com nomes
ESTRANGEIRA = re.compile(
    r"\b(s\.?a\.?s\.?u?|s\.?a\.?r\.?l|n\.?v|a/?s|aps|ab|oyj?|kg|kgaa|se|s\.?p\.?r\.?l|e\.?v|corp|corporation|company|pty|pte|co|srl|s\.?r\.?o|sp\.?\s*z\s*o\.?\s*o|kft|a\.?\s?[şs]|"
    r"sau|slu|lp|llp|gmhh|gumbh|m\.?\s?b\.?\s?h|societ[aàá]|sucursal|filial|shipyards?|networks?|systems?|technolog(?:y|ies)|industries|industriales|international|"
    r"bank|banque|banco|government|university|universit[éäa]t?|school|press|publishing|association|society|council|agency|laboratoires?|laboratorios?|"
    r"pharma|diseases|medica|aviation|railways|solutions|services?|servicios|sistemas|consulting|astilleros|constructora|catering|center|centre|"
    r"institute|foundation|museum|theatre|films?|productions?|finance|reviews|europe|iberica|iberia|ib[ée]rica)\b|\ba\.b\.|\bs\.?\s?[al]\.?,?$|\bs\.\s?l\.",
    re.I,
)


def _nif_portugues(n: str | None) -> str:
    """O NIF, se tiver nove algarismos e o dígito de controlo certo; senão, vazio (os de outros países, «-» ou nada)."""
    n = (n or "").strip()
    if not re.fullmatch(r"\d{9}", n) or len(set(n)) == 1:
        return ""
    r = 11 - sum(int(d) * p for d, p in zip(n[:8], range(9, 1, -1))) % 11
    return n if int(n[8]) == (0 if r >= 10 else r) else ""


def fornecedor(e: dict) -> str:
    """O que se pode dizer de quem ganhou o contrato: 'empresa' (com nome), 'estrangeiro' (de outro país, sem forma jurídica no
    nome: não se sabe se é uma pessoa) ou 'singular' (sem nome)."""
    nif, nome = _nif_portugues(e.get("nifEntContrato")), e.get("descEntContrato") or ""
    fora = (e.get("codPaisEntContrato") or "PRT") != "PRT"
    if _coletiva(nif, nome) or (fora and not nif and ESTRANGEIRA.search(nome)):
        return "empresa"
    return "estrangeiro" if fora and not nif else "singular"


def _sem_acentos(t: str) -> str:
    t = unicodedata.normalize("NFD", t or "")
    return "".join(c for c in t if not unicodedata.combining(c)).lower()


def _limpo(t: str | None) -> str:
    """Espaços repetidos fora, sem pontuação solta no fim e com espaço depois da vírgula («Farmacêuticos,Lda.»)."""
    t = re.sub(r"\s+", " ", t or "").strip().rstrip(" ,;")
    return re.sub(r"(?<=[^\W\d_]),(?=[^\W\d_])", ", ", t)


MUNICIPIO = re.compile(r"^(?:c[aâ]mara\s+municipal|munic[ií]pio)\s+(?:d[aeo]s?\s+)?(.+)$", re.I)


# Nomes trocados na fonte: desde dezembro de 2026, os ficheiros do IMPIC dão ao NIF do Município das Velas o nome de uma empresa
# (os contratos, os valores e os objetos são os mesmos que estavam com o nome do município)
NOMES_CERTOS = {"512075506": "Município das Velas"}


def _com_nomes_certos(c: dict) -> dict:
    for campo in ("adjudicante", "adjudicatarios"):
        for e in _lista(c.get(campo)):
            certo = isinstance(e, dict) and NOMES_CERTOS.get((e.get("nifEntContrato") or "").strip())
            if certo:
                e["descEntContrato"] = certo
    return c


def contratos_do_json(fluxo: io.BufferedIOBase, tamanho_bloco: int = 4 * 1024 * 1024):
    """Os contratos de um ficheiro "[{...},{...}]", um a um, sem ler o ficheiro inteiro."""
    decodificador = json.JSONDecoder()
    texto = io.TextIOWrapper(fluxo, encoding="utf-8-sig")
    buf = ""
    inicio = False
    fim = False
    while True:
        if not fim:
            bloco = texto.read(tamanho_bloco)
            if bloco:
                buf += bloco
            else:
                fim = True
        i = 0
        n = len(buf)
        while True:
            while i < n and buf[i] in " \t\r\n,":
                i += 1
            if not inicio:
                if i < n and buf[i] == "[":
                    inicio = True
                    i += 1
                    continue
                if i >= n:
                    break
                raise ValueError("o ficheiro não começa por uma lista")
            if i < n and buf[i] == "]":
                return
            if i >= n:
                break
            try:
                obj, j = decodificador.raw_decode(buf, i)
            except json.JSONDecodeError:
                if fim:
                    raise
                break
            yield _com_nomes_certos(obj)
            i = j
        buf = buf[i:]
        if fim and not buf.strip():
            return


def resumir_ano(contratos, ano: int) -> dict:
    """Totais de um ano de contratos."""
    total = Counter()
    procedimentos: dict[str, Counter] = defaultdict(Counter)
    tipos: dict[str, Counter] = defaultdict(Counter)
    entidades: dict[str, Counter] = defaultdict(Counter)
    nomes_ent: dict[str, Counter] = defaultdict(Counter)
    empresas: dict[str, Counter] = defaultdict(Counter)
    nomes_emp: dict[str, Counter] = defaultdict(Counter)
    municipios: dict[str, Counter] = defaultdict(Counter)
    nomes_mun: dict[str, Counter] = defaultdict(Counter)
    maiores: list[tuple[float, dict]] = []
    singulares, estrangeiros = Counter(), Counter()
    for c in contratos:
        valor = _num(c.get("precoContratual"))
        proc = (c.get("tipoprocedimento") or "Sem indicação").strip()
        ajuste = "ajuste direto" in proc.lower()
        total["n"] += 1
        total["valor"] += valor
        procedimentos[proc]["n"] += 1
        procedimentos[proc]["valor"] += valor
        for t in _lista(c.get("tipoContrato")) or ["Sem indicação"]:
            tipos[t.strip()]["n"] += 1
            tipos[t.strip()]["valor"] += valor / max(1, len(_lista(c.get("tipoContrato"))))
        adj = _lista(c.get("adjudicante"))
        for e in adj[:1]:
            nif = re.sub(r"\D", "", e.get("nifEntContrato") or "") or (e.get("descEntContrato") or "").strip()
            nome = _limpo(e.get("descEntContrato"))
            entidades[nif]["n"] += 1
            entidades[nif]["valor"] += valor
            if ajuste:
                entidades[nif]["ajuste_n"] += 1
                entidades[nif]["ajuste_valor"] += valor
            nomes_ent[nif][nome] += 1
            m = MUNICIPIO.match(nome)
            if m:
                # Um município por NIF (há dois concelhos chamados Lagoa e dois chamados Calheta): o
                # nome sem acentos e a região (NUTS II) servem para o encontrar no site
                chave = nif
                nomes_mun[chave][(_sem_acentos(m.group(1)).strip(), (e.get("NUTsCod") or "")[:4])] += 1
                municipios[chave]["n"] += 1
                municipios[chave]["valor"] += valor
                if ajuste:
                    municipios[chave]["ajuste_n"] += 1
                    municipios[chave]["ajuste_valor"] += valor
        vencedores = _lista(c.get("adjudicatarios"))
        empresa_nomes = []
        for e in vencedores:
            nif = _nif_portugues(e.get("nifEntContrato"))
            parte = valor / max(1, len(vencedores))
            quem = fornecedor(e)
            if quem != "empresa":
                conta = estrangeiros if quem == "estrangeiro" else singulares
                conta["n"] += 1
                conta["valor"] += parte
                empresa_nomes.append(-3 if quem == "estrangeiro" else -1)
                continue
            chave = nif or re.sub(r"\s+", " ", e.get("descEntContrato") or "").strip()
            nome = _limpo(e.get("descEntContrato"))
            empresas[chave]["n"] += 1
            empresas[chave]["valor"] += parte
            nomes_emp[chave][nome] += 1
            empresa_nomes.append(nome)
        if ajuste:
            total["ajuste_n"] += 1
            total["ajuste_valor"] += valor
        if valor > 0 and (len(maiores) < 40 or valor > maiores[-1][0]):
            maiores.append((valor, {
                "id": str(c.get("idcontrato") or ""),
                "objeto": re.sub(r"\s+", " ", c.get("objectoContrato") or "").strip()[:200],
                "entidade": _limpo(adj[0].get("descEntContrato") if adj else ""),
                "adjudicatarios": [n for n in empresa_nomes if isinstance(n, str) and n],
                "outros_adjudicatarios": empresa_nomes.count(-1),
                "de_outro_pais": empresa_nomes.count(-3),
                "valor": round(valor, 2),
                "procedimento": proc,
                "data": c.get("dataCelebracaoContrato") or c.get("dataPublicacao") or None,
            }))
            maiores.sort(key=lambda x: -x[0])
            del maiores[40:]

    def topo(tabela, nomes, extra=()):
        res = []
        for k, c in sorted(tabela.items(), key=lambda kv: -kv[1]["valor"])[:TOPO]:
            res.append({"nif": k if k.isdigit() else None, "nome": nomes[k].most_common(1)[0][0], "n": c["n"], "valor": round(c["valor"], 2),
                        **{e: round(c[e], 2) if "valor" in e else c[e] for e in extra}})
        return res

    vistos = set()
    lista_maiores = []
    for _, m in maiores:
        if m["id"] not in vistos:
            vistos.add(m["id"])
            lista_maiores.append(m)
    return {
        "ano": ano,
        "n": total["n"],
        "valor": round(total["valor"], 2),
        "ajuste_n": total["ajuste_n"],
        "ajuste_valor": round(total["ajuste_valor"], 2),
        "procedimentos": [{"nome": k, "n": c["n"], "valor": round(c["valor"], 2)} for k, c in sorted(procedimentos.items(), key=lambda kv: -kv[1]["valor"])],
        "tipos": [{"nome": k, "n": c["n"], "valor": round(c["valor"], 2)} for k, c in sorted(tipos.items(), key=lambda kv: -kv[1]["valor"])],
        "entidades": topo(entidades, nomes_ent, ("ajuste_n", "ajuste_valor")),
        "empresas": topo(empresas, nomes_emp),
        "outros_adjudicatarios": {"n": singulares["n"], "valor": round(singulares["valor"], 2)},
        "de_outro_pais": {"n": estrangeiros["n"], "valor": round(estrangeiros["valor"], 2)},
        "municipios": [
            {"nome": nomes_mun[k].most_common(1)[0][0][0], "nuts": nomes_mun[k].most_common(1)[0][0][1], "n": c["n"], "valor": round(c["valor"], 2),
             "ajuste_n": c["ajuste_n"], "ajuste_valor": round(c["ajuste_valor"], 2)}
            for k, c in sorted(municipios.items(), key=lambda kv: -kv[1]["valor"])
        ],
        "maiores": lista_maiores[:15],
    }


def recursos(cliente: Cliente) -> dict[int, dict]:
    """O ZIP de cada ano no dados.gov.pt: {ano: {url, atualizado}}."""
    d = json.loads(cliente.obter(API).texto)
    res = {}
    for r in d.get("resources") or []:
        m = re.fullmatch(r"contratos(\d{4})\.zip", (r.get("title") or "").strip().lower())
        if m and (r.get("url") or "").startswith("https://dados.gov.pt/"):
            res[int(m.group(1))] = {"url": r["url"], "atualizado": r.get("last_modified")}
    return res


def resumir_zip(caminho: Path, ano: int) -> dict:
    with zipfile.ZipFile(caminho) as z:
        nomes = [n for n in z.namelist() if n.lower().endswith(".json")]
        if len(nomes) != 1:
            raise ValueError(f"{caminho.name}: esperava um JSON, há {len(nomes)}")
        with z.open(nomes[0]) as f:
            return resumir_ano(contratos_do_json(f), ano)


def _dias(antes: str | None, depois: str | None) -> int:
    """Dias entre duas datas de atualização do dados.gov.pt (sem a primeira, conta como muito antiga)."""
    if not depois:
        return 0
    return (datetime.fromisoformat(depois[:10]) - datetime.fromisoformat(antes[:10])).days if antes else 9999


def recolher(forcar: bool = False, cliente: Cliente | None = None, anos: list[int] | None = None) -> bool:
    """Atualiza data/contratos/contratos.json. Por omissão, só lê de novo o ano corrente e o anterior
    (os registos tardios entram aí); os anos mais antigos só se faltarem ou com forcar=True."""
    from .parlamento import _gravar

    cliente = cliente or Cliente(tempo_limite=900)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    por_ano = {a["ano"]: a for a in antigo.get("anos") or []}
    lidos = {int(k): v for k, v in (antigo.get("recursos") or {}).items()}
    disponiveis = recursos(cliente)
    if not disponiveis:
        raise ValueError("sem ficheiros de contratos no dados.gov.pt")
    ultimo = max(disponiveis)
    alvo = anos or [a for a in sorted(disponiveis) if forcar or a >= ultimo - 1 or a not in por_ano]
    if not anos and not forcar:
        # Os registos dos anos anteriores também mudam: em cada recolha, relê-se um dos que foram lidos há mais de 30 dias
        velhos = [a for a in disponiveis if a not in alvo and _dias(lidos.get(a), disponiveis[a]["atualizado"]) > 30]
        alvo += sorted(velhos, key=lambda a: lidos.get(a) or "")[:1]
    mudou = False
    for ano in alvo:
        r = disponiveis.get(ano)
        if not r or (not forcar and lidos.get(ano) == r["atualizado"] and ano in por_ano):
            continue
        with tempfile.TemporaryDirectory() as tmp:
            destino = Path(tmp) / f"contratos{ano}.zip"
            resposta = cliente.obter(r["url"], tamanho_maximo=TAMANHO_ZIP)
            destino.write_bytes(resposta.conteudo or b"")
            resumo = resumir_zip(destino, ano)
        if resumo["n"] < 1000:
            print(f"Contratos {ano}: só {resumo['n']} contratos; fica a versão anterior.")
            continue
        if len(resumo["municipios"]) < len((por_ano.get(ano) or {}).get("municipios") or []):
            print(f"::warning::Contratos {ano}: há menos câmaras do que na última leitura; confirmar se algum nome mudou na fonte.")
        por_ano[ano] = resumo
        lidos[ano] = r["atualizado"]
        mudou = True
        print(f"Contratos {ano}: {resumo['n']} contratos, {resumo['valor'] / 1e9:.1f} mil milhões de euros.")
    if not mudou and antigo:
        print("Contratos: sem alterações.")
        return False
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    _gravar(SAIDA, {
        "fonte": "IMPIC, Portal BASE (dados.gov.pt)",
        "url": PAGINA,
        "anos": [por_ano[a] for a in sorted(por_ano)],
        "recursos": {str(a): v for a, v in sorted(lidos.items())},
        "atualizado": agora,
    })
    return True
