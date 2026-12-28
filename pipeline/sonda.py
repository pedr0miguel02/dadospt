import collections, json, time, traceback
from pipeline.rede import Cliente
from pipeline import parlamento as p, parlamento_extra as x
from pipeline.parlamento_ficheiros import guardados
c = Cliente(tempo_limite=300)
try:
    ini = p._ler_json(c.obter(guardados()["IniciativasXVII_json.txt"], tamanho_maximo=p.TAMANHO_INICIATIVAS).texto)
    d = x._descarregar(c, "diplomas", "XVII"); print(type(d).__name__, len(d)); print(collections.Counter((i.get("Sessao"), i.get("Tp")) for i in d)); print(list(d[0]))
    for i in d:
        if i.get("Tp") == "D" and int(i.get("Numero") or 0) in (125, 124, 123, 115): print(json.dumps(i, ensure_ascii=False)[:900])
    nums = sorted(int(i["Numero"]) for i in d if i.get("Tp") == "D" and i.get("Numero")); print(nums[:3], nums[-3:], len(nums))
    leis = sorted((min((q.get("pubdt") or "" for q in i.get("Publicacao") or []), default=""), i.get("Tipo"), i.get("Numero"), (i.get("Titulo") or "")[:60]) for i in d if i.get("Tp") == "L"); print(leis[-6:])
    ids = {str(i.get("IniId")) for i in ini}; ev = collections.Counter(e.get("Fase") for i in ini for e in i.get("IniEventos") or []); print(ev.most_common(12))
    # As votações dizem de que outras iniciativas são?
    for i in ini:
        for e in i.get("IniEventos") or []:
            if e.get("IniciativasConjuntas"): print(json.dumps(e, ensure_ascii=False)[:1500]); raise StopIteration
except StopIteration: pass
except Exception: traceback.print_exc()
