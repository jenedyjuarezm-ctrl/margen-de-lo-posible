"use strict";

/* Verificador de afirmaciones + simulador de manipulación visual.
   Sin librerías y sin red: todo ocurre en el navegador de la persona.
   Los únicos valores usados son la instantánea de trabajo del proyecto
   (69,2 % en 2023 y 70,0 % en 2024, indicador IT.NET.USER.ZS, Cuba),
   pendiente de verificación directa contra la fuente. Ver FUENTES.md. */

const VALORES = [
  { anio: 2023, valor: 69.2 },
  { anio: 2024, valor: 70.0 },
];

const PREGUNTAS = [
  { id: "q1", titulo: "¿Qué mide exactamente?" },
  { id: "q2", titulo: "¿De dónde procede?" },
  { id: "q3", titulo: "¿A quién incluye?" },
  { id: "q4", titulo: "¿Qué supuestos requiere?" },
  { id: "q5", titulo: "¿Qué información falta?" },
];

const ETIQUETAS_ESTADO = {
  comprobado: "Lo comprobé",
  nose: "No lo sé todavía",
  excede: "Mi afirmación va más allá de esto",
  "": "Sin responder todavía",
};

let textoFicha = "";

function formatoEs(numero, decimales) {
  return numero.toFixed(decimales).replace(".", ",");
}

function crearElemento(etiqueta, texto, clase) {
  const nodo = document.createElement(etiqueta);
  if (texto) nodo.textContent = texto;
  if (clase) nodo.className = clase;
  return nodo;
}

function listaConTitulo(titulo, elementos) {
  const fragmento = document.createDocumentFragment();
  fragmento.appendChild(crearElemento("h3", titulo));
  const lista = document.createElement("ul");
  elementos.forEach((texto) => lista.appendChild(crearElemento("li", texto)));
  fragmento.appendChild(lista);
  return fragmento;
}

/* ---------- Ficha del Árbol de la Duda ---------- */

function leerRespuestas() {
  return PREGUNTAS.map((pregunta) => ({
    titulo: pregunta.titulo,
    estado: document.getElementById(pregunta.id + "-estado").value,
    nota: document.getElementById(pregunta.id + "-nota").value.trim(),
  }));
}

