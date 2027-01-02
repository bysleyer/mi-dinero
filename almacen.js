/*
 * ALMACEN - único lugar donde se guardan y leen los datos del dispositivo.
 * Ninguna otra parte del código toca localStorage directamente.
 * Si más adelante se agrega sincronización en la nube, se hace aquí
 * (ver sincronizar() al final), sin tocar el resto de la app.
 *
 * Claves guardadas (todas con el prefijo "midinero:"):
 *   progreso     XP, nivel y logros (xp.js y logros.js): { desde, ganados, avisos, respaldos, nivelVisto, tema, logros, flags, ... }
 *   formato      número de versión del formato de datos
 *   datos        mis cifras (ingresos, gastos, deudas...) cargadas de mis-datos.json
 *   versionApp   { n, desde?, copia?, vuelta? }: última versión que abrió este aparato y lo que falta avisar (version.js; no se sincroniza)
 *   copias       copias automáticas, la más nueva primero: { version, tipo?, cuando, claves } (no se sincronizan ni van en el respaldo)
 *   config       { usarEjemplo, primerUso, ultimoRespaldo }
 *   movimientos  ingresos, gastos, pagos de deuda y ajustes
 *   plan         horas, porcentaje del colchón, sobres
 *   revision     último "dinero que tengo hoy"
 *   cuentas      cuentas y tarjetas (cuentas.js explica cada campo). Sin ellas, todo el dinero es uno solo
 *   cuentasUltima  la última cuenta que elegiste para gastar, cobrar o pagar: { gasto: id, ... }
 *   jornadas     días trabajados (fecha y horas). No son dinero.
 *   lineaTiempo  "Dinero que tengo hoy" de la pantalla ¿Me alcanza?
 *   escenarios   montos de "¿Y si cobro...?" (menos, esperado, más, % colchón)
 *   dineroInicial  "Corregir mi dinero": { monto, fecha, momento }
 *   pagosMovidos   fechas nuevas elegidas en "Mover este pago" (no son pagos)
 *   diasLibres     días que NO voy a trabajar (planeados, futuros): { id, desde, hasta, motivo }
 *   futuro         "Mi futuro": escenario y vista elegidos { escenario, vista }
 *   consejero      lo último que dejó tu consejero (consejero.json del repositorio de datos; no se sincroniza de vuelta)
 *   notasConsejero tus notas para el consejero: { id, texto, creado, modificado }
 *   mensajesRoberto lo que le escribiste a Roberto (retirado en la v135; se conserva): { id, texto, creado, modificado, opcion?, ref? } (se sincroniza)
 *   estratega    tu consejero (estratega.js): { actual, estrategia, decisiones, exp } (se sincroniza)
 *   liberado       respuestas de "se acaba el préstamo semanal" (liberado.js): { "fecha|cuota": "asi" | "pct25"... }. Solo en este aparato
 *   cierres        meses cuyo cierre ya viste (resumen.js, Cierre): { "2026-10": 1 }. Solo en este aparato
 *   acuerdos       bitácora de acuerdos y conversaciones por deuda (acuerdos.js): { id, deudaId, con, fecha, dijo, detalle,
 *                  estado: "espera" | "acordado" | "no", hasta, porEscrito, respondido, creado, modificado, borrado? }
 *   cambiosDatos   "Datos fijos": { id, campo, valor, anterior, desde, creado, deshecho }
 *   prioridad      orden de prioridad editable (campos.js: Prioridad) { n1, n2, n3 } sin la renta
 *   recibos        lo que dijo el recibo de un pago que varía (luz...): { id, pagoId, mes, monto }
 *   pagosPropios   pagos fijos que agrego yo (pagosfijos.js): esenciales y suscripciones con sus fechas
 *   avisosTel      tus ajustes de Notificaciones (avisosfono.js; se sincroniza)
 *   consejeroDijo  lo que el consejero te mandó y qué contestaste: { id, dia, texto, resp... } (se sincroniza)
 *   avisosAqui     avisos de ESTE aparato: { id secreto, on, enviado } (no se sincroniza ni va en el respaldo)
 *   apariencia     "auto", "claro" u "oscuro" (tema.js). Solo en este aparato; no va en el respaldo
 *   planeados      gastos planeados: { id, nombre, monto, fechaLimite, categoria, nota, tipo,
 *                  enPartes, partes, elegido: [{ fecha, monto, saltada?, retirada? }] | null,
 *                  repite?: { cada: "semana" | "mes", desde, hasta | null } }   (planeados.js: Gastos que se repiten)
 */
