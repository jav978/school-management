#!/usr/bin/env python3
"""
Parser para la Nómina Estadística del U.E. Colegio "Santa Luisa" (2026-2027).
Lee el archivo .xls original y produce un JSON estructurado listo para importar.
"""
import json
import re
import sys
import xlrd
from datetime import datetime

DEFAULT_XLS_PATH = "/home/joseav978/Descargas/10. NOMINA ESTADISTICA  AÑO ESCOLAR  2026 -2027 (1).xls"

STUDENT_SHEETS = [
    {"sheet": "EDUC. INICIAL 26-27", "grade_name": "Tercer Nivel Inicial", "order_num": 0, "section": "U"},
    {"sheet": "1ER. GRADO 26 2027 ", "grade_name": "Primer Grado", "order_num": 1, "section": "U"},
    {"sheet": "2DO 26 2027", "grade_name": "Segundo Grado", "order_num": 2, "section": "U"},
    {"sheet": "3ER.  26 27", "grade_name": "Tercer Grado", "order_num": 3, "section": "U"},
    {"sheet": "4TO 26- 27", "grade_name": "Cuarto Grado", "order_num": 4, "section": "U"},
    {"sheet": "5TO 26 27", "grade_name": "Quinto Grado", "order_num": 5, "section": "U"},
    {"sheet": "6TO 26- 27", "grade_name": "Sexto Grado", "order_num": 6, "section": "U"},
    {"sheet": "1ER AÑO 26- 27", "grade_name": "1er Año", "order_num": 7, "section": "U"},
    {"sheet": "2DO. AÑO 26- 27", "grade_name": "2do Año", "order_num": 8, "section": "U"},
    {"sheet": "3ER AÑO 26-27", "grade_name": "3er Año", "order_num": 9, "section": "U"},
    {"sheet": "4TO AÑO 26- 27", "grade_name": "4to Año", "order_num": 10, "section": "U"},
    {"sheet": "5TO AÑO 26 27", "grade_name": "5to Año", "order_num": 11, "section": "U"},
]


def clean_str(val):
    if val is None:
        return ""
    if isinstance(val, float):
        if val.is_integer():
            return str(int(val))
        return str(val).strip()
    return re.sub(r"\s+", " ", str(val)).strip()


def parse_excel_date(cell_val, datemode):
    if cell_val is None or cell_val == "":
        return None
    if isinstance(cell_val, (int, float)) and 10000 < cell_val < 60000:
        try:
            dt = xlrd.xldate_as_datetime(cell_val, datemode)
            return dt.strftime("%Y-%m-%d")
        except Exception:
            return None
    s = clean_str(cell_val)
    for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d", "%d/%m/%y"):
        try:
            return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
        except Exception:
            pass
    return None


def split_ids(raw_id):
    """
    Separa Cédula Escolar (10-12 dígitos, ej. 11412917952) de Cédula de Identidad (6-9 dígitos, ej. V-36100682).
    """
    raw = clean_str(raw_id)
    if not raw:
        return "", ""
    # Buscar todos los tokens con o sin V-/E-
    tokens = re.findall(r"(?:[VE]-?\s*)?\d{6,13}", raw.upper())
    school_id = ""
    national_id = ""
    for tok in tokens:
        digits = re.sub(r"\D", "", tok)
        prefix = "E-" if tok.startswith("E") else "V-"
        if len(digits) >= 10:
            if not school_id:
                school_id = digits
        elif 6 <= len(digits) <= 9:
            if not national_id:
                national_id = f"{prefix}{digits}"
    if not school_id and not national_id and raw:
        school_id = raw[:50]
    return school_id[:50], national_id[:50]


def split_first_last_names(full_str):
    s = clean_str(full_str)
    if not s:
        return "", ""
    parts = s.split(" ")
    if len(parts) == 1:
        return parts[0], ""
    return parts[0], " ".join(parts[1:])


def parse_phones(raw_phone):
    raw = clean_str(raw_phone)
    if not raw:
        return []
    # Normalizar números sueltos como 4123206275 -> 04123206275
    parts = re.split(r"[/,;]+|\s{2,}", raw)
    phones = []
    for p in parts:
        digits = re.sub(r"\D", "", p)
        if not digits:
            continue
        if len(digits) == 10 and digits.startswith(("4", "2")):
            digits = "0" + digits
        if 7 <= len(digits) <= 15:
            phones.append(digits)
    return phones


def parse_emails(raw_email):
    raw = clean_str(raw_email).lower()
    if not raw:
        return []
    return re.findall(r"[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}", raw)