function generarFicha() {
  const afirmacionNodo = document.getElementById("afirmacion");
  const afirmacion = afirmacionNodo.value.trim();
  const error = document.getElementById("error-afirmacion");
  const ficha = document.getElementById("ficha");

  if (!afirmacion) {
    error.textContent =
      "Escribe primero la afirmación que quieres examinar; sin ella no hay ficha.";
    afirmacionNodo.focus();
    return false;
  }
  error.textContent = "";

  const respuestas = leerRespuestas();

  const sePuede = [
    "Con la instantánea de trabajo del proyecto: el indicador IT.NET.USER.ZS " +
      "(porcentaje de población que usa Internet, Banco Mundial / UIT) registra " +
      "69,2 % en 2023 y 70,0 % en 2024 para Cuba.",
    "La diferencia aritmética entre esos dos valores es +0,8 puntos " +
      "porcentuales (70,0 − 69,2).",
    "Ambos valores deben citarse como instantánea de trabajo pendiente de " +
      "verificación directa contra la fuente, con su año, territorio y unidad.",
  ];

  const noSePuede = [
    "Que la conexión sea más rápida, de mejor calidad, más barata o más " +
      "frecuente: el indicador no mide velocidad, calidad, precio ni frecuencia.",
    "Cómo se distribuye el uso entre grupos o territorios: es un agregado nacional.",
    "Que exista una tendencia de largo plazo: dos observaciones no bastan.",
    "Que una política o un hecho concreto causara la diferencia: el indicador " +
      "no demuestra causalidad.",
    "Un crecimiento de «+0,8 %»: son +0,8 puntos porcentuales, que no es lo mismo.",
  ];
  respuestas
    .filter((r) => r.estado === "excede")
    .forEach((r) =>
      noSePuede.push(
        "Marcaste que tu afirmación va más allá de «" + r.titulo + "»: esa parte " +
          "necesita otra evidencia o debe reformularse."
      )
    );

  const falta = [
    "Verificar los valores contra la API o la página oficial del indicador y " +
      "registrar la fecha de consulta antes de darlos por confirmados.",
  ];
  respuestas
    .filter((r) => r.estado === "nose" || r.estado === "")
    .forEach((r) =>
      falta.push("Responder con evidencia: " + r.titulo)
    );
  if (falta.length === 1) {
    falta.push(
      "Si tu afirmación habla de calidad, precio, frecuencia, desigualdad o " +
        "causas, falta además la fuente específica de cada una de esas preguntas."
    );
  }

  ficha.replaceChildren();
  ficha.appendChild(crearElemento("h2", "Ficha de verificación guiada"));
  ficha.appendChild(
    crearElemento(
      "p",
      "Afirmación examinada: «" + afirmacion + "»",
      "ficha-afirmacion"
    )
  );

  const respuestasTitulo = crearElemento("h3", "Tus respuestas al Árbol de la Duda");
  const respuestasLista = document.createElement("ol");
  respuestas.forEach((r) => {
    const texto =
      r.titulo + " — " + ETIQUETAS_ESTADO[r.estado] +
      (r.nota ? ". Nota: " + r.nota : ".");
    respuestasLista.appendChild(crearElemento("li", texto));
  });
  ficha.append(respuestasTitulo, respuestasLista);
  ficha.appendChild(listaConTitulo("Qué se puede afirmar", sePuede));
  ficha.appendChild(
    listaConTitulo("Qué no se puede afirmar con este indicador", noSePuede)
  );
  ficha.appendChild(listaConTitulo("Qué falta comprobar", falta));
  ficha.appendChild(
    crearElemento(
      "p",
      "Esta ficha es una guía de lectura, no un veredicto automático: no " +
        "declara la afirmación verdadera ni falsa. Describe lo permitido y " +
        "nombra lo que falta. Fuente del dato de trabajo: Banco Mundial, " +
        "World Development Indicators, indicador IT.NET.USER.ZS, Cuba; fuente " +
        "original indicada: Unión Internacional de Telecomunicaciones.",
      "ficha-nota"
    )
  );

  const lineas = [
    "FICHA DE VERIFICACIÓN GUIADA — El Margen de lo Posible",
    "",
    "Afirmación examinada: «" + afirmacion + "»",
    "",
    "Tus respuestas al Árbol de la Duda:",
  ];
  respuestas.forEach((r, i) => {
    lineas.push(
      "  " + (i + 1) + ". " + r.titulo + " — " + ETIQUETAS_ESTADO[r.estado] +
        (r.nota ? ". Nota: " + r.nota : ".")
    );
  });
  const anadirSeccion = (titulo, elementos) => {
    lineas.push("", titulo + ":");
    elementos.forEach((texto) => lineas.push("  - " + texto));
  };
  anadirSeccion("Qué se puede afirmar", sePuede);
  anadirSeccion("Qué no se puede afirmar con este indicador", noSePuede);
  anadirSeccion("Qué falta comprobar", falta);
  lineas.push(
    "",
    "Guía de lectura, no veredicto automático. Dato de trabajo: Banco " +
      "Mundial / UIT, IT.NET.USER.ZS, Cuba, 69,2 % (2023) y 70,0 % (2024), " +
      "instantánea pendiente de verificación directa contra la fuente."
  );
  textoFicha = lineas.join("\n");

  document.getElementById("estado-ficha").textContent =
    "Ficha generada. Puedes copiarla o imprimirla.";
  ficha.focus();
  return true;
}

async function copiarFicha() {
  const estado = document.getElementById("estado-ficha");
  if (!textoFicha && !generarFicha()) return;
  try {
    await navigator.clipboard.writeText(textoFicha);
    estado.textContent = "Ficha copiada al portapapeles.";
  } catch (errorPortapapeles) {
    const temporal = document.createElement("textarea");
    temporal.value = textoFicha;
    temporal.setAttribute("readonly", "");
    temporal.style.position = "absolute";
    temporal.style.left = "-9999px";
    document.body.appendChild(temporal);
    temporal.select();
    let copiado = false;
    try {
      copiado = document.execCommand("copy");
    } catch (errorCopia) {
      copiado = false;
    }
    temporal.remove();
    estado.textContent = copiado
      ? "Ficha copiada al portapapeles."
      : "No se pudo acceder al portapapeles. Genera la ficha y cópiala seleccionando su texto.";
  }
}

function imprimirFicha() {
  if (!textoFicha && !generarFicha()) return;
  window.print();
}

/* ---------- Simulador de manipulación visual ---------- */

const SVG_NS = "http://www.w3.org/2000/svg";

