"""Convierte la exportación completa de Tiendada en cargas para public.cargar_tiendada().

Uso: python3 tiendada.py <carpeta de la exportación> <slugs.json: {id: slug} ya usados> <carpeta de salida>
La exportación y la salida llevan datos de clientes: NUNCA van en el repositorio.
"""
import json, re, sys, pathlib, collections, datetime as dt, openpyxl
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from clasificar import clasificar, plano
ent, slugs, sal = pathlib.Path(sys.argv[1]), json.load(open(sys.argv[2])), pathlib.Path(sys.argv[3]); sal.mkdir(parents=True, exist_ok=True)
def hoja(f, n=None):
    wb = openpyxl.load_workbook(ent / f, read_only=True, data_only=True); r = (wb[n] if n else wb.worksheets[0]).iter_rows(values_only=True); h = next(r)
    return [dict(zip(h, x)) for x in r if any(v is not None for v in x)]
txt = lambda v: None if v is None or not str(v).strip() else str(v).strip()
num = lambda v: None if v in (None, "") else round(float(v), 2)
def persona(n, a):
    n, a = txt(n) or "", txt(a) or ""
    return n if not a or (" " + n.lower()).endswith(" " + a.lower()) else (n + " " + a).strip()
def dia(v):
    if v is None: return None
    if isinstance(v, (dt.datetime, dt.date)): return v.strftime("%Y-%m-%d")
    m = re.match(r"(\d{4}-\d{2}-\d{2})", str(v))
    if m: return m.group(1)
    m = re.match(r"(\d{2})/(\d{2})/(\d{4})", str(v)); return f"{m.group(3)}-{m.group(2)}-{m.group(1)}" if m else None
def guarda(t, l): (sal / f"{t}.json").write_text(json.dumps(l, ensure_ascii=False)); print(t, len(l))

# pedidos: los datos del pedido vienen solo en su primera línea
EST = {"DELIVERED": "Entregado", "CANCELLED": "Cancelado", "CONFIRMED": "Confirmado", "PAID": "Pagado"}
MED = {"CARD": "Tarjeta", "CONTINUE_TO_CHAT": "Continuar por chat", "OTHERS": "Otros"}; ENV = {"PICK_UP": "Recojo en tienda", "SHIPPING": "Envío"}
por = collections.OrderedDict()
for x in hoja("pedidos.xlsx", "Pedidos"): por.setdefault(x["order_id"], []).append(x)
v = []
for p, ls in por.items():
    c = next(x for x in ls if x["order_creation_date"]); des = sum(abs(num(c[k]) or 0) for k in ("coupon_discount", "promo_discount"))
    for i, x in enumerate(ls, 1):
        v.append({"id": f"{p}#{i}", "pedido": p, "linea": i, "fecha": dia(c["order_creation_date"]), "estado": EST[c["order_status"]],
            **({"subtotal": num(c["subtotal_amount"]), "descuento": -round(des, 2) if des else None, "envio": num(c["delivery_amount"]), "total": num(c["total_amount"])} if i == 1 else {}),
            "producto_id": txt(x["product_id"]), "producto": txt(x["product_name"]) or "Sin nombre", "variante": txt(x["product_variant"]), "sku": txt(x["sku"]), "cantidad": num(x["quantity"]) or 0, "precio": num(x["product_price"]) or 0,
            "medio_pago": MED.get(c["payment_method"], c["payment_method"]), "entrega": ENV.get(c["delivery_method"], c["delivery_method"]), "nombre": persona(c["customer_name"], c["customer_last_name"]), "documento": txt(c["customer_document"]), "telefono": txt(c["customer_phone"]),
            "correo": txt(c["customer_email"]), "direccion": txt(c["customer_address"]), "distrito": txt(c["customer_address_admin_3"]), "provincia": txt(c["customer_address_admin_2"]), "departamento": txt(c["customer_address_admin_1"])})
guarda("ventas", v)
guarda("clientes", [{"id": x["crm_customer_id"], "nombre": txt(x["full_name"]) or "Sin nombre", "categoria": txt(x["crm_customer_category"]), "telefono": txt(x["phone"]), "correo": txt(x["email"]), "tipo_doc": txt(x["identification_type"]), "documento": txt(x["identification_number"]),
    "direccion": txt(x["full_address"]), "ultima_compra": dia(x["last_order_date"]), "ticket": num(x["average_order_amount"]), "total_comprado": num(x["total_order_amount"]), "n_pedidos": x["number_of_orders"]} for x in hoja("clientes.xlsx")])
