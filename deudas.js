/*
 * MIS DEUDAS (Bloque 4)
 * Lista de deudas, qué pagar esta semana, alerta del día 15 y proyección.
 * Usa Datos (app.js), Plan (plan.js) y Almacen (almacen.js).
 * Los pagos y ajustes se registran con el mismo formulario del Bloque 2.
 */
const Deudas = {
  CERO: 0.005, // menos de medio centavo cuenta como pagado
  MAX_SEMANAS: 200,

  // ---------- Datos de apoyo ----------
  prioritarias() {
    return Datos.deudas()
      .filter(d => !d.automatico && d.prioridad != null)
      .sort((a, b) => a.prioridad - b.prioridad);
  },

  automaticas() {
    return Datos.deudas().filter(d => d.automatico);
  },

  // Reparte "dinero" en orden de prioridad. saldos: { id: saldo }
  repartir(dinero, saldos, orden) {
    const reparto = {};
    let resta = dinero;
    for (const d of orden) {
      if (resta <= this.CERO) break;
      const paga = Math.min(resta, saldos[d.id]);
      if (paga > this.CERO) {
        reparto[d.id] = paga;
        saldos[d.id] -= paga;
        resta -= paga;
      }
    }
    return reparto;
  },

  // ---------- Alerta del día 15 ----------
  diasParaDia(dia, hoyFecha = new Date()) {
    const hoy = new Date(hoyFecha.getFullYear(), hoyFecha.getMonth(), hoyFecha.getDate());
    // Si el mes es corto (día 31 en febrero), se usa su último día en vez de desbordar al mes siguiente
    const enMes = (a, m) => new Date(a, m, Math.min(dia, new Date(a, m + 1, 0).getDate()));
    let objetivo = enMes(hoy.getFullYear(), hoy.getMonth());
    if (objetivo < hoy) objetivo = enMes(hoy.getFullYear(), hoy.getMonth() + 1);
    return Math.round((objetivo - hoy) / 86400000);
  },

  // ---------- Proyección semana a semana ----------

  proyectar(porcentajeColchon, extraSemanal) {
    const ing = Datos.actual.ingresos;
    const neto = Plan.ingreso(ing.horasPorSemana).neto;

    // Gastos fijos sin el préstamo; el préstamo se cobra aparte mientras tenga saldo
    const { lineas, total } = Plan.gastosFijos();
    const lineaPrestamo = lineas.find(l => l.id === Plan.ID_GASTO_PRESTAMO);
    const gastosBase = total - (lineaPrestamo ? lineaPrestamo.monto : 0);
    const cuotaPrestamo = Datos.actual.gastosFijos.find(g => g.id === Plan.ID_GASTO_PRESTAMO).monto;

    const orden = Plan.deudasEnOrden();
    const saldos = {};
    orden.forEach(d => { saldos[d.id] = Math.max(0, Datos.saldoReparto(d.id)); });
    let prestamo = Math.max(0, Datos.saldoDeuda(Plan.ID_DEUDA_PRESTAMO));
    let colchon = Almacen.leerPlan().sobres.colchon;
    const pct = porcentajeColchon / 100;
    const meta = Plan.metaColchon();

    const fechas = {};
    orden.forEach(d => { if (saldos[d.id] <= this.CERO) fechas[d.id] = "pagada"; });
    if (prestamo <= this.CERO) fechas[Plan.ID_DEUDA_PRESTAMO] = "pagada";

    const resultado = { fechas, libre: null, ritmoConPrestamo: null, ritmoSinPrestamo: null,
                        fechaColchon: colchon >= meta - this.CERO ? "ya" : null };
    const todoPagado = () => prestamo <= this.CERO && orden.every(d => saldos[d.id] <= this.CERO);
    if (todoPagado()) { resultado.libre = "ya"; return resultado; }

    // Primera semana: el próximo cheque SIN cobrar (si hoy ya cobraste y pagaste, empieza el viernes que sigue).
    // Antes empezaba hoy aunque ya hubieras cobrado: contaba dos veces el pago del préstamo de hoy.
    const fecha = Jornadas.aFecha(Jornadas.periodoProximoCheque().cobro);
    // Lo libre que ya tienes hoy (misma cuenta que el Plan) también va a deudas desde la primera semana
    let libreHoy = Math.max(0, Plan.semanaReal().libre);
    for (let semana = 1; semana <= this.MAX_SEMANAS; semana++) {
      // Préstamo semanal: se cobra solo mientras tenga saldo
      const cuota = Math.min(cuotaPrestamo, prestamo);
      prestamo -= cuota;
      if (cuota > 0 && prestamo <= this.CERO) fechas[Plan.ID_DEUDA_PRESTAMO] = new Date(fecha);

      const gastos = gastosBase + cuota;
      const sobrante = neto - gastos;
      // Extra de la semana: renta e internet atrasados → colchón (% hasta la meta fija) → demás deudas
      const deHoy = libreHoy;
      const extra = Math.max(0, sobrante) + extraSemanal + deHoy;
      libreHoy = 0;
      // Parte semanal (sobrante + extra): se reparte aparte, sobre una copia de los saldos, para saber cuánto de ella
      // va a deudas sin mezclar lo libre de hoy (que el colchón puede absorber primero)
      const semanal = Math.max(0, sobrante) + extraSemanal;
      const aColchonSemanal = deHoy > 0
        ? Plan.repartirExtra(semanal, { pct, colchon, meta, saldos: { ...saldos }, orden }).aColchon
        : null;
      const r = Plan.repartirExtra(extra, { pct, colchon, meta, saldos, orden });
      colchon += r.aColchon;
      if (!resultado.fechaColchon && colchon >= meta - this.CERO) resultado.fechaColchon = new Date(fecha);
      // el ritmo es por semana: solo la parte semanal que va a deudas, nunca negativa (sin lo libre de hoy)
      const paraDeudas = Math.max(0, semanal - (aColchonSemanal ?? r.aColchon));

      if (cuota > 0 && resultado.ritmoConPrestamo == null) resultado.ritmoConPrestamo = paraDeudas;
      if (cuota === 0 && resultado.ritmoSinPrestamo == null) resultado.ritmoSinPrestamo = paraDeudas;
      orden.forEach(d => {
        if (!fechas[d.id] && saldos[d.id] <= this.CERO) fechas[d.id] = new Date(fecha);
      });

      if (todoPagado()) {
        resultado.libre = new Date(fecha);
        resultado.semanas = semana;
        return resultado;
      }
      fecha.setDate(fecha.getDate() + 7);
    }
    return resultado; // libre = null: no se alcanza en 200 semanas
  },

  // ---------- Pantalla ----------
  abrir() {
    $("d-extra").value = Almacen.leerPlan().extraProyeccion || "";
    $("pantalla-inicio").hidden = true;
    $("pantalla-deudas").hidden = false;
    window.scrollTo(0, 0);
    this.mostrar();
  },

  cerrar() {
    $("pantalla-deudas").hidden = true;
    $("pantalla-inicio").hidden = false;
    window.scrollTo(0, 0);
  },

  tarjetaDeuda(d, etiqueta) {
    const saldo = Datos.saldoDeudaVista(d.id);
    const avance = d.monto > 0 ? Math.min(1, Math.max(0, (d.monto - saldo) / d.monto)) : 1;
    const pagada = saldo <= this.CERO;
    // Renta atrasada: la fecha límite (día 15) y "Ya lo pagué" van primero; sin pagos todavía, sobra la barra en 0 %
    const esRenta = d.id === Plan.ID_DEUDA_RENTA && !pagada;
    const diaLegal = esRenta ? Calendario.diaDelMes("accionLegal", 15) : null;
    const dias = esRenta ? this.diasParaDia(diaLegal) : null;
    const sinAvance = esRenta && avance < 0.005;
    return `
      <li>
        <div class="deuda-cabeza">
          <span class="deuda-nombre">${/^Prioridad /.test(etiqueta) ? etiqueta.replace("Prioridad ", "") + " · " : ""}${escapar(d.nombre)}</span>
          <span class="deuda-saldo ${pagada ? "pagada" : ""}">${pagada ? "Pagada" : dineroCorto(saldo)}</span>
        </div>
        ${esRenta ? `<p class="deuda-limite ${dias <= 7 ? "urgente" : ""}">Vence el día ${diaLegal} · ${dias === 0 ? "hoy" : dias === 1 ? "mañana" : `en ${dias} días`}</p>` : ""}
        ${sinAvance ? "" : `<p class="deuda-sub">${/^Prioridad /.test(etiqueta) ? "" : `<span class="etiqueta">${etiqueta}</span> `}Original ${dineroCorto(d.monto)} · pagado ${Math.round(avance * 100)}%</p>
        <div class="barra"><div class="barra-relleno" style="--p:${avance}"></div></div>`}
        ${d.id === Plan.ID_DEUDA_RENTA ? Datos.cargosRenta().map(c =>
          `<p class="deuda-sub">Cargo de renta ${fechaCorta(c.cargo)} (vence el ${fechaCorta(c.fecha)}): +${dinero(c.monto)}</p>`).join("") +
          (() => {
            const delMes = Proyeccion.rentaMeses().filter(c => c.cargada && c.pendiente > 0.005);
            if (sinAvance && !delMes.length) return ""; // solo lo atrasado: ya lo dice el monto de arriba
            return `<p class="deuda-sub">Atrasada: <strong>${dinero(Proyeccion.rentaAtrasada())}</strong>` +
              delMes.map(c => ` · de este mes: <strong>${dinero(c.pendiente)}</strong> (${c.vencida ? "venció" : "vence"} el ${fechaCorta(c.limite)})`).join("") + `</p>`;
          })() : ""}
        ${this.htmlPlanes(d)}
        <div class="pl-botones">
          ${esRenta ? `<button class="boton-grande guardar d-pagar" data-pagar-deuda="${d.id}">Ya lo pagué</button>` : ""}
          ${d.automatico ? "" : `<button class="boton-chico ${esRenta ? "" : ""}" data-planear="${d.id}">Planear pagos</button>`}
          <button class="${esRenta ? "enlace d-ajustar" : "boton-chico"}" data-ajustar="${d.id}">Ajustar saldo</button>
          ${d.propia ? `<button class="boton-chico" data-borrar-propia="${d.id}">Borrar deuda</button>` : ""}
          ${Acuerdos.botonTarjeta(d)}
        </div>
        ${Acuerdos.ultimoTarjeta(d)}
      </li>`;
  },

  mostrarAlerta() {
    const caja = $("alerta-15");
    const dia = Datos.actual.fechasImportantes.find(f => f.id === "accionLegal").diaDelMes;
    const dias = this.diasParaDia(dia);
    const saldoRenta = Proyeccion.rentaVencida();
    if (!(saldoRenta > this.CERO && dias <= 7)) { caja.hidden = true; return; }
    const cuando = dias === 0 ? "es hoy" : `es en ${dias} ${dias === 1 ? "día" : "días"}`;
    const c = Datos.actual.contactos.administradora;
    const tel = c.telefono.replace(/\D/g, "");
    caja.innerHTML = `
      <strong>Renta pendiente.</strong> El día ${dia} (${cuando.replace("es ", "")}) puede haber acción legal: quedan ${dineroCorto(saldoRenta)}. Pide un acuerdo por escrito.
      <details class="contacto-caja"><summary>Contactar a la administración</summary>
      <p class="contacto">${escapar(c.nombre)}<br>
        <a href="mailto:${escapar(c.correo)}">${escapar(c.correo)}</a><br>
        <a href="tel:${tel},${escapar(c.extension)}">${escapar(c.telefono)} ext. ${escapar(c.extension)}</a></p></details>`;
    caja.hidden = false;
  },

  // Pagos que planeaste para esta deuda
  htmlPlanes(d) {
    const planes = Almacen.leerPlanesDeuda().filter(p => p.deudaId === d.id);
    if (!planes.length) return "";
    return `<ul class="d-planes">${planes.map(p => `
      <li><span>${p.frecuencia === "una"
        ? `${dinero(p.monto)} el ${fechaCorta(p.desde)}`
        : `${dinero(p.monto)} cada semana, del ${fechaCorta(p.desde)} al ${fechaCorta(p.hasta)}`}</span>
        <button class="borrar" data-quitar-plan="${p.id}" aria-label="Quitar este plan">✕</button></li>`).join("")}</ul>`;
  },

  async quitarPlan(id) {
    if (!(await preguntar("¿Quitar este plan de pagos?\nLos pagos que ya anotaste se quedan.", "Sí, quitar"))) return;
    Almacen.borrarPlanDeuda(id);
    Pantalla.aviso("Plan quitado");
    window.dispatchEvent(new Event("movimientos-cambiaron"));
  },

  async borrarPropia(id) {
    const d = Datos.deudas().find(x => x.id === id);
    if (!d || !(await preguntar(`¿Borrar la deuda "${d.nombre}"?\nTambién se quitan sus pagos planeados.`, "Sí, borrar"))) return;
    Almacen.leerPlanesDeuda().filter(p => p.deudaId === id).forEach(p => Almacen.borrarPlanDeuda(p.id));
    Almacen.borrarDeudaPropia(id);
    Datos.recargar();
    Pantalla.aviso("Deuda borrada");
    window.dispatchEvent(new Event("movimientos-cambiaron"));
  },

  // Pagos de esta semana: lo que ya acordaste (préstamo de los viernes y pagos planeados) y,
  // aparte, una SUGERENCIA para lo libre (no se asume: tú decides)
  mostrarPagos() {
    const sem = Plan.semanaReal();
    const acordados = sem.gastos.filter(l => l.id === "prestamo" || l.id === "plandeuda");
    const boton = (id, monto) =>
      `<button class="boton-chico lleno" data-pagar="${id}" data-monto="${redondear(monto)}">Ya lo pagué</button>`;
    const sug = Plan.sugerenciaLibre(sem.libre);
    const orden = Plan.deudasEnOrden();
    let html = `<h3 class="pc-sub">Lo que ya acordaste pagar esta semana</h3>` + (acordados.length
      ? `<ul class="resumen">${acordados.map(l => `<li><span>${escapar(l.nombre)}<span class="detalle">${Futuro.diaCorto(l.fecha)}</span></span><span>${dinero(-l.monto)}</span></li>`).join("")}</ul>`
      : `<p class="vacio">Nada esta semana.</p>`);
    html += `<h3 class="pc-sub">Sugerencia para lo libre (tú decides)</h3>` + (sem.libre > 0.005 && sug.length
      ? `<p class="nota-sobre">Esta semana tienes ${dinero(sem.libre)} libres. Si quieres, podrías mandar:</p>` +
        sug.map(x => {
          const d = orden.find(y => y.nombre === x.nombre);
          return `<div class="pago-bloque"><div class="deuda-cabeza"><span class="deuda-nombre">${escapar(x.nombre)}</span>
            <span class="deuda-nombre">${dinero(x.monto)}</span></div>${d ? boton(d.id, x.monto) : ""}</div>`;
        }).join("") +
        `<p class="estado">Si decides pagarle a una deuda varias semanas, usa "Planear pagos" en esa deuda.</p>`
      : `<p class="mensaje-sobrante negativo">Esta semana no hay dinero libre para deudas.</p>`);
    $("d-pagar").innerHTML = html;
  },

  textoLibre(p) {
    if (p.libre === "ya") return "Ya no tienes deudas";
    if (!p.libre) return Plan.sinAporte() ? "Tu aporte está en $0" : "No se alcanza a pagar en 2 años";
    return `${mesAño(p.libre)} (${p.semanas} sem.)`;
  },

  // Fechas con la MISMA cuenta día por día de Mi futuro (proyeccion.js → planDeudas), con el % al colchón y el extra elegidos.
  // (Antes esta pestaña usaba promedios por semana y podía no coincidir con Mi futuro.)
  fechasReales(pct, extra, pr) {
    const d = Proyeccion.planDeudas({ pr, pct, extraSemanal: extra });
    const aFecha = x => x && x !== "ya" ? Jornadas.aFecha(x) : x;
    const fechas = {};
    Object.entries(d.ceros).forEach(([id, f]) => { if (f) fechas[id] = f === "ya" ? "pagada" : aFecha(f); });
    const libre = aFecha(d.libre);
    const semanas = libre && libre !== "ya" ? Math.max(1, Math.ceil(Math.round((libre - Jornadas.aFecha(hoy())) / 86400000) / 7)) : null;
    return { fechas, libre, semanas, fechaColchon: aFecha(d.colchonLleno), sinContar: d.sinContar || [] };
  },

  mostrarProyeccion() {
    const plan = Almacen.leerPlan();
    const extra = plan.extraProyeccion || 0;
    const pr = Proyeccion.calcular({ horizonte: 730 });
    const prom = this.proyectar(plan.porcentajeColchon, extra); // solo para el ritmo por semana (promedio)
    const p = { ...this.fechasReales(plan.porcentajeColchon, extra, pr), ritmoConPrestamo: prom.ritmoConPrestamo, ritmoSinPrestamo: prom.ritmoSinPrestamo };

    const libre = $("d-libre");
    libre.className = "mensaje-sobrante " + (p.libre ? "positivo" : "negativo");
    libre.textContent = p.libre === "ya" ? "Ya no tienes deudas"
      : p.libre ? `Libre de deudas aproximadamente en ${mesAño(p.libre)} (${p.semanas} semanas)`
      : "Con estos números no se alcanza a pagar en 2 años";

    const ritmo = [];
    if (p.ritmoConPrestamo != null) ritmo.push(`${dinero(p.ritmoConPrestamo)} por semana mientras dure el préstamo semanal`);
    if (p.ritmoSinPrestamo != null) ritmo.push(`${dinero(p.ritmoSinPrestamo)} después`);
    $("d-ritmo").textContent = ritmo.length
      ? `Con ${Datos.actual.ingresos.horasPorSemana} horas, a deudas van ${ritmo.join(" y ")}.` : "";

    const filas = [...this.prioritarias(), ...this.automaticas(), ...Cuentas.tarjetas().filter(c => Cuentas.deuda(c) > this.CERO)].map(d => {
      const f = p.fechas[d.id];
      const texto = f === "pagada" ? "Pagada" : f ? fechaLarga(f) : "—";
      return `<li${d.id === "deudaAmigo" ? ' class="destacada"' : ""}><span>${escapar(d.nombre)}${d.id === "deudaAmigo" ? " queda en $0" : ""}</span><span>${texto}</span></li>`;
    });
    const fc = p.fechaColchon;
    filas.unshift(`<li class="destacada"><span>Emergencias llega a ${dinero(Plan.metaColchon())}</span>
      <span>${fc === "ya" ? "Ya está lleno" : fc ? fechaLarga(fc) : "—"}</span></li>`);
    $("d-fechas").innerHTML = filas.join("");

    const actual = plan.porcentajeColchon;
    let comp = [50, 25, 0].map(pct => `
      <li class="${pct === actual ? "actual" : ""}">
        <span>${pct}% a emergencias${pct === actual ? " (actual)" : ""}</span>
        <span>${this.textoLibre(this.fechasReales(pct, extra, pr))}</span>
      </li>`).join("");
    if (![50, 25, 0].includes(actual)) {
      comp += `<li class="actual"><span>${actual}% a emergencias (actual)</span>
        <span>${this.textoLibre(p)}</span></li>`;
    }
    $("d-comparador").innerHTML = comp;
    this.mostrarLibertad(plan, extra, pr, p);
  },

  // Tarjeta "Tu día de libertad" (v84): arriba de las pestañas. Solo lee: usa la misma cuenta que "Cuándo termino"
  // (fechasReales → Proyeccion.planDeudas) y los saldos de las tarjetas. No guarda nada.
  EXTRA_SUGERIDO: 50,

  avanceTotal() {
    let original = 0, pagado = 0;
    Datos.deudas().forEach(d => {
      const saldo = Math.max(0, Datos.saldoDeudaVista(d.id));
      original += Math.max(d.monto || 0, saldo);
      pagado += Math.max(0, (d.monto || 0) - saldo);
    });
    // Tarjetas: solo lo que ya debías. Las compras de cada mes no son avance
    Cuentas.tarjetas().forEach(c => {
      const p = Math.max(0, redondear((Number(c.base) || 0) - Cuentas.viejo(c)));
      original = redondear(original + Cuentas.viejo(c) + p); pagado = redondear(pagado + p);
    });
    return { original, pagado, pct: original > 0 ? Math.round(pagado / original * 100) : 0 };
  },

  mostrarLibertad(plan, extra, pr, p) {
    const caja = $("d-libertad");
    const av = this.avanceTotal();
    const hayFecha = p.libre && p.libre !== "ya";
    caja.className = "tarjeta libertad" + (p.libre ? "" : " libertad-no");
    const barra = av.original > 0 ? `
      <div class="av" role="img" aria-label="Pagado ${av.pct} por ciento de lo que se debía"><i style="width:${Math.max(av.pct, av.pagado > 0 ? 3 : 0)}%"></i></div>
      <div class="avt"><span>Pagado ${dineroCorto(av.pagado)}</span><span>De ${dineroCorto(av.original)} · ${av.pct} %</span></div>` : "";
    if (p.libre === "ya") {
      const fuera = (p.sinContar || []).map(id => Datos.nombreDeuda(id));
      caja.innerHTML = `<p class="k">Tu día de libertad</p><p class="fecha fecha-chica">${fuera.length ? "Sin contar lo que no aportas" : "Ya no tienes deudas"}</p>
        ${fuera.length ? `<p class="sem">Faltaría: ${escapar(fuera.join(", "))}.</p>` : ""}`;
      return;
    }
    if (!p.libre) {
      caja.innerHTML = `<p class="k">Tu día de libertad</p><p class="fecha fecha-chica">Todavía no se alcanza</p>
        <p class="sem">${Plan.sinAporte() ? "Tu aporte está en $0: nada de lo que te sobra va a tus deudas." : "Con estos números no llegas en 2 años."}</p>${barra}`;
    } else {
      caja.innerHTML = `<p class="k">Tu día de libertad</p><p class="fecha">${fechaLibertad(p.libre)}</p>
        <p class="sem">${p.semanas <= 1 ? "Falta menos de 1 semana" : `Faltan unas ${p.semanas} semanas`}</p>${barra}`;
    }
    // "Con $50 más…": misma cuenta, sumando el extra sugerido a lo que ya pusiste en el campo
    const mas = this.fechasReales(plan.porcentajeColchon, extra + this.EXTRA_SUGERIDO, pr);
    let linea = "";
    if (mas.libre && mas.libre !== "ya" && (!hayFecha || mas.libre < p.libre)) {
      const dias = hayFecha ? Math.round((p.libre - mas.libre) / 86400000) : 0;
      const antes = !hayFecha ? "" : dias < 7 ? " (menos de 1 semana antes)" : ` (${Math.round(dias / 7)} ${Math.round(dias / 7) === 1 ? "semana" : "semanas"} antes)`;
      linea = `<p class="mas">Con <b>${dineroCorto(this.EXTRA_SUGERIDO)} más por semana</b>, llegas el <b>${fechaLibertad(mas.libre)}</b>${antes}.</p>`;
    }
    const conExtra = extra > 0 ? ` Incluye tu extra de ${dineroCorto(extra)} por semana.` : "";
    const nombres = ids => ids.map(id => Datos.nombreDeuda(id)).join(", ");
    const supone = `<p class="est">Supone que aportas <b>${Plan.textoAporte()}</b> (lo cambias en "Mi aporte").${p.sinContar && p.sinContar.length ? ` No cuenta: ${escapar(nombres(p.sinContar))}.` : ""}</p>`;
    caja.innerHTML += `${linea}${supone}<p class="est">Es un estimado: cambia si cambian tus horas, tus gastos o tus pagos.${conExtra}</p>`;
  },

  // ---------- Mi aporte: cuánto y cómo mandas lo que te sobra ----------
  // Se guarda en el plan (plan.aporte). La fecha de libertad, el plan semanal y las sugerencias usan lo mismo.
  guardarAporte(cambios) {
    const plan = Almacen.leerPlan();
    plan.aporte = { ...Plan.aporte(), ...cambios };
    Almacen.guardarPlan(plan);
  },

  ordenAporte() {
    const base = Plan.deudasEnOrden();
    const ids = Plan.idsEnOrdenDeAporte(base, {}, Plan.aporte()) || [...Plan.DEUDAS_PRIMERO, ...base.map(d => d.id).filter(id => !Plan.DEUDAS_PRIMERO.includes(id))];
    return ids.filter(id => base.some(d => d.id === id));
  },

  mostrarAporte(cuerpo = true) {
    if (!$("d-aporte")) return;
    const ap = Plan.aporte();
    $("d-aporte-resumen").innerHTML = `Mi aporte: <b>${escapar(Plan.textoAporte(ap))}</b>`;
    if (!cuerpo) return;
    const modo = (id, txt) => `<button type="button" data-ap-modo="${id}" class="${ap.modo === id ? "activo" : ""}" aria-pressed="${ap.modo === id}">${txt}</button>`;
    const nombre = id => Datos.nombreDeuda(id);
    const ids = this.ordenAporte();
    const filas = ids.map((id, i) => {
      const saldo = Math.max(0, Datos.saldoReparto(id));
      const aporta = !ap.excluidas.includes(id);
      return `<li class="ap-fila${aporta ? "" : " ap-fuera"}">
        <button type="button" class="ap-check" data-ap-toggle="${id}" role="switch" aria-checked="${aporta}" aria-label="Aportar a ${escapar(nombre(id))}">${aporta ? "✓" : ""}</button>
        <span class="ap-nombre">${escapar(nombre(id))}<small>${dinero(saldo)}${aporta ? "" : " · no aporto"}</small></span>
        <button type="button" class="ap-mover" data-ap-sube="${id}" aria-label="Subir ${escapar(nombre(id))}"${i === 0 ? " disabled" : ""}>↑</button>
        <button type="button" class="ap-mover" data-ap-baja="${id}" aria-label="Bajar ${escapar(nombre(id))}"${i === ids.length - 1 ? " disabled" : ""}>↓</button>
      </li>`;
    }).join("");
    $("d-aporte-cuerpo").innerHTML = `
      <p class="ap-t">¿Cuánto de lo que te sobra de cada cheque aportas?</p>
      <div class="selector" role="group" aria-label="Cuánto aporto">${modo("todo", "Todo")}${modo("porcentaje", "Un %")}${modo("fijo", "Un monto")}</div>
      ${ap.modo === "todo" ? "" : `<div class="campo ap-valor"><label for="ap-valor">${ap.modo === "porcentaje" ? "Porcentaje de lo que te sobra" : "Monto por cheque ($)"}</label>
        <input id="ap-valor" ${ap.modo === "porcentaje" ? 'type="number" inputmode="decimal" step="5" min="0" max="100"' : 'data-plata type="text" inputmode="numeric" autocomplete="off"'} value="${ap.valor || ""}" placeholder="0"></div>`}
      <p class="ap-t">¿A cuáles y en qué orden?</p>
      <ul class="ap-lista">${filas}</ul>
      <p class="estado">El aporte se reparte de arriba hacia abajo. Si quitas la palomita, esa deuda no recibe nada y no cuenta para tu día de libertad.</p>
      <button type="button" class="enlace" data-ap-restablecer>Volver a como estaba (todo, en el orden de siempre)</button>`;
  },

  cambioAporte() { this.mostrarAporte(true); this.mostrar(); },

  mostrar() {
    if ($("pantalla-deudas").hidden) return;
    this.mostrarAlerta();
    $("d-lista").innerHTML = this.prioritarias()
      .map(d => this.tarjetaDeuda(d, `Prioridad ${d.prioridad}`)).join("");
    const cuota = Datos.actual.gastosFijos.find(g => g.id === Plan.ID_GASTO_PRESTAMO).monto;
    $("d-automaticas").innerHTML = this.automaticas()
      .map(d => this.tarjetaDeuda(d, "Automático").replace(
        '<div class="barra">',
        `<p class="deuda-sub">Se paga con el gasto fijo de ${dinero(cuota)} por semana.</p><div class="barra">`
      )).join("");
    this.mostrarPagos();
    this.mostrarProyeccion();
    this.mostrarAporte(false);
    Liberado.mostrarTarjeta();
  },

  iniciar() {
    $("volver-deudas").addEventListener("click", () => this.cerrar());
    $("pantalla-deudas").addEventListener("click", e => {
      const ajustar = e.target.closest("[data-ajustar]");
      if (ajustar) abrirFormulario("ajuste", { deudaId: ajustar.dataset.ajustar });
      // "Ya lo pagué" de la renta atrasada: el pago de deuda con lo que se debe (editable) y ya marcado como "atrasada"
      const pd = e.target.closest("[data-pagar-deuda]");
      if (pd) {
        // Sin nada atrasado de antes, es la del mes que toca
        const atr = Proyeccion.rentaAtrasada(), c = atr > 0.005 ? null : Proyeccion.rentaMeses().find(x => x.pendiente > 0.005);
        abrirFormulario("pagoDeuda", { deudaId: pd.dataset.pagarDeuda, monto: c ? c.pendiente : atr });
        if ($("f-renta-para")) { $("f-renta-para").value = c ? c.fecha : "atrasada"; $("f-renta-para").dispatchEvent(new Event("change", { bubbles: true })); }
      }
      const planear = e.target.closest("[data-planear]");
      if (planear) abrirFormulario("planDeuda", { deudaId: planear.dataset.planear });
      const qp = e.target.closest("[data-quitar-plan]");
      if (qp) this.quitarPlan(qp.dataset.quitarPlan);
      const bp = e.target.closest("[data-borrar-propia]");
      if (bp) this.borrarPropia(bp.dataset.borrarPropia);
      const pagar = e.target.closest("[data-pagar]");
      if (pagar) {
        abrirFormulario("pagoDeuda", { deudaId: pagar.dataset.pagar, monto: Number(pagar.dataset.monto) });
        // La sugerencia de la renta es para lo atrasado
        if (pagar.dataset.pagar === Plan.ID_DEUDA_RENTA && $("f-renta-para")) $("f-renta-para").value = "atrasada";
      }
    });
    $("d-aporte").addEventListener("toggle", () => { if ($("d-aporte").open) this.mostrarAporte(true); });
    $("d-aporte").addEventListener("click", e => {
      const modo = e.target.closest("[data-ap-modo]");
      if (modo) { this.guardarAporte({ modo: modo.dataset.apModo, valor: modo.dataset.apModo === "porcentaje" ? (Plan.aporte().valor || 50) : (Plan.aporte().valor || 100) }); return this.cambioAporte(); }
      const tog = e.target.closest("[data-ap-toggle]");
      if (tog) {
        const ex = new Set(Plan.aporte().excluidas); ex.has(tog.dataset.apToggle) ? ex.delete(tog.dataset.apToggle) : ex.add(tog.dataset.apToggle);
        this.guardarAporte({ excluidas: [...ex] }); return this.cambioAporte();
      }
      const mover = e.target.closest("[data-ap-sube], [data-ap-baja]");
      if (mover) {
        const id = mover.dataset.apSube || mover.dataset.apBaja, ids = this.ordenAporte(), i = ids.indexOf(id), j = i + (mover.dataset.apSube ? -1 : 1);
        if (i >= 0 && j >= 0 && j < ids.length) { [ids[i], ids[j]] = [ids[j], ids[i]]; this.guardarAporte({ orden: ids }); this.cambioAporte(); }
        return;
      }
      if (e.target.closest("[data-ap-restablecer]")) { this.guardarAporte({ modo: "todo", valor: 0, orden: null, excluidas: [] }); this.cambioAporte(); }
    });
    $("d-aporte").addEventListener("input", e => {
      if (e.target.id !== "ap-valor") return;
      const v = Number(e.target.value);
      this.guardarAporte({ valor: v > 0 ? (Plan.aporte().modo === "porcentaje" ? Math.min(100, v) : v) : 0 });
      this.mostrarAporte(false); this.mostrar();
    });
    $("d-extra").addEventListener("input", e => {
      const v = Number(e.target.value);
      const plan = Almacen.leerPlan();
      plan.extraProyeccion = e.target.value.trim() === "" || !(v > 0) || !isFinite(v) ? 0 : Math.min(v, MONTO_MAX);
      Almacen.guardarPlan(plan);
      this.mostrarProyeccion();
    });
    window.addEventListener("movimientos-cambiaron", () => this.mostrar());
  }
};

const mesAño = f => f.toLocaleDateString("es", { month: "long", year: "numeric" });
const fechaLibertad = f => f.toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" }).replace(/\./g, "");
const fechaLarga = f => f.toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" });

if (Datos.actual) Deudas.iniciar();