const Almacen = {
  prefijo: "midinero:",

  // Versión del formato de datos. Súbela si cambia la forma de guardar algo
  // y agrega el cambio en migrar().
  VERSION_FORMATO: 5,

  // ---------- Funciones básicas ----------
  leer(clave) {
    try {
      const texto = localStorage.getItem(this.prefijo + clave);
      return texto ? JSON.parse(texto) : null;
    } catch (e) {
      // Texto dañado: se guarda una copia aparte antes de que algo lo pise (con almacenamiento bloqueado no se puede)
      try { const t = localStorage.getItem(this.prefijo + clave); if (t && !localStorage.getItem(this.prefijo + "dañado:" + clave)) localStorage.setItem(this.prefijo + "dañado:" + clave, t); } catch (e2) { /* nada */ }
      return null;
    }
  },

  // Copia aparte del texto original cuando una clave trae un tipo que no corresponde (una sola vez, como en leer())
  guardarDanado(clave) {
    try { const t = localStorage.getItem(this.prefijo + clave); if (t && !localStorage.getItem(this.prefijo + "dañado:" + clave)) localStorage.setItem(this.prefijo + "dañado:" + clave, t); } catch (e2) { /* nada */ }
  },

  // Lee una LISTA de registros: si lo guardado no es una lista (objeto, texto...) devuelve [] y conserva el original en "dañado:<clave>".
  // Los elementos que no son registros (null, números...) se ignoran para que .filter(m => !m.borrado) no reviente.
  leerLista(clave) {
    const v = this.leer(clave);
    if (v === null) return [];
    if (!Array.isArray(v)) { this.guardarDanado(clave); return []; }
    if (v.every(x => x && typeof x === "object")) return v;
    this.guardarDanado(clave);
    return v.filter(x => x && typeof x === "object");
  },

  // Igual para un MAPA { clave: valor } (objeto simple). Un mapa con valores que no son objetos solo conserva los buenos.
  leerMapa(clave, deRegistros = false) {
    const v = this.leer(clave);
    if (v === null) return {};
    if (typeof v !== "object" || Array.isArray(v)) { this.guardarDanado(clave); return {}; }
    if (!deRegistros) return v;
    const buenos = Object.entries(v).filter(([, x]) => x && typeof x === "object" && !Array.isArray(x));
    if (buenos.length === Object.keys(v).length) return v;
    this.guardarDanado(clave);
    return Object.fromEntries(buenos);
  },

  guardar(clave, valor) {
    this.version++;
    const texto = JSON.stringify(valor);
    for (;;) {
      try { localStorage.setItem(this.prefijo + clave, texto); break; }
      catch (e) { if (clave === "copias" || !this.sueltaCopia()) return false; } // sin espacio: primero lo tuyo, se suelta la copia más vieja
    }
    this.cambioParaSync(clave);
    return true;
  },

  // ---------- Sincronización (sincronizar.js) ----------
  // Se anota cuándo cambió cada dato (para que gane lo más reciente) y se avisa para subirlo.
  CLAVES_SIN_SYNC: ["sync", "metaSync", "baseSync", "reemplazoSync", "config", "formato", "consejero", "roberto", "avisosAqui", "cuentasUltima", "versionApp", "copias", "apariencia"],
  version: 0, // sube con cada cambio guardado: sirve para saber si una cuenta ya hecha sigue valiendo
  aplicandoSync: false,

  cambioParaSync(clave) {
    if (this.aplicandoSync || this.CLAVES_SIN_SYNC.includes(clave)) return;
    try {
      const meta = JSON.parse(localStorage.getItem(this.prefijo + "metaSync") || "{}");
      meta[clave] = this.ahora();
      localStorage.setItem(this.prefijo + "metaSync", JSON.stringify(meta));
    } catch (e) { /* sin almacenamiento */ }
    if (typeof Sync !== "undefined") Sync.programar();
  },

  leerMetaSync() { return this.leerMapa("metaSync"); },
  guardarMetaSync(meta) { return this.guardar("metaSync", meta); },

  // La llave vive SOLO en este aparato (no va en respaldos ni en el archivo de GitHub)
  leerSync() { return this.leer("sync"); },
  guardarSync(cambios) { return this.guardar("sync", { ...(this.leer("sync") || {}), ...cambios }); },
  borrarSync() { return this.borrar("sync"); },

  borrar(clave) {
    this.version++;
    try {
      localStorage.removeItem(this.prefijo + clave);
      return true;
    } catch (e) {
      return false;
    }
  },

  nuevoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  },

  ahora() {
    return new Date().toISOString();
  },

  // ---------- Copias automáticas (version.js) ----------
  COPIAS: 3, // cuántas se guardan
  // Son de este aparato: no se copian. "sync" lleva la llave de GitHub: NUNCA debe salir de su lugar
  APARTE: ["copias", "versionApp", "candado", "avisosAqui", "apariencia", "sync", "metaSync", "baseSync", "reemplazoSync", "consejero", "roberto"],
  crudo() { // todo lo guardado, tal cual está escrito
    const c = {};
    Object.keys(localStorage).filter(k => k.startsWith(this.prefijo)).forEach(k => { const n = k.slice(this.prefijo.length); if (!this.APARTE.includes(n)) c[n] = localStorage.getItem(k); });
    return c;
  },
  sueltaCopia() {
    const l = this.leerLista("copias"); if (!l.length) return false;
    try { l.pop(); if (l.length) localStorage.setItem(this.prefijo + "copias", JSON.stringify(l)); else localStorage.removeItem(this.prefijo + "copias"); return true; } catch (e) { return false; }
  },
  hacerCopia(version, tipo) {
    try {
      const nueva = { version, ...(tipo ? { tipo } : {}), cuando: this.ahora(), claves: this.crudo() };
      let l = [nueva, ...this.leerLista("copias")].slice(0, this.COPIAS);
      while (l.length) { if (this.guardar("copias", l)) return true; l = l.slice(0, -1); } // si no cabe, menos copias viejas
    } catch (e) { /* sin almacenamiento */ }
    return false;
  },
  // Al abrir una versión distinta de la última: copia de los datos como estaban
  alActualizar(n) {
    const v = this.leerMapa("versionApp"); if (v.n === n) return;
    if (this.leer("datos") === null) { this.guardar("versionApp", { n }); return; } // primera vez: no hay nada que copiar ni que avisar
    const copia = this.hacerCopia(n);
    this.guardar("versionApp", { n, desde: v.desde !== undefined ? v.desde : v.n !== undefined ? v.n : 142, copia }); // antes de la v143 no se anotaba: se avisa de todo lo que vino después
  },
  // Vuelve por el mismo camino que cargar un respaldo: así lo restaurado también gana en los otros aparatos al sincronizar
  volverACopia(c) {
    if (!this.hacerCopia(0, "vuelta")) return false;
    const r = {};
    Object.entries(c.claves).forEach(([k, t]) => { if (k === "formato" || k.startsWith("dañado:")) return; try { r[k] = JSON.parse(t); } catch (e) { /* ya estaba dañado al copiar */ } });
    try { r.versionFormato = JSON.parse(c.claves.formato || "1"); } catch (e) { r.versionFormato = 1; }
    r.estratega = r.estratega || {}; r.consejeroDijo = r.consejeroDijo || []; // si ese día no existían, tampoco ahora
    if (!r.datos || !this.reemplazarTodo(r)) return false;
    this.guardar("versionApp", { ...this.leerMapa("versionApp"), vuelta: c.cuando });
    return true;
  },

  // ---------- Versión y migración ----------
  // Pone al día datos guardados con versiones anteriores de la app.
  migrar() {
    const version = this.leer("formato") || 1;
    if (version < 2) {
      // v2: cada movimiento lleva "modificado"
      const lista = (this.leerLista("movimientos")).map(m => ({
        ...m,
        id: m.id || this.nuevoId(),
        creado: m.creado || this.ahora(),
        modificado: m.modificado || m.creado || this.ahora()
      }));
      this.guardar("movimientos", lista);
    }
    // v3: se agregan las jornadas (clave nueva, no hay que convertir nada)
    if (version < 4) {
      // v4: los ingresos tienen tipo; los que ya existían quedan como "cheque"
      const lista = (this.leerLista("movimientos")).map(m =>
        m.tipo === "ingreso" && !m.tipoIngreso ? { ...m, tipoIngreso: "cheque" } : m);
      this.guardar("movimientos", lista);
    }
    this.guardar("formato", this.VERSION_FORMATO);
  },

  // ---------- Configuración ----------
  leerConfig() {
    return { usarEjemplo: false, primerUso: null, ultimoRespaldo: null, ...this.leerMapa("config") };
  },

  guardarConfig(cambios) {
    return this.guardar("config", { ...this.leerConfig(), ...cambios });
  },

  // ---------- Mis datos (cifras) ----------
  leerDatos() {
    const d = this.leer("datos");
    if (d !== null && (typeof d !== "object" || Array.isArray(d))) { this.guardarDanado("datos"); return null; } // no son cifras (objeto): se trata como "sin datos"
    return d;
  },

  // Guarda mis cifras. Cada deuda recibe id, creado y modificado si no los tiene.
  guardarDatos(datos) {
    const momento = this.ahora();
    const copia = JSON.parse(JSON.stringify(datos));
    copia.deudasAtrasadas = (copia.deudasAtrasadas || []).map(d => ({
      ...d,
      id: d.id || this.nuevoId(),
      creado: d.creado || momento,
      modificado: momento
    }));
    const ok = this.guardar("datos", copia);
    if (ok) {
      const config = this.leerConfig();
      this.guardarConfig({ usarEjemplo: false, primerUso: config.primerUso || momento });
    }
    return ok;
  },

  usarDatosEjemplo() {
    const config = this.leerConfig();
    return this.guardarConfig({ usarEjemplo: true, primerUso: config.primerUso || this.ahora() });
  },

  // ---------- Movimientos ----------
  // Los borrados se marcan con "borrado: true" en vez de eliminarse,
  // para que una futura sincronización sepa qué se borró en otro dispositivo.
  leerTodosLosMovimientos() {
    return this.leerLista("movimientos");
  },

  leerMovimientos() {
    return this.leerTodosLosMovimientos().filter(m => !m.borrado);
  },

  agregarMovimiento(mov) {
    const lista = this.leerTodosLosMovimientos();
    const momento = this.ahora();
    mov.id = this.nuevoId();
    mov.creado = momento;
    mov.modificado = momento;
    lista.push(mov);
    return this.guardar("movimientos", lista) ? mov : null;
  },

  // Cambia algunos campos de un movimiento (ej.: el tipo de ingreso)
  actualizarMovimiento(id, cambios) {
    const lista = this.leerTodosLosMovimientos().map(m =>
      m.id === id ? { ...m, ...cambios, modificado: this.ahora() } : m);
    return this.guardar("movimientos", lista);
  },

  borrarMovimiento(id) {
    const lista = this.leerTodosLosMovimientos().map(m =>
      m.id === id ? { ...m, borrado: true, modificado: this.ahora() } : m);
    return this.guardar("movimientos", lista);
  },

  // ---------- Plan semanal (horas, porcentaje, sobres) ----------
  leerPlan() {
    const base = {
      horas: 40,
      porcentajeColchon: 50,
      sobres: { renta: 0, servicios: 0, colchon: 0 },
      ultimaSemanaApartada: null,
      extraProyeccion: 0
    };
    const guardado = this.leerMapa("plan");
    return { ...base, ...guardado, sobres: { ...base.sobres, ...(guardado.sobres && typeof guardado.sobres === "object" ? guardado.sobres : {}) } };
  },

  guardarPlan(plan) {
    return this.guardar("plan", { ...plan, modificado: this.ahora() });
  },

  // ---------- Revisión del domingo: último "dinero que tengo hoy" ----------
  leerRevision() {
    return this.leer("revision"); // { monto, momento } o null
  },

  guardarRevision(revision) {
    return this.guardar("revision", revision);
  },

  // ---------- ¿Me alcanza? (Bloque 9) ----------
  leerLineaTiempo() {
    return this.leer("lineaTiempo"); // { dineroHoy, momento } o null
  },

  guardarLineaTiempo(dineroHoy) {
    return this.guardar("lineaTiempo", { dineroHoy, momento: this.ahora() });
  },

  // ---------- Datos fijos (Bloque 17): cambios a mis cifras con fecha ----------
  leerCambiosDatos() {
    return this.leerLista("cambiosDatos");
  },

  agregarCambioDatos(cambio) {
    const lista = this.leerCambiosDatos();
    const nuevo = { ...cambio, id: this.nuevoId(), creado: this.ahora() };
    lista.push(nuevo);
    return this.guardar("cambiosDatos", lista) ? nuevo : null;
  },

  marcarCambioDeshecho(id) {
    const lista = this.leerCambiosDatos().map(c => c.id === id ? { ...c, deshecho: true, modificado: this.ahora() } : c);
    return this.guardar("cambiosDatos", lista);
  },

  // ---------- Gastos planeados (Bloque 15) ----------
  // Comprado = hay un gasto registrado con su planeadoId (no se guarda aparte: así no se duplica).
  leerTodosLosPlaneados() {
    return this.leerLista("planeados");
  },

  leerPlaneados() {
    return this.leerTodosLosPlaneados().filter(g => !g.borrado);
  },

  guardarPlaneado(gasto) {
    const lista = this.leerTodosLosPlaneados();
    const momento = this.ahora();
    const i = gasto.id ? lista.findIndex(g => g.id === gasto.id) : -1;
    if (i >= 0) { lista[i] = { ...lista[i], ...gasto, modificado: momento }; }
    else { gasto = { ...gasto, id: this.nuevoId(), creado: momento, modificado: momento }; lista.push(gasto); }
    return this.guardar("planeados", lista) ? (i >= 0 ? lista[i] : gasto) : null;
  },

  borrarPlaneado(id) {
    const lista = this.leerTodosLosPlaneados().map(g =>
      g.id === id ? { ...g, borrado: true, modificado: this.ahora() } : g);
    return this.guardar("planeados", lista);
  },

  // ---------- Mi futuro (Bloque 14) ----------
  // ---------- Pagos planeados a deudas ("Planear pagos" en Mis deudas) ----------
  // [{ id, deudaId, monto, frecuencia: "semanal" | "una", desde, hasta, creado, modificado, borrado? }]
  // El acuerdo de pago de la renta (antes en Datos fijos) se pasa aquí una sola vez.
  leerTodosLosPlanesDeuda() {
    let lista = this.leer("planesDeuda");
    if (lista != null && !Array.isArray(lista)) { this.guardarDanado("planesDeuda"); lista = null; }
    else if (lista) lista = this.leerLista("planesDeuda");
    if (lista == null) {
      lista = (this.leerLista("acuerdoRenta")).filter(p => p.fecha && p.monto > 0).map(p => ({
        id: this.nuevoId(), deudaId: "deudaRenta", monto: p.monto, frecuencia: "una", desde: p.fecha, hasta: p.fecha,
        creado: this.ahora(), modificado: this.ahora() }));
      this.guardar("planesDeuda", lista);
      this.borrar("acuerdoRenta");
    }
    return lista;
  },

  leerPlanesDeuda() {
    return this.leerTodosLosPlanesDeuda().filter(p => !p.borrado);
  },

  guardarPlanDeuda(plan) {
    const lista = this.leerTodosLosPlanesDeuda();
    const momento = this.ahora();
    const i = plan.id ? lista.findIndex(p => p.id === plan.id) : -1;
    if (i >= 0) lista[i] = { ...lista[i], ...plan, modificado: momento };
    else lista.push({ ...plan, id: this.nuevoId(), creado: momento, modificado: momento });
    return this.guardar("planesDeuda", lista);
  },

  borrarPlanDeuda(id) {
    return this.guardar("planesDeuda", this.leerTodosLosPlanesDeuda().map(p =>
      p.id === id ? { ...p, borrado: true, modificado: this.ahora() } : p));
  },

  // ---------- Deudas que agrego yo (ej.: un préstamo sin intereses que acepté) ----------
  leerTodasLasDeudasPropias() {
    return this.leerLista("deudasPropias");
  },

  leerDeudasPropias() {
    return this.leerTodasLasDeudasPropias().filter(d => !d.borrado);
  },

  guardarDeudaPropia(deuda) {
    const lista = this.leerTodasLasDeudasPropias();
    const momento = this.ahora();
    const nueva = { ...deuda, id: deuda.id || `propia-${this.nuevoId()}`, propia: true, creado: momento, modificado: momento };
    lista.push(nueva);
    this.guardar("deudasPropias", lista);
    return nueva;
  },

  borrarDeudaPropia(id) {
    return this.guardar("deudasPropias", this.leerTodasLasDeudasPropias().map(d =>
      d.id === id ? { ...d, borrado: true, modificado: this.ahora() } : d));
  },

  // ---------- Acuerdos y conversaciones por deuda (acuerdos.js) ----------
  leerTodosLosAcuerdos() {
    return this.leerLista("acuerdos");
  },

  leerAcuerdos() {
    return this.leerTodosLosAcuerdos().filter(a => !a.borrado);
  },

  // Nuevo (sin id) o cambiado (con id): devuelve el acuerdo guardado, o null si no se pudo guardar
  guardarAcuerdo(acuerdo) {
    const lista = this.leerTodosLosAcuerdos();
    const momento = this.ahora();
    const i = acuerdo.id ? lista.findIndex(a => a.id === acuerdo.id) : -1;
    const nuevo = i >= 0 ? { ...lista[i], ...acuerdo, modificado: momento }
                         : { ...acuerdo, id: acuerdo.id || `ac-${this.nuevoId()}`, creado: momento, modificado: momento };
    if (i >= 0) lista[i] = nuevo; else lista.push(nuevo);
    return this.guardar("acuerdos", lista) ? nuevo : null;
  },

  borrarAcuerdo(id, borrado = true) {
    return this.guardar("acuerdos", this.leerTodosLosAcuerdos().map(a =>
      a.id === id ? { ...a, borrado, modificado: this.ahora() } : a));
  },

  // ---------- Pagos fijos que agrego yo (Más → Pagos fijos: esenciales y suscripciones) ----------
  leerTodosLosPagosPropios() {
    return this.leerLista("pagosPropios");
  },

  leerPagosPropios() {
    return this.leerTodosLosPagosPropios().filter(p => !p.borrado);
  },

  guardarPagoPropio(pago) {
    const lista = this.leerTodosLosPagosPropios();
    const momento = this.ahora();
    const i = pago.id ? lista.findIndex(p => p.id === pago.id) : -1;
    if (i >= 0) lista[i] = { ...lista[i], ...pago, modificado: momento };
    else lista.push({ ...pago, id: `pf-${this.nuevoId()}`, creado: momento, modificado: momento });
    return this.guardar("pagosPropios", lista);
  },

  borrarPagoPropio(id) {
    return this.guardar("pagosPropios", this.leerTodosLosPagosPropios().map(p =>
      p.id === id ? { ...p, borrado: true, modificado: this.ahora() } : p));
  },

  // ---------- Recibos de pagos que varían (luz y los que marques "Varía cada mes") ----------
  // [{ id, pagoId, mes: "AAAA-MM", monto (total del recibo), creado, modificado, borrado? }]
  leerTodosLosRecibos() {
    return this.leerLista("recibos");
  },

  leerRecibos() {
    return this.leerTodosLosRecibos().filter(r => !r.borrado);
  },

  // Un recibo por pago y mes: si ya había uno, se reemplaza
  guardarRecibo(recibo) {
    const lista = this.leerTodosLosRecibos();
    const momento = this.ahora();
    const i = lista.findIndex(r => !r.borrado && r.pagoId === recibo.pagoId && r.mes === recibo.mes);
    if (i >= 0) lista[i] = { ...lista[i], ...recibo, modificado: momento };
    else lista.push({ ...recibo, id: this.nuevoId(), creado: momento, modificado: momento });
    return this.guardar("recibos", lista);
  },

  borrarRecibo(id) {
    return this.guardar("recibos", this.leerTodosLosRecibos().map(r =>
      r.id === id ? { ...r, borrado: true, modificado: this.ahora() } : r));
  },

  // Bloque 19: parámetros del simulador "Si aceptan el acuerdo de renta" (solo simulación)
  leerAcuerdoSimulado() {
    return this.leer("acuerdoSimulado");
  },

  guardarAcuerdoSimulado(p) {
    return this.guardar("acuerdoSimulado", p);
  },

  leerFuturo() {
    return this.leerMapa("futuro");
  },

  guardarFuturo(cambios) {
    if ("comidaExtrema" in cambios) Bote.cambia({ ext: !!cambios.comidaExtrema }); // el bote mide el súper con el presupuesto de ese día
    return this.guardar("futuro", { ...this.leerFuturo(), ...cambios });
  },

  // ---------- Días libres planeados (Bloque 13) ----------
  // Separados de las faltas reales (jornadas de 0 horas). Los borrados se marcan.
  leerTodosLosDiasLibres() {
    return this.leerLista("diasLibres");
  },

  leerDiasLibres() {
    return this.leerTodosLosDiasLibres().filter(d => !d.borrado);
  },

  guardarDiaLibre(dia) {
    const lista = this.leerTodosLosDiasLibres();
    const momento = this.ahora();
    const i = dia.id ? lista.findIndex(d => d.id === dia.id) : -1;
    if (i >= 0) lista[i] = { ...lista[i], ...dia, modificado: momento };
    else lista.push({ ...dia, id: this.nuevoId(), creado: momento, modificado: momento });
    return this.guardar("diasLibres", lista);
  },

  borrarDiaLibre(id) {
    const lista = this.leerTodosLosDiasLibres().map(d =>
      d.id === id ? { ...d, borrado: true, modificado: this.ahora() } : d);
    return this.guardar("diasLibres", lista);
  },

  // ---------- Pagos movidos (Bloque 12): solo fechas, no dinero ----------
  leerPagosMovidos() {
    const todos = this.leerMapa("pagosMovidos", true);
    return Object.fromEntries(Object.entries(todos).filter(([, v]) => !v.borrado));
  },

  guardarPagoMovido(clave, datos) {
    const todos = this.leerMapa("pagosMovidos", true);
    const momento = this.ahora();
    const antes = todos[clave] && !todos[clave].borrado ? todos[clave] : { creado: momento };
    todos[clave] = { ...antes, ...datos, clave, borrado: false, modificado: momento };
    return this.guardar("pagosMovidos", todos);
  },

  quitarPagoMovido(clave) {
    const todos = this.leerMapa("pagosMovidos", true);
    if (!todos[clave]) return true;
    todos[clave] = { clave, borrado: true, modificado: this.ahora() };
    return this.guardar("pagosMovidos", todos);
  },

  // ---------- Dinero que tengo ----------
  leerDineroInicial() {
    return this.leer("dineroInicial");
  },

  guardarDineroInicial(valor) {
    return this.guardar("dineroInicial", valor);
  },

  // ---------- ¿Y si cobro...? (Bloque 11) ----------
  leerEscenarios() {
    return this.leer("escenarios"); // { menos, esperado, mas, porcentajeColchon } (null = valor por defecto)
  },

  guardarEscenarios(valores) {
    return this.guardar("escenarios", valores);
  },

  // ---------- Jornadas (días trabajados; no son dinero) ----------
  // Igual que los movimientos: los borrados se marcan, no se eliminan.
  leerTodasLasJornadas() {
    return this.leerLista("jornadas");
  },

  leerJornadas() {
    return this.leerTodasLasJornadas().filter(j => !j.borrado);
  },

  agregarJornada(jornada) {
    const lista = this.leerTodasLasJornadas();
    const momento = this.ahora();
    const nueva = { id: this.nuevoId(), fecha: jornada.fecha, horas: jornada.horas, creado: momento, modificado: momento };
    lista.push(nueva);
    return this.guardar("jornadas", lista) ? nueva : null;
  },

  actualizarJornada(id, cambios) {
    const lista = this.leerTodasLasJornadas().map(j =>
      j.id === id ? { ...j, ...cambios, modificado: this.ahora() } : j);
    return this.guardar("jornadas", lista);
  },

  borrarJornada(id) {
    return this.actualizarJornada(id, { borrado: true });
  },

  // ---------- Datos dañados (copias que guardó guardarDanado/leer) ----------
  // { clave: "texto original" } de todo lo que está en "midinero:dañado:<clave>"
  leerDanados() {
    const salida = {};
    const p = this.prefijo + "dañado:";
    try {
      for (let n = 0; n < localStorage.length; n++) {
        const k = localStorage.key(n);
        if (k && k.startsWith(p)) salida[k.slice(p.length)] = localStorage.getItem(k);
      }
    } catch (e) { /* sin almacenamiento */ }
    return salida;
  },

  // ---------- Respaldo ----------
  // Todo lo guardado en este dispositivo, listo para descargar.
  exportarTodo() {
    return {
      formato: "mi-dinero-respaldo",
      versionFormato: this.VERSION_FORMATO,
      creado: this.ahora(),
      config: this.leerConfig(),
      datos: this.leerDatos(),
      movimientos: this.leerTodosLosMovimientos(),
      plan: this.leerPlan(),
      revision: this.leerRevision(),
      cuentas: this.leerLista("cuentas"),
      cuentasUltima: this.leer("cuentasUltima"),
      jornadas: this.leerTodasLasJornadas(),
      lineaTiempo: this.leerLineaTiempo(),
      escenarios: this.leerEscenarios(),
      dineroInicial: this.leerDineroInicial(),
      pagosMovidos: this.leerPagosMovidos(),
      diasLibres: this.leerTodosLosDiasLibres(),
      futuro: this.leerFuturo(),
      planeados: this.leerTodosLosPlaneados(),
      cambiosDatos: this.leerCambiosDatos(),
      simulaciones: this.leerLista("simulaciones"),
      acuerdoSimulado: this.leer("acuerdoSimulado"),
      planesDeuda: this.leerTodosLosPlanesDeuda(),
      deudasPropias: this.leerTodasLasDeudasPropias(),
      pagosPropios: this.leerTodosLosPagosPropios(),
      recibos: this.leerTodosLosRecibos(),
      notasConsejero: this.leerLista("notasConsejero"),
      mensajesRoberto: this.leerLista("mensajesRoberto"),
      acuerdos: this.leerTodosLosAcuerdos(),
      rentaCargosDesde: this.leer("rentaCargosDesde"),
      prioridad: this.leer("prioridad"),
      estratega: this.leer("estratega"),
      avisosTel: this.leer("avisosTel"),
      consejeroDijo: this.leerLista("consejeroDijo"),
      acuerdoRenta: this.leerLista("acuerdoRenta"),
      progreso: this.leer("progreso"),
      // Lo que solo vive en este aparato pero no debe perderse al restaurar
      liberado: this.leerMapa("liberado"),
      cierres: this.leerMapa("cierres"),
      avisosVistos: this.leerMapa("avisosVistos"),
      // Copias de lo que la app no pudo leer (tipo incorrecto o texto roto): se guardan para que no se pierdan
      dañados: this.leerDanados()
    };
  },

  // Reemplaza TODO lo guardado por el contenido de un respaldo ya validado.
  // Si algo no se alcanza a guardar (almacenamiento lleno), vuelve a dejar todo como estaba y devuelve false.
  // Con la sincronización puesta, la importación cuenta como un cambio NUEVO de este aparato (el aviso dice que reemplaza todo):
  // los registros del respaldo llevan la hora de ahora y los que ya había y no vienen en el respaldo quedan marcados como
  // borrados ("borrado": true, igual que cuando se borra uno), para que lo que sigue en GitHub no los vuelva a traer.
  reemplazarTodo(respaldo) {
    const config = this.leerConfig();
    const crudo = {};
    try { for (let n = 0; n < localStorage.length; n++) { const k = localStorage.key(n); if (k.startsWith(this.prefijo)) crudo[k] = localStorage.getItem(k); } } catch (e) { /* sin almacenamiento */ }
    const antes = this.aplicandoSync;
    this.aplicandoSync = true;
    let ok = true;
    const guardar = (k, v) => { if (!this.guardar(k, v)) ok = false; };
    const ahora = this.ahora();
    const conSync = typeof Sync !== "undefined";
    // Lista del respaldo + tombstones de lo que había y no viene (solo las listas que se sincronizan)
    const lista = k => {
      const nueva = respaldo[k] || [];
      if (!conSync || !Sync.LISTAS.includes(k)) return nueva;
      const traidos = new Set(nueva.map(x => x && x.id));
      const sellados = nueva.map(x => x && typeof x === "object" ? { ...x, modificado: ahora } : x);
      const borrados = this.leerLista(k).filter(x => x.id !== undefined && !traidos.has(x.id))
        .map(x => ({ ...x, borrado: true, modificado: ahora }));
      return [...sellados, ...borrados];
    };
    const mapa = (k, nuevo) => {
      if (!conSync || !Sync.MAPAS.includes(k)) return nuevo;
      const sellado = Object.fromEntries(Object.entries(nuevo).map(([c, x]) => [c, x && typeof x === "object" ? { ...x, modificado: ahora } : x]));
      Object.entries(this.leerMapa(k, true)).forEach(([c, x]) => { if (!(c in sellado)) sellado[c] = { clave: c, borrado: true, modificado: ahora }; });
      return sellado;
    };
    try {
    guardar("movimientos", lista("movimientos"));
    guardar("plan", respaldo.plan || {});
    guardar("cuentas", lista("cuentas")); // un respaldo de antes de la v140 no las trae: queda todo junto, como estaba ese día
    if (respaldo.cuentasUltima) guardar("cuentasUltima", respaldo.cuentasUltima); else this.borrar("cuentasUltima");
    guardar("jornadas", lista("jornadas"));
    if (respaldo.lineaTiempo) guardar("lineaTiempo", respaldo.lineaTiempo);
    else this.borrar("lineaTiempo");
    if (respaldo.escenarios) guardar("escenarios", respaldo.escenarios);
    else this.borrar("escenarios");
    if (respaldo.dineroInicial) guardar("dineroInicial", respaldo.dineroInicial);
    else this.borrar("dineroInicial");
    guardar("pagosMovidos", mapa("pagosMovidos", respaldo.pagosMovidos || {}));
    guardar("diasLibres", lista("diasLibres"));
    guardar("futuro", respaldo.futuro || {});
    guardar("planeados", lista("planeados"));
    guardar("cambiosDatos", lista("cambiosDatos"));
    guardar("simulaciones", lista("simulaciones"));
    guardar("deudasPropias", lista("deudasPropias"));
    guardar("pagosPropios", lista("pagosPropios"));
    guardar("recibos", lista("recibos"));
    guardar("notasConsejero", lista("notasConsejero"));
    guardar("mensajesRoberto", lista("mensajesRoberto"));
    guardar("acuerdos", lista("acuerdos"));
    // Respaldo viejo con acuerdo de renta: se pasa a "Planear pagos" al leerlo
    if (respaldo.planesDeuda) guardar("planesDeuda", lista("planesDeuda"));
    else { this.borrar("planesDeuda"); if (respaldo.acuerdoRenta && respaldo.acuerdoRenta.length) guardar("acuerdoRenta", respaldo.acuerdoRenta); }
    if (respaldo.acuerdoSimulado) guardar("acuerdoSimulado", respaldo.acuerdoSimulado);
    else this.borrar("acuerdoSimulado");
    if (respaldo.prioridad) guardar("prioridad", respaldo.prioridad);
    else this.borrar("prioridad");
    if (respaldo.avisosTel) guardar("avisosTel", respaldo.avisosTel);
    if (respaldo.consejeroDijo) guardar("consejeroDijo", lista("consejeroDijo"));
    if (respaldo.estratega) guardar("estratega", respaldo.estratega); // un respaldo viejo no lo trae: se queda lo que hay
    if (respaldo.rentaCargosDesde) guardar("rentaCargosDesde", respaldo.rentaCargosDesde);
    else this.borrar("rentaCargosDesde");
    guardar("acuerdoRenta", respaldo.acuerdoRenta || []);
    // XP: el respaldo se une con lo que ya hay (el XP nunca baja); un respaldo sin XP no lo toca
    if (respaldo.progreso) guardar("progreso", this.unirProgreso(this.leer("progreso"), respaldo.progreso));
    // Solo de este aparato: un respaldo viejo (sin estas claves) no toca lo que ya hay
    ["liberado", "cierres", "avisosVistos"].forEach(k => { if (respaldo[k]) guardar(k, respaldo[k]); });
    // Copias de datos dañados: se guardan tal cual, sin pisar una copia que ya hubiera aquí
    if (respaldo.dañados) Object.entries(respaldo.dañados).forEach(([k, t]) => {
      try { if (typeof t === "string" && !localStorage.getItem(this.prefijo + "dañado:" + k)) localStorage.setItem(this.prefijo + "dañado:" + k, t); } catch (e) { ok = false; }
    });
    if (respaldo.revision) guardar("revision", respaldo.revision);
    else this.borrar("revision");
    if (respaldo.datos) {
      guardar("datos", respaldo.datos);
    } else {
      this.borrar("datos");
    }
    this.guardarConfig({
      usarEjemplo: !respaldo.datos,
      primerUso: (respaldo.config && respaldo.config.primerUso) || config.primerUso || this.ahora(),
      ultimoRespaldo: config.ultimoRespaldo
    });
    guardar("formato", respaldo.versionFormato || 1);
    // Cada valor sincronizado queda con la hora de ahora y anotado como "reemplazado": al sincronizar gana completo,
    // sin mezclarse campo por campo con lo que hubiera en GitHub
    const meta = this.leerMetaSync();
    const reemplazo = {};
    (conSync ? Sync.VALORES : []).forEach(k => { if (this.leer(k) !== null) { meta[k] = ahora; reemplazo[k] = ahora; } });
    guardar("metaSync", meta);
    guardar("reemplazoSync", reemplazo);
    } finally { this.aplicandoSync = antes; }
    if (!ok) {
      try {
        Object.keys(localStorage).filter(k => k.startsWith(this.prefijo) && !(k in crudo)).forEach(k => localStorage.removeItem(k));
        Object.entries(crudo).forEach(([k, v]) => localStorage.setItem(k, v));
      } catch (e) { /* si ni esto se puede, el almacenamiento está bloqueado */ }
      return false;
    }
    this.migrar();
    if (conSync) Sync.programar();
    return true;
  },

  marcarRespaldoDescargado() {
    const ok = this.guardarConfig({ ultimoRespaldo: this.ahora() });
    try { if (typeof Xp !== "undefined") Xp.hizoRespaldo(); } catch (e) { /* el XP nunca debe romper el respaldo */ }
    return ok;
  },

  // Une dos copias del progreso (XP): lo ganado en cualquiera se queda
  unirProgreso(a, b) {
    if (!a) return b;
    if (!b) return a;
    return {
      ...a,
      desde: [a.desde, b.desde].filter(Boolean).sort()[0] || a.desde,
      ganados: { ...(b.ganados || {}), ...(a.ganados || {}) },
      avisos: { ...(b.avisos || {}), ...(a.avisos || {}) },
      respaldos: { ...(b.respaldos || {}), ...(a.respaldos || {}) },
      nivelVisto: Math.max(a.nivelVisto || 1, b.nivelVisto || 1),
      logros: { ...(b.logros || {}), ...(a.logros || {}) },
      flags: { ...(b.flags || {}), ...(a.flags || {}) },
      colchonAportes: Math.max(a.colchonAportes || 0, b.colchonAportes || 0),
      ultimaVisita: [a.ultimaVisita, b.ultimaVisita].filter(Boolean).sort().pop() || null
    };
  },

  // ---------- Resto de una idea anterior (sin uso) ----------
  /*
   * Esta función no hace nada y nadie la llama. La sincronización real (con un repositorio privado
   * de GitHub, solo si el usuario la activa) está en sincronizar.js (objeto Sync).
   * Sin esa activación, la app no envía datos a ningún servidor.
   */
  sincronizar() {
    return Promise.resolve({ activo: false });
  }
};

