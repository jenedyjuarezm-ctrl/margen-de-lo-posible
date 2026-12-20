# El Margen de lo Posible

**Autora:** Jenedy

Producto comunicativo transmedia de ciencia de datos para aprender a interpretar cifras públicas sobre el uso de Internet en Cuba sin afirmar más de lo que mide el indicador.

## Un universo, varias ventanas

La pregunta que atraviesa el proyecto es: **¿qué podemos afirmar —y qué queda fuera— cuando una cifra resume el uso de Internet?** Todas las piezas comparten el mismo universo factual, pero cada una aporta una experiencia distinta y puede consumirse de forma independiente:

1. **Laboratorio web:** explora los valores por año, compara la diferencia y descarga los datos.
2. **Árbol de la Duda:** infografía SVG imprimible con cinco preguntas reutilizables.
3. **Expediente Clínico:** caso interactivo que distingue dato, cálculo, interpretación, opinión y límite.
4. **Microaudio:** explicación breve con transcripción y lectura por voz del navegador.
5. **Experiencia de aula:** dinámica participativa para poner a prueba afirmaciones y proponer preguntas.
6. **Serie social:** tarjetas textuales listas para compartir que invitan a continuar el recorrido.
7. **Bitácora:** una lectura editorial ampliada que conecta las piezas sin repetirlas.
8. **Verificador de afirmaciones:** escribe una afirmación sobre el indicador, respóndela con las cinco preguntas del Árbol de la Duda y genera una ficha copiable e imprimible (qué se puede afirmar, qué no y qué falta). Incluye el simulador de manipulación: el mismo dato 69,2 → 70,0 con eje Y truncado frente a eje completo 0-100, etiquetado como demostración de cómo se exagera visualmente.

La portada organiza el mapa, no es un paso obligatorio. El laboratorio profundiza en la evidencia; la infografía puede difundirse y extraerse como recurso independiente; la actividad invita a la participación. No hay finales bloqueados ni una secuencia obligatoria. Las piezas no inventan datos, testimonios ni extensiones paralelas de la realidad: la diversidad está en el formato, la perspectiva y la acción propuesta, no en alterar los hechos.

## Dato de trabajo

- Publicador: Banco Mundial, World Development Indicators.
- Fuente original indicada: Unión Internacional de Telecomunicaciones.
- Indicador: `IT.NET.USER.ZS`.
- Territorio: Cuba.
- 2023: 69,2 %; 2024: 70,0 %.
- Diferencia aritmética: +0,8 puntos porcentuales.

Las cifras se presentan como **instantánea de trabajo pendiente de verificación directa contra la API oficial**. No deben describirse como una tendencia, una causa o una medida de calidad, velocidad, precio, frecuencia o desigualdad de acceso.

El registro completo de la fuente está en [`FUENTES.md`](FUENTES.md) y el método en [`METODOLOGIA.md`](METODOLOGIA.md). Los datos están en `data/indicador-internet-cuba.csv`.

## Estructura

- `index.html` — portada y mapa de piezas.
- `laboratorio.html`, `simulador.html`, `matriz.html`, `archivo.html` — exploración de la evidencia.
- `actividad.html`, `guia.html` — experiencia de aula.
- `audio.html` — microaudio con transcripción.
- `redes.html` — serie social.
- `bitacora.html` — lectura editorial ampliada.
- `verificador.html` — verificador de afirmaciones con el Árbol de la Duda, ficha copiable/imprimible y simulador de manipulación visual (eje truncado frente a eje 0-100).
- `assets/` — CSS, JavaScript e imágenes.
- `data/` — CSV del indicador y dataset sintético de práctica.
- `scripts/reproducir.py` — validación local del CSV y contraste opcional con la API (solo lectura).
- `tests/` — pruebas `unittest` sin red.

## Ejecutar

```bash
python3 -m http.server 4173
```

Abrir <http://localhost:4173/>.

## Verificación

Validar la coherencia local del CSV (años 2023/2024, código `IT.NET.USER.ZS`, valores 69,2/70,0 y diferencia de +0,8 puntos porcentuales), sin red:

```bash
python3 scripts/reproducir.py
python3 -m unittest discover -s tests -v
```

Esto **no** confirma la cifra contra la fuente: los valores siguen siendo una instantánea de trabajo pendiente de verificación directa. Para contrastarla con la API del Banco Mundial citada en [`FUENTES.md`](FUENTES.md) —solo lectura, nunca sobrescribe el CSV—:

```bash
python3 scripts/reproducir.py --verificar-fuente
```

Códigos de salida de `scripts/reproducir.py`: `0` CSV válido (y la API coincide, si se consultó); `1` CSV inválido; `2` la API no respondió o devolvió algo inesperado (la cifra **no** quedó verificada); `3` la API respondió pero difiere del CSV o faltan años. Si la API difiere, la actualización del CSV, de `FUENTES.md` y de las piezas es manual y debe registrar la fecha de consulta.

## Límites de producción

- Los datos son agregados nacionales y pueden ser revisados por el publicador.
- Dos observaciones no prueban una tendencia ni explican causalidad.
- No se calcula incertidumbre y no se dispone de microdatos.
- La lectura de voz depende del soporte de síntesis de voz del navegador; la transcripción es la alternativa accesible.
- La actividad no transmite ni almacena respuestas.
- El proyecto no declara conformidad WCAG ni validación con usuarios sin pruebas documentadas.
