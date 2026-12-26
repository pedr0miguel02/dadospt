import subprocess, sys, json, os
os.makedirs('saida', exist_ok=True)
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--require-hashes", "--no-deps", "-r", "pipeline/requirements.lock"], check=True)
import site; site.addsitedir(site.getusersitepackages()); sys.path.insert(0, "pipeline")
from pipeline.rede import Cliente
from pipeline import parlamento_extra as x
d = x._descarregar(Cliente(tempo_limite=180), "diplomas", "XVII")
leis = [l for l in d if l.get("Tp") in ("L", "O")]
print(len(d), len(leis), sorted({k for l in leis for k in l}))
json.dump([l for l in leis if str(l.get("Numero")) in ("64", "71", "19", "9", "73", "12")], open("saida/leis.json", "w"), ensure_ascii=False, indent=1)