// v134 · Lo pidió el dueño el 28 dic 2026: lo anotado como Comida pasa a Súper (sus compras de la semana) y lo que estaba en Súper pasa a Otros.
// Solo toca lo que nadie ha tocado desde el corte y deja la categoría de antes en "categoriaAntes": así nunca se cambia dos veces,
// aunque llegue ya cambiado de otro aparato, y lo que corrijas a mano después se respeta. En "Solo ver" no escribe nada.
Almacen.SIGUE_EN_COMIDA = ["mxn52huec6wav6"]; // este sí fue comer fuera (lo dijo el dueño): no se cambia
Almacen.CORTE_SUPER = "2026-12-28T23:17:00.000Z";
Almacen.pasarASuper = function () {
  if ((this.leerSync() || {}).modo === "ver") return 0;
  const A = { Comida: "Súper", "Súper": "Otros" }, lista = this.leerTodosLosMovimientos(), momento = this.ahora(); let n = 0;
  const nueva = lista.map(m => {
    if (m.tipo !== "gasto" || !A[m.categoria] || m.categoriaAntes || this.SIGUE_EN_COMIDA.includes(m.id) || !m.creado || m.creado >= this.CORTE_SUPER || (m.modificado || "") >= this.CORTE_SUPER) return m;
    n++;
    return { ...m, categoria: A[m.categoria], categoriaAntes: m.categoria, modificado: momento };
  });
  if (n) this.guardar("movimientos", nueva);
  return n;
};

Almacen.alActualizar(VERSION_APP.numero); // la copia va antes de cambiar nada
Almacen.migrar();
Almacen.pasarASuper();
