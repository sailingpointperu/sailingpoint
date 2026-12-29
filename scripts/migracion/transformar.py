"""Convierte lo extraído en el catálogo de la web nueva.

Uso: python3 transformar.py <carpeta_cruda> <datos/catalogo.json> <lista_imagenes.json>
El repositorio es público: aquí NO se guardan stock, códigos, costos, apellidos
ni los precios de los productos que se muestran como "Cotizar".
"""
import json, re, sys, pathlib, datetime as dt
from clasificar import CATEGORIAS, BARCOS, clasificar, plano

crudo, salida, imagenes = map(pathlib.Path, sys.argv[1:4])
C = lambda n: json.loads((crudo / f"{n}.json").read_text())
fichas, resenas, extra = C("fichas"), C("resenas"), C("extra")
imgs = set()
def img(i):
    if i: imgs.add(i)
    return i
def slug(s): return re.sub(r"[^a-z0-9]+", "-", plano(s)).strip("-")[:80].strip("-")
def num(x): return None if x in (None, "") else round(float(x), 2)
def fecha(ms): return dt.datetime.fromtimestamp(ms / 1000, dt.timezone(dt.timedelta(hours=-5))).date().isoformat()

usados, productos = set(), []
for p in fichas:
    c = clasificar(p)
    assert c["categoria"], p["name"]
    s = base = slug(p["name"]); n = 2
    while s in usados: s, n = f"{base}-{n}", n + 1
    usados.add(s)
    pv, meta = p.get("productVariantSetting") or {}, (p.get("metadataSetting") or {}).get("priceDisplay") or {}
    cotizar = meta.get("mode") == "LABEL"
    opciones, variantes = [], []
    if pv.get("enabled") and pv.get("variants"):
        en_uso = {(k, v) for x in pv["variants"] if x["enabled"] for k, v in x["combinations"].items()}
        for o in pv["options"]:
            vals = [{"id": v["name"], "nombre": v["label"], "color": v.get("color") if o["displayType"] == "COLOR" else None}
                    for v in sorted(o["values"], key=lambda v: v.get("number") or 0) if (o["name"], v["name"]) in en_uso]
            if vals: opciones.append({"id": o["name"], "nombre": o["label"], "tipo": o["displayType"].lower(), "valores": vals})
        for x in pv["variants"]:
            if x["enabled"]:
                pr, of = num(x["price"]), num(x.get("offerPrice"))
                variantes.append({"id": x["id"], "opciones": x["combinations"], "precio": pr, "oferta": of if of and of < pr else None, "imagen": img(x.get("imageId"))})
    else:
        pr, ef = num(p["price"]), num(p.get("effectiveMinPrice"))
        variantes.append({"id": p["id"], "opciones": {}, "precio": pr, "oferta": ef if ef and ef < pr else None, "imagen": None})
    if cotizar:
        for v in variantes: v["precio"] = v["oferta"] = None
    productos.append({
        "id": p["id"], "slug": s, "nombre": re.sub(r"\s+", " ", p["name"]).strip(), "descripcion": (p.get("description") or "").strip(),
        **c, "cotizar": cotizar, "por_metro": not plano(p["name"]).startswith("kit") and bool(re.search(r"precio por metro|precio x metro|por metro", plano((p.get("description") or "") + " " + p["name"]))) or "x metro" in plano(p["name"]),
        "destacado": next((i for i, d in enumerate(extra["destacados"]["data"]) if d["id"] == p["id"]), None),
        "orden": p.get("number") or 0, "creado": fecha(p["createdAt"]),
        "imagenes": [img(i["id"]) for i in sorted(p["images"], key=lambda i: i["number"] or 0)] or ([img(p["mainImage"]["id"])] if p.get("mainImage") else []),
        "opciones": opciones, "variantes": variantes})

por_id = {p["id"]: p for p in productos}
def nombre_corto(c): return (c.get("firstName") or "Cliente").strip().split(" ")[0].capitalize()
res = [{"nombre": nombre_corto(r["order"]["customer"]), "texto": (r.get("description") or "").strip(), "estrellas": round(float(r["rating"])),
        "fecha": fecha(r["createdAt"]), "destacada": r["featured"], "imagenes": [img(i.get("id") if isinstance(i, dict) else i) for i in r["images"]],
        "productos": [{"nombre": i["name"], "slug": (por_id.get(i["productId"]) or {}).get("slug")} for i in r["order"]["orderItems"]]} for r in resenas]

DESTINO = {"PC-432A8284": "/categoria/botes", "PC-4DEB2BB4/PSC-47A27964": "/categoria/ropa?marca=NOB", "PC-432A8284/PSC-495BEE94": "/categoria/botes/botes-ilca",
           "PC-4DEB2BB4": "/categoria/chalecos", "PC-46565B64/PSC-495379A4": "/barco/sunfish"}
banners = []
for g in extra["banners"]:
    for b in g["banners"]:
        if b["enabled"] and g["enabled"]:
            k = b["buttonEntityIdentifier"].split("/category/")[-1]
            banners.append({"titulo": (b["title"] or "").strip(), "subtitulo": (b["subtitle"] or "").strip(), "boton": b["buttonText"].strip(), "enlace": DESTINO.get(k, "/ofertas"),
                            "imagen": img(b["imageId"]), "imagen_movil": img(b["imageResponsiveId"]), "color": b["textColor"], "posicion": b["bannerTextPosition"].lower(), "grupo": "principal" if g["number"] == 1 else "secundario"})
cat_img = {}
for f in fichas:
    for c in f["categories"]: cat_img[c["name"]] = c.get("landscapeImageId")
cats = [{"slug": s, "nombre": n, "hijos": [{"slug": a, "nombre": b} for a, b in h]} for s, n, h in CATEGORIAS]
blog = [{"slug": slug(b.get("title") or b["mainImageDescription"]), "titulo": b.get("title"), "autor": b["author"]["name"].strip(), "fecha": fecha(b["blogUpdatedAt"]),
         "imagen": img(b.get("mainImageId")), "contenido": "\n\n".join(x.get("content") or "" for x in b["sections"])} for b in extra["blog"]["data"] if b["enabled"]]
faq = [{"pregunta": q["question"], "respuesta": q["answer"]} for q in extra["faq"]["data"]]
salida.parent.mkdir(parents=True, exist_ok=True)
salida.write_text(json.dumps({"categorias": cats, "barcos": [{"slug": a, "nombre": b} for a, b in BARCOS], "productos": productos, "resenas": res, "banners": banners, "blog": blog, "faq": faq}, ensure_ascii=False, separators=(",", ":")))
imagenes.write_text(json.dumps(sorted(imgs)))
print(len(productos), "productos,", sum(len(p["variantes"]) for p in productos), "variantes,", len(res), "reseñas,", len(banners), "banners,", len(blog), "notas,", len(imgs), "imágenes,",
      sum(any(v["oferta"] for v in p["variantes"]) for p in productos), "en oferta,", sum(p["por_metro"] for p in productos), "por metro")
