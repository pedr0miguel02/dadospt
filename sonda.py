import os, subprocess
os.makedirs("saida", exist_ok=True)
def c(x):
    r = subprocess.run(x, shell=True, capture_output=True, text=True); print("$", x[:90]); print((r.stdout + r.stderr)[:3500], flush=True)
c("echo | timeout 30 openssl s_client -showcerts -servername dados.justica.gov.pt -connect dados.justica.gov.pt:443 | grep -E ' s:| i:|Verify|NotAfter|Server'")
c("curl -sSI -m 40 http://dados.justica.gov.pt/ | head -20")
c("curl -sSL -m 40 -A 'Lusometro/1.0 (lusometropt@outlook.pt)' https://dados.gov.pt/api/1/datasets/r/983ea7a2-0ee7-4dbf-9397-fa1c689af459 -o saida/m.xlsx -w '%{http_code} %{url_effective}'")