ESTC = {"ACCEPTED": "Aceptado", "REJECTED": "Rechazado", "PENDING": "Pendiente", "FAILED": "Error", "CANCELED": "Anulado"}
guarda("comprobantes", [{"id": x["INVOICE ID"], "numero": x["Número"], "tipo": x["Tipo"].replace("Credito", "crédito").replace("de c", "de c"), "estado": ESTC[x["STATE"]], "pedido": x["ORDER ID"], "cliente": txt(x["CLIENT"]), "documento": txt(x["CLIENT ID"]),
    "fecha": dia(x["ISSUE DATE"]), "monto": num(x["AMOUNT"]), "pdf": txt(x["PDF URL"]), "xml": txt(x["XML URL"]), "constancia": plano(str(x["Tiene constancia SUNAT"])) == "si"} for x in hoja("comprobantes.xlsx")])
guarda("cupones", [{"codigo": x["Código"], "tipo": "gift_card" if "GC" in x["Código"] else "monto" if x["Tipo"] == "FIXED" else "porcentaje", "valor": num(x["Descuento fijo US$"] or x["Descuento %"]), "saldo": num(x["Descuento fijo US$"]) if "GC" in x["Código"] else None,
    "minimo": num(x["Compra mínima US$"]) or 0, "usos_max": x["Límite de usos"], "usos": x["Usados"] or 0, "vence": dia(x["Hasta"]), "activo": x["Activo"] == "YES", "nota": "De Tiendada"} for x in hoja("cupones.xlsx", "Cupones")])

# productos ocultos, sin Suunto ni Fia
det = json.load(open(next((ent / "zip").glob("*.json"))))["det"]; out, fotos, sin = [], set(), []
for p in det.values():
    if p.get("enabled") or re.search(r"\b(suunto|fia)\b", plano(p["name"])): continue
    c = clasificar(p)
    if re.search(r"^lentes", plano(p["name"])): c.update(categoria="accesorios", subcategoria="lentes")
    if not c["categoria"]: sin.append(p["name"])
    s = slugs.get(p["id"]) or (re.sub(r"[^a-z0-9]+", "-", plano(p["name"])).strip("-")[:72].strip("-") + "-" + p["id"][-5:].lower())
    pv, meta, ops, vs = p.get("productVariantSetting") or {}, (p.get("metadataSetting") or {}).get("priceDisplay") or {}, [], []
    def precio(a, b): a, b = num(a) or 0, num(b); return {"precio": a, "oferta": b if b and b < a else None}
    if pv.get("enabled") and pv.get("variants"):
        pv = {**pv, "variants": [x for x in pv["variants"] if x.get("enabled") is not False] or pv["variants"]}  # las opciones apagadas no se venden
        us = {(k, w) for x in pv["variants"] for k, w in x["combinations"].items()}
        for o in pv["options"]:
            vals = [{"id": w["name"], "nombre": w["label"], "color": w.get("color") if o["displayType"] == "COLOR" else None} for w in sorted(o["values"], key=lambda w: w.get("number") or 0) if (o["name"], w["name"]) in us]
            if vals: ops.append({"id": o["name"], "nombre": o["label"], "tipo": o["displayType"].lower(), "valores": vals})
        for x in pv["variants"]: vs.append({"id": x["id"], "opciones": x["combinations"], **precio(x["price"], x.get("offerPrice")), "imagen": x.get("imageId"), "codigo": x.get("sku"), "stock": x.get("stock")})
    else: vs.append({"id": p["id"], "opciones": {}, **precio(p["price"], p.get("effectiveMinPrice")), "imagen": None, "codigo": p.get("sku"), "stock": (p.get("stockSetting") or {}).get("stock")})
    im = [i["id"] for i in sorted(p["images"], key=lambda i: i["number"] or 0)] or ([p["mainImage"]["id"]] if p.get("mainImage") else [])
    fotos |= set(im) | {x["imagen"] for x in vs if x["imagen"]}
    t = plano((p.get("description") or "") + " " + p["name"])
    out.append({"id": p["id"], "slug": s, "nombre": re.sub(r"\s+", " ", p["name"]).strip(), "descripcion": (p.get("description") or "").strip(), **c, "cotizar": meta.get("mode") == "LABEL", "por_metro": bool(re.search(r"precio por metro|precio x metro|x metro", t)),
        "orden": p.get("number") or 0, "creado": dt.datetime.fromtimestamp(p["createdAt"] / 1000, dt.timezone(dt.timedelta(hours=-5))).date().isoformat(), "imagenes": im, "opciones": ops, "variantes": vs})
guarda("ocultos", out); guarda("fotos", sorted(fotos)); print("sin categoría:", len(sin), sin)
# publicados: para comparar precio, stock y código con la web
guarda("publicados", [{"id": x["id"], "p": num(x["price"]), "o": num(x.get("offerPrice")), "s": x.get("stock"), "c": x.get("sku")} for p in det.values() if p.get("enabled") for x in ((p.get("productVariantSetting") or {}).get("variants") or [] if (p.get("productVariantSetting") or {}).get("enabled") else [{"id": p["id"], "price": p["price"], "offerPrice": p.get("effectiveMinPrice"), "stock": (p.get("stockSetting") or {}).get("stock"), "sku": p.get("sku")}])])
