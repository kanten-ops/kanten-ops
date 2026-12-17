#!/usr/bin/env python3
"""Genera, con datos FICTICIOS, los mismos contactos en .xlsx hechos por distintos programas, para probar el lector
propio (src/lib/xlsx.ts): XlsxWriter y openpyxl (que reproducen la estructura de Excel), LibreOffice (real, con
soffice) y un archivo escrito a mano con la estructura de una exportación de Google Hojas (sin acceso a Google).
Uso: python3 scripts/xlsx-genera-origenes.py   (necesita xlsxwriter, openpyxl y soffice)"""
import datetime as dt, os, shutil, subprocess, tempfile, zipfile
import openpyxl, xlsxwriter

SALIDA = os.path.join(os.path.dirname(__file__), "..", "src", "lib", "xlsx-origenes")
os.makedirs(SALIDA, exist_ok=True)
CAB = ["Nombre", "Apellido", "Email 1", "Teléfono 1", "Fecha de nacimiento", "Puesto", "Nota"]
FILAS = [
    ["Ana", "Prueba Uno", "ana.uno@prueba.invalid", 600111222, dt.date(1990, 3, 5), "Limpieza", "=A2&\"x\""],
    ["Beto", "Prueba Dos", "beto.dos@prueba.invalid", "+34 611 222 333", dt.date(1985, 12, 31), "Limpieza", "con «comillas» y <etiquetas> & más"],
    ["Cira", "Prueba Tres", "cira.tres@prueba.invalid", 622333444, dt.datetime(2000, 1, 1, 8, 30), "Mantenimiento", "línea 1\nlínea 2"],
    ["Dani", "Ñandú Cuatro", "dani@prueba.invalid", None, dt.date(1999, 2, 28), "Mantenimiento", ""],
]
# En todos los archivos la columna «Puesto» está combinada de dos en dos filas (Limpieza: filas 2-3; Mantenimiento: 4-5).

def xlsxwriter_archivo(ruta, base1904=False):
    libro = xlsxwriter.Workbook(ruta, {"date_1904": base1904})
    fecha = libro.add_format({"num_format": "dd/mm/yyyy"})
    fechahora = libro.add_format({"num_format": "yyyy-mm-dd hh:mm"})
    h = libro.add_worksheet("Contactos")
    h.write_row(0, 0, CAB)
    for i, f in enumerate(FILAS, start=1):
        for k, v in enumerate(f):
            if v is None or v == "": continue
            if isinstance(v, dt.datetime): h.write_datetime(i, k, v, fechahora)
            elif isinstance(v, dt.date): h.write_datetime(i, k, dt.datetime.combine(v, dt.time()), fecha)
            elif k == 5: continue
            elif isinstance(v, str) and v.startswith("="): h.write_formula(i, k, v, None, "Anax")
            else: h.write(i, k, v)
    h.merge_range(1, 5, 2, 5, "Limpieza"); h.merge_range(3, 5, 4 - 0, 5, "Mantenimiento")
    libro.add_worksheet("Vacía")
    o = libro.add_worksheet("Oculta"); o.write_row(0, 0, ["secreto"]); o.hide()
    libro.close()

def openpyxl_archivo(ruta):
    libro = openpyxl.Workbook()
    h = libro.active; h.title = "Contactos"
    h.append(CAB)
    for f in FILAS:
        h.append([v if not isinstance(v, dt.date) or isinstance(v, dt.datetime) else dt.datetime.combine(v, dt.time()) for v in f])
    for r in range(2, 6):
        h.cell(r, 5).number_format = "dd/mm/yyyy"
    h.cell(4, 5).number_format = "yyyy-mm-dd hh:mm"
    h.cell(2, 6, "Limpieza"); h.cell(3, 6, None); h.merge_cells("F2:F3")
    h.cell(4, 6, "Mantenimiento"); h.cell(5, 6, None); h.merge_cells("F4:F5")
    libro.create_sheet("Vacía")
    o = libro.create_sheet("Oculta"); o.append(["secreto"]); o.sheet_state = "hidden"
    libro.save(ruta)

def libreoffice_archivo(ruta):
    # Se crea con openpyxl un .xlsx de partida y LibreOffice lo abre y lo vuelve a guardar: el archivo final lo escribe LibreOffice.
    tmp = tempfile.mkdtemp()
    origen = os.path.join(tmp, "contactos.xlsx"); openpyxl_archivo(origen)
    perfil = os.path.join(tmp, "perfil")
    subprocess.run(["soffice", f"-env:UserInstallation=file://{perfil}", "--headless", "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", os.path.join(tmp, "salida"), origen],
                   check=True, capture_output=True, timeout=180)
    shutil.copy(os.path.join(tmp, "salida", "contactos.xlsx"), ruta)
    shutil.rmtree(tmp, ignore_errors=True)

