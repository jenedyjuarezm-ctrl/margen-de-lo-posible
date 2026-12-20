"""Pruebas sin red para scripts/reproducir.py.

Ejecutar desde la raíz del repositorio:
    python3 -m unittest discover -s tests -v
"""

import importlib.util
import io
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from decimal import Decimal
from pathlib import Path
from unittest import mock

RAIZ = Path(__file__).resolve().parent.parent


def cargar_modulo():
    ruta = RAIZ / "scripts" / "reproducir.py"
    spec = importlib.util.spec_from_file_location("reproducir", ruta)
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


reproducir = cargar_modulo()

CSV_VALIDO = (
    "year,country_code,indicator_code,value,unit,status\n"
    "2023,CU,IT.NET.USER.ZS,69.2,percent_of_population,working_snapshot_unverified\n"
    "2024,CU,IT.NET.USER.ZS,70.0,percent_of_population,working_snapshot_unverified\n"
)


class CsvTemporal(unittest.TestCase):
    def escribir_csv(self, contenido):
        tmp = tempfile.NamedTemporaryFile(
            "w", suffix=".csv", encoding="utf-8", delete=False
        )
        tmp.write(contenido)
        tmp.close()
        self.addCleanup(Path(tmp.name).unlink, missing_ok=True)
        return Path(tmp.name)


class TestValidarCsv(CsvTemporal):
    def test_csv_del_repositorio_es_valido(self):
        valores = reproducir.validar_csv(RAIZ / "data" / "indicador-internet-cuba.csv")
        self.assertEqual(valores, {2023: Decimal("69.2"), 2024: Decimal("70.0")})

    def test_diferencia_es_0_8_puntos_porcentuales(self):
        valores = reproducir.validar_csv(self.escribir_csv(CSV_VALIDO))
        self.assertEqual(valores[2024] - valores[2023], Decimal("0.8"))

    def test_rechaza_valor_distinto(self):
        ruta = self.escribir_csv(CSV_VALIDO.replace("70.0", "70.5"))
        with self.assertRaises(reproducir.ErrorCSV):
            reproducir.validar_csv(ruta)

    def test_rechaza_codigo_de_indicador_distinto(self):
        ruta = self.escribir_csv(CSV_VALIDO.replace("IT.NET.USER.ZS", "OTRO.CODIGO"))
        with self.assertRaises(reproducir.ErrorCSV):
            reproducir.validar_csv(ruta)

    def test_rechaza_anio_fuera_de_la_instantanea(self):
        ruta = self.escribir_csv(CSV_VALIDO.replace("2023", "2022"))
        with self.assertRaises(reproducir.ErrorCSV):
            reproducir.validar_csv(ruta)

    def test_rechaza_estado_no_provisional(self):
        ruta = self.escribir_csv(
            CSV_VALIDO.replace("working_snapshot_unverified", "verified")
        )
        with self.assertRaises(reproducir.ErrorCSV):
            reproducir.validar_csv(ruta)

    def test_rechaza_fila_extra(self):
        ruta = self.escribir_csv(
            CSV_VALIDO
            + "2025,CU,IT.NET.USER.ZS,71.0,percent_of_population,"
            "working_snapshot_unverified\n"
        )
        with self.assertRaises(reproducir.ErrorCSV):
            reproducir.validar_csv(ruta)

    def test_archivo_inexistente(self):
        with self.assertRaises(reproducir.ErrorCSV):
            reproducir.validar_csv(RAIZ / "data" / "no-existe.csv")


class TestRespuestaApi(unittest.TestCase):
    def payload(self, observaciones):
        return [{"page": 1, "pages": 1, "total": len(observaciones)}, observaciones]

    def test_extrae_valores(self):
        datos = self.payload(
            [
                {"date": "2024", "value": 70.0},
                {"date": "2023", "value": 69.2},
            ]
        )
        self.assertEqual(
            reproducir.extraer_valores_api(datos),
            {2024: Decimal("70.0"), 2023: Decimal("69.2")},
        )

    def test_valor_nulo_se_conserva_como_none(self):
        datos = self.payload([{"date": "2024", "value": None}])
        self.assertEqual(reproducir.extraer_valores_api(datos), {2024: None})

    def test_formato_inesperado(self):
        with self.assertRaises(reproducir.ErrorAPI):
            reproducir.extraer_valores_api({"message": "error"})

    def test_comparacion_sin_discrepancias(self):
        locales = {2023: Decimal("69.2"), 2024: Decimal("70.0")}
        self.assertEqual(reproducir.comparar_con_api(locales, dict(locales)), [])

    def test_comparacion_detecta_diferencia_y_ausencia(self):
        locales = {2023: Decimal("69.2"), 2024: Decimal("70.0")}
        discrepancias = reproducir.comparar_con_api(
            locales, {2023: Decimal("69.6")}
        )
        self.assertEqual(len(discrepancias), 2)


class TestMain(CsvTemporal):
    def ejecutar(self, argv):
        salida, errores = io.StringIO(), io.StringIO()
        with redirect_stdout(salida), redirect_stderr(errores):
            codigo = reproducir.main(argv)
        return codigo, salida.getvalue(), errores.getvalue()

    def test_sin_verificar_fuente_devuelve_0_sin_red(self):
        with mock.patch.object(reproducir, "consultar_api") as consulta:
            codigo, salida, _ = self.ejecutar([])
        consulta.assert_not_called()
        self.assertEqual(codigo, 0)
        self.assertIn("+0,8 puntos porcentuales", salida)
        self.assertIn("pendiente de verificación", salida)

    def test_csv_invalido_devuelve_1(self):
        ruta = self.escribir_csv(CSV_VALIDO.replace("69.2", "10.0"))
        codigo, _, errores = self.ejecutar(["--csv", str(ruta)])
        self.assertEqual(codigo, 1)
        self.assertIn("ERROR (CSV local)", errores)

    def test_api_inalcanzable_devuelve_2_y_no_toca_el_csv(self):
        ruta = self.escribir_csv(CSV_VALIDO)
        antes = ruta.read_text(encoding="utf-8")
        with mock.patch.object(
            reproducir,
            "consultar_api",
            side_effect=reproducir.ErrorAPI("sin conexión (simulado)"),
        ):
            codigo, _, errores = self.ejecutar(
                ["--csv", str(ruta), "--verificar-fuente"]
            )
        self.assertEqual(codigo, 2)
        self.assertIn("NO quedó verificada", errores)
        self.assertEqual(ruta.read_text(encoding="utf-8"), antes)

    def test_api_distinta_devuelve_3_y_no_toca_el_csv(self):
        ruta = self.escribir_csv(CSV_VALIDO)
        antes = ruta.read_text(encoding="utf-8")
        with mock.patch.object(
            reproducir,
            "consultar_api",
            return_value={2023: Decimal("69.6"), 2024: Decimal("70.5")},
        ):
            codigo, _, errores = self.ejecutar(
                ["--csv", str(ruta), "--verificar-fuente"]
            )
        self.assertEqual(codigo, 3)
        self.assertIn("no coincide", errores)
        self.assertEqual(ruta.read_text(encoding="utf-8"), antes)

    def test_api_coincidente_devuelve_0(self):
        with mock.patch.object(
            reproducir,
            "consultar_api",
            return_value={2023: Decimal("69.2"), 2024: Decimal("70.0")},
        ):
            codigo, salida, _ = self.ejecutar(["--verificar-fuente"])
        self.assertEqual(codigo, 0)
        self.assertIn("coincide con el CSV", salida)


if __name__ == "__main__":
    unittest.main()
