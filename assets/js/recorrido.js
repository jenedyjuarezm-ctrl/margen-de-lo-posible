/* El Margen de lo Posible · recorrido guiado
 *
 * Capa aditiva y reversible: marca las piezas visitadas (localStorage, con
 * degradación elegante si no está disponible), muestra el progreso, ofrece
 * «continuar donde ibas» / reiniciar, añade «volver al mapa» y anterior /
 * siguiente sugerido en cada pieza, y da retroalimentación al mini-reto de
 * la portada. No cambia datos, cifras ni conclusiones de ninguna pieza.
 * Sin dependencias externas.
 */
(function () {
  'use strict';

  /* Piezas locales del recorrido, en el orden sugerido (no obligatorio).
     Las versiones externas (Canva, Notion, X) quedan en el mapa de la
     portada; no se pueden marcar como visitadas desde aquí. */
  var PIEZAS = [
    { id: 'laboratorio', archivo: 'laboratorio.html', num: '01', titulo: 'Laboratorio web' },
    { id: 'guia', archivo: 'guia.html', num: '02', titulo: 'Árbol de la Duda' },
    { id: 'archivo', archivo: 'archivo.html', num: '03', titulo: 'Expediente' },
    { id: 'audio', archivo: 'audio.html', num: '04', titulo: 'Microaudio' },
    { id: 'actividad', archivo: 'actividad.html', num: '05', titulo: 'Actividad de aula' },
    { id: 'redes', archivo: 'redes.html', num: '06', titulo: 'Serie social' },
    { id: 'verificador', archivo: 'verificador.html', num: '07', titulo: 'Verificador de afirmaciones' },
    { id: 'bitacora', archivo: 'bitacora.html', num: 'Cierre', titulo: 'Bitácora' }
  ];
  var TOTAL = PIEZAS.length;
  var CLAVE = 'margen-recorrido-v1';

  function piezaPorId(id) {
    for (var i = 0; i < PIEZAS.length; i++) if (PIEZAS[i].id === id) return PIEZAS[i];
    return null;
  }
  function indiceDe(id) {
    for (var i = 0; i < PIEZAS.length; i++) if (PIEZAS[i].id === id) return i;
    return -1;
  }
  function piezaDesdeRuta(pathname) {
    var archivo = String(pathname || '').split('/').pop();
    for (var i = 0; i < PIEZAS.length; i++) {
      if (PIEZAS[i].archivo === archivo) return PIEZAS[i];
    }
    return null; // portada u otra página
  }

  /* ---------- Estado (puro, comprobable sin DOM) ---------- */
  function estadoVacio() { return { visitadas: [], ultima: null, reto: null }; }

  function normalizarEstado(crudo) {
    var estado = estadoVacio();
    if (!crudo || typeof crudo !== 'object') return estado;
    if (Array.isArray(crudo.visitadas)) {
      crudo.visitadas.forEach(function (id) {
        if (piezaPorId(id) && estado.visitadas.indexOf(id) === -1) estado.visitadas.push(id);
      });
    }
    if (piezaPorId(crudo.ultima)) estado.ultima = crudo.ultima;
    if (typeof crudo.reto === 'string') estado.reto = crudo.reto;
    return estado;
  }

  function marcarVisitada(estado, id) {
    if (!piezaPorId(id)) return estado;
    if (estado.visitadas.indexOf(id) === -1) estado.visitadas.push(id);
    estado.ultima = id;
    return estado;
  }

  /* Siguiente pieza sin visitar a partir de la última visitada (con vuelta
     al principio). Devuelve null si ya se exploraron todas. */
  function siguienteSinVisitar(estado) {
    if (estado.visitadas.length >= TOTAL) return null;
    var desde = indiceDe(estado.ultima);
    for (var paso = 1; paso <= TOTAL; paso++) {
      var candidata = PIEZAS[(desde + paso) % TOTAL];
      if (estado.visitadas.indexOf(candidata.id) === -1) return candidata;
    }
    return null;
  }

  function textoProgreso(estado) {
    return 'Has explorado ' + estado.visitadas.length + ' de ' + TOTAL + ' piezas';
  }

  /* Mini-reto de la portada. Solo usa los valores del CSV del proyecto
     (69,2 % en 2023 y 70,0 % en 2024, instantánea pendiente de verificación). */
  var RETO = {
    calidad: {
      correcta: false,
      texto: '✗ Todavía no. El indicador mide el porcentaje de población que usó Internet; ' +
        'no mide velocidad ni calidad de la conexión.'
    },
    causa: {
      correcta: false,
      texto: '✗ Todavía no. Dos valores anuales no explican qué causó el cambio ni prueban una tendencia.'
    },
    diferencia: {
      correcta: true,
      texto: '✓ Exacto. Lo que sí puedes afirmar es la diferencia aritmética: 70,0 − 69,2 = ' +
        '+0,8 puntos porcentuales entre 2023 y 2024, con los valores de trabajo pendientes de ' +
        'verificación. Todo lo demás —calidad, causas, tendencia— necesita otros datos.'
    }
  };
  function respuestaReto(clave) { return RETO[clave] || null; }

  /* ---------- Almacenamiento con degradación elegante ---------- */
  function crearAlmacen(storage) {
    var memoria = null;
    return {
      leer: function () {
        try {
          var crudo = storage ? storage.getItem(CLAVE) : null;
          if (crudo) return normalizarEstado(JSON.parse(crudo));
        } catch (e) { /* localStorage no disponible: se sigue en memoria */ }
        return memoria ? normalizarEstado(memoria) : estadoVacio();
      },
      guardar: function (estado) {
        memoria = estado;
        try { if (storage) storage.setItem(CLAVE, JSON.stringify(estado)); } catch (e) { /* en memoria */ }
      },
      borrar: function () {
        memoria = null;
        try { if (storage) storage.removeItem(CLAVE); } catch (e) { /* nada que borrar */ }
      }
    };
  }

  /* ---------- DOM ---------- */
  function barraProgresoHTML(estado) {
    var porcentaje = Math.round((estado.visitadas.length / TOTAL) * 100);
    return '<span class="recorrido-barra" role="progressbar" aria-label="Progreso del recorrido" ' +
      'aria-valuemin="0" aria-valuemax="' + TOTAL + '" aria-valuenow="' + estado.visitadas.length + '">' +
      '<span class="recorrido-barra-relleno" style="display:block;width:' + porcentaje + '%"></span></span>';
  }

  function iniciar(doc, win) {
    var storage = null;
    try { storage = win.localStorage || null; } catch (e) { storage = null; }
    var almacen = crearAlmacen(storage);
    var estado = almacen.leer();
    var actual = piezaDesdeRuta(win.location.pathname);

    if (actual) {
      marcarVisitada(estado, actual.id);
      almacen.guardar(estado);
      inyectarBarra(doc, estado, actual, almacen);
      inyectarFin(doc, estado, actual);
    } else {
      mejorarPortada(doc, estado, almacen);
    }
    return estado;
  }

  function inyectarBarra(doc, estado, actual, almacen) {
    var nav = doc.createElement('nav');
    nav.className = 'recorrido-bar';
    nav.setAttribute('aria-label', 'Tu recorrido por las piezas');
    nav.innerHTML =
      '<a href="index.html">← Volver al mapa</a>' +
      '<span class="recorrido-estado">Pieza ' + actual.num + ' · <strong data-recorrido-progreso>' +
        textoProgreso(estado) + '</strong></span>' +
      barraProgresoHTML(estado) +
      '<button type="button" class="recorrido-reiniciar" data-recorrido-reiniciar>Reiniciar progreso</button>';

    var cabecera = doc.querySelector('header.top, header.top-bar, header');
    if (cabecera && cabecera.parentNode) {
      cabecera.parentNode.insertBefore(nav, cabecera.nextSibling);
    } else if (doc.body) {
      doc.body.insertBefore(nav, doc.body.firstChild);
    }

    var boton = nav.querySelector('[data-recorrido-reiniciar]');
    if (boton) {
      boton.addEventListener('click', function () {
        /* Reinicia y vuelve a marcar la pieza actual: estás en ella. */
        var nuevo = marcarVisitada(estadoVacio(), actual.id);
        almacen.guardar(nuevo);
        estado.visitadas = nuevo.visitadas;
        estado.ultima = nuevo.ultima;
        estado.reto = null;
        actualizarProgresoVisible(doc, estado);
        boton.textContent = 'Progreso reiniciado ✓';
      });
    }
  }

  function inyectarFin(doc, estado, actual) {
    var i = indiceDe(actual.id);
    var anterior = i > 0 ? PIEZAS[i - 1] : null;
    var siguiente = i < TOTAL - 1 ? PIEZAS[i + 1] : null;
    var completo = estado.visitadas.length >= TOTAL;

    var seccion = doc.createElement('section');
    seccion.className = 'recorrido-fin';
    seccion.setAttribute('aria-label', 'Seguir el recorrido');
    seccion.innerHTML =
      '<div class="recorrido-fin-inner">' +
      '<h2>' + (completo ? '✓ Recorrido completo' : '¿Y ahora?') + '</h2>' +
      '<p class="recorrido-fin-progreso" data-recorrido-progreso>' + textoProgreso(estado) +
        '. El orden es una sugerencia: cada pieza se puede visitar por separado.</p>' +
      '<div class="recorrido-fin-enlaces">' +
        (anterior
          ? '<a href="' + anterior.archivo + '"><span class="recorrido-direccion">← Anterior</span>' +
            anterior.num + ' · ' + anterior.titulo + '</a>'
          : '<a href="index.html"><span class="recorrido-direccion">← Anterior</span>Mapa de piezas</a>') +
        (siguiente
          ? '<a class="es-siguiente" href="' + siguiente.archivo + '">' +
            '<span class="recorrido-direccion">Siguiente sugerido →</span>' +
            siguiente.num + ' · ' + siguiente.titulo + '</a>'
          : '<a class="es-siguiente" href="verificador.html">' +
            '<span class="recorrido-direccion">Siguiente sugerido →</span>' +
            '07 · Verificador de afirmaciones</a>') +
      '</div>' +
      '<p class="recorrido-fin-mapa"><a href="index.html">← Volver al mapa de piezas</a></p>' +
      '</div>';

    var pie = doc.querySelector('footer');
    if (pie && pie.parentNode) {
      pie.parentNode.insertBefore(seccion, pie);
    } else if (doc.body) {
      doc.body.appendChild(seccion);
    }
  }

  function actualizarProgresoVisible(doc, estado) {
    var textos = doc.querySelectorAll('[data-recorrido-progreso]');
    for (var i = 0; i < textos.length; i++) {
      /* En la barra el texto va solo; al final lleva una frase detrás. */
      textos[i].textContent = textos[i].tagName === 'STRONG'
        ? textoProgreso(estado)
        : textoProgreso(estado) + '. El orden es una sugerencia: cada pieza se puede visitar por separado.';
    }
    var barras = doc.querySelectorAll('.recorrido-barra');
    for (var j = 0; j < barras.length; j++) {
      barras[j].setAttribute('aria-valuenow', String(estado.visitadas.length));
      var relleno = barras[j].querySelector('.recorrido-barra-relleno');
      if (relleno) relleno.style.width = Math.round((estado.visitadas.length / TOTAL) * 100) + '%';
    }
  }

  function mejorarPortada(doc, estado, almacen) {
    var texto = doc.querySelector('#recorrido-progreso-texto');
    if (!texto) return; // no es la portada: nada que mejorar

    function pintar() {
      texto.textContent = textoProgreso(estado) +
        (estado.visitadas.length === 0 ? '. Todavía no has entrado en ninguna: empieza por donde quieras.' : '.');
      var barra = doc.querySelector('#recorrido-barra');
      if (barra) {
        barra.setAttribute('aria-valuenow', String(estado.visitadas.length));
        var relleno = barra.querySelector('.recorrido-barra-relleno');
        if (relleno) relleno.style.width = Math.round((estado.visitadas.length / TOTAL) * 100) + '%';
      }
      var chips = doc.querySelectorAll('[data-pieza]');
      for (var i = 0; i < chips.length; i++) {
        var visitada = estado.visitadas.indexOf(chips[i].getAttribute('data-pieza')) !== -1;
        chips[i].classList.toggle('visitada', visitada);
        var marca = chips[i].querySelector('.pieza-estado');
        if (marca) marca.textContent = visitada ? '✓ visitada' : '';
      }
      /* Insignia en los nodos del mapa que enlazan piezas locales. */
      var nodos = doc.querySelectorAll('a.node[href]');
      for (var n = 0; n < nodos.length; n++) {
        var pieza = piezaDesdeRuta(nodos[n].getAttribute('href'));
        if (!pieza) continue;
        var insignia = nodos[n].querySelector('.node-visitada');
        if (estado.visitadas.indexOf(pieza.id) !== -1 && !insignia) {
          insignia = doc.createElement('span');
          insignia.className = 'node-visitada';
          insignia.textContent = '✓ VISITADA';
          nodos[n].appendChild(insignia);
        } else if (insignia && estado.visitadas.indexOf(pieza.id) === -1) {
          insignia.parentNode.removeChild(insignia);
        }
      }
      var continuar = doc.querySelector('#recorrido-continuar');
      if (continuar) {
        var siguiente = siguienteSinVisitar(estado);
        if (estado.visitadas.length === 0) {
          continuar.setAttribute('href', PIEZAS[0].archivo);
          continuar.textContent = 'Empezar el recorrido: ' + PIEZAS[0].titulo + ' →';
        } else if (siguiente) {
          continuar.setAttribute('href', siguiente.archivo);
          continuar.textContent = 'Continuar donde ibas: ' + siguiente.titulo + ' →';
        } else {
          continuar.setAttribute('href', 'verificador.html');
          continuar.textContent = '✓ Recorrido completo: pon a prueba una afirmación →';
        }
      }
      var reiniciar = doc.querySelector('#recorrido-reiniciar');
      if (reiniciar) reiniciar.hidden = estado.visitadas.length === 0 && !estado.reto;
    }

    var reiniciar = doc.querySelector('#recorrido-reiniciar');
    if (reiniciar) {
      reiniciar.addEventListener('click', function () {
        almacen.borrar();
        estado = estadoVacio();
        pintar();
        pintarReto(null);
        var aviso = doc.querySelector('#recorrido-aviso');
        if (aviso) aviso.textContent = 'Progreso reiniciado. Puedes empezar de nuevo cuando quieras.';
      });
    }

    /* Mini-reto */
    var opciones = doc.querySelectorAll('[data-reto]');
    var feedback = doc.querySelector('#mini-reto-feedback');
    function pintarReto(clave) {
      for (var i = 0; i < opciones.length; i++) {
        var elegida = opciones[i].getAttribute('data-reto') === clave;
        opciones[i].setAttribute('aria-pressed', elegida ? 'true' : 'false');
        opciones[i].classList.toggle('es-correcta', elegida && respuestaReto(clave).correcta);
        opciones[i].classList.toggle('es-incorrecta', elegida && !respuestaReto(clave).correcta);
      }
      if (feedback) {
        feedback.innerHTML = clave
          ? respuestaReto(clave).texto +
            ' <a href="verificador.html">Pruébalo tú en el verificador de afirmaciones →</a>'
          : '';
      }
    }
    for (var o = 0; o < opciones.length; o++) {
      (function (boton) {
        boton.addEventListener('click', function () {
          var clave = boton.getAttribute('data-reto');
          estado.reto = clave;
          almacen.guardar(estado);
          pintarReto(clave);
          var reiniciarBtn = doc.querySelector('#recorrido-reiniciar');
          if (reiniciarBtn) reiniciarBtn.hidden = false;
        });
      })(opciones[o]);
    }
    if (estado.reto && respuestaReto(estado.reto)) pintarReto(estado.reto);

    pintar();
  }

  var api = {
    PIEZAS: PIEZAS,
    TOTAL: TOTAL,
    CLAVE: CLAVE,
    estadoVacio: estadoVacio,
    normalizarEstado: normalizarEstado,
    marcarVisitada: marcarVisitada,
    siguienteSinVisitar: siguienteSinVisitar,
    textoProgreso: textoProgreso,
    respuestaReto: respuestaReto,
    piezaDesdeRuta: piezaDesdeRuta,
    crearAlmacen: crearAlmacen,
    iniciar: iniciar
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') {
    window.MargenRecorrido = api;
    if (typeof document !== 'undefined') iniciar(document, window);
  }
})();