def google_hojas_archivo(ruta):
    """Estructura de una exportación de Google Hojas: cadenas compartidas, estilos con formatos de fecha propios,
    filas con spans y celdas combinadas, sin fórmulas con valor guardado distinto del texto."""
    cs = ["Nombre", "Apellido", "Email 1", "Teléfono 1", "Fecha de nacimiento", "Puesto", "Nota", "Ana", "Prueba Uno", "ana.uno@prueba.invalid", "Anax",
          "Beto", "Prueba Dos", "beto.dos@prueba.invalid", "+34 611 222 333", "con «comillas» y <etiquetas> & más", "Cira", "Prueba Tres", "cira.tres@prueba.invalid",
          "línea 1\nlínea 2", "Dani", "Ñandú Cuatro", "dani@prueba.invalid", "Limpieza", "Mantenimiento"]
    ix = {t: i for i, t in enumerate(cs)}
    def s(t): return f'<c r="{{r}}" s="{{e}}" t="s"><v>{ix[t]}</v></c>'
    def esc(t): return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    # fechas en serie: 5/3/1990 = 32937; 31/12/1985 = 31412; 1/1/2000 08:30 = 36526.354166667; 28/2/1999 = 36219
    filas = [
        ["Nombre", "Apellido", "Email 1", "Teléfono 1", "Fecha de nacimiento", "Puesto", "Nota"],
        ["Ana", "Prueba Uno", "ana.uno@prueba.invalid", 600111222, ("f", 32937), "Limpieza", "Anax"],
        ["Beto", "Prueba Dos", "beto.dos@prueba.invalid", "+34 611 222 333", ("f", 31412), None, "con «comillas» y <etiquetas> & más"],
        ["Cira", "Prueba Tres", "cira.tres@prueba.invalid", 622333444, ("h", 36526.354166667), "Mantenimiento", "línea 1\nlínea 2"],
        ["Dani", "Ñandú Cuatro", "dani@prueba.invalid", None, ("f", 36219), None, None],
    ]
    letras = "ABCDEFG"
    xml_filas = []
    for r, fila in enumerate(filas, start=1):
        celdas = []
        for c, v in enumerate(fila):
            ref = f"{letras[c]}{r}"
            if v is None: continue
            if isinstance(v, tuple): celdas.append(f'<c r="{ref}" s="{1 if v[0] == "f" else 2}"><v>{v[1]}</v></c>')
            elif isinstance(v, int): celdas.append(f'<c r="{ref}"><v>{v}</v></c>')
            else: celdas.append(f'<c r="{ref}" t="s"><v>{ix[v]}</v></c>')
        xml_filas.append(f'<row r="{r}" spans="1:7">{"".join(celdas)}</row>')
    hoja = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetFormatPr defaultRowHeight="15.75" customHeight="1"/>'
            f'<sheetData>{"".join(xml_filas)}</sheetData><mergeCells count="2"><mergeCell ref="F2:F3"/><mergeCell ref="F4:F5"/></mergeCells></worksheet>')
    comp = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="%d" uniqueCount="%d">%s</sst>' % (len(cs), len(cs), "".join(f'<si><t xml:space="preserve">{esc(t)}</t></si>' for t in cs))
    estilos = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="yyyy-mm-dd\\ hh:mm"/></numFmts>'
               '<fonts count="1"><font><sz val="10"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
               '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>')
    libro = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Contactos" sheetId="1" state="visible" r:id="rId4"/></sheets></workbook>')
    rels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
    tipos = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>')
    raiz = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
    with zipfile.ZipFile(ruta, "w", zipfile.ZIP_DEFLATED) as z:
        for n, c in [("[Content_Types].xml", tipos), ("_rels/.rels", raiz), ("xl/workbook.xml", libro), ("xl/_rels/workbook.xml.rels", rels), ("xl/styles.xml", estilos), ("xl/sharedStrings.xml", comp), ("xl/worksheets/sheet1.xml", hoja)]:
            z.writestr(n, c)

xlsxwriter_archivo(os.path.join(SALIDA, "excel-xlsxwriter.xlsx"))
xlsxwriter_archivo(os.path.join(SALIDA, "excel-base1904.xlsx"), True)
openpyxl_archivo(os.path.join(SALIDA, "excel-openpyxl.xlsx"))
libreoffice_archivo(os.path.join(SALIDA, "libreoffice.xlsx"))
google_hojas_archivo(os.path.join(SALIDA, "google-hojas.xlsx"))
print("listo")
