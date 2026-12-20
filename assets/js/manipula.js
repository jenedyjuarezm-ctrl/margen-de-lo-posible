/* El Margen de lo Posible · «Manipula la afirmación en vivo»
   Mueve el eje y la redacción y mira al instante qué cambia en el gráfico
   y en la conclusión permitida. Solo usa los valores del CSV del proyecto
   (69,2 % en 2023 y 70,0 % en 2024, instantánea pendiente de verificación).
   Sin dependencias; funciones puras exportables para pruebas en Node. */
(function () {
  'use strict';

  var VALOR_2023 = 69.2;
  var VALOR_2024 = 70.0;
  var FRASE_CORRECTA =
    'El indicador de uso de Internet en Cuba pasó de 69,2 % en 2023 a 70,0 % en 2024: ' +
    'una diferencia de +0,8 puntos porcentuales (instantánea de trabajo, pendiente de ' +
    'verificación contra la fuente). No mide velocidad, calidad, precio ni frecuencia de uso.';

  var REDACCIONES = {
    diferencia: {
      texto: '«Subió 0,8 puntos porcentuales»',
      nivel: 'correcta',
      explicacion:
        'Es lo que el indicador permite decir: una diferencia aritmética entre dos valores, sin causa ni tendencia.'
    },
    porcentaje: {
      texto: '«Subió 0,8 %»',
      nivel: 'exagerada',
      explicacion:
        'Confunde puntos porcentuales con porcentaje: 0,8 puntos sobre 69,2 sería un 1,16 % relativo, y ni eso afirma el indicador por sí solo.'
    },
    mejoro: {
      texto: '«Internet mejoró en Cuba»',
      nivel: 'no',
      explicacion:
        'El indicador no mide velocidad, calidad, precio ni experiencia: «mejoró» afirma algo que la cifra no contiene.'
    },
    diario: {
      texto: '«Cada vez más cubanos usan Internet a diario»',
      nivel: 'no',
      explicacion:
        'El indicador no mide frecuencia diaria ni permite hablar de tendencia con dos observaciones.'
    }
  };

  /* Altura visual de cada barra (0..1) según dónde empiece el eje Y. */
  function alturas(ejeMin) {
    var min = Math.max(0, Math.min(68, Number(ejeMin) || 0));
    var rango = 100 - min;
    return {
      min: min,
      a2023: (VALOR_2023 - min) / rango,
      a2024: (VALOR_2024 - min) / rango,
      razonVisual: (VALOR_2024 - min) / (VALOR_2023 - min),
      razonReal: VALOR_2024 / VALOR_2023
    };
  }

  function veredicto(claveRedaccion, ejeMin) {
    var redaccion = REDACCIONES[claveRedaccion] || REDACCIONES.diferencia;
    var min = Math.max(0, Math.min(68, Number(ejeMin) || 0));
    var ejeTruncado = min > 10;
    if (redaccion.nivel === 'correcta' && !ejeTruncado) {
      return {
        estado: 'puede',
        titulo: '✅ Se puede afirmar',
        explicacion: redaccion.explicacion + ' Y el gráfico con eje completo no exagera el cambio.'
      };
    }
    if (redaccion.nivel === 'correcta' && ejeTruncado) {
      return {
        estado: 'exagerado',
        titulo: '⚠️ Frase correcta, gráfico exagerado',
        explicacion:
          'La redacción es correcta, pero el eje que empieza en ' + min +
          ' % hace que el cambio parezca mucho mayor de lo que es. Baja el eje a 0 y mira qué pasa.'
      };
    }
    if (redaccion.nivel === 'exagerada') {
      return {
        estado: 'exagerado',
        titulo: '⚠️ Exagerado: unidad equivocada',
        explicacion: redaccion.explicacion
      };
    }
    return {
      estado: 'no',
      titulo: '⛔ No se puede afirmar con este indicador',
      explicacion: redaccion.explicacion
    };
  }

  function fmt(n, decimales) {
    return n.toFixed(decimales).replace('.', ',');
  }

  function iniciar(doc, win) {
    var raiz = doc.querySelector('#manipula');
    if (!raiz) return;
    var rango = raiz.querySelector('#manipula-eje');
    var ejeValor = raiz.querySelector('#manipula-eje-valor');
    var barra23 = raiz.querySelector('#manipula-barra-2023');
    var barra24 = raiz.querySelector('#manipula-barra-2024');
    var razon = raiz.querySelector('#manipula-razon');
    var semaforo = raiz.querySelector('#manipula-semaforo');
    var copiar = raiz.querySelector('#manipula-copiar');
    var aviso = raiz.querySelector('#manipula-aviso');
    var radios = raiz.querySelectorAll('input[name="manipula-redaccion"]');
    if (!rango || !barra23 || !barra24 || !semaforo) return;

    function redaccionElegida() {
      for (var i = 0; i < radios.length; i++) {
        if (radios[i].checked) return radios[i].value;
      }
      return 'diferencia';
    }

    function pintar() {
      var min = Number(rango.value) || 0;
      var alt = alturas(min);
      var altoMax = 150;
      barra23.setAttribute('height', String(Math.max(2, alt.a2023 * altoMax)));
      barra23.setAttribute('y', String(170 - Math.max(2, alt.a2023 * altoMax)));
      barra24.setAttribute('height', String(Math.max(2, alt.a2024 * altoMax)));
      barra24.setAttribute('y', String(170 - Math.max(2, alt.a2024 * altoMax)));
      if (ejeValor) ejeValor.textContent = fmt(min, 0) + ' %';
      if (razon) {
        razon.textContent =
          'En pantalla la barra de 2024 parece ' + fmt(alt.razonVisual, 2) +
          '× la de 2023; en los datos es ' + fmt(alt.razonReal, 2) + '×.';
      }
      var v = veredicto(redaccionElegida(), min);
      semaforo.setAttribute('data-estado', v.estado);
      semaforo.innerHTML = '';
      var titulo = doc.createElement('strong');
      titulo.textContent = v.titulo;
      var texto = doc.createElement('span');
      texto.textContent = ' ' + v.explicacion;
      semaforo.appendChild(titulo);
      semaforo.appendChild(texto);
    }

    rango.addEventListener('input', pintar);
    for (var i = 0; i < radios.length; i++) radios[i].addEventListener('change', pintar);

    if (copiar) {
      copiar.addEventListener('click', function () {
        function hecho(ok) {
          if (aviso) {
            aviso.textContent = ok
              ? 'Frase copiada. Pégala donde quieras: es lo que el indicador sí permite decir.'
              : 'No se pudo copiar automáticamente; selecciona la frase y cópiala a mano.';
          }
        }
        if (win && win.navigator && win.navigator.clipboard && win.navigator.clipboard.writeText) {
          win.navigator.clipboard.writeText(FRASE_CORRECTA).then(
            function () { hecho(true); },
            function () { hecho(false); }
          );
        } else {
          hecho(false);
        }
      });
    }

    pintar();
  }

  var api = {
    VALOR_2023: VALOR_2023,
    VALOR_2024: VALOR_2024,
    FRASE_CORRECTA: FRASE_CORRECTA,
    REDACCIONES: REDACCIONES,
    alturas: alturas,
    veredicto: veredicto,
    iniciar: iniciar
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    window.MargenManipula = api;
    iniciar(document, window);
  }
})();
