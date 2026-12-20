"""Pruebas sin red de la pieza verificador.html y sus enlaces.

Ejecutar desde la raíz del repositorio:
    python3 -m unittest discover -s tests -v
"""

import re
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


def leer(nombre):
    return (RAIZ / nombre).read_text(encoding="utf-8")


class TestVerificador(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = leer("verificador.html")
        cls.js = leer("assets/js/verificador.js")
        cls.index = leer("index.html")

    def test_meta_descripcion_y_opengraph(self):
        for texto in (self.html, self.index):
            self.assertIn('name="description"', texto)
            self.assertIn('property="og:title"', texto)
            self.assertIn('property="og:description"', texto)

    def test_enlazado_desde_index_y_guia(self):
        self.assertIn('href="verificador.html"', self.index)
        self.assertIn('href="verificador.html"', leer("guia.html"))

    def test_cinco_preguntas_del_arbol_de_la_duda(self):
        for pregunta in (
            "¿Qué mide exactamente?",
            "¿De dónde procede?",
            "¿A quién incluye?",
            "¿Qué supuestos requiere?",
            "¿Qué información falta?",
        ):
            self.assertIn(pregunta, self.html)

    def test_dato_de_trabajo_sin_inventar_cifras(self):
        self.assertIn("69,2 %", self.html)
        self.assertIn("70,0 %", self.html)
        self.assertIn("+0,8 puntos porcentuales", self.html)
        self.assertIn("pendiente de verificación", self.html)
        self.assertIn("IT.NET.USER.ZS", self.html)

    def test_simulador_etiquetado_como_demostracion(self):
        self.assertIn("Simulador de manipulación", self.html)
        self.assertIn("Demostración de cómo se exagera visualmente", self.html)
        self.assertIn("eje Y completo (0-100)", self.html)
        self.assertIn("grafico-truncado", self.html)
        self.assertIn("grafico-honesto", self.html)

    def test_accesibilidad_basica(self):
        # Todo control con id usado por el JS tiene su <label for=...>.
        for control in (
            "afirmacion",
            "q1-estado", "q1-nota",
            "q2-estado", "q2-nota",
            "q3-estado", "q3-nota",
            "q4-estado", "q4-nota",
            "q5-estado", "q5-nota",
            "eje-minimo",
        ):
            self.assertIn(f'<label for="{control}">', self.html, control)
        self.assertIn('aria-live="polite"', self.html)
        self.assertIn(":focus-visible", self.html)
        self.assertIn("@media print", self.html)

    def test_sin_dependencias_externas_nuevas(self):
        self.assertNotRegex(self.html, r'(?:src|href)="https?://')
        # El namespace SVG no es una dependencia de red.
        js_sin_namespace = self.js.replace("http://www.w3.org/2000/svg", "")
        self.assertNotRegex(js_sin_namespace, r"https?://")

    def test_enlaces_internos_existen(self):
        for pagina in ("verificador.html", "index.html"):
            for destino in re.findall(r'href="([^"]+)"', leer(pagina)):
                if destino.startswith(("http://", "https://", "#", "mailto:")):
                    continue
                ruta = destino.split("#")[0]
                if ruta:
                    self.assertTrue((RAIZ / ruta).exists(), f"{pagina} -> {destino}")


if __name__ == "__main__":
    unittest.main()
