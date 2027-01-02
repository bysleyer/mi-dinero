/*
 * PROYECCIÓN (Bloque 13): EL ÚNICO CÁLCULO del saldo día por día y de los cheques esperados.
 * Lo usan "¿Me alcanza?", "¿Y si cobro...?", "Mover este pago", el Plan de la semana,
 * la tarjeta "Próximo cheque" y el calendario.
 *
 *   dinero que tengo hoy (el número de arriba)
 *   + cheques esperados: cada semana (lunes a domingo) se cobra el viernes siguiente.
 *       Horas = jornadas registradas; los días sin registrar: días de trabajo que no son libres × horas por día.
 *       Neto con el cálculo del Bloque 7. Si ya registré el cheque real de esa semana, cuenta el real.
 *   − todos los vencimientos y gastos semanales (comida; transporte solo los días que se trabaja),
 *   − la renta: el saldo del portal (deudaRenta) con fecha límite el próximo día 15 (o las fechas del
 *     acuerdo de pago), y cada renta nueva del día 1 con fecha límite el 15 de ese mes,
 * en el orden del Bloque 11 dentro de cada día: cheque, renta, préstamo, transporte, comida, facturas.
 */
const Proyeccion = {
  // ---------- Días libres planeados ----------
  _cache: null, // mientras se calcula, días libres y jornadas se leen una sola vez

  // ---------- Bloque 16: colchón y comida en modo extremo ----------
  // El colchón es parte de "Dinero que tengo": la cuenta lo incluye, salvo que se pida protegerlo.
  protegerColchon() {
    const f = Almacen.leerFuturo();
    return f.protegerColchon != null ? !!f.protegerColchon : Datos.actual.proteger_colchon === true;
  },

  colchon() {
    return Math.max(0, Almacen.leerPlan().sobres.colchon || 0);
  },

  comidaExtrema() {
    return Almacen.leerFuturo().comidaExtrema === true;
  },

  comidaMinima() {
    const r = (Datos.actual.reglasDePrioridad || {}).nivel1 || {};
    return r.comidaMinima ?? null;
  },

  libres() {
    return this._cache ? this._cache.libres : Almacen.leerDiasLibres();
  },

  esLibre(fecha) {
    return this.libres().some(d => fecha >= d.desde && fecha <= (d.hasta || d.desde));
  },

  diasLibresEntre(desde, hasta) {
    let n = 0;
    for (let f = desde; f <= hasta; f = Jornadas.sumarDias(f, 1)) if (this.esLibre(f)) n++;
    return n;
  },

  esDiaDeTrabajo(fecha) {
    const dias = Jornadas.config().diasDeTrabajo || [];
    return dias.includes(Jornadas.DIAS[Jornadas.aFecha(fecha).getDay()]);
  },

  // ---------- Horas de una semana (lunes a domingo) ----------
  horasSemana(lunes) {
    const c = Jornadas.config();
    const jornadas = {};
    (this._cache ? this._cache.jornadas : Almacen.leerJornadas()).forEach(j => { jornadas[j.fecha] = j; });
    const r = { horas: 0, horasRegistradas: 0, diasRegistrados: 0, diasTrabajados: 0,
                diasFaltan: 0, diasLibres: 0, diasConTrabajo: 0 };
    for (let i = 0; i < 7; i++) {
      const f = Jornadas.sumarDias(lunes, i);
      const j = jornadas[f];
      let h = 0;
      if (j) {                                   // registrado (también "No trabajé" = 0)
        h = j.horas;
        r.horasRegistradas += j.horas;
        r.diasRegistrados++;
        if (j.horas > 0) r.diasTrabajados++;
      } else if (this.esLibre(f)) {              // día libre planeado: 0 horas
        if (this.esDiaDeTrabajo(f)) r.diasLibres++;
      } else if (this.esDiaDeTrabajo(f)) {       // día de trabajo sin registrar
        h = c.horasPorDia;
        r.diasFaltan++;
      }
      r.horas += h;
      if (h > 0) r.diasConTrabajo++;
    }
    return r;
  },

  // Gastos de Súper (v134) ya registrados que cuentan en "Dinero que tengo hoy" (los mismos que usa Dinero.actual)
  gastosDeComida() {
    return Almacen.leerMovimientos().filter(m => m.tipo === "gasto" && esComida(m.categoria) && !m.bote && Dinero.cuenta(m));
  },

  // ---------- Transporte: días que se reservan ----------
  // Los días de transporte de una semana vienen de "Días de trabajo (transporte)" en Datos fijos (diasPorSemana):
  // cuenta de lunes en adelante, quita días libres y feriados, quita un día registrado como "No trabajé",
  // y suma un día fuera de ese rango que sí trabajaste (jornada registrada). Sin ese número, usa los días de trabajo de siempre.
  diaConTransporte(fecha, i, n, jornadas) {
    const j = jornadas[fecha];
    if (j) return j.horas > 0;
    if (n == null) return this.esDiaDeTrabajo(fecha) && !this.esLibre(fecha);
    return i < n && !this.esLibre(fecha);
  },

  diasTransporte(lunes, n, desde = null) {
    const jornadas = {};
    (this._cache ? this._cache.jornadas : Almacen.leerJornadas()).forEach(j => { jornadas[j.fecha] = j; });
    let dias = 0;
    for (let i = 0; i < 7; i++) {
      const f = Jornadas.sumarDias(lunes, i);
      if (desde && f < desde) continue;
      if (this.diaConTransporte(f, i, n, jornadas)) dias++;
    }
    return dias;
  },

  // Lo que todavía hay que reservar de transporte en ESTA semana: lo que falta de hoy + los días que quedan hasta el domingo.
  // "Eso fue todo el transporte de hoy" (plan.transporteCerradoEl) deja de reservar lo que falta de hoy.
  transporteDeEstaSemana() {
    const hoyClave = hoy();
    const t = Datos.conFecha(hoyClave, () => Vencimientos.gasto("transporte"));
    if (!t || !(t.porDia > 0)) return null;
    const lunes = Plan.claveSemana();
    const n = t.diasPorSemana;
    const jornadas = {};
    (this._cache ? this._cache.jornadas : Almacen.leerJornadas()).forEach(j => { jornadas[j.fecha] = j; });
    const i = Jornadas.diasEntre(lunes, hoyClave);
    const hoyCuenta = this.diaConTransporte(hoyClave, i, n, jornadas);
    const cerrado = Almacen.leerPlan().transporteCerradoEl === hoyClave;
    const gastadoHoy = redondear(Almacen.leerMovimientos()
      .filter(m => m.tipo === "gasto" && m.categoria === "Transporte" && m.fecha === hoyClave && !m.paseo && !m.bote && Dinero.cuenta(m))
      .reduce((x, m) => x + m.monto, 0));
    const restoHoy = hoyCuenta && !cerrado ? redondear(Math.max(0, t.porDia - gastadoHoy)) : 0;
    const diasFuturos = this.diasTransporte(lunes, n, Jornadas.sumarDias(hoyClave, 1));
    return { porDia: t.porDia, hoyCuenta, cerrado, gastadoHoy, restoHoy, diasFuturos,
             total: redondear(restoHoy + diasFuturos * t.porDia) };
  },

  // El presupuesto de bebidas (bote.js): lo que falta de esta semana, o la semana entera que paga un cheque
  bebidasLinea(lineas, fecha, sigue) {
    const b = Bote.bebidas(), m = b && (sigue ? b.monto : b.falta);
    if (m > 0.005) lineas.push({ ...(sigue ? { delCheque: true } : {}), fecha, orden: (Prioridad.orden("comida") ?? 4) + 0.002, tipo: "semanal", id: "bebidas", nombre: sigue ? "Bebidas (semana que sigue)" : "Bebidas que faltan de esta semana", monto: -m });
  },

  // Lo que ya gastaste en Súper del día de cobro al domingo siguiente (viernes a domingo): esa compra es la comida de la semana que sigue
  comidaYaGastada(gastos, cobro) {
    const hasta = Jornadas.sumarDias(cobro, 2);
    return redondear(gastos.filter(m => m.fecha >= cobro && m.fecha <= hasta).reduce((s, m) => s + m.monto, 0));
  },

  // Cheque esperado de un día de cobro: paga la semana (lunes a domingo) anterior
  chequeEsperado(cobro) {
    // Bloque 17: pago por hora, días de trabajo, etc. como valen en la semana trabajada
    const lunesTrabajo = Jornadas.sumarDias(Plan.claveSemana(Jornadas.aFecha(cobro)), -7);
    return Datos.conFecha(lunesTrabajo, () => {
      const s = this.horasSemana(lunesTrabajo);
      return { monto: redondear(Jornadas.netoDeHoras(s.horas)), horas: s.horas, libres: s.diasLibres, semana: lunesTrabajo };
    });
  },

  // ---------- Saldo día por día ----------
  // opciones: { excluir: claveMov de un pago que no se cuenta,
  //             chequeEscenario: monto para el próximo cheque sin registrar (¿Y si cobro...?),
  //             inicial: dinero de hoy escrito a mano (¿Me alcanza?); si no, el número de arriba,
  //             horizonte: días a calcular (por defecto el de mis datos, 30) }
  calcular(opciones = {}) {
    const propio = !this._cache;
    if (propio) this._cache = { libres: Almacen.leerDiasLibres(), jornadas: Almacen.leerJornadas() };
    try {
      return this._calcular(opciones);
    } finally {
      if (propio) this._cache = null;
    }
  },

  _calcular(opciones) {
    const { excluir = null, chequeEscenario = null, inicial: inicialManual = null, horizonte = null, excluirPlaneado = null } = opciones;
    const proteger = opciones.proteger ?? this.protegerColchon();
    const extrema = (opciones.comidaExtrema ?? this.comidaExtrema()) && this.comidaMinima() != null;
    const cfg = Mover.config();
    const hoyClave = hoy();
    const fin = Jornadas.sumarDias(hoyClave, (horizonte || cfg.horizonte) - 1);
    const lineas = [];
    const cheques = [];
    const gastosComida = this.gastosDeComida();

    const diaCheque = Math.max(0, Jornadas.DIAS.indexOf(cfg.chequeDia));
    const inicioBusqueda = Jornadas.sumarDias(hoyClave, -cfg.chequeRetraso);
    let cobro = Jornadas.sumarDias(inicioBusqueda, (diaCheque - Jornadas.aFecha(inicioBusqueda).getDay() + 7) % 7);
    const ingresos = Almacen.leerMovimientos().filter(esCheque); // "Otro ingreso" no reemplaza al cheque
    let escenarioUsado = false;
    // Sábado y domingo después del cobro: el cheque de esta semana ya pasó (no sale en la cuenta), pero lo que apartó
    // —el transporte de la semana que sigue y la comida que todavía no compras— sigue haciendo falta. Antes se
    // olvidaba hasta el lunes y "Libre" subía el fin de semana con dinero que ya tenía dueño.
    {
      const cobroPrev = Jornadas.sumarDias(Jornadas.sumarDias(inicioBusqueda, (diaCheque - Jornadas.aFecha(inicioBusqueda).getDay() + 7) % 7), -7);
      const dispPrev = Jornadas.sumarDias(cobroPrev, cfg.chequeRetraso);
      const lunesSig = Jornadas.sumarDias(Plan.claveSemana(Jornadas.aFecha(cobroPrev)), 7);
      if (dispPrev < hoyClave && hoyClave < lunesSig) {
        // El cheque del viernes que todavía no registras (lo cobraste tarde o no lo has anotado): se sigue contando,
        // como el viernes en la noche. Antes desaparecía el sábado y la cuenta decía que faltaba dinero.
        if (!ingresos.some(m => Jornadas.cobroDeCheque(m.fecha) === cobroPrev)) {
          const esp = this.chequeEsperado(cobroPrev);
          let monto = esp.monto, origen = "esperado";
          if (chequeEscenario != null && !escenarioUsado) { monto = chequeEscenario; origen = "escenario"; escenarioUsado = true; }
          cheques.push({ fecha: hoyClave, monto, origen, horas: esp.horas, libres: esp.libres, sinRegistrar: cobroPrev });
          lineas.push({ fecha: hoyClave, orden: 0, tipo: "cheque", id: "cheque", monto, origen, sinRegistrar: cobroPrev,
            nombre: origen === "escenario" ? "Cheque (este escenario)" : `Cheque del ${Jornadas.aFecha(cobroPrev).toLocaleDateString("es", { weekday: "long", day: "numeric" })} (todavía no lo anotas)` });
        }
        cheques.filter(c => c.sinRegistrar).forEach(c => lineas.push(...Comisiones.delCheque(c.fecha, c.monto)));
        const { comida, transporte, minima } = Datos.conFecha(dispPrev, () => ({
          comida: Vencimientos.gasto("comida"), transporte: Vencimientos.gasto("transporte"), minima: this.comidaMinima() }));
        const diasT = transporte ? this.diasTransporte(lunesSig, transporte.diasPorSemana) : 0;
        if (transporte && diasT > 0) lineas.push({ delCheque: true, fecha: hoyClave, orden: Prioridad.orden("transporte") ?? 3, tipo: "semanal", id: "transporte",
          nombre: `Transporte (semana que sigue: ${dinero(transporte.porDia)} × ${diasT} ${diasT === 1 ? "día" : "días"})`,
          monto: -redondear(transporte.porDia * diasT) });
        this.bebidasLinea(lineas, hoyClave, true);
        if (comida && !Bote.cerroSuper(dispPrev)) { // al terminar el sábado, lo que sobró del súper ya está en el bote (bote.js)
          const base = extrema && minima != null ? minima : comida.monto;
          const ya = this.comidaYaGastada(gastosComida, dispPrev);
          const falta = redondear(Math.max(0, base - ya));
          if (falta > 0.005) lineas.push({ delCheque: true, fecha: hoyClave, orden: Prioridad.orden("comida") ?? 4, tipo: "semanal", id: "comida",
            nombre: (extrema && minima != null ? "Súper (modo extremo" : "Súper (semana que sigue") + (ya > 0.005 ? `, ya gastaste ${dinero(ya)})` : ")"),
            monto: -falta });
        }
      }
    }

    for (; Jornadas.sumarDias(cobro, cfg.chequeRetraso) <= fin; cobro = Jornadas.sumarDias(cobro, 7)) {
      const disponible = Jornadas.sumarDias(cobro, cfg.chequeRetraso);
      const lunes = Plan.claveSemana(Jornadas.aFecha(cobro));
      const domingo = Jornadas.sumarDias(lunes, 6);
      const real = ingresos.filter(m => Jornadas.cobroDeCheque(m.fecha) === cobro);
      const esperado = this.chequeEsperado(cobro);
      if (real.length) {
        cheques.push({ fecha: disponible, monto: real.reduce((s, m) => s + m.monto, 0), origen: "real" });
      } else {
        let monto = esperado.monto, origen = "esperado";
        if (chequeEscenario != null && !escenarioUsado) { monto = chequeEscenario; origen = "escenario"; escenarioUsado = true; }
        cheques.push({ fecha: disponible, monto, origen, horas: esperado.horas, libres: esperado.libres });
        lineas.push({ fecha: disponible, orden: 0, tipo: "cheque", id: "cheque", monto, origen,
          nombre: origen === "escenario" ? "Cheque (este escenario)"
            : `Cheque (${redondear(esperado.horas)} h${esperado.libres ? `, ${esperado.libres} ${esperado.libres === 1 ? "día libre" : "días libres"}` : ""})` });
        lineas.push(...Comisiones.delCheque(disponible, monto));
      }
      // Cada cheque aparta (1) el TRANSPORTE de la semana que sigue (los días de trabajo de lunes a domingo de la semana
      // siguiente al cobro) y (2) la COMIDA de esa semana, que se compra el mismo día de cobro: si ya la gastaste
      // (viernes a domingo), eso se descuenta para no restarla dos veces.
      const lunesSig = Jornadas.sumarDias(lunes, 7);
      const { comida, transporte, minima } = Datos.conFecha(disponible, () => ({
        comida: Vencimientos.gasto("comida"), transporte: Vencimientos.gasto("transporte"), minima: this.comidaMinima() }));
      const diasTransporte = transporte ? this.diasTransporte(lunesSig, transporte.diasPorSemana) : 0;
      if (transporte && diasTransporte > 0) lineas.push({ delCheque: true, fecha: disponible, orden: Prioridad.orden("transporte") ?? 3, tipo: "semanal", id: "transporte",
        nombre: `Transporte (semana que sigue: ${dinero(transporte.porDia)} × ${diasTransporte} ${diasTransporte === 1 ? "día" : "días"})`,
        monto: -redondear(transporte.porDia * diasTransporte) });
      this.bebidasLinea(lineas, disponible, true);
      if (comida) {
        const base = extrema && minima != null ? minima : comida.monto;
        const ya = this.comidaYaGastada(gastosComida, disponible);
        const falta = redondear(Math.max(0, base - ya));
        if (falta > 0.005) lineas.push({ delCheque: true, fecha: disponible, orden: Prioridad.orden("comida") ?? 4, tipo: "semanal", id: "comida",
          nombre: (extrema && minima != null ? "Súper (modo extremo" : "Súper (semana que sigue") + (ya > 0.005 ? `, ya gastaste ${dinero(ya)})` : ")"),
          monto: -falta });
      }
    }

    // Transporte que todavía falta de ESTA semana (lo que falta de hoy y los días que quedan).
    // (El dinero que se apartó el viernes pasado sigue en "Dinero que tengo hoy" hasta que lo gastas: se aparta aquí para que no cuente como libre.)
    {
      const t = this.transporteDeEstaSemana();
      if (t && t.total > 0.005) {
        const partes = [];
        if (t.diasFuturos > 0) partes.push(`${t.diasFuturos} ${t.diasFuturos === 1 ? "día" : "días"} × ${dinero(t.porDia)}`);
        if (t.restoHoy > 0.005) partes.push(`hoy faltan ${dinero(t.restoHoy)} de ${dinero(t.porDia)}`);
        lineas.push({ fecha: hoyClave, orden: Prioridad.orden("transporte") ?? 3, tipo: "semanal", id: "transporte",
          nombre: `Transporte que falta de esta semana (${partes.join(" + ")})`, monto: -t.total });
      }
    }

    this.bebidasLinea(lineas, hoyClave, false);
    // v161 · La compra del súper que no se anotó sigue haciendo falta hasta el próximo cobro. Antes se olvidaba el lunes y Puedes gastar subía de golpe.
    const sinComprar = Bote.superSinComprar(extrema);
    if (sinComprar > 0.005) lineas.push({ fecha: hoyClave, orden: Prioridad.orden("comida") ?? 4, tipo: "semanal", id: "comida", nombre: "Súper de esta semana (sin comprar)", monto: -sinComprar });
    // El bote: lo que guarda no es dinero disponible. Lo que ya está en una cuenta de ahorro no está en Tengo y no se resta
    const enBote = Bote.estado().aparte;
    if (enBote > 0.005) lineas.push({ fecha: hoyClave, orden: 0.1, tipo: "apartado", id: "bote", nombre: "Tu bote", monto: -enBote });

    // Vencimientos sin pagar (con las fechas movidas)
    // Lo que venció (hasta 35 días, desde que usas la app) y sigue sin pagarse NO desaparece: se cuenta como pago de hoy,
    // marcado "vencido" (antes se olvidaba al día siguiente y la cuenta quedaba con ese dinero de más).
    const atras = Vencimientos.desdeVencidos(hoyClave);
    Vencimientos.entre(atras, fin).forEach(item => {
      const vencido = item.fecha < hoyClave;
      if (vencido && (item.pasado || item.inmediato)) return; // lo atrasado sin fecha no se arrastra. Un gasto planeado que no hiciste sí, hasta que digas qué pasó (v156)
      if (item.alerta || [].concat(excluir || []).includes(item.claveMov)) return; // excluir: una clave o varias
      if (item.id === "renta") return; // la renta se cuenta aparte (rentaLineas)
      if (item.inmediato && !item.movido) return; // deuda atrasada sin fecha (internet atrasado): no se asume que la pagas
      if (excluirPlaneado && [].concat(excluirPlaneado).includes(item.planeadoId)) return;
      const pendientes = item.partes.filter(p => !p.pagado);
      const pendiente = pendientes.reduce((s, p) => s + p.monto, 0);
      if (pendiente <= 0) return;
      // Orden dentro del día: el de Más → Pagos fijos → Orden (renta, nivel 1, nivel 2, suscripciones)
      const orden = (!item.planeado && Prioridad.orden(Prioridad.idDe(item))) || (item.planeado ? 15 : 10);
      lineas.push({ fecha: vencido ? hoyClave : item.fecha, orden, tipo: "pago", id: item.id, letra: item.letra,
        vencidoDesde: vencido ? item.fecha : null,
        nombre: item.planeado ? `${item.nombre} (planeado)` : vencido ? `${item.nombre} (vencido)` : item.nombre,
        detalle: pendientes.length > 1 ? pendientes.map(p => dinero(p.monto)).join(" + ") : "",
        monto: -pendiente, movido: item.movido || null, claveMov: item.claveMov, inmediato: !!item.inmediato, deudaId: item.deudaId || null, ...(item.id === "tarjeta" ? { viejo: item.viejo, compras: item.compras } : {}),
        planeado: !!item.planeado });
      const com = pendientes.map(p => Comisiones.deItem(item, p)).find(Boolean);
      if (com) lineas.push(...Comisiones.delPago(com, lineas[lineas.length - 1]));
    });
    if (!opciones.sinRenta) this.rentaLineas(hoyClave, fin, { excluir }).forEach(l => lineas.push(l, ...Comisiones.delPago("renta", l)));
    // Bloque 18: líneas que solo se simulan (ej.: un préstamo); no se guardan en ningún lado
    (opciones.extras || []).forEach(x => {
      if (x.fecha >= hoyClave && x.fecha <= fin) lineas.push({ fecha: x.fecha, orden: x.monto >= 0 ? 0.5 : 16, tipo: "simulado",
        id: "simulado", nombre: x.nombre, monto: x.monto });
    });
    // Metas (metas.js): lo ya aportado queda apartado, como un sobre: se resta desde hoy (no es dinero libre)
    if (typeof Metas !== "undefined") Metas.apartados(excluirPlaneado).forEach(a => lineas.push({ fecha: hoyClave, orden: 0.1, tipo: "apartado",
      id: "meta", planeado: true, planeadoId: a.id, nombre: `Apartado para ${a.nombre} (meta)`, monto: -a.monto }));
    // Aportes programados (aportes.js): se restan en su día solo si caben; uno que no cabe nunca deja corto un pago.
    // sinAportes: true = ninguno; o la lista de los tipos que esa cuenta ya reparte por su lado (para no contarlos dos veces).
    // A largo plazo (planDeudas), lo que va a Emergencias ya lo reparte "Mi aporte".
    let noCaben = [];
    const sinAp = opciones.sinAportes ?? ((horizonte || 0) >= 730 ? ["colchon"] : []);
    if (sinAp !== true && typeof Aportes !== "undefined" && Aportes.hay()) {
      const ap = Aportes.proyecta({ chequeEscenario, inicial: inicialManual, proteger, comidaExtrema: opciones.comidaExtrema }, horizonte || cfg.horizonte);
      const va = x => x.fecha <= fin && !sinAp.includes(x.tipoDestino) && !(x.tipoDestino === "meta" && [].concat(excluirPlaneado || []).includes(x.destino));
      ap.van.filter(va).forEach(x => lineas.push({ fecha: x.fecha, orden: 17, tipo: "aporte", id: "aporte", aporteId: x.id, nombre: x.nombre, monto: -x.monto }));
      noCaben = ap.no.filter(va);
    }
    lineas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.orden - b.orden);

    // Colchón protegido: esa parte del dinero no se cuenta como disponible
    const colchon = this.colchon();
    const inicial = (inicialManual != null ? inicialManual : Dinero.actual()) - (proteger ? colchon : 0);
    let saldo = inicial;
    let chequesHasta = 0;
    const porDia = {};
    for (let f = hoyClave; f <= fin; f = Jornadas.sumarDias(f, 1)) {
      const delDia = lineas.filter(l => l.fecha === f);
      delDia.forEach(l => {
        saldo = redondear(saldo + l.monto);
        l.saldo = saldo;
        if (l.tipo === "cheque") chequesHasta += l.monto;
      });
      // saldoSinCheques: lo que quedaría sin ningún cheque (para saber si un pago depende de un cheque)
      porDia[f] = { saldoFin: saldo, saldoSinCheques: redondear(saldo - chequesHasta), lineas: delDia };
    }
    return {
      desde: hoyClave, hasta: fin, porDia, inicial, lineas, noCaben, colchon, protegido: proteger, comidaExtrema: extrema, opciones,
      cheques: lineas.filter(l => l.tipo === "cheque").map(l => l.fecha),
      chequesInfo: cheques
    };
  },

  // ---------- Renta ----------
  // La renta se paga por ADELANTADO: la de diciembre es la de vivir en diciembre, vence el día 1
  // (después del 1 cobran late fee) y la meta es pagarla el último viernes antes del día 1.
  // En la cuenta va la renta del mes en su META (el último viernes). v155: si el día 1 no está pagada, sigue en la cuenta
  // como pago de hoy hasta que se pague, igual que las demás facturas (antes salía de la cuenta y parecía dinero libre).
  // Lo que ya se debía (el atraso) va APARTE: se paga con lo que sobra (renta atrasada → internet → colchón → amigo),
  // salvo que haya un acuerdo de pago con fechas (Datos fijos): esos pagos sí van en la cuenta.

  // Meta de la renta que vence en "fecha" (día 1): el último día de cobro (viernes) antes de esa fecha
  metaRenta(fecha) {
    const dias = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
    let cobro = dias.indexOf((Jornadas.config() || {}).diaDeCobro);
    if (cobro < 0) cobro = 5;
    let d = Jornadas.aFecha(fecha);
    d.setDate(d.getDate() - 1);
    while (d.getDay() !== cobro) d.setDate(d.getDate() - 1);
    return Datos.claveDe(d);
  },

  // Acuerdo de pago registrado en Datos fijos: [{ fecha, monto }]
  acuerdoRenta() {
    return (Almacen.leer("acuerdoRenta") || []).filter(p => p.fecha && p.monto > 0)
      .sort((a, b) => a.fecha.localeCompare(b.fecha));
  },

  // ¿Este pago es de la renta del mes que vence en "fecha"? "Ya lo pagué" (entera o una parte de la movida) o dicho en "Pagué una deuda".
  // Se compara por mes: el recibo puede traer otro día de vencimiento.
  esPagoDeMes(m, fecha) {
    const v = /^renta(?:-\d+)?@(\d{4}-\d{2})/.exec(m.vencimiento || "");
    return v ? v[1] === fecha.slice(0, 7) : m.rentaMes ? m.rentaMes === fecha : !m.vencimiento && m.fecha === fecha;
  },

  // Rentas sin pagar y las que todavía no vencen, con lo que ya se pagó de cada una. "vencida": pasó el día 1 y aún se debe.
  // todas: también las ya vencidas y pagadas.
  // Lo que se debe de los meses con factura nunca pasa de lo que dice el portal: si pagaste o ajustaste de más, baja primero la más vieja.
  rentaMeses(hoyClave = hoy(), hasta = hoyClave, todas = false) {
    const pagos = Almacen.leerMovimientos().filter(m => m.tipo === "pagoDeuda" && m.deudaId === Plan.ID_DEUDA_RENTA);
    const lejos = Jornadas.sumarDias(hoyClave, 100); // para ver lo que ya adelantaste, aunque se pida menos
    const meses = Datos.cargosRenta(hasta > lejos ? hasta : lejos).map(c => {
      const usado = Math.min(c.monto, pagos.filter(m => this.esPagoDeMes(m, c.fecha)).reduce((s, m) => s + m.monto, 0));
      return { ...c, limite: c.fecha, meta: this.metaRenta(c.fecha), pagado: redondear(usado), pendiente: redondear(c.monto - usado), cargada: c.cargo <= hoyClave };
    });
    const adelantado = meses.reduce((s, c) => s + (c.cargada ? 0 : c.pagado), 0), conFactura = meses.filter(c => c.cargada);
    let sobra = redondear(conFactura.reduce((s, c) => s + c.pendiente, 0) - Math.max(0, Datos.saldoDeuda(Plan.ID_DEUDA_RENTA) + adelantado));
    conFactura.forEach(c => {
      if (!(sobra > 0.005)) return;
      const baja = Math.min(sobra, c.pendiente);
      c.pendiente = redondear(c.pendiente - baja); c.pagado = redondear(c.pagado + baja); sobra = redondear(sobra - baja);
    });
    return meses.filter(c => c.cargo <= hasta && (todas || c.limite >= hoyClave || c.pendiente > 0.005))
      .map(c => ({ ...c, vencida: c.limite < hoyClave && c.pendiente > 0.005 }));
  },

  // Todo lo que ya venció de la renta: lo atrasado de antes más la de un mes que no se pagó el día 1
  rentaVencida(hoyClave = hoy()) {
    return redondear(this.rentaAtrasada(hoyClave) + this.rentaMeses(hoyClave).filter(c => c.vencida).reduce((s, c) => s + c.pendiente, 0));
  },

  // Hasta cuánto se puede anotar como pago de la renta: lo que se debe hoy y, si es de un mes sin factura todavía, también ese mes
  topeRenta(mes = "") {
    const hoyC = hoy(), c = this.rentaMeses(hoyC, Jornadas.sumarDias(hoyC, 62)).find(x => x.fecha.slice(0, 7) === String(mes).slice(0, 7));
    return redondear(Math.max(0, Datos.saldoDeudaVista(Plan.ID_DEUDA_RENTA)) + (c && !c.cargada ? c.pendiente : 0));
  },

  // Lo ya pagado de rentas que todavía no se cargan (ej.: la de diciembre pagada el 30 de nov): no baja lo atrasado
  rentaAdelantada(hoyClave = hoy()) {
    const meses = this.rentaMeses(hoyClave, Datos.claveDe(new Date(Jornadas.aFecha(hoyClave).getFullYear() + 1, 0, 1)));
    return redondear(meses.filter(c => !c.cargada).reduce((s, c) => s + c.pagado, 0));
  },

  // Renta atrasada = lo que debo en el portal menos la renta de los meses que están en la cuenta (la que no vence y la que venció sin pagar)
  // (y más lo que ya adelanté de un mes que todavía no se carga)
  rentaAtrasada(hoyClave = hoy()) {
    const total = Datos.saldoDeuda(Plan.ID_DEUDA_RENTA);
    const meses = this.rentaMeses(hoyClave, Datos.claveDe(new Date(Jornadas.aFecha(hoyClave).getFullYear() + 1, 0, 1)));
    const delMes = meses.filter(c => c.cargada).reduce((s, c) => s + c.pendiente, 0);
    const adelantado = meses.filter(c => !c.cargada).reduce((s, c) => s + c.pagado, 0);
    return Math.max(0, redondear(total - delMes + adelantado));
  },

  // Líneas de renta para la cuenta. opciones: { excluir: clave de un pago que no se cuenta, sinMover: fechas originales }
  rentaLineas(hoyClave, fin, opciones = {}) {
    const lineas = [];
    const mes = f => Jornadas.aFecha(f).toLocaleDateString("es", { month: "long" });
    // 1) Lo atrasado no va aquí: si planeaste pagarlo ("Planear pagos" en Mis deudas), son pagos planeados
    // 2) La renta de cada mes: en su meta, el último viernes antes del día 1 (o en las fechas a las que la moviste)
    const movidos = opciones.sinMover ? {} : typeof Vencimientos !== "undefined" ? Vencimientos.movidos() : Almacen.leerPagosMovidos();
    this.rentaMeses(hoyClave, Jornadas.sumarDias(fin > hoyClave ? fin : hoyClave, 8)).forEach(c => {
      if (c.pendiente <= 0.005) return;
      const clave = `renta@${c.fecha}`;
      if ([].concat(opciones.excluir || []).includes(clave)) return;
      const nombre = `Renta de ${mes(c.fecha)}`;
      const mv = movidos[clave];
      const meta = c.meta < hoyClave ? hoyClave : c.meta; // la meta ya pasó pero aún no vence: hoy
      if (!mv) { lineas.push({ fecha: meta, monto: -c.pendiente, nombre: nombre + (c.vencida ? " (vencida)" : ""), vencidoDesde: c.vencida ? c.fecha : null, claveMov: clave, cargo: c.fecha }); return; }
      const info = { fechaOriginal: meta, acordado: !!mv.acordado, nota: mv.nota || "", dividido: mv.partes.length > 1 };
      // Lo ya pagado se aplica a las primeras partes: lo que falta se reparte de la ÚLTIMA parte hacia atrás.
      // Una parte cuya fecha ya pasó sin pagarse vuelve a hoy (antes desaparecía y la cuenta quedaba con ese dinero de más).
      let queda = c.pendiente;
      const partes = mv.partes.map(pt => ({ ...pt })).reverse().map(pt => {
        const monto = redondear(Math.min(pt.monto, queda));
        queda = redondear(queda - monto);
        return { ...pt, monto, vencidoDesde: pt.fecha < hoyClave ? pt.fecha : null, fecha: pt.fecha < hoyClave ? hoyClave : pt.fecha };
      }).reverse();
      if (queda > 0.005) partes[partes.length - 1].monto = redondear(partes[partes.length - 1].monto + queda);
      partes.forEach((pt, i) => {
        if (pt.monto > 0.005) lineas.push({ fecha: pt.fecha, monto: -pt.monto, claveMov: clave, cargo: c.fecha, vencidoDesde: pt.vencidoDesde,
          nombre: (mv.partes.length > 1 ? `${nombre} (parte ${i + 1} de ${mv.partes.length})` : nombre) + (pt.vencidoDesde ? " (vencida)" : ""),
          movido: { ...info, parte: mv.partes.length > 1 ? i + 1 : null } });
      });
    });
    return lineas.filter(l => l.fecha >= hoyClave && l.fecha <= fin)
      .map(l => ({ ...l, orden: 1, tipo: "pago", id: "renta", letra: "R" }));
  },

  // ---------- El faltante más cercano ----------
  // Primer tramo de días bajo cero: desde qué día, hasta cuándo y cuánto falta en el peor día del tramo.
  faltante(pr) {
    const fechas = Object.keys(pr.porDia).sort();
    const i0 = fechas.findIndex(f => pr.porDia[f].saldoFin < -0.005);
    if (i0 < 0) return null;
    let peor = fechas[i0], fin = fechas[i0];
    for (let i = i0; i < fechas.length && pr.porDia[fechas[i]].saldoFin < -0.005; i++) {
      fin = fechas[i];
      if (pr.porDia[fechas[i]].saldoFin < pr.porDia[peor].saldoFin) peor = fechas[i];
    }
    const quien = this.quienFalta(pr, fechas[i0]);
    return { fecha: fechas[i0], peor, fin, falta: redondear(-pr.porDia[peor].saldoFin), ...quien };
  },

  // Qué pagos de ese día no alcanzan (los que dejan el saldo bajo cero) y si la renta sí se cubre
  // Sale del orden de cada línea (Prioridad): lo último de la fila es lo que no alcanza. No lo adivines de otra forma.
  quienFalta(pr, fecha) {
    const limpio = n => n.replace(/\s*\(.*\)\s*$/, "").trim();
    const lineas = pr.porDia[fecha].lineas.filter(l => l.monto < 0 && l.tipo !== "simulado");
    const faltan = lineas.filter(l => l.saldo < -0.005), sinCom = faltan.filter(l => l.tipo !== "comision"); // la comisión va con su pago: no se nombra aparte
    const cortos = [...new Set((sinCom.length ? sinCom : faltan).map(l => limpio(l.nombre)))];
    const renta = lineas.filter(l => l.id === "renta");
    const rentaCubierta = renta.length > 0 && renta.every(l => l.saldo >= -0.005);
    return { cortos, rentaCubierta, rentaNombre: renta.length ? limpio(renta[0].nombre) : null };
  },

  // "préstamo semanal, transporte y comida"
  lista(nombres) {
    const n = nombres.map(x => /^Renta/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x.toLowerCase());
    return n.length <= 1 ? (n[0] || "tus pagos") : `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}`;
  },

  // El texto del faltante, igual en todas las pantallas
  textoFaltante(f) {
    const hoyC = hoy(), cuando = f.fecha === hoyC ? "Hoy" : f.fecha === Jornadas.sumarDias(hoyC, 1) ? "Mañana"
      : `El ${Jornadas.textoDia(f.fecha).toLowerCase()}`;
    return `${cuando} te faltan ${dinero(f.falta)} para ${this.lista(f.cortos)}` +
      (f.rentaCubierta ? ` (la ${f.rentaNombre.charAt(0).toLowerCase() + f.rentaNombre.slice(1)} sí se cubre).` : ".");
  },

  // ¿La renta queda cubierta antes de su fecha límite? (la primera que viene en la cuenta)
  estadoRenta(pr) {
    const rentas = pr.lineas.filter(l => l.id === "renta");
    if (!rentas.length) return null;
    const fecha = rentas[0].fecha;
    const delDia = rentas.filter(l => l.fecha === fecha);
    const monto = redondear(delDia.reduce((s, l) => s - l.monto, 0));
    const saldo = delDia[delDia.length - 1].saldo;
    const finDia = pr.porDia[fecha] ? pr.porDia[fecha].saldoFin : saldo;
    const q = pr.porDia[fecha] ? this.quienFalta(pr, fecha) : { cortos: [] };
    return { fecha, monto, falta: redondear(Math.min(monto, Math.max(0, -saldo))), nombre: delDia.map(l => l.nombre).join(" + "),
             claveMov: delDia[0].claveMov || null, vence: delDia[0].cargo || null,
             faltaDia: redondear(Math.max(0, -finDia)), cortosDia: q.cortos };
  },

  // ---------- Largo plazo: ¿cuándo se pagan las deudas? ----------
  // Con la misma cuenta y un horizonte largo: en cada cheque, el dinero que nunca hace falta
  // más adelante (el saldo más bajo de ahí en adelante) se reparte con las reglas del Bloque 11
  // y del colchón (Plan.repartirExtra): renta atrasada → internet atrasado → colchón → amigo → plan de luz.
  // opciones: { chequeEscenario, dias, pr: proyección larga ya calculada, ajustes: [{ fecha, monto }] gastos extra }
  planDeudas(opciones = {}) {
    const dias = opciones.dias || 730;
    const pr = opciones.pr || this.calcular({ chequeEscenario: opciones.chequeEscenario ?? null, horizonte: dias,
                                             excluirPlaneado: opciones.excluirPlaneado || null });
    // extraSemanal: dinero de más con cada cheque (¿Y si pago $X extra por semana?)
    const ajustes = [...(opciones.ajustes || []),
      ...(opciones.extraSemanal > 0 ? pr.cheques.map(c => ({ fecha: c, monto: -opciones.extraSemanal })) : [])];
    const orden = Plan.deudasEnOrden();
    const saldos = {};
    // La renta del mes ya está en la cuenta; aquí solo se reparte la renta ATRASADA
    orden.forEach(d => { saldos[d.id] = Math.max(0, Datos.saldoReparto(d.id)); });
    // Deudas atrasadas sin fecha (internet atrasado): se pagan con lo que sobra, en su orden (después de la renta atrasada).
    // Si las programaste con "Mover", ya están en la cuenta día por día y aquí no se reparten otra vez.
    const movidosV = typeof Vencimientos !== "undefined" ? Vencimientos.movidos() : {};
    Datos.deudas().filter(d => d.venceInmediato).forEach(d => { if (saldos[d.id] != null && movidosV[`${d.id}@inmediato`]) saldos[d.id] = 0; });
    // Pagos planeados a deudas ("Planear pagos"): ya están en la cuenta día por día, no se reparten otra vez.
    // Si cubren toda la deuda, queda en cero cuando la cuenta alcanza a cubrir el último pago planeado.
    const planHasta = {};
    Object.keys(saldos).forEach(id => {
      const pl = pr.lineas.filter(l => (l.id === "plandeuda" || (l.id === "tarjeta" && l.viejo > 0.005)) && l.deudaId === id);
      if (!pl.length) return;
      saldos[id] = Math.max(0, redondear(saldos[id] + pl.reduce((s, l) => s - (l.id === "tarjeta" ? l.viejo : -l.monto), 0)));
      planHasta[id] = Object.keys(pr.porDia).sort().find(f => f >= pl[pl.length - 1].fecha && pr.porDia[f].saldoFin >= -0.005) || "nunca";
    });
    const acuerdoHasta = planHasta.deudaRenta || null;
    // Bloque 18: simular que una deuda baja (ej.: pagar renta atrasada con un préstamo)
    Object.entries(opciones.deudaAjustes || {}).forEach(([id, cambio]) => {
      if (saldos[id] != null) saldos[id] = Math.max(0, saldos[id] + cambio);
    });
    let rentaCero = null;
    if (saldos.deudaRenta != null && saldos.deudaRenta <= 0.005)
      rentaCero = !acuerdoHasta ? "ya" : acuerdoHasta === "nunca" ? null : acuerdoHasta;
    const plan = Almacen.leerPlan();
    let colchon = plan.sobres.colchon;
    const meta = Plan.metaColchon();
    const pct = (opciones.pct ?? plan.porcentajeColchon) / 100;
    // Fecha en que cada deuda queda en cero ("ya" si ya está en cero)
    const ceros = {};
    Object.keys(saldos).forEach(id => { if (saldos[id] <= 0.005) ceros[id] = planHasta[id] ? (planHasta[id] === "nunca" ? null : planHasta[id]) : "ya"; });

    // Saldo más bajo de cada día hasta el final
    const fechas = Object.keys(pr.porDia).sort();
    const minDesde = {};
    let minimo = Infinity;
    const restar = f => ajustes.reduce((s, a) => s + (a.fecha <= f ? a.monto : 0), 0);
    for (let i = fechas.length - 1; i >= 0; i--) {
      minimo = Math.min(minimo, pr.porDia[fechas[i]].saldoFin - restar(fechas[i]));
      minDesde[fechas[i]] = minimo;
    }

    const r = {
      dias,
      colchonLleno: colchon >= meta - 0.005 ? "ya" : null,
      rentaCero,
      amigoInicio: null,
      amigoCero: saldos.deudaAmigo != null && saldos.deudaAmigo <= 0.005
        ? (!planHasta.deudaAmigo ? "ya" : planHasta.deudaAmigo === "nunca" ? null : planHasta.deudaAmigo) : null,
      hayRenta: saldos.deudaRenta != null,
      hayAmigo: saldos.deudaAmigo != null
    };
    let apartado = 0; // lo que ya se usó para deudas o colchón (no está disponible después)
    pr.cheques.forEach(fecha => {
      const libre = redondear(minDesde[fecha] - apartado);
      if (libre > 0.005) {
        const rep = Plan.repartirExtra(libre, { pct, colchon, meta, saldos, orden });
        const usado = Object.values(rep.deudas).reduce((s, m) => s + m, 0) + rep.aColchon;
        apartado += usado;
        colchon += rep.aColchon;
        if (rep.deudas.deudaAmigo && !r.amigoInicio) r.amigoInicio = fecha;
        if (!r.colchonLleno && colchon >= meta - 0.005) r.colchonLleno = fecha;
      }
      Object.keys(saldos).forEach(id => {
        if (!(id in ceros) && saldos[id] <= 0.005 && planHasta[id] !== "nunca")
          ceros[id] = planHasta[id] && planHasta[id] > fecha ? planHasta[id] : fecha;
      });
      if (!r.rentaCero && r.hayRenta && saldos.deudaRenta <= 0.005 && acuerdoHasta !== "nunca")
        r.rentaCero = acuerdoHasta && acuerdoHasta > fecha ? acuerdoHasta : fecha;
      if (!r.amigoCero && r.hayAmigo && saldos.deudaAmigo <= 0.005 && planHasta.deudaAmigo !== "nunca")
        r.amigoCero = planHasta.deudaAmigo && planHasta.deudaAmigo > fecha ? planHasta.deudaAmigo : fecha;
    });
    // El préstamo semanal termina con su último pago en la cuenta
    const pagosPrestamo = pr.lineas.filter(l => l.id === "prestamo" && l.monto < 0);
    if (Datos.deudas().some(d => d.id === Plan.ID_DEUDA_PRESTAMO))
      ceros[Plan.ID_DEUDA_PRESTAMO] = Datos.saldoDeuda(Plan.ID_DEUDA_PRESTAMO) <= 0.005 ? "ya"
        : pagosPrestamo.length ? pagosPrestamo[pagosPrestamo.length - 1].fecha : null;
    // Una tarjeta queda en cero cuando además pagas las compras que ya hiciste con ella
    Cuentas.tarjetas().forEach(c => {
      if (!(c.id in saldos)) ceros[c.id] = "ya";
      if (!ceros[c.id]) return;
      const u = pr.lineas.filter(l => l.id === "tarjeta" && l.deudaId === c.id && l.compras > 0.005).pop(); if (!u) return;
      const f = Object.keys(pr.porDia).sort().find(x => x >= u.fecha && pr.porDia[x].saldoFin >= -0.005) || null;
      if (!f || ceros[c.id] === "ya" || ceros[c.id] < f) ceros[c.id] = f;
    });
    r.ceros = ceros;
    // Las deudas a las que elegiste NO aportar (Mi aporte) no cuentan para tu día de libertad: se avisa cuáles
    const sinAportar = Plan.aporte().excluidas;
    const cuentan = [...new Set([...Object.keys(saldos), ...Cuentas.tarjetas().map(c => c.id)])].filter(id => !sinAportar.includes(id));
    const fechasQueCuentan = Object.entries(ceros).filter(([id]) => !sinAportar.includes(id)).map(([, f]) => f);
    r.sinContar = Object.keys(saldos).filter(id => sinAportar.includes(id) && saldos[id] > 0.005);
    r.libre = cuentan.every(id => id in ceros) && fechasQueCuentan.every(x => x)
      ? (fechasQueCuentan.every(x => x === "ya") ? "ya" : fechasQueCuentan.filter(x => x !== "ya").sort().slice(-1)[0]) : null;
    return r;
  },

  // Último cheque que llega en o antes de una fecha
  ultimoCheque(pr, fecha) {
    return pr.cheques.filter(c => c <= fecha).slice(-1)[0] || null;
  },

  // ¿Se paga en esa fecha? Mira el saldo al final del día con todo lo de ese día ya pagado.
  estadoEnFecha(pr, fecha) {
    const d = pr.porDia[fecha];
    if (!d) return null;
    const alcanza = d.saldoFin >= -0.005;
    const conCheque = alcanza && d.saldoSinCheques < -0.005 ? this.ultimoCheque(pr, fecha) : null;
    return { alcanza, conCheque, falta: alcanza ? 0 : redondear(-d.saldoFin) };
  },

  // Línea pequeña: "Cuenta hecha con: dinero hoy $X, cheques [fechas y montos], días libres: N."
  textoCuenta(pr, hasta = pr.hasta) {
    const fecha = f => Jornadas.aFecha(f).toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short" }).replace(/[.,]/g, "");
    const cheques = pr.chequesInfo.filter(c => c.fecha <= hasta).map(c =>
      `${fecha(c.fecha)} ${dinero(c.monto)}` +
      (c.origen === "real" ? " (real, ya en tu dinero)" : c.origen === "escenario" ? " (este escenario)" : ` (${redondear(c.horas)} h)`));
    const tengo = pr.inicial < 0 ? `−${dinero(-pr.inicial)}` : dinero(pr.inicial);
    return `Cuenta hecha con: dinero hoy ${tengo}, cheques ${cheques.length ? cheques.join(", ") : "ninguno"}, ` +
      `días libres: ${this.diasLibresEntre(pr.desde, hasta)}` +
      (pr.protegido && pr.colchon > 0 ? `, emergencias protegidas ${dinero(pr.colchon)} (no se cuenta)` : "") +
      (pr.comidaExtrema ? ", súper en modo extremo" : "") + ".";
  },

  // ---------- Bloque 16: arrastre ----------
  // Primer pago de Nivel 1 que no se cubre completo: cuánto falta y hasta qué cheque se arrastra.
  arrastre(pr) {
    const N1 = Prioridad.niveles().n1; // renta y lo que está en el nivel 1
    const l = pr.lineas.find(x => N1.includes(x.id) && x.monto < 0 && x.saldo < -0.005 && pr.porDia[x.fecha]);
    if (!l) return null;
    const monto = -l.monto;
    const queda = redondear(l.saldo + monto);           // lo que había justo antes de ese pago
    const falta = redondear(Math.min(monto, -l.saldo)); // lo que no alcanza de ese pago
    const antes = pr.lineas.filter(x => x.fecha < l.fecha || (x.fecha === l.fecha && x.orden < l.orden));
    const entra = redondear(antes.filter(x => x.tipo === "cheque").reduce((s, x) => s + x.monto, 0));
    const sale = redondear(-antes.filter(x => x.monto < 0).reduce((s, x) => s + x.monto, 0));
    // Se arrastra hasta el primer cheque después del cual el saldo vuelve a 0 o más
    const hasta = pr.cheques.find(c => c > l.fecha && pr.porDia[c].saldoFin >= -0.005) || null;
    const dias = Math.max(1, Jornadas.diasEntre(pr.desde, l.fecha));
    const semanas = Math.max(1, Math.ceil(dias / 7));
    return { id: l.id, nombre: l.nombre, fecha: l.fecha, monto, inicial: pr.inicial, entra, sale,
             queda: Math.max(0, queda), falta, hasta, semanas, porSemana: redondear(falta / semanas) };
  }
};