def find_header_map(sh):
    """Detecta las columnas de encabezado en las primeras 4 filas."""
    col_map = {}
    header_row = 1
    for r in range(min(4, sh.nrows)):
        row_text = " ".join(clean_str(sh.cell_value(r, c)).upper() for c in range(sh.ncols))
        if "APELLIDOS" in row_text and ("NOMBRES" in row_text or "REPRESENTANTE" in row_text):
            header_row = r
            break

    for c in range(sh.ncols):
        h = clean_str(sh.cell_value(header_row, c)).upper()
        if not h:
            continue
        if h in ("Nº", "N°", "NO") and "num" not in col_map:
            col_map["num"] = c
        elif "APELLIDOS" in h and "last_name" not in col_map:
            col_map["last_name"] = c
        elif "NOMBRES" in h and "first_name" not in col_map:
            col_map["first_name"] = c
        elif h == "F" and "gender_f" not in col_map:
            col_map["gender_f"] = c
        elif h == "M" and "gender_m" not in col_map:
            col_map["gender_m"] = c
        elif "SEXO" in h and "gender" not in col_map:
            col_map["gender"] = c
        elif "REPRESENTANTE" in h and "representative" not in col_map:
            col_map["representative"] = c
        elif "MADRE" in h and "parents_info" not in col_map:
            col_map["parents_info"] = c
        elif "CEDULA" in h and "id_card" not in col_map:
            col_map["id_card"] = c
        elif h in ("F/N", "FECHA NAC", "FECHA DE NACIMIENTO") and "dob" not in col_map:
            col_map["dob"] = c
        elif "L/N" in h and "birth_place" not in col_map:
            col_map["birth_place"] = c
        elif "PARROQUIA" in h and "birth_parish" not in col_map:
            col_map["birth_parish"] = c
        elif "TELEFONO" in h or "TELÉFONO" in h:
            col_map["phone"] = c
        elif "VIVE" in h and "address" not in col_map:
            col_map["address"] = c
        elif "OBSERVACI" in h and "notes" not in col_map:
            col_map["notes"] = c
        elif "CORREO" in h and "email" not in col_map:
            col_map["email"] = c
    return header_row, col_map


def parse_students(wb):
    students = []
    for cfg in STUDENT_SHEETS:
        if cfg["sheet"] not in wb.sheet_names():
            continue
        sh = wb.sheet_by_name(cfg["sheet"])
        header_row, cmap = find_header_map(sh)
        last_idx = cmap.get("last_name")
        first_idx = cmap.get("first_name")
        if last_idx is None or first_idx is None:
            continue

        for r in range(header_row + 1, sh.nrows):
            last_name = clean_str(sh.cell_value(r, last_idx))
            first_name = clean_str(sh.cell_value(r, first_idx))
            # Ignorar filas vacías o de totales/resúmenes
            if not last_name or not first_name:
                continue
            upper_ln = last_name.upper()
            if any(k in upper_ln for k in ("TOTAL", "ACTUALIZADA", "FEMENINO", "MASCULINO", "APELLIDOS", "OBSERVACI")):
                continue

            # Género
            gender = None
            if "gender" in cmap:
                g = clean_str(sh.cell_value(r, cmap["gender"])).upper()
                if g.startswith("F"):
                    gender = "female"
                elif g.startswith("M"):
                    gender = "male"
            if not gender and "gender_f" in cmap:
                gf = clean_str(sh.cell_value(r, cmap["gender_f"])).upper()
                if gf:
                    gender = "female"
            if not gender and "gender_m" in cmap:
                gm = clean_str(sh.cell_value(r, cmap["gender_m"])).upper()
                if gm:
                    gender = "male"
            # Algunas hojas ponen F/M en la columna siguiente a NOMBRES
            if not gender:
                for c in range(first_idx + 1, min(first_idx + 4, sh.ncols)):
                    v = clean_str(sh.cell_value(r, c)).upper()
                    if v == "F":
                        gender = "female"
                        break
                    elif v == "M":
                        gender = "male"
                        break

            raw_id = sh.cell_value(r, cmap["id_card"]) if "id_card" in cmap else ""
            school_id, national_id = split_ids(raw_id)
            dob = parse_excel_date(sh.cell_value(r, cmap["dob"]), wb.datemode) if "dob" in cmap else None
            rep_name = clean_str(sh.cell_value(r, cmap["representative"])) if "representative" in cmap else ""
            parents_info = clean_str(sh.cell_value(r, cmap["parents_info"])) if "parents_info" in cmap else ""
            birth_place = clean_str(sh.cell_value(r, cmap["birth_place"])) if "birth_place" in cmap else ""
            birth_parish = clean_str(sh.cell_value(r, cmap["birth_parish"])) if "birth_parish" in cmap else ""
            phones = parse_phones(sh.cell_value(r, cmap["phone"])) if "phone" in cmap else []
            address = clean_str(sh.cell_value(r, cmap["address"])) if "address" in cmap else ""
            notes = clean_str(sh.cell_value(r, cmap["notes"])) if "notes" in cmap else ""
            emails = parse_emails(sh.cell_value(r, cmap["email"])) if "email" in cmap else []

            # Dividir nombres (primer nombre / segundo nombre) y apellidos
            fn_parts = first_name.split(" ")
            fn_main = fn_parts[0]
            mn_main = " ".join(fn_parts[1:]) if len(fn_parts) > 1 else ""

            students.append({
                "grade_name": cfg["grade_name"],
                "order_num": cfg["order_num"],
                "section": cfg["section"],
                "first_name": fn_main[:80],
                "middle_name": mn_main[:80] if mn_main else None,
                "last_name": last_name[:80],
                "gender": gender or "other",
                "student_id": school_id or None,
                "national_id": national_id or None,
                "date_of_birth": dob,
                "birth_place": birth_place,
                "birth_parish": birth_parish,
                "address_line1": address[:200] if address else None,
                "phone_mobile": phones[0][:30] if phones else None,
                "all_phones": phones,
                "email_personal": emails[0][:150] if emails else None,
                "representative_name": rep_name,
                "parents_info": parents_info,
                "notes": notes or None,
            })
    return students