function nodoSvg(etiqueta, atributos, texto) {
  const nodo = document.createElementNS(SVG_NS, etiqueta);
  Object.entries(atributos).forEach(([clave, valor]) =>
    nodo.setAttribute(clave, String(valor))
  );
  if (texto !== undefined) nodo.textContent = texto;
  return nodo;
}

function dibujarGrafico(svg, minimo, maximo, marcas) {
  const base = 220;
  const techo = 24;
  const alturaUtil = base - techo;
  const yDe = (valor) =>
    base - ((valor - minimo) / (maximo - minimo)) * alturaUtil;

  svg.replaceChildren();

  marcas.forEach((marca) => {
    const y = yDe(marca);
    svg.appendChild(
      nodoSvg("line", {
        x1: 52, x2: 304, y1: y, y2: y,
        class: marca === minimo ? "eje" : "rejilla",
      })
    );
    svg.appendChild(
      nodoSvg(
        "text",
        { x: 46, y: y + 4, "text-anchor": "end", class: "marca-eje" },
        formatoEs(marca, Number.isInteger(marca) ? 0 : 1)
      )
    );
  });

  const posicionesX = [92, 202];
  VALORES.forEach((dato, i) => {
    const y = yDe(dato.valor);
    svg.appendChild(
      nodoSvg("rect", {
        x: posicionesX[i], y: y, width: 64, height: base - y,
        class: i === 1 ? "barra barra-destacada" : "barra",
      })
    );
    svg.appendChild(
      nodoSvg(
        "text",
        {
          x: posicionesX[i] + 32, y: y - 8,
          "text-anchor": "middle", class: "valor-barra",
        },
        formatoEs(dato.valor, 1) + " %"
      )
    );
    svg.appendChild(
      nodoSvg(
        "text",
        {
          x: posicionesX[i] + 32, y: base + 22,
          "text-anchor": "middle", class: "anio-barra",
        },
        String(dato.anio)
      )
    );
  });
}

function actualizarSimulador() {
  const deslizador = document.getElementById("eje-minimo");
  const minimo = Number(deslizador.value);
  const maximo = 71;
  const marcas =
    minimo === 0
      ? [0, 25, 50, 71]
      : [minimo, (minimo + maximo) / 2, maximo];

  dibujarGrafico(document.getElementById("grafico-truncado"), minimo, maximo, marcas);
  document.getElementById("eje-minimo-valor").textContent =
    "Eje Y del gráfico manipulado: de " + formatoEs(minimo, 0) + " a 71.";

  const razonVisual = (70.0 - minimo) / (69.2 - minimo);
  const razonReal = 70.0 / 69.2;
  document.getElementById("lectura-simulador").textContent =
    "Con el eje empezando en " + formatoEs(minimo, 0) +
    ", la barra de 2024 se ve " + formatoEs(razonVisual, 2) +
    " veces la de 2023. En los datos, 70,0 es " + formatoEs(razonReal, 2) +
    " veces 69,2: la diferencia sigue siendo +0,8 puntos porcentuales. " +
    "El gráfico de la derecha, con eje completo de 0 a 100, muestra esa " +
    "proporción sin exagerarla.";
}

function iniciar() {
  document
    .getElementById("generar-ficha")
    .addEventListener("click", generarFicha);
  document.getElementById("copiar-ficha").addEventListener("click", copiarFicha);
  document
    .getElementById("imprimir-ficha")
    .addEventListener("click", imprimirFicha);

  document.querySelectorAll("[data-ejemplo]").forEach((boton) => {
    boton.addEventListener("click", () => {
      document.getElementById("afirmacion").value = boton.dataset.ejemplo;
      document.getElementById("error-afirmacion").textContent = "";
      document.getElementById("afirmacion").focus();
    });
  });

  const deslizador = document.getElementById("eje-minimo");
  deslizador.addEventListener("input", actualizarSimulador);
  document.getElementById("preset-truncado").addEventListener("click", () => {
    deslizador.value = "68";
    actualizarSimulador();
  });
  document.getElementById("preset-completo").addEventListener("click", () => {
    deslizador.value = "0";
    actualizarSimulador();
  });

  dibujarGrafico(
    document.getElementById("grafico-honesto"), 0, 100, [0, 25, 50, 75, 100]
  );
  actualizarSimulador();
}

document.addEventListener("DOMContentLoaded", iniciar);
