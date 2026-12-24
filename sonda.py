import os, subprocess, json, re, urllib.parse
os.makedirs("saida", exist_ok=True)
def c(x):
    r = subprocess.run(x, shell=True, capture_output=True, text=True); print("$", x[:200]); print((r.stdout + r.stderr)[:1500], flush=True)
c("curl -sSfL -m 40 https://letsencrypt.org/certs/gen-y/root-yr.pem -o yr.pem -w '%{http_code}'; openssl x509 -in yr.pem -noout -subject -fingerprint -sha256")
UA = "Lusometro/1.0 (lusometropt@outlook.pt)"
def ler(u, n):
    c(f"curl -sSL -m 90 --cacert yr.pem -A '{UA}' -o saida/{n} -w '%{{http_code}} %{{size_download}} %{{url_effective}}' '{u}'")
    try: return open(f"saida/{n}", errors="replace").read()
    except OSError: return ""
B = "https://dados.justica.gov.pt"
for n, r in (("f.csv", "ef89faf2-c327-4e4b-bb33-fbfca8e4c8c0/resource/e52dce08-035a-4eb5-bd2a-224f8f11e3a1/download/nomesfeminino.csvcsv"), ("m.csv", "825b6dc1-2bcd-4ccb-a6d6-98bb8c8a4781/resource/65175021-c8ca-4618-a04e-595c34ba15f6/download/nomesmasculino.csvcsv")):
    ler(f"{B}/dataset/{r}", n)
t = ler(B + "/api/3/action/package_search?rows=200", "pacotes.json")
try:
    d = json.loads(t)
    for p in d["result"]["results"]: print(p["name"], "|", p["title"], "|", (p.get("notes") or "")[:120], "|", [x["url"] for x in p["resources"] if x["format"].upper() == "CSV"][:1])
except Exception as e: print("erro", e)
for i, u in enumerate(("https://irn.justica.gov.pt/", "https://justica.gov.pt/Registos/Civil/Nascimento")): ler(u, f"irn{i}.html")
