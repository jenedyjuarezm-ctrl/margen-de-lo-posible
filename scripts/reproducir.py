#!/usr/bin/env python3
"""Reproduce y valida la instantánea de trabajo del indicador IT.NET.USER.ZS.

Uso:
    python3 scripts/reproducir.py
    python3 scripts/reproducir.py --verificar-fuente

Sin argumentos valida SOLO el CSV local
(data/indicador-internet-cuba.csv): años 2023 y 2024, territorio CU,
código IT.NET.USER.ZS, valores 69.2 y 70.0 y diferencia de +0,8 puntos
porcentuales. Validar el CSV no confirma la cifra contra la fuente: los
valores siguen siendo una instantánea de trabajo pendiente de
verificación directa (ver FUENTES.md).

Con --verificar-fuente intenta además consultar la API del Banco Mundial
citada en FUENTES.md y compara la respuesta con el CSV. NUNCA sobrescribe
ni modifica el CSV: si la API devuelve otros valores, se reporta la
diferencia y la actualización queda como decisión manual registrada en
FUENTES.md.

Códigos de salida:
    0  CSV local válido (y, si se pidió, la API coincide con el CSV).
    1  CSV local inválido o ilegible.
    2  No se pudo obtener una respuesta válida de la API (red, HTTP o
       formato inesperado). El CSV no se tocó y la cifra NO quedó
       verificada contra la fuente.
    3  La API respondió, pero sus valores difieren del CSV o faltan años.
       El CSV no se tocó.

Solo biblioteca estándar.
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
import urllib.error
import urllib.request
from decimal import Decimal, InvalidOperation
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
CSV_POR_DEFECTO = RAIZ / "data" / "indicador-internet-cuba.csv"

# URL citada en FUENTES.md (API del Banco Mundial, Cuba, 2023:2024).
API_URL = (
    "https://api.worldbank.org/v2/country/CUB/indicator/IT.NET.USER.ZS"
    "?date=2023:2024&format=json"
)

INDICADOR = "IT.NET.USER.ZS"
PAIS = "CU"
UNIDAD = "percent_of_population"
ESTADO = "working_snapshot_unverified"
VALORES_ESPERADOS = {2023: Decimal("69.2"), 2024: Decimal("70.0")}
DIFERENCIA_ESPERADA = Decimal("0.8")  # puntos porcentuales, no por ciento
COLUMNAS = ["year", "country_code", "indicator_code", "value", "unit", "status"]


class ErrorCSV(ValueError):
    """El CSV local no coincide con la instantánea documentada."""


class ErrorAPI(RuntimeError):
    """No se obtuvo una respuesta válida de la API."""


def formato_es(numero: Decimal) -> str:
    """69.2 -> '69,2' y 70.0 -> '70,0' (coma decimal, un decimal mínimo)."""
    texto = format(numero.normalize(), "f")
    if "." not in texto:
        texto += ".0"
    return texto.replace(".", ",")


def validar_csv(ruta: Path) -> dict[int, Decimal]:
    """Valida el CSV y devuelve {año: valor}. Lanza ErrorCSV si no cuadra."""
    try:
        texto = ruta.read_text(encoding="utf-8")
    except OSError as exc:
        raise ErrorCSV(f"no se pudo leer {ruta}: {exc}") from exc

    lector = csv.DictReader(texto.splitlines())
    if lector.fieldnames != COLUMNAS:
        raise ErrorCSV(
            f"columnas inesperadas: {lector.fieldnames!r}; "
            f"se esperaban {COLUMNAS!r}"
        )

    filas = [f for f in lector if any((v or "").strip() for v in f.values())]
    if len(filas) != len(VALORES_ESPERADOS):
        raise ErrorCSV(
            f"se esperaban {len(VALORES_ESPERADOS)} filas de datos "
            f"({sorted(VALORES_ESPERADOS)}) y hay {len(filas)}"
        )

    valores: dict[int, Decimal] = {}
    for fila in filas:
        try:
            anio = int(fila["year"])
            valor = Decimal(fila["value"])
        except (TypeError, ValueError, InvalidOperation) as exc:
            raise ErrorCSV(f"fila con año o valor no numérico: {fila!r}") from exc

        if anio in valores:
            raise ErrorCSV(f"año duplicado en el CSV: {anio}")
        if anio not in VALORES_ESPERADOS:
            raise ErrorCSV(
                f"año inesperado: {anio}; la instantánea solo cubre "
                f"{sorted(VALORES_ESPERADOS)}"
            )
        if fila["country_code"] != PAIS:
            raise ErrorCSV(
                f"{anio}: country_code={fila['country_code']!r}, se esperaba {PAIS!r}"
            )
        if fila["indicator_code"] != INDICADOR:
            raise ErrorCSV(
                f"{anio}: indicator_code={fila['indicator_code']!r}, "
                f"se esperaba {INDICADOR!r}"
            )
        if fila["unit"] != UNIDAD:
            raise ErrorCSV(f"{anio}: unit={fila['unit']!r}, se esperaba {UNIDAD!r}")
        if fila["status"] != ESTADO:
            raise ErrorCSV(
                f"{anio}: status={fila['status']!r}, se esperaba {ESTADO!r} "
                "(la instantánea debe seguir marcada como no verificada "
                "hasta contrastarla con la fuente)"
            )
        if valor != VALORES_ESPERADOS[anio]:
            raise ErrorCSV(
                f"{anio}: valor={formato_es(valor)}, se esperaba "
                f"{formato_es(VALORES_ESPERADOS[anio])} según la instantánea "
                "documentada en FUENTES.md"
            )
        valores[anio] = valor

    diferencia = valores[2024] - valores[2023]
    if diferencia != DIFERENCIA_ESPERADA:
        raise ErrorCSV(
            f"diferencia 2024-2023 = {formato_es(diferencia)} puntos "
            f"porcentuales, se esperaba +{formato_es(DIFERENCIA_ESPERADA)}"
        )
    return valores


def extraer_valores_api(datos: object) -> dict[int, Decimal | None]:
    """Extrae {año: valor|None} de la respuesta JSON del Banco Mundial.

    La API devuelve [metadatos, [observaciones]]; cada observación trae
    'date' y 'value' (que puede ser null si aún no hay dato).
    """
    if not isinstance(datos, list) or len(datos) != 2 or not isinstance(datos[1], list):
        raise ErrorAPI("formato inesperado: se esperaba [metadatos, [observaciones]]")
    valores: dict[int, Decimal | None] = {}
    for obs in datos[1]:
        if not isinstance(obs, dict) or "date" not in obs:
            raise ErrorAPI(f"observación con formato inesperado: {obs!r}")
        try:
            anio = int(obs["date"])
        except (TypeError, ValueError) as exc:
            raise ErrorAPI(f"año no numérico en la respuesta: {obs['date']!r}") from exc
        bruto = obs.get("value")
        if bruto is None:
            valores[anio] = None
        else:
            try:
                valores[anio] = Decimal(str(bruto))
            except InvalidOperation as exc:
                raise ErrorAPI(f"valor no numérico para {anio}: {bruto!r}") from exc
    return valores


def comparar_con_api(
    locales: dict[int, Decimal], remotos: dict[int, Decimal | None]
) -> list[str]:
    """Devuelve la lista de discrepancias (vacía si todo coincide)."""
    discrepancias = []
    for anio in sorted(locales):
        if anio not in remotos:
            discrepancias.append(f"{anio}: la API no devolvió ese año")
        elif remotos[anio] is None:
            discrepancias.append(f"{anio}: la API devolvió valor nulo (sin dato)")
        elif remotos[anio] != locales[anio]:
            discrepancias.append(
                f"{anio}: CSV={formato_es(locales[anio])} pero "
                f"API={formato_es(remotos[anio])}"
            )
    return discrepancias


def consultar_api(url: str = API_URL, timeout: float = 20.0) -> dict[int, Decimal | None]:
    """Consulta la API (solo lectura). Lanza ErrorAPI si algo falla."""
    peticion = urllib.request.Request(
        url, headers={"User-Agent": "el-margen-de-lo-posible/reproducir.py"}
    )
    try:
        with urllib.request.urlopen(peticion, timeout=timeout) as respuesta:
            cuerpo = respuesta.read()
    except (urllib.error.URLError, OSError) as exc:
        raise ErrorAPI(f"no se pudo contactar la API ({exc})") from exc
    try:
        datos = json.loads(cuerpo.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ErrorAPI(f"la API no devolvió JSON válido ({exc})") from exc
    return extraer_valores_api(datos)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Valida la instantánea local del indicador IT.NET.USER.ZS y, "
            "opcionalmente, la contrasta con la API del Banco Mundial sin "
            "modificar nunca el CSV."
        )
    )
    parser.add_argument(
        "--verificar-fuente",
        action="store_true",
        help="consultar la API citada en FUENTES.md y comparar (solo lectura)",
    )
    parser.add_argument(
        "--csv",
        type=Path,
        default=CSV_POR_DEFECTO,
        help=f"ruta del CSV a validar (por defecto: {CSV_POR_DEFECTO})",
    )
    args = parser.parse_args(argv)

    try:
        valores = validar_csv(args.csv)
    except ErrorCSV as exc:
        print(f"ERROR (CSV local): {exc}", file=sys.stderr)
        print("Salida 1: corrige el CSV o actualiza la documentación.", file=sys.stderr)
        return 1

    print(f"CSV local válido: {args.csv}")
    for anio in sorted(valores):
        print(f"  {anio}: {formato_es(valores[anio])} % ({INDICADOR}, {PAIS})")
    print(
        f"  Diferencia 2024-2023: +{formato_es(valores[2024] - valores[2023])} "
        "puntos porcentuales (no +0,8 %)"
    )
    print(
        "Estado: instantánea de trabajo pendiente de verificación directa "
        "contra la fuente (ver FUENTES.md)."
    )

    if not args.verificar_fuente:
        print(
            "Sin --verificar-fuente no se consultó la API: esto valida la "
            "coherencia local, no confirma la cifra en la fuente."
        )
        return 0

    print(f"Consultando la API del Banco Mundial (solo lectura): {API_URL}")
    try:
        remotos = consultar_api()
    except ErrorAPI as exc:
        print(f"ERROR (API): {exc}", file=sys.stderr)
        print(
            "Salida 2: la cifra NO quedó verificada contra la fuente y el "
            "CSV no se modificó. Reinténtalo con conexión o consulta la "
            "página del indicador enlazada en FUENTES.md.",
            file=sys.stderr,
        )
        return 2

    discrepancias = comparar_con_api(valores, remotos)
    if discrepancias:
        print("La API respondió, pero no coincide con el CSV:", file=sys.stderr)
        for linea in discrepancias:
            print(f"  - {linea}", file=sys.stderr)
        print(
            "Salida 3: el CSV no se modificó. Si decides adoptar los "
            "valores de la API, actualiza a mano el CSV, FUENTES.md y las "
            "piezas, registrando la fecha de consulta.",
            file=sys.stderr,
        )
        return 3

    print(
        "La API coincide con el CSV para 2023 y 2024 en esta consulta. "
        "Registra la fecha de consulta en FUENTES.md antes de describir "
        "los valores como verificados; el CSV no se modificó."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
