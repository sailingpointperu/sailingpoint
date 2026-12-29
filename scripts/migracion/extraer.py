"""Lee el catálogo público de Tiendada (solo lectura) y lo guarda sin procesar.

Uso: python3 extraer.py <carpeta_salida>
Se puede repetir: vuelve a bajar todo y reemplaza los archivos.
"""
import json, re, sys, concurrent.futures as cf, urllib.request, pathlib

BASE = "https://sailingpointperu.tiendada.com"
TIENDA = "S-43DEABB4"
D = json.JSONDecoder()

def leer(url, intentos=4):
    for n in range(intentos):
        try:
            r = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (migracion de catalogo)"})
            return urllib.request.urlopen(r, timeout=40).read().decode("utf8")
        except Exception:
            if n == intentos - 1:
                raise

def paginas(ruta, size=20):
    fila, p = [], 0
    while True:
        d = json.loads(leer(f"{BASE}/api/{ruta}&page={p}&size={size}"))
        fila += d["data"]
        if len(fila) >= d["pagination"]["total"] or not d["data"]:
            return fila
        p += 1

def flujo(html):
    partes = re.findall(r"self\.__next_f\.push\((\[1,.*?\])\)</script>", html, flags=re.S)
    return "".join(json.loads(p)[1] for p in partes)

def texto_largo(f, v):
    """Los textos largos llegan aparte: «$55» apunta a una fila «55:T<bytes en hexadecimal>,texto»."""
    if not (isinstance(v, str) and re.fullmatch(r"\$[0-9a-f]+", v)):
        return v
    m = re.search(r"(?:^|[^0-9a-f])%s:T([0-9a-f]+)," % v[1:], f)
    if not m:
        raise ValueError(f"No se encontró el texto {v}")
    return f[m.end():].encode("utf8")[:int(m[1], 16)].decode("utf8")

def ficha(pid):
    f = flujo(leer(f"{BASE}/product/{pid}"))
    for m in re.finditer(r'"id":"%s","images"' % pid, f):
        i = m.start()
        while (i := f.rfind("{", 0, i)) >= 0:
            try:
                o, _ = D.raw_decode(f, i)
            except ValueError:
                continue
            if isinstance(o, dict) and o.get("id") == pid and "images" in o:
                return {k: texto_largo(f, v) for k, v in o.items()}
            if m.start() - i > 400_000:
                break
    return {"id": pid, "_error": "sin ficha"}

def main(sal):
    sal = pathlib.Path(sal); sal.mkdir(parents=True, exist_ok=True)
    lista = paginas(f"winehouse/product?store_id={TIENDA}&enabled=1")
    resenas = paginas(f"im/order/review?store_id={TIENDA}")
    with cf.ThreadPoolExecutor(8) as ex:
        fichas = list(ex.map(ficha, [p["id"] for p in lista]))
    extra = {k: json.loads(leer(f"{BASE}/api/{r}")) for k, r in {
        "banners": f"ui/store/{TIENDA}/banner-group",
        "faq": f"ui/store/{TIENDA}/faq-information?page=0&size=20",
        "categorias": f"ui/store/{TIENDA}/product-category-layout",
        "destacados": f"winehouse/product?store_id={TIENDA}&featured=1&page=0&size=20",
        "blog": f"ui/store/{TIENDA}/blog-post?page=0&size=20"}.items()}
    for n, v in {"lista": lista, "fichas": fichas, "resenas": resenas, "extra": extra}.items():
        (sal / f"{n}.json").write_text(json.dumps(v, ensure_ascii=False))
    print(len(lista), "productos;", sum("_error" in f for f in fichas), "sin ficha;", len(resenas), "reseñas")

main(sys.argv[1])
