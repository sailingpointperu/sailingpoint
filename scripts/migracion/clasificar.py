"""Clasificación nueva: tipo de producto (categoría/subcategoría) y barco."""
import re, unicodedata

CATEGORIAS = [
 ("ropa","Ropa",[("licras-uv","Licras y protección UV"),("neopreno","Neopreno y enterizos"),("casacas","Casacas y abrigo"),("pantalones","Pantalones y shorts"),("polos","Polos y poleras"),("gorros","Gorros y viseras"),("guantes-botas","Guantes, botas y medias")]),
 ("chalecos","Chalecos",[("chalecos-vela","Vela"),("chalecos-kite","Kite y wing"),("cubrechaleco","Cubrechaleco")]),
 ("velas","Velas",[("velas-optimist","Velas Optimist"),("velas-ilca","Velas ILCA"),("velas-sunfish","Velas Sunfish"),("velas-otras","Snipe y J24"),("battens","Battens"),("numeros","Números y accesorios")]),
 ("palos","Palos y botavaras",[("palos-optimist","Palos Optimist"),("palos-ilca","Palos ILCA"),("sistema-pico","Sistema de pico"),("herrajes-palos","Tapas, topes y herrajes")]),
 ("timon-orza","Timón y orza",[("palas","Timones y palas"),("canas","Cañas y extensiones"),("orzas","Orzas"),("herrajes-timon","Herrajes de timón")]),
 ("cabos","Cabos",[("escotas","Escotas"),("lineas-control","Líneas de control"),("punos","Puños y Vectran"),("dyneema","Dyneema y alma"),("elasticos","Elásticos y uso general"),("cabos-armados","Sistemas armados")]),
 ("poleas","Poleas y herrajes",[("poleas-simples","Poleas"),("ratchets","Ratchets"),("mordazas","Mordazas"),("ganchos","Ganchos, puentes y argollas")]),
 ("casco","Casco y cubierta",[("bandas","Bandas y cinchas"),("fundas","Fundas"),("flotadores","Flotadores"),("bailers","Achicadores y bailers"),("carritos","Carritos"),("piezas-casco","Piezas de casco")]),
 ("accesorios","Accesorios",[("veletas","Veletas"),("instrumentos","Relojes e instrumentos"),("seguridad","Seguridad y regata"),("boyas","Boyas"),("entrenamiento","Entrenamiento"),("regalos","Regalos y llaveros")]),
 ("maletines","Maletines",[("secos","Bolsas secas y mochilas"),("viaje","Maletas y maletines"),("neceseres","Neceseres y herramientas")]),
 ("botes","Botes",[("botes-optimist","Optimist"),("botes-ilca","ILCA"),("lanchas","Lanchas y semirrígidos")]),
]
BARCOS = [("optimist","Optimist"),("ilca","ILCA / Laser"),("sunfish","Sunfish"),("snipe","Snipe"),("j24","J"),("cruceros","Cruceros"),("kite-wing","Kite, windsurf y wing")]
BARCO_TIENDADA = {"OPTIMIST":"optimist","ILCA":"ilca","SUNFISH":"sunfish","SNIPE":"snipe","J":"j24","Cruceros":"cruceros","Windsurf / Kitesurf / Wingfoil":"kite-wing"}
MARCAS = ["Winner","Optiparts","Optimax","ZIM","V.ELO","E6","Harken","NOB","Ronstan","Windesign","Olimpic Sails","North Sails","One Sail","J Sail","Zhik","Magic Marine","Musto","Clamcleat","Seldén","DSK","Nautos","Achilles","Conan","Optimum Time","Sandiline"]
MARCA_TIENDADA = {"Winner":"Winner","Optiparts":"Optiparts","Optimax":"Optimax","ZIM Sailing":"ZIM","V.elo Sailing & Ropes":"V.ELO","Element 6":"E6","Harken":"Harken","NOB Multisports":"NOB","Ronstan":"Ronstan","Windesign":"Windesign","Olimpic":"Olimpic Sails"}

