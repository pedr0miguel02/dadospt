import json, os, subprocess, sys, time
os.makedirs("saida", exist_ok=True)
UA = "Lusometro/1.0 (lusometropt@outlook.pt)"
def pede(url, f, t=200):
    for n in range(6):
        r = subprocess.run(["curl", "-sSL", "--connect-timeout", "12", "-m", str(t), "-A", UA, "-o", f, "-w", "%{http_code} %{size_download}", url], capture_output=True, text=True)
        if not r.stdout.startswith("429"): break
        time.sleep(6 + 6 * n)
    return r.stdout + r.stderr[:100].strip()
o = pede("https://www.ine.pt/ine/json_indicador/pindicaMeta.jsp?varcd=0012766&lang=PT", "saida/0012766-meta.json", 30)
print("teste", o, flush=True)
if not o.startswith("200"): sys.exit("o INE nao responde a esta maquina")
for c in open("codigos.txt").read().split():
    time.sleep(1.2); m = pede(f"https://www.ine.pt/ine/json_indicador/pindicaMeta.jsp?varcd={c}&lang=PT", f"saida/{c}-meta.json", 60)
    time.sleep(1.2); d = pede(f"https://www.ine.pt/ine/json_indicador/pindica.jsp?op=2&varcd={c}&Dim1=T&lang=PT", f"saida/{c}.json", 240)
    print(c, m, "|", d, flush=True)
