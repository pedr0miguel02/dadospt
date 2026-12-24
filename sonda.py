import json, os, re, subprocess, concurrent.futures as cf, urllib.parse
os.makedirs("saida", exist_ok=True)
UA = "Lusometro/1.0 (lusometropt@outlook.pt)"
def ler(url, nome, t=280):
    r = subprocess.run(["curl", "-sSL", "-m", str(t), "--retry", "2", "-A", UA, "-o", f"saida/{nome}", "-w", "%{http_code} %{size_download} %{url_effective}", url], capture_output=True, text=True)
    print(nome, r.stdout, r.stderr[:160].strip(), flush=True)
    try: return open(f"saida/{nome}", errors="replace").read()
    except OSError: return ""
# IRN: nomes
for s, r in (("f-csv", "ef89faf2-c327-4e4b-bb33-fbfca8e4c8c0/resource/e52dce08-035a-4eb5-bd2a-224f8f11e3a1/download/nomesfeminino.csvcsv"), ("m-csv", "825b6dc1-2bcd-4ccb-a6d6-98bb8c8a4781/resource/65175021-c8ca-4618-a04e-595c34ba15f6/download/nomesmasculino.csvcsv"), ("f-xlsx", "ef89faf2-c327-4e4b-bb33-fbfca8e4c8c0/resource/53dd4493-d55a-47f4-b82f-07b1b9b474c8/download/nomesfeminino.xlsxxlsx"), ("m-xlsx", "825b6dc1-2bcd-4ccb-a6d6-98bb8c8a4781/resource/983ea7a2-0ee7-4dbf-9397-fa1c689af459/download/nomesmasculino.xlsxxlsx")):
    ler("https://dados.justica.gov.pt/dataset/" + r, f"nomes-{s}")
ler("https://dados.justica.gov.pt/api/3/action/package_search?q=nomes&rows=30", "irn-pacotes.json")
ler("https://dados.justica.gov.pt/api/3/action/package_list", "justica-lista.json")
vistos = set()
def pdfs(url, nome):
    t = ler(url, nome + ".html", 60)
    for m in re.finditer(r'href="([^"]+)"[^>]*>([^<]{0,120})', t):
        if re.search(r"nome|onom|estat", m[1] + m[2], re.I): print("   ", m[1][:180], "|", m[2].strip()[:80])
for i, u in enumerate(("https://irn.justica.gov.pt/", "https://irn.justica.gov.pt/Sobre-o-IRN/Estatisticas", "https://irn.justica.gov.pt/Servicos/Cidadao/Nascimento", "https://irn.justica.gov.pt/Servicos/Cidadao/Nascimento/Composicao-do-nome", "https://justica.gov.pt/Registos/Civil/Nascimento", "https://estatisticas.justica.gov.pt/sites/siej/pt-pt/Paginas/nomes.aspx")):
    pdfs(u, f"irn-{i}")

import json as J
try:
    d=J.load(open("saida/irn-pacotes.json"))
    for p in d["result"]["results"]:
        print(p["name"], p["title"], p.get("metadata_modified"))
        for r in p["resources"]: print("    ", r["name"], r["format"], r["url"])
except Exception as e: print("erro", e)
