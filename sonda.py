import json, os, subprocess, urllib.request
os.makedirs("saida", exist_ok=True)
def ler(url, nome, t=300):
    r = subprocess.run(["curl", "-sSL", "-m", str(t), "-A", "Lusometro/1.0 (lusometropt@outlook.pt)", "-o", f"saida/{nome}", "-w", "%{http_code} %{size_download}", url], capture_output=True, text=True)
    print(nome, r.stdout, r.stderr[:200], flush=True)
ler("https://ogcapi.lneg.pt/collections?f=json", "lneg-colecoes.json")
ler("https://ogcapi.lneg.pt/?f=json", "lneg-raiz.json")
ler("https://inspire.lneg.pt/arcgis/rest/services/CartografiaGeologica/CGP1M/MapServer/layers?f=json", "lneg-cgp1m.json")
ler("https://sig.lneg.pt/server/rest/services?f=json", "lneg-sig.json")
ler("https://sig.lneg.pt/server/services/CartaMadeira/MapServer/WFSServer?request=GetCapabilities&service=WFS", "lneg-madeira.xml")
for c in ("0001066","0001067","0001068","0001070","0001073","0001074","0001473","0001474","0001475","0001469","0005937","0010105","0013028"):
    ler(f"https://www.ine.pt/ine/json_indicador/pindicaMeta.jsp?varcd={c}&lang=PT", f"ine-{c}-meta.json")
    ler(f"https://www.ine.pt/ine/json_indicador/pindica.jsp?op=2&varcd={c}&Dim1=T&lang=PT", f"ine-{c}.json")
