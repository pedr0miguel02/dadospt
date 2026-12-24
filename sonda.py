import json, os, subprocess, sys, time, concurrent.futures as cf
os.makedirs("saida", exist_ok=True)
UA = "Lusometro/1.0 (lusometropt@outlook.pt)"
def pede(url, f, t=200):
    r = subprocess.run(["curl", "-sSL", "--connect-timeout", "12", "-m", str(t), "-A", UA, "-o", f, "-w", "%{http_code} %{size_download} %{time_total}", url], capture_output=True, text=True)
    return r.stdout, r.stderr[:120].strip()
# Se esta máquina não chega ao INE, acaba logo
o, e = pede("https://www.ine.pt/ine/json_indicador/pindicaMeta.jsp?varcd=0012766&lang=PT", "saida/teste.json", 30)
print("teste", o, e, flush=True)
if not o.startswith("200"): sys.exit("o INE nao responde a esta maquina")
C = open("codigos.txt").read().split()
def ine(c):
    m = pede(f"https://www.ine.pt/ine/json_indicador/pindicaMeta.jsp?varcd={c}&lang=PT", f"saida/{c}-meta.json", 60)
    d = pede(f"https://www.ine.pt/ine/json_indicador/pindica.jsp?op=2&varcd={c}&Dim1=T&lang=PT", f"saida/{c}.json", 240)
    try: n = json.load(open(f"saida/{c}-meta.json"))[0]["IndicadorNome"][:150]
    except Exception as x: n = repr(x)[:80]
    print(c, m[0], d, n, flush=True)
with cf.ThreadPoolExecutor(3) as p: list(p.map(ine, C))
