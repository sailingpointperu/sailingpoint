"""Pasa los textos informativos descargados de Tiendada a datos/paginas.json. Uso: paginas.py <carpeta>"""
import json, re, sys, pathlib
d = pathlib.Path(sys.argv[1]); out = []
for slug, arch, titulo in [("nosotros","about_us","Acerca de nosotros"),("envios-y-pagos","shipping","Envíos y pagos"),("cambios-y-devoluciones","refunds","Devoluciones"),("terminos","terms","Términos y condiciones"),("privacidad","policies-and-privacy","Políticas y privacidad")]:
    t = (d / f"page_information_{arch}.txt").read_text()
    t = t.split("Ver Reseñas", 1)[1].split("Usamos cookies para mejorar")[0]
    t = re.sub(r"\n{3,}", "\n\n", re.sub(r"[ \u00a0]+\n", "\n", t)).strip()
    t = re.sub(rf"^(?:{re.escape(titulo)}\s*)+", "", t, flags=re.I).strip()
    t = t.replace("cofundado,r", "cofundador,")
    out.append({"slug": slug, "titulo": titulo, "texto": t}); print(slug, len(t))
pathlib.Path("datos/paginas.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