def plano(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn").replace("®","")

# (expresión, categoría, subcategoría). Gana la primera que coincide.
REGLAS = [(re.compile(a), b, c) for a, b, c in [
 (r"gift card","accesorios","regalos"),
 (r"carrito|trailer|trolley","casco","carritos"),
 (r"barcos magnet|optimist magnet|hiking bench","accesorios","entrenamiento"),
 (r"llavero","accesorios","regalos"),
 (r"^(optimist winner|ilca \d - bote)","botes",None),
 (r"bote semi|lancha","botes","lanchas"),
 (r"boya","accesorios","boyas"),
 (r"^(kit|pack) cabos|pack escota|kit vela","cabos","cabos-armados"),
 (r"cubre chaleco","chalecos","cubrechaleco"),
 (r"chaleco.*(kite|surf)","chalecos","chalecos-kite"),
 (r"^chaleco","chalecos","chalecos-vela"),
 (r"neceser|herramientas","maletines","neceseres"),
 (r"dry ?bag|mochila|roll top","maletines","secos"),
 (r"maleta|maletin|duffel","maletines","viaje"),
 (r"gorro|visera|chullo","ropa","gorros"),
 (r"guantes|botas|medias|aquashoes","ropa","guantes-botas"),
 (r"short|pantalon|\bpants\b|pads","ropa","pantalones"),
 (r"enterizo|long j|neopreno 2|licra (de )?neopreno|overol|superwarm|neo racing","ropa","neopreno"),
 (r"casaca|sweatshirt|chompa|thermal|spraytop","ropa","casacas"),
 (r"licra|lycra|polo (dry|acqua)|airmesh","ropa","licras-uv"),
 (r"\bpolo\b","ropa","polos"),
 (r"funda|protectores de traveler","casco","fundas"),
 (r"batten","velas","battens"),
 (r"numero|rombo|lanitas|aros vela|velcro para el puno","velas","numeros"),
 (r"^(vela.*optimist|j sail|one sail)","velas","velas-optimist"),
 (r"^vela.*ilca","velas","velas-ilca"),
 (r"^vela sunfish","velas","velas-sunfish"),
 (r"mayor snipe|spi j24|foque snipe","velas","velas-otras"),
 (r"sistema de pico","palos","sistema-pico"),
 (r"juego de palos|(botavara|mastil|pico) optimist optimax","palos","palos-optimist"),
 (r"^(base \d|base ilca|botavara ilca|tope mastil ilca|tope de carbono)","palos","palos-ilca"),
 (r"^polea|^poleas|orbit polea|ronstan polea|polea\b.*\b(harken|ronstan)|aro de baja|traveler poleas|tortuga|base para poleas|xd vang|vang completo|gancho con polea","poleas","poleas-simples"),
 (r"^ratchet|resorte|stand up|jebe","poleas","ratchets"),
 (r"mordaza|sistema de bandas con","poleas","mordazas"),
 (r"^bandas|cincha|^placa nylon","casco","bandas"),
 (r"tope goma|cinta adhesiva|placa de friccion|tapon de drenaje|tapon orza|sujeta orzas|apoyo","casco","piezas-casco"),
 (r"extension|cana |^cana|grip|gomita|mango metalico proa","timon-orza","canas"),
 (r"timon|hembras","timon-orza","herrajes-timon"),
 (r"^orza","timon-orza","orzas"),
 (r"flotador","casco","flotadores"),
 (r"achicador|bailer","casco","bailers"),
 (r"carlinga|fogonadura","casco","piezas-casco"),
 (r"veleta","accesorios","veletas"),
 (r"reloj","accesorios","instrumentos"),
 (r"silbato|protesto|seguro (para|flotante)|paddle|remolque","accesorios","seguridad"),
 (r"escota|sheet","cabos","escotas"),
 (r"punos|vectran|minireel","cabos","punos"),
 (r"lineas? de control|pro linea|formuline|traveler para laser|pata de gallo","cabos","lineas-control"),
 (r"dyneema","cabos","dyneema"),
 (r"cabo|sandow","cabos","elasticos"),
 (r"tapa|tapon|disco teflon|ocho 8|ojo de driza|tangon|anclaje|pinzote|pasador|manija|perno|pin ","palos","herrajes-palos"),
 (r"gancho|ganchito|puente|argolla|eje|herraje|clip","poleas","ganchos"),
]]
FIJOS = {  # casos donde el nombre engaña a las reglas
 "Pala timón con cabeza Sunfish":("timon-orza","palas"),"Cabeza Timón Homologada ILCA E6":("timon-orza","palas"),
 "Pala Timon Homologada ILCA E6":("timon-orza","palas"),"Cabeza de timón ILCA/Laser":("timon-orza","palas"),
 "Pala Timón ILCA/Laser":("timon-orza","palas"),"DSK Timón y Orza Optimist":("timon-orza","palas"),
 "Timón y Orza set OneDesign con herrajes":("timon-orza","palas"),
 "Kit vela ILCA 4 MK2 completa (vela + battens + veleta)":("velas","velas-ilca"),
 "Seguro de Mástil Optimist":("palos","herrajes-palos"),
 "Mango sistema de pico Optimist":("palos","sistema-pico"),
 "Ganchito con Dyneema ingerido Opti":("poleas","ganchos"),
 "Cuello de aro fogonadura Optimist":("casco","piezas-casco"),
 "Mango Metálico Proa Sunfish":("casco","piezas-casco"),
 "Rosca Rueda Carlinga":("casco","piezas-casco"),
 "Clip de seguridad para timón ILCA/Láser":("timon-orza","herrajes-timon"),
 "Resortes timón Sunfish ISCA":("timon-orza","herrajes-timon"),
 "Tornillos inoxidables herrajes timón Optimist":("timon-orza","herrajes-timon"),
 "Cincha/strap polyester gris  para flotadores 50 mm Optiparts":("casco","flotadores"),
 "8 mm Cabo Alma Dyneema con funda Poliéster":("cabos","dyneema"),
 "Seguro para gorro":("accesorios","seguridad"),
 "Puente (Omega) para ratchet y cincha ILCA/Laser":("poleas","ganchos"),
 "Camisa Polo ECO":("ropa","polos"),"Mandibula Timón Sunfish":("timon-orza","herrajes-timon"),
 "Neo-rash Shorts Windesign Sailing":("ropa","pantalones"),
}

def clasificar(p):
    n, t = p["name"], plano(p["name"])
    cat = FIJOS.get(n)
    if not cat:
        cat = next(((c, s) for r, c, s in REGLAS if r.search(t)), (None, None))
    if cat[0] == "botes" and cat[1] is None:
        cat = ("botes", "botes-optimist" if "optimist" in t else "botes-ilca")
    subs = {s["id"] for s in p["subCategories"]}
    hijos = [(c["name"], s["name"]) for c in p["categories"] for s in c["subCategories"] if s["id"] in subs]
    barcos = {BARCO_TIENDADA[s] for c, s in hijos if c == "Busca por embarcación"}
    for r, b in [(r"optimist|\bopti\b","optimist"),(r"ilca|laser","ilca"),(r"sunfish","sunfish"),(r"snipe","snipe"),(r"j24","j24"),(r"kite|big surf","kite-wing"),(r"crucero","cruceros")]:
        if re.search(r, t): barcos.add(b)
    marca = next((m for m in MARCAS if re.search(r"(?<![a-z0-9])" + re.escape(plano(m)) + r"(?![a-z0-9])", t.replace("magic marina","magic marine"))), None)
    marca = marca or next((MARCA_TIENDADA[s] for c, s in hijos if c == "Búsqueda por marca" and s in MARCA_TIENDADA), None)
    return dict(categoria=cat[0], subcategoria=cat[1], barcos=[b for b, _ in BARCOS if b in barcos], marca=marca,
                segunda="2da" in t or any(c["name"] == "Productos de Segunda" for c in p["categories"]),
                homologado=False if "no homologad" in t else (True if "homologad" in t else None))