def parse_personnel(wb):
    teachers = []
    staff = []
    seen_ids = set()
    if "PERSONAL SANTA LUISA" not in wb.sheet_names():
        return teachers, staff

    sh = wb.sheet_by_name("PERSONAL SANTA LUISA")
    last_person = None

    for r in range(4, sh.nrows):
        col1 = clean_str(sh.cell_value(r, 1)).upper()
        col2 = clean_str(sh.cell_value(r, 2))
        col3 = clean_str(sh.cell_value(r, 3))
        col4 = clean_str(sh.cell_value(r, 4))
        col5 = clean_str(sh.cell_value(r, 5))
        col6 = clean_str(sh.cell_value(r, 6))

        if any(t in col1 for t in ("TOTAL ", "MASCULINOS", "FEMENINOS", "DOCENTES", "OBREROS")):
            continue
        if not col2 and not col3:
            # Continuación de asignaturas para la persona anterior
            if last_person and col5:
                extra = f"{col5} ({col6})" if col6 else col5
                last_person["specialization"] = f"{last_person['specialization']}, {extra}" if last_person["specialization"] else extra
            continue

        # Detectar cambio de sección por cargo
        cargo_up = col4.upper()
        cedula_digits = re.sub(r"\D", "", col2)
        if not cedula_digits or len(cedula_digits) < 6:
            continue
        if cedula_digits in seen_ids:
            last_person = None
            continue
        seen_ids.add(cedula_digits)

        gender = "female" if col1 == "F" else ("male" if col1 == "M" else "other")
        # Separar apellido y nombre (en esta hoja vienen "APELLIDO NOMBRE")
        name_clean = re.sub(r",", " ", col3).strip()
        parts = [p for p in name_clean.split(" ") if p]
        if len(parts) >= 3:
            last_name = " ".join(parts[:2])
            first_name = " ".join(parts[2:])
        elif len(parts) == 2:
            last_name = parts[0]
            first_name = parts[1]
        else:
            last_name = name_clean
            first_name = name_clean

        is_admin_or_obrero = (
            any(k in cargo_up for k in ("ADMINISTRAD", "ASISTENTE ADMIN", "SECRETARIA", "MANTENIMIENTO", "OBRERA", "OBRERO", "PORTERA"))
            or ("HORAS" in cargo_up)
            or ("HORAS" in col5.upper() and not col4)
        )

        if is_admin_or_obrero:
            is_maint = (
                any(k in cargo_up for k in ("MANTENIMIENTO", "OBRER", "PORTER", "HORAS"))
                or not col4
            )
            cat = "maintenance" if is_maint else "administrative"
            title = "Obrera / Mantenimiento" if ("HORAS" in cargo_up or not col4) else col4
            person = {
                "employee_id": f"STF-{cedula_digits}",
                "national_id": f"V-{cedula_digits}" if not col2.upper().startswith("E-") else col2.upper(),
                "first_name": first_name[:80],
                "last_name": last_name[:80],
                "gender": gender,
                "position_title": title[:100],
                "department": "Administración" if cat == "administrative" else "Mantenimiento y Servicios",
                "category": cat,
            }
            staff.append(person)
            last_person = None
        else:
            person = {
                "employee_id": f"DOC-{cedula_digits}",
                "national_id": f"V-{cedula_digits}",
                "first_name": first_name[:80],
                "last_name": last_name[:80],
                "gender": gender,
                "position_title": (col4 or "Docente")[:100],
                "specialization": col5[:150] if col5 else (col4[:150] or "Educación General"),
                "department": col6[:100] if col6 else "Académico",
            }
            teachers.append(person)
            last_person = person

    return teachers, staff


def main():
    xls_path = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_XLS_PATH
    wb = xlrd.open_workbook(xls_path)
    students = parse_students(wb)
    teachers, staff = parse_personnel(wb)

    payload = {
        "institution": {
            "name": 'U.E. Colegio "Santa Luisa"',
            "code": "S0098D0101",
            "address": "Calle Real Prado de María, N.º 76",
            "district": "Distrito Escolar Nº 1",
        },
        "academic_year": {
            "name": "2026-2027",
            "start_date": "2026-09-15",
            "end_date": "2027-07-31",
        },
        "students": students,
        "teachers": teachers,
        "staff": staff,
    }

    if "--summary" in sys.argv:
        from collections import Counter
        by_grade = Counter(s["grade_name"] for s in students)
        print(f"Total estudiantes: {len(students)}")
        for g, c in by_grade.items():
            print(f"  - {g}: {c}")
        print(f"Total docentes/directivos: {len(teachers)}")
        print(f"Total personal admin/obrero: {len(staff)}")
    else:
        print(json.dumps(payload, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
