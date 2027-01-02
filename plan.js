/*
 * PLAN DE LA SEMANA (Bloque 3)
 * Cálculos del presupuesto semanal, colchón y sobres.
 * Usa Datos (app.js) para las cifras y Almacen (almacen.js) para guardar.
 */
const Plan = {
  SEMANAS_POR_AÑO: 52,
  HORAS_NORMALES: 40,
  // El préstamo semanal (gasto fijo) se liga a su deuda en datos.js
  ID_GASTO_PRESTAMO: "prestamoSemanal",
  ID_DEUDA_PRESTAMO: "deudaPrestamo",
  ID_DEUDA_RENTA: "deudaRenta",

  // ---------- Cálculos ----------
  // Misma fuente de verdad que el resto de la app (Jornadas): horas normales, pago de extra y proporción neto/bruto
  // aprendida de los cheques reales. Antes usaba 40 h, ×1.5 y la proporción fija de mis datos.
  ingreso(horas) {
    return { bruto: Jornadas.bruto(horas), neto: Jornadas.netoDeHoras(horas) };
  },

  semanal(mensual) {
    return mensual * 12 / this.SEMANAS_POR_AÑO;
  },

  gastosFijos() {
    // Promedio de un mes normal: los montos que valdrán en 30 días (con los cambios que pusiste en Datos fijos y
    // los que ya tienes anotados, como el internet desde diciembre). Antes usaba montos viejos (teléfono $250).
    const en30 = Jornadas.sumarDias(hoy(), 30);
    const fijos = Datos.conFecha(en30, () => Datos.actual.gastosFijos.map(g => ({ ...g })));
    const lineas = fijos.map(g => {
      const base = g.frecuencia === "mensual" ? Vencimientos.montoEn(g, en30) : g.monto;
      const monto = g.frecuencia === "mensual" ? this.semanal(base) : base;
      let detalle = g.frecuencia === "mensual" ? `${dinero(base)} al mes` : "";
      if (g.id === this.ID_GASTO_PRESTAMO && g.monto > 0) {
        const n = Math.ceil(Math.max(0, Datos.saldoDeuda(this.ID_DEUDA_PRESTAMO)) / g.monto - 0.001);
        detalle = `quedan ${n} ${n === 1 ? "pago" : "pagos"}`;
      }
      return { id: g.id, nombre: g.id === "comida" ? "Súper" : g.nombre, monto, detalle }; // v134: el presupuesto de la semana es el súper
    }).filter(l =>
      // El préstamo desaparece cuando su saldo llega a 0
      l.id !== this.ID_GASTO_PRESTAMO || Datos.saldoDeuda(this.ID_DEUDA_PRESTAMO) > 0
    );
    const total = lineas.reduce((s, l) => s + l.monto, 0);
    return { lineas, total };
  },

  montoDe(lineas, id) {
    const l = lineas.find(x => x.id === id);
    return l ? l.monto : 0;
  },

  // Horas para el plan: las proyectadas del próximo cheque (Bloque 7),
  // salvo que las haya cambiado a mano para ese mismo periodo.
  horasEfectivas(plan) {
    const auto = Jornadas.horasParaPlan();
    if (auto && plan.horasManualPeriodo !== auto.periodo) {
      return { horas: auto.horas, auto: true, sugeridas: auto.horas, registrados: auto.registrados, libres: auto.libres };
    }
    return { horas: plan.horas, auto: false, sugeridas: auto ? auto.horas : null };
  },

  // Horas de enfermedad dentro de las horas del cheque (solo para el periodo actual)
  enfermedadEfectiva(plan) {
    const auto = Jornadas.horasParaPlan();
    return auto && plan.enfermedadPeriodo === auto.periodo ? Math.max(0, plan.enfermedad || 0) : 0;
  },

  // Bloque 10: ingresos registrados con fecha en la semana actual (lunes a domingo)
  ingresoReal() {
    const lunes = this.claveSemana();
    const [a, m, d] = lunes.split("-").map(Number);
    const dom = new Date(a, m - 1, d + 6);
    const p = n => String(n).padStart(2, "0");
    const domingo = `${dom.getFullYear()}-${p(dom.getMonth() + 1)}-${p(dom.getDate())}`;
    const lista = Almacen.leerMovimientos()
      // El cheque de esta semana: el de su día de cobro (uno anotado tarde el lunes es de la semana anterior). "Otro ingreso" no cuenta
      .filter(x => esCheque(x) && Jornadas.cobroDeCheque(x.fecha) === Jornadas.cobroDeCheque(domingo))
      .sort((x, y) => (x.fecha + x.creado).localeCompare(y.fecha + y.creado));
    return { lista, total: redondear(lista.reduce((s, x) => s + x.monto, 0)) };
  },

  // ---------- Colchón y reparto del extra (ajuste al Bloque 11) ----------
  DEUDAS_PRIMERO: ["deudaRenta", "deudaInternet"], // renta atrasada y luego internet atrasado

  metaColchon() {
    const c = Datos.actual.colchon;
    if (c && typeof c.meta === "number") return c.meta;
    // Sin meta en mis datos: lo que falta en una semana mala (gastos fijos − semana mala)
    return Math.max(0, redondear(this.gastosFijos().total - Datos.actual.ingresos.semanaMala.netoMinimo));
  },

  // Deudas con prioridad (Bloque 4), en su orden
  deudasEnOrden() {
    return Datos.todoLoQueDebes()
      .filter(d => !d.automatico && d.prioridad != null && !(d.tarjeta && d.monto <= 0.005)) // una tarjeta, solo por lo que ya debía
      .sort((a, b) => a.prioridad - b.prioridad);
  },

  // ---------- Mi aporte: cuánto de lo que sobra se manda a deudas/colchón y a cuáles ----------
  // Se guarda en el plan: aporte = { modo: "todo" | "porcentaje" | "fijo", valor, orden: [ids] | null, excluidas: [ids] }
  //   · modo "todo" (como siempre): todo lo que sobra. "porcentaje": ese % de lo que sobra. "fijo": ese monto por cheque
  //     (o menos, si no sobra tanto).
  //   · orden: el orden de las deudas que eliges (null = el de siempre: renta atrasada, internet atrasado, y luego por prioridad).
  //   · excluidas: deudas a las que NO aportas con lo que sobra (la fecha de libertad no las cuenta).
  aporte() {
    const a = Almacen.leerPlan().aporte || {};
    return { modo: ["porcentaje", "fijo"].includes(a.modo) ? a.modo : "todo", valor: Math.max(0, Number(a.valor) || 0),
             orden: Array.isArray(a.orden) && a.orden.length ? a.orden : null, excluidas: Array.isArray(a.excluidas) ? a.excluidas : [] };
  },

  montoAporte(sobra, ap = this.aporte()) {
    const s = Math.max(0, sobra);
    if (ap.modo === "porcentaje") return redondear(s * Math.min(100, ap.valor) / 100);
    if (ap.modo === "fijo") return redondear(Math.min(s, ap.valor));
    return s;
  },

  // Frase para mostrar lo que supone la cuenta
  textoAporte(ap = this.aporte()) {
    if (ap.modo === "porcentaje") return ap.valor >= 100 ? "todo lo que te sobra" : `el ${ap.valor} % de lo que te sobra`;
    if (ap.modo === "fijo") return `${dineroCorto(ap.valor)} por cheque (o menos, si no sobra tanto)`;
    return "todo lo que te sobra";
  },

  // Orden en que se reparte (el que elegiste o el de siempre), solo con los ids de "orden"/"saldos"
  idsEnOrdenDeAporte(orden, saldos, ap = this.aporte()) {
    const basico = [...this.DEUDAS_PRIMERO, ...orden.map(d => d.id).filter(id => !this.DEUDAS_PRIMERO.includes(id))];
    if (!ap.orden) return null;
    return [...ap.orden.filter(id => basico.includes(id)), ...basico.filter(id => !ap.orden.includes(id))];
  },

  // Reparte el dinero extra (lo que sobra), según "Mi aporte":
  //   por defecto: 1) renta atrasada, 2) internet atrasado,
  //   3) colchón: el % elegido hasta llegar a la meta (lleno = no recibe nada),
  //   4) lo demás a las deudas en su orden (préstamo del amigo, luego plan de luz).
  //   con un orden elegido: primero el % al colchón y luego las deudas en el orden que pusiste.
  // "saldos" ({ id: saldo }) se va restando. Devuelve { deudas: { id: monto }, aColchon, resto }.
  repartirExtra(extra, { pct, colchon, meta, saldos, orden }) {
    const ap = this.aporte();
    const sobra = Math.max(0, extra);
    let E = this.montoAporte(sobra, ap);
    const noAportado = redondear(sobra - E);
    const deudas = {};
    const pagar = id => {
      if (ap.excluidas.includes(id)) return;
      const m = Math.min(E, Math.max(0, saldos[id] || 0));
      if (m > 0.005) { deudas[id] = (deudas[id] || 0) + m; saldos[id] -= m; E -= m; }
    };
    let aColchon = 0;
    const alColchon = () => {
      if (colchon < meta && E > 0) {
        aColchon = Math.min(E * pct, meta - colchon);
        E -= aColchon;
      }
    };
    const propio = this.idsEnOrdenDeAporte(orden, saldos, ap);
    if (propio) {
      alColchon();
      propio.forEach(pagar);
    } else {
      this.DEUDAS_PRIMERO.forEach(pagar);
      alColchon();
      orden.filter(d => !this.DEUDAS_PRIMERO.includes(d.id)).forEach(d => pagar(d.id));
    }
    return { deudas, aColchon, resto: E + noAportado };
  },

  // "Ya puedes pagarle a tu amigo": renta e internet atrasados en 0 y colchón lleno
  puedePagarAmigo(colchon) {
    return this.DEUDAS_PRIMERO.every(id => Datos.saldoReparto(id) <= 0.005)
      && colchon >= this.metaColchon() - 0.005
      && Datos.saldoDeuda("deudaAmigo") > 0.005;
  },

  // Bloque 11: ingreso de "¿Y si cobro...?" solo para ver (no se guarda ni registra nada)
  vistaPrevia: null,

  calcular(opciones = {}) {
    const plan = Almacen.leerPlan();
    // Estimación con el cálculo del Bloque 7 (el mismo de proyeccion.js)
    const horasPlan = this.horasEfectivas(plan).horas;
    const enf = this.enfermedadEfectiva(plan);
    const estimado = { bruto: Jornadas.bruto(horasPlan, enf), neto: redondear(Jornadas.netoDeHoras(horasPlan, enf)) };
    // Si hay cheque real esta semana (y no pediste usar la estimación), manda el cheque real
    const real = this.ingresoReal();
    const usaReal = real.lista.length > 0 && plan.ignorarRealSemana !== this.claveSemana();
    const vista = opciones.vista && this.vistaPrevia ? this.vistaPrevia : null;
    const bruto = vista || usaReal ? null : estimado.bruto;
    const neto = vista ? vista.monto : usaReal ? real.total : estimado.neto;
    const { lineas, total } = this.gastosFijos();
    // Bloque 15: gastos planeados con fecha elegida en esta semana (lunes a domingo), sin comprar
    const lunes = this.claveSemana();
    const domingo = Jornadas.sumarDias(lunes, 6);
    const planeados = Vencimientos.entre(lunes, domingo).filter(i => i.planeado)
      .map(i => ({ nombre: i.nombre, fecha: i.fecha, monto: i.partes[0].monto }));
    const totalPlaneados = planeados.reduce((s, p) => s + p.monto, 0);
    const sobrante = neto - total - totalPlaneados;
    // Colchón: meta fija (mis datos); recibe su % solo después de renta e internet atrasados
    const meta = this.metaColchon();
    const pct = plan.porcentajeColchon / 100;
    const saldos = {};
    this.deudasEnOrden().forEach(d => { saldos[d.id] = Math.max(0, Datos.saldoReparto(d.id)); });
    const reparto = this.repartirExtra(sobrante, { pct, colchon: plan.sobres.colchon, meta, saldos, orden: this.deudasEnOrden() });
    const aColchon = sobrante > 0 ? reparto.aColchon : 0;
    const aDeudas = sobrante > 0 ? sobrante - aColchon : 0;
    const puedePagarAmigo = this.puedePagarAmigo(plan.sobres.colchon);
    const semanalRenta = this.montoDe(lineas, "renta");
    // Servicios: las facturas de mis datos y los pagos fijos que agregué (lo mismo que va en el sobre de servicios)
    const semanalServicios = [...Vencimientos.facturasDeDatos().map(g => g.id), ...lineas.filter(l => l.id.startsWith("pf-")).map(l => l.id)]
      .reduce((s, id) => s + this.montoDe(lineas, id), 0);
    return { plan, bruto, neto, estimado, horasPlan, lineas, total, sobrante, meta, aColchon, aDeudas,
             semanalRenta, semanalServicios, usaReal, real, vista, puedePagarAmigo, planeados, totalPlaneados };
  },

  // Lunes de la semana actual (AAAA-MM-DD), para no apartar dos veces
  claveSemana(fecha = new Date()) {
    const d = new Date(fecha);
    const dia = (d.getDay() + 6) % 7; // lunes = 0
    d.setDate(d.getDate() - dia);
    const p = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  },

  // ---------- Sobre de Renta y pagos de deuda ----------
  cuantoDescontarDeRenta(mov) {
    if (mov.tipo !== "pagoDeuda" || mov.deudaId !== this.ID_DEUDA_RENTA) return 0;
    // Lo atrasado (o un pago planeado a lo atrasado) no sale del sobre de la renta del mes que viene
    if (mov.rentaMes === "atrasada" || (mov.vencimiento || "").startsWith("plandeuda-")) return 0;
    return redondear(Math.min(mov.monto, Almacen.leerPlan().sobres.renta));
  },

  // Poner dinero en el colchón desde el +. No cambia "Tengo": es el mismo dinero, solo se aparta (y deja de contar como libre).
  // Devuelve un texto de error, o null si se guardó.
  aColchon(monto) {
    monto = redondear(monto);
    if (!(monto > 0)) return "Escribe el monto.";
    const plan = Almacen.leerPlan();
    const fuera = redondear(Dinero.actual() - plan.sobres.colchon);
    if (monto > fuera + 0.005) return `Solo tienes ${dinero(Math.max(0, fuera))} fuera de emergencias.`;
    plan.sobres.colchon = redondear(plan.sobres.colchon + monto);
    Almacen.guardarPlan(plan);
    Pantalla.actualizar();
    avisarCambioMovimientos();
    Pantalla.aviso(`Emergencias: +${dineroCorto(monto)}. Ahora tienes ${dineroCorto(plan.sobres.colchon)} en emergencias.`, 6000, {
      texto: "Deshacer", fn: () => {
        const p = Almacen.leerPlan();
        p.sobres.colchon = redondear(Math.max(0, p.sobres.colchon - monto));
        Almacen.guardarPlan(p);
        Pantalla.actualizar();
        avisarCambioMovimientos();
      } });
    return null;
  },

  moverSobreRenta(cantidad) {
    if (!cantidad) return;
    const plan = Almacen.leerPlan();
    plan.sobres.renta = redondear(Math.max(0, plan.sobres.renta + cantidad));
    Almacen.guardarPlan(plan);
  },

  // ---------- Sobre de Servicios y gastos del mes (Bloque 5) ----------
  CATEGORIAS_SERVICIOS: ["Teléfono", "Luz", "Internet"],

  cuantoDescontarDeServicios(mov) {
    // También los pagos fijos que agregué yo, pagados con "Ya lo pagué" (su vencimiento empieza con "pf-")
    const propio = typeof mov.vencimiento === "string" && mov.vencimiento.startsWith("pf-");
    if (mov.tipo !== "gasto" || !(this.CATEGORIAS_SERVICIOS.includes(mov.categoria) || propio)) return 0;
    return redondear(Math.min(mov.monto, Almacen.leerPlan().sobres.servicios));
  },

  moverSobreServicios(cantidad) {
    if (!cantidad) return;
    const plan = Almacen.leerPlan();
    plan.sobres.servicios = redondear(Math.max(0, plan.sobres.servicios + cantidad));
    Almacen.guardarPlan(plan);
  },

  // ---------- Esta semana, con la cuenta día por día (proyeccion.js, 3 meses) ----------
  // Libre = lo que puedes gastar HOY sin que ningún día de los próximos 3 meses quede bajo cero.
  //   (Antes se medía desde el cheque de esta semana: de lunes a jueves decía "libre" con dinero que todavía no tenías.)
  // Llega libre = lo que se suma a lo libre cuando cobres el cheque de esta semana.
  // Guárdalo = lo que queda al final de la semana y hace falta más adelante.
  // Libre + llega libre + guárdalo = lo que queda el domingo.
  DIAS_ADELANTE: 92,

  // Para qué se lleva lo guardado: sigue la cuenta día por día después de "despuesDe" y, en cada pago, primero usa los
  // cheques que ya llegaron; solo lo que no alcanza sale de S (lo guardado). Devuelve cada pago con lo que se lleva.
  coberturaDesde(pr, fechas, S, despuesDe, chequeSig) {
    const cobertura = [];
    let C = 0, hasta = null;
    for (const f of fechas.filter(x => x > despuesDe)) {
      if (S <= 0.005) break;
      const ls = pr.porDia[f].lineas;
      C = redondear(C + ls.filter(l => l.monto > 0).reduce((s, l) => s + l.monto, 0));
      const salen = ls.filter(l => l.monto < 0 && l.tipo !== "simulado");
      const total = redondear(-salen.reduce((s, l) => s + l.monto, 0));
      const deCheques = Math.min(C, total);
      C = redondear(C - deCheques);
      let deGuardado = redondear(Math.min(S, total - deCheques));
      if (deGuardado <= 0.005) continue;
      S = redondear(S - deGuardado);
      hasta = f;
      // Lo que sale de lo guardado se cuenta primero en lo más importante del día (la renta, luego por prioridad)
      [...salen].sort((a, b) => a.orden - b.orden).forEach(l => {
        if (deGuardado <= 0.005) return;
        const usa = redondear(Math.min(-l.monto, deGuardado));
        deGuardado = redondear(deGuardado - usa);
        const cheques = pr.cheques.filter(c => c > despuesDe && c <= f);
        cobertura.push({ ...l, fecha: f, monto: redondear(-l.monto), deGuardado: usa, cheques,
                         completo: usa >= -l.monto - 0.005, antesDelCheque: !chequeSig || f < chequeSig });
      });
    }
    return { cobertura, hasta };
  },

  semanaReal() {
    const hoyClave = hoy();
    const lunes = this.claveSemana();
    const domingo = Jornadas.sumarDias(lunes, 6);
    const pr = Proyeccion.calcular({ horizonte: this.DIAS_ADELANTE });
    const fechas = Object.keys(pr.porDia).sort();
    const delaSemana = fechas.filter(f => f <= domingo).flatMap(f => pr.porDia[f].lineas.map(l => ({ ...l, fecha: f })));
    const entra = delaSemana.filter(l => l.monto > 0);
    const gastos = delaSemana.filter(l => l.monto < 0);
    const desde = (entra.find(l => l.tipo === "cheque") || {}).fecha || hoyClave;
    const minDe = arr => arr.reduce((m, f) => !m || pr.porDia[f].saldoFin < m.saldo ? { fecha: f, saldo: pr.porDia[f].saldoFin } : m, null);
    const antes = minDe(fechas.filter(f => f < desde));
    const despues = minDe(fechas.filter(f => f >= desde));
    const todo = minDe(fechas);
    const finSemana = pr.porDia[domingo] ? pr.porDia[domingo].saldoFin : pr.porDia[fechas[fechas.length - 1]].saldoFin;
    const libreCheque = redondear(Math.max(0, despues ? despues.saldo : 0)); // libre desde el cheque de esta semana
    // v156 · Un cheque que toca hoy o que ya pasó y no has anotado todavía no es dinero que tienes: lo de hoy sale solo de lo que hay,
    // sin lo que ese cheque paga (la comida y el transporte de la semana que sigue, y los aportes). Lo demás se dice aparte: "+$X cuando anotes tu cheque".
    const deHoy = pr.porDia[hoyClave] ? pr.porDia[hoyClave].lineas : [];
    const sinAnotar = deHoy.some(l => l.tipo === "cheque");
    const sinCheque = sinAnotar ? redondear(pr.inicial + deHoy.filter(l => l.tipo !== "cheque" && l.tipo !== "aporte" && !l.delCheque).reduce((s, l) => s + l.monto, 0)) : Infinity;
    const libre = redondear(Math.max(0, Math.min(libreCheque, todo ? todo.saldo : 0, sinCheque)));
    const llegaLibre = redondear(Math.max(0, libreCheque - libre));
    const guardar = redondear(Math.max(0, finSemana - libreCheque));
    // ¿Para qué se guarda? Se sigue la cuenta después del domingo: cada pago se paga primero con los cheques que ya
    // llegaron y solo lo que no alcanza sale de lo guardado. Así cada fila dice cuánto de lo guardado se lleva,
    // y la suma de las filas es lo guardado.
    const chequeSig = (pr.cheques.filter(f => f > hoyClave)[0]) || null;
    const { cobertura, hasta } = this.coberturaDesde(pr, fechas, guardar, domingo, chequeSig);
    const para = cobertura; // (nombre anterior)
    let hueco = null;
    if (despues && despues.saldo < -0.005) {
      const q = Proyeccion.quienFalta(pr, despues.fecha);
      hueco = { fecha: despues.fecha, falta: redondear(-despues.saldo), pago: Proyeccion.lista(q.cortos) + (q.rentaCubierta ? "; la renta sí se cubre" : "") };
    }
    return { pr, lunes, domingo, desde, inicial: pr.inicial, entra, gastos, apretado: todo,
             totalGastos: redondear(-gastos.reduce((s, l) => s + l.monto, 0)), finSemana, libre, llegaLibre, libreCheque, guardar, sinAnotar, sinCheque,
             para, cobertura, coberturaHasta: hasta, chequeSig, hueco,
             huecoAntes: antes && antes.saldo < -0.005 ? { fecha: antes.fecha, falta: redondear(-antes.saldo) } : null };
  },

  // v132 · Una línea bajo "Puedes gastar" que dice por qué es ese número. Siempre una sola; no cambia la cuenta.
  motivoLibre(sem = this.semanaReal()) {
    const ap = sem.apretado, llega = `+${dinero(sem.llegaLibre)} ${sem.sinAnotar ? "cuando anotes tu cheque" : `el ${Futuro.dia(sem.desde).split(" ")[0]}, cuando cobres`}`;
    if (!(sem.libre > 0.005)) {
      const f = Proyeccion.faltante(sem.pr); // el más cercano
      if (f) {
        const cuando = f.fecha === hoy() ? "Hoy" : f.fecha === Jornadas.sumarDias(hoy(), 1) ? "Mañana" : `El ${Futuro.diaCorto(f.fecha)}`;
        return `${cuando} te faltan ${dinero(f.falta)} para ${/^renta/i.test(f.cortos[0] || "") ? "la " : ""}${Proyeccion.lista(f.cortos)}`;
      }
      if (sem.llegaLibre > 0.005) return llega;
      return `Todo lo que tienes ya va para tus pagos${sem.pr.lineas.some(l => l.tipo === "aporte") ? " y aportes" : ""}`;
    }
    if (sem.llegaLibre > 0.005) return llega;
    if (!ap) return "";
    return ap.fecha === hoy() ? "Más que eso y te falta hoy" : `Más que eso y te falta el ${Futuro.diaCorto(ap.fecha)}`;
  },

  // v156 · Deudas sin ningún pago en la cuenta: no se restan de "Puedes gastar" ni de Futuro, así que se dicen al lado.
  // El préstamo semanal, la deuda que se paga con una factura y lo que ya tiene fecha no entran. De un plan que no cubre todo, lo que falta.
  sinPlan() {
    const h = hoy(), pagados = Vencimientos.pagados(), puesto = {}, mov = Vencimientos.movidos();
    Vencimientos.pagosPlaneadosDeuda(Vencimientos.desdeVencidos(h), Jornadas.sumarDias(h, 730), pagados).forEach(({ item }) => {
      if (!pagados.has(item.partes[0].clave)) puesto[item.deudaId] = (puesto[item.deudaId] || 0) + item.partes[0].monto; });
    const conFactura = new Set(Vencimientos.facturasDeDatos().map(g => g.deudaPlan).filter(Boolean));
    const lista = Datos.deudas().filter(d => d.id !== this.ID_DEUDA_PRESTAMO && !conFactura.has(d.id) && !(d.venceInmediato && mov[`${d.id}@inmediato`]))
      .map(d => ({ id: d.id, nombre: d.nombre, monto: redondear(Math.max(0, Datos.saldoReparto(d.id)) - (puesto[d.id] || 0)) })).filter(d => d.monto > 0.005);
    return { lista, total: redondear(lista.reduce((s, d) => s + d.monto, 0)) };
  },

  // v156 · "Mi aporte" en cero: nada de lo que sobra va a deudas, por eso sus fechas no llegan
  sinAporte(ap = this.aporte()) { return (ap.modo === "fijo" || ap.modo === "porcentaje") && !(Number(ap.valor) > 0); },

  // Sugerencia (no se asume) de a dónde podría ir lo libre: renta atrasada → internet → colchón → amigo → luz
  sugerenciaLibre(libre) {
    if (!(libre > 0.005)) return [];
    const plan = Almacen.leerPlan();
    const orden = this.deudasEnOrden();
    const saldos = {};
    orden.forEach(d => { saldos[d.id] = Math.max(0, Datos.saldoReparto(d.id)); });
    const r = this.repartirExtra(libre, { pct: plan.porcentajeColchon / 100, colchon: plan.sobres.colchon, meta: this.metaColchon(), saldos, orden });
    const lista = [];
    this.DEUDAS_PRIMERO.forEach(id => { if (r.deudas[id]) lista.push({ nombre: orden.find(d => d.id === id).nombre, monto: r.deudas[id] }); });
    if (r.aColchon > 0) lista.push({ nombre: "Emergencias", monto: r.aColchon });
    orden.filter(d => !this.DEUDAS_PRIMERO.includes(d.id) && r.deudas[d.id]).forEach(d => lista.push({ nombre: d.nombre, monto: r.deudas[d.id] }));
    return lista.map(x => ({ ...x, monto: redondear(x.monto) }));
  },

  // Sobres: lo guardado y la meta de cada uno
  sobresMetas() {
    const sob = Almacen.leerPlan().sobres;
    const hoyClave = hoy();
    const sig = Proyeccion.rentaMeses(hoyClave, Jornadas.sumarDias(hoyClave, 62)).find(c => c.pendiente > 0.005);
    const mes = f => Jornadas.aFecha(f).toLocaleDateString("es", { month: "long" });
    const facturas = Vencimientos.entre(hoyClave, Jornadas.sumarDias(hoyClave, 29))
      .filter(i => Vencimientos.esFactura(i))
      .map(i => ({ nombre: i.nombre, fecha: i.fecha, monto: redondear(i.partes.filter(p => !p.pagado).reduce((s, p) => s + p.monto, 0)) }))
      .filter(f => f.monto > 0.005);
    return {
      renta: { guardado: sob.renta, meta: sig ? sig.pendiente : 0, cuando: sig ? (sig.meta < hoyClave ? hoyClave : sig.meta) : null,
               vence: sig ? sig.fecha : null, nombre: sig ? `Renta de ${mes(sig.fecha)}` : "" },
      servicios: { guardado: sob.servicios, meta: redondear(facturas.reduce((s, f) => s + f.monto, 0)), facturas },
      colchon: { guardado: sob.colchon, meta: this.metaColchon() }
    };
  },

  // Cuánto apartar: de lo que hay que guardar, lo que va para la renta y las facturas (en orden de fecha),
  // menos lo que ya está en cada sobre
  cuantoApartar(sem = this.semanaReal(), so = this.sobresMetas()) {
    // Se cuenta desde HOY (no desde el domingo de esta semana): así la renta que vence el viernes de esta misma semana
    // sigue contando el lunes mientras el sobre esté vacío. (Antes solo contaban los pagos después del domingo y, al
    // cambiar de semana, "apartar" caía a $0 con el sobre todavía vacío.) "Para después" no usa esto: sigue igual.
    const pr = sem.pr, hoyClave = hoy();
    const fechas = Object.keys(pr.porDia).sort();
    const libre = Math.max(0, Math.min(...fechas.map(f => pr.porDia[f].saldoFin)));
    const saldoHoy = pr.porDia[hoyClave] ? pr.porDia[hoyClave].saldoFin : pr.inicial;
    const S = redondear(Math.max(0, saldoHoy - libre));
    const { cobertura } = this.coberturaDesde(pr, fechas, S, hoyClave, sem.chequeSig);
    const servicios = new Set([...Vencimientos.facturasDeDatos().map(g => g.id), ...Almacen.leerPagosPropios().map(p => p.id)]);
    const objetivo = { renta: 0, servicios: 0 };
    cobertura.forEach(x => {
      if (x.id === "renta") objetivo.renta = redondear(objetivo.renta + x.deGuardado);
      else if (x.tipo === "pago" && servicios.has(x.id)) objetivo.servicios = redondear(objetivo.servicios + x.deGuardado);
    });
    return { renta: redondear(Math.max(0, objetivo.renta - so.renta.guardado)),
             servicios: redondear(Math.max(0, objetivo.servicios - so.servicios.guardado)) };
  },

  // ---------- Acciones ----------
  async apartar() {
    const ap = this.cuantoApartar();
    if (ap.renta + ap.servicios <= 0.005) return;
    const total = redondear(ap.renta + ap.servicios);
    const tengo = Dinero.actual();
    const cheque = (Proyeccion.calcular().chequesInfo || []).find(c => c.fecha >= hoy());
    // Si hoy no tienes todo eso, no se dice "es dinero que ya tienes": se dice de dónde sale
    const nota = tengo + 0.005 >= total ? "Es dinero que ya tienes: no mueve dinero, solo lo marca como apartado."
      : `Hoy tienes ${dineroCorto(Math.max(0, tengo))}. Esto sale ${cheque ? `del cheque del ${Futuro.diaCorto(cheque.fecha).toLowerCase()}` : "de tu próximo cheque"}; no mueve dinero, solo lo marca.`;
    const ok = await preguntar({ titulo: "¿Apartar lo de esta semana?",
      filas: [["Renta", `+${dineroCorto(ap.renta)}`], ["Servicios", `+${dineroCorto(ap.servicios)}`]], nota },
      `Apartar ${dineroCorto(total)}`, "Ahora no");
    if (!ok) return;
    const plan = Almacen.leerPlan();
    plan.sobres.renta = redondear(plan.sobres.renta + ap.renta);
    plan.sobres.servicios = redondear(plan.sobres.servicios + ap.servicios);
    plan.ultimaSemanaApartada = this.claveSemana();
    Almacen.guardarPlan(plan);
    this.mostrar();
    Pantalla.aviso("Apartado");
  },

  // ---------- Pantalla ----------
  abrir() {
    const plan = Almacen.leerPlan();
    $("p-horas").value = this.horasEfectivas(plan).horas;
    $("p-porcentaje").value = plan.porcentajeColchon;
    $("p-cobre").value = "";
    $("p-cobre-error").textContent = "";
    $("p-cobre-pregunta").hidden = true;
    $("pantalla-inicio").hidden = true;
    $("pantalla-plan").hidden = false;
    window.scrollTo(0, 0);
    this.mostrar();
  },

  cerrar() {
    this.vistaPrevia = null; // la vista previa es solo para ver
    $("pantalla-plan").hidden = true;
    $("pantalla-inicio").hidden = false;
    window.scrollTo(0, 0);
  },

  mostrar() {
    const c = this.calcular({ vista: true });

    // 1. Ingreso
    const origen = this.horasEfectivas(c.plan);
    $("p-enfermedad").value = this.enfermedadEfectiva(c.plan) || 0;
    $("p-horas-origen").innerHTML = origen.auto
      ? (origen.registrados ? "Basado en tus días anotados" : "Basado en tus días de trabajo") +
        (origen.libres ? ` (${origen.libres} ${origen.libres === 1 ? "día libre" : "días libres"})` : "")
      : origen.sugeridas != null
        ? `Lo cambiaste a mano. <button id="p-usar-dias" class="enlace">Usar mis días anotados (${origen.sugeridas} h)</button>`
        : "";
    $("p-ingreso-origen").innerHTML = c.usaReal
      ? `Basado en tu cheque real: <strong>${dinero(c.real.total)}</strong>
         <button id="p-usar-estimacion" class="enlace">Usar estimación otra vez</button>`
      : c.real.lista.length
        ? `Basado en tu estimación <button id="p-usar-real" class="enlace">Usar mi cheque real (${dinero(c.real.total)})</button>`
        : "Basado en tu estimación";
    $("p-ingreso-origen").className = "origen-ingreso" + (c.usaReal ? " real" : "");
    $("p-neto-nombre").textContent = c.usaReal ? "Ingreso real de la semana" : "Neto esperado";
    if (c.vista) {
      $("p-ingreso-origen").innerHTML = `Vista previa: ¿Y si cobro ${dinero(c.vista.monto)}? (${escapar(c.vista.nombre)}).
        No se anotó nada. <button id="p-quitar-vista" class="enlace">Quitar vista previa</button>`;
      $("p-ingreso-origen").className = "origen-ingreso vista";
      $("p-neto-nombre").textContent = "Ingreso (vista previa)";
    }
    $("p-bruto").textContent = c.bruto == null ? "—" : dinero(c.bruto);
    $("p-cuenta").textContent = Proyeccion.textoCuenta(Proyeccion.calcular(), Jornadas.periodoProximoCheque().cobro);
    $("p-neto").textContent = dinero(c.neto);
    // Si manda el cheque real (o la vista previa), la estimación con las horas se sigue mostrando aparte
    const muestraEstimado = c.usaReal || !!c.vista;
    $("p-estimado-fila").hidden = !muestraEstimado;
    if (muestraEstimado) {
      $("p-estimado-nombre").textContent = `Estimación con ${c.horasPlan} h`;
      $("p-estimado").textContent = dinero(c.estimado.neto);
    }

    // Promedio semanal (solo referencia)
    $("p-gastos").innerHTML = c.lineas.map(l => `
      <li><span>${escapar(l.nombre)}${l.detalle ? `<span class="detalle">${l.detalle}</span>` : ""}</span>
          <span>${dinero(l.monto)}</span></li>`).join("") +
      `<li class="total"><span>Total</span><span>${dinero(c.total)}</span></li>`;
    $("p-sobrante").textContent = `Con el promedio: ingreso ${dinero(c.neto)} − gastos ${dinero(c.total)} = ${c.sobrante < 0 ? "−" : ""}${dinero(Math.abs(c.sobrante))}.`;

    // 2. Esta semana: con la misma cuenta de Mi futuro (día por día, 3 meses adelante)
    const sem = this.semanaReal();
    this._sem = sem;
    $("p-semana-rango").textContent = `Del ${Jornadas.textoDia(sem.lunes).toLowerCase()} al ${Jornadas.textoDia(sem.domingo).toLowerCase()}. Misma cuenta que Futuro.`;
    const fila = l => `<li><span>${escapar(l.nombre)}<span class="detalle">${Futuro.diaCorto(l.fecha)}</span></span><span>${dinero(Math.abs(l.monto))}</span></li>`;
    $("p-semana").innerHTML = `
      <ul class="resumen">
        <li><span>Dinero que tengo hoy</span><span>${Futuro.plata(sem.inicial)}</span></li>
        ${sem.entra.map(l => `<li><span>${escapar(l.nombre)}<span class="detalle">${Futuro.diaCorto(l.fecha)}</span></span><span class="ok">+${dinero(l.monto)}</span></li>`).join("")}
      </ul>
      <h3 class="pc-sub">Lo que falta pagar de aquí al domingo</h3>
      <ul class="resumen">${sem.gastos.map(fila).join("") || '<li class="vacio">Nada más esta semana.</li>'}
        <li class="total"><span>Total por pagar</span><span>${dinero(sem.totalGastos)}</span></li></ul>
      ${sem.huecoAntes ? `<p class="pc-hueco">Antes del cheque del ${Futuro.dia(sem.desde)} te faltan ${dinero(sem.huecoAntes.falta)} (el ${Futuro.dia(sem.huecoAntes.fecha)}).</p>` : ""}
      <div class="p-reparto">
        <div class="p-guardar">
          <span>Guárdalo para más adelante</span><strong>${dinero(sem.guardar)}</strong>
          ${sem.guardar > 0.005 && sem.cobertura.length ? `<p class="estado">Esto es lo que tus próximos cheques no alcanzan a cubrir:</p>
          <ul class="resumen p-cobertura">${sem.cobertura.map(x => {
            const chq = x.cheques.length ? `tus cheques del ${Futuro.listaDias(x.cheques)}` : "";
            const nota = x.completo
              ? `<span class="detalle">${x.antesDelCheque ? "vence antes de tu próximo cheque: sale todo de lo que guardas" : "sale todo de lo que guardas"}</span>`
              : `<span class="detalle">de ${dinero(x.monto)}: el resto lo pagan ${chq || "tus cheques"}</span>`;
            return `<li><span>${escapar(x.nombre)}<span class="detalle">${Futuro.diaCorto(x.fecha)}</span>${nota}</span><span>${dinero(x.deGuardado)}</span></li>`; }).join("")}</ul>
          <p class="estado">Lo demás de esos días (facturas, súper, transporte) ya lo pagan tus cheques.</p>` : ""}
        </div>
        <div class="p-libre ${sem.libre > 0.005 ? "" : "cero"}">
          <span>Puedes gastar</span><strong>${dinero(sem.libre)}</strong>
          <p class="estado">Lo puedes gastar hoy sin que ningún día de los próximos 3 meses quede bajo cero.</p>
          ${sem.llegaLibre > 0.005 ? `<p class="estado">Cuando cobres el ${Futuro.dia(sem.desde)} se suman <b>${dinero(sem.llegaLibre)}</b> libres más.</p>` : ""}
        </div>
      </div>
      ${sem.hueco ? `<p class="pc-hueco">Aunque guardes todo, el ${Futuro.dia(sem.hueco.fecha)} te faltan ${dinero(sem.hueco.falta)} para ${escapar(sem.hueco.pago)}.</p>` : ""}`;

    // 3. Colchón
    const ahorrado = c.plan.sobres.colchon;
    if (document.activeElement !== $("p-colchon")) $("p-colchon").value = ahorrado;
    $("p-meta").textContent = dinero(c.meta);
    const avance = c.meta > 0 ? Math.min(1, ahorrado / c.meta) : 1;
    $("p-barra").style.setProperty("--p", avance);
    $("p-barra-texto").textContent =
      `${Math.round(avance * 100)}% — llevas ${dinero(ahorrado)} de ${dinero(c.meta)}`;

    // 4. Sugerencia para lo libre (no se asume: tú decides)
    const sug = this.sugerenciaLibre(sem.libre);
    $("p-sugerencia").innerHTML = sem.libre > 0.005
      ? (sug.length ? `<p class="nota-sobre">Si quieres, de tus ${dinero(sem.libre)} libres podrías mandar:</p>
          <ul class="resumen">${sug.map(x => `<li><span>${escapar(x.nombre)}</span><span>${dinero(x.monto)}</span></li>`).join("")}</ul>
          <p class="estado">Solo es una sugerencia: no se aparta ni se paga nada. Si decides pagar una deuda varias semanas, usa "Planear pagos" en Debo.</p>`
        : `<p class="nota-sobre">No tienes deudas pendientes para sugerir.</p>`)
      : `<p class="nota-sobre">Esta semana no hay dinero libre para deudas o emergencias.</p>`;
    $("p-amigo").hidden = !c.puedePagarAmigo;

    // Sobres: lo guardado y la meta de cada uno
    const so = this.sobresMetas();
    const ap = this.cuantoApartar(sem, so);
    const corto = f => f ? Futuro.diaCorto(f).toLowerCase() : "";
    const tarjeta = (titulo, guardado, meta, derecha, nota) => {
      const av = meta > 0 ? Math.min(1, guardado / meta) : 1;
      return `<div class="p-sobre">
        <div class="sobre-cabeza"><span class="sobre-nombre">${titulo}</span><span class="sobre-meta">${derecha}</span></div>
        <div class="sobre-cifras"><strong>${guardado >= meta - 0.005 && meta > 0 ? "✓ " : ""}${dineroCorto(guardado)}</strong><span>de ${dineroCorto(meta)}</span></div>
        <div class="barra"><div class="barra-relleno" style="--p:${av}"></div></div>
        ${nota ? `<p class="estado">${nota}</p>` : ""}
      </div>`;
    };
    const quedan = (meta, guardado) => Math.max(0, meta - guardado);
    $("p-sobres").innerHTML =
      tarjeta("Renta", so.renta.guardado, so.renta.meta, so.renta.cuando ? `meta ${corto(so.renta.cuando)}` : "",
        so.renta.cuando ? `Quedan ${dineroCorto(quedan(so.renta.meta, so.renta.guardado))}${ap.renta > 0.005 ? ` · ${dineroCorto(ap.renta)} esta semana` : ""}` : "No hay renta pendiente.") +
      tarjeta("Servicios", so.servicios.guardado, so.servicios.meta, "próx. 30 días",
        so.servicios.facturas.length ? so.servicios.facturas.map(f => `${escapar(f.nombre)} ${dineroCorto(f.monto)}`).join(" · ") : "No hay facturas en los próximos 30 días.") +
      tarjeta("Emergencias", so.colchon.guardado, so.colchon.meta, "", "");
    $("apartar").disabled = !!c.vista || ap.renta + ap.servicios <= 0.005;
    $("apartar").textContent = ap.renta + ap.servicios > 0.005 ? `Apartar lo de esta semana · ${dineroCorto(ap.renta + ap.servicios)}` : "Apartar lo de esta semana";
    $("apartar-texto").textContent = c.vista ? "Quita la vista previa para apartar."
      : ap.renta + ap.servicios > 0.005 ? `Esta semana apartarías: renta ${dinero(ap.renta)} y servicios ${dinero(ap.servicios)} (lo que la cuenta dice que hay que guardar).`
      : "Ya tienes marcado lo de esta semana.";
  },

  // Guarda un campo numérico del plan al escribir
  alCambiar(campo, entrada, min, max) {
    const valor = Number(entrada.value);
    if (entrada.value.trim() === "" || isNaN(valor)) return;
    const plan = Almacen.leerPlan();
    const limpio = Math.min(max, Math.max(min, valor));
    if (campo === "colchon") plan.sobres.colchon = redondear(limpio);
    else plan[campo] = limpio;
    if (campo === "horas") {
      // Cambio a mano: vale para el periodo actual del próximo cheque
      const auto = Jornadas.horasParaPlan();
      plan.horasManualPeriodo = auto ? auto.periodo : null;
    }
    Almacen.guardarPlan(plan);
    this.mostrar();
  },

  // ---------- "Cobré esta semana" (Bloque 10) ----------
  // Registra el ingreso con la misma función que "Me pagaron" (registrarMovimiento, Bloque 2)
  cobre() {
    const txt = $("p-cobre").value.trim();
    const monto = redondear(Number(txt));
    $("p-cobre-error").textContent = "";
    if (txt === "") return ($("p-cobre-error").textContent = "Escribe cuánto cobraste.");
    if (!(monto > 0)) return ($("p-cobre-error").textContent = "El monto debe ser mayor que 0.");

    const { lista, total } = this.ingresoReal();
    if (!lista.length) return this.registrarCobro(monto);

    const ultimo = lista[lista.length - 1];
    const caja = $("p-cobre-pregunta");
    caja.innerHTML = `
      <p>Ya anotaste esta semana <strong>${dinero(total)}</strong>
        (${lista.map(x => `${dinero(x.monto)} el ${fechaCorta(x.fecha)}`).join(", ")}). ¿Qué quieres hacer?</p>
      <button class="boton-chico lleno" data-cobre="sumar">Sumar otro ingreso de ${dinero(monto)}</button>
      <button class="boton-chico" data-cobre="corregir">Corregir: cambiar ${dinero(ultimo.monto)} por ${dinero(monto)}</button>
      <button class="boton-chico" data-cobre="cancelar">Cancelar</button>`;
    caja.hidden = false;
    caja.onclick = e => {
      const opcion = e.target.closest("[data-cobre]");
      if (!opcion) return;
      caja.hidden = true;
      if (opcion.dataset.cobre === "sumar") this.registrarCobro(monto);
      if (opcion.dataset.cobre === "corregir") {
        // Corregir = borrar el anterior (queda marcado como borrado) y registrar el nuevo con su misma fecha
        Almacen.borrarMovimiento(ultimo.id);
        const mov = { tipo: "ingreso", tipoIngreso: "cheque", monto, fecha: ultimo.fecha };
        if (ultimo.horas != null) { mov.horas = ultimo.horas; mov.nota = ultimo.nota; mov.estimado = ultimo.estimado; }
        this.registrarCobro(monto, mov);
      }
    };
  },

  registrarCobro(monto, mov = { tipo: "ingreso", tipoIngreso: "cheque", monto, fecha: hoy() }) {
    if (!registrarMovimiento(mov)) {
      $("p-cobre-error").textContent = "No se pudo guardar en este dispositivo.";
      return;
    }
    // Un cobro nuevo vuelve a usar el cheque real
    const plan = Almacen.leerPlan();
    plan.ignorarRealSemana = null;
    Almacen.guardarPlan(plan);
    $("p-cobre").value = "";
    this.mostrar();
  },

  usarEstimacion(si) {
    const plan = Almacen.leerPlan();
    plan.ignorarRealSemana = si ? this.claveSemana() : null; // no borra ningún ingreso
    Almacen.guardarPlan(plan);
    this.mostrar();
  },

  iniciar() {
    $("p-cobre-guardar").addEventListener("click", () => this.cobre());
    $("p-ingreso-origen").addEventListener("click", e => {
      if (e.target.closest("#p-usar-estimacion")) this.usarEstimacion(true);
      if (e.target.closest("#p-usar-real")) this.usarEstimacion(false);
      if (e.target.closest("#p-quitar-vista")) { this.vistaPrevia = null; this.mostrar(); }
    });
    window.addEventListener("movimientos-cambiaron", () => {
      if (!$("pantalla-plan").hidden) this.mostrar();
    });
    $("volver").addEventListener("click", () => this.cerrar());
    $("apartar").addEventListener("click", () => this.apartar());
    $("p-horas-origen").addEventListener("click", e => {
      if (!e.target.closest("#p-usar-dias")) return;
      const plan = Almacen.leerPlan();
      plan.horasManualPeriodo = null;
      Almacen.guardarPlan(plan);
      $("p-horas").value = this.horasEfectivas(plan).horas;
      this.mostrar();
    });
    $("p-horas").addEventListener("input", e => this.alCambiar("horas", e.target, 0, 168));
    $("p-enfermedad").addEventListener("input", e => {
      const v = Number(e.target.value);
      if (e.target.value.trim() === "" || isNaN(v)) return;
      const plan = Almacen.leerPlan();
      plan.enfermedad = Math.min(168, Math.max(0, v));
      const auto = Jornadas.horasParaPlan();
      plan.enfermedadPeriodo = auto ? auto.periodo : null;
      Almacen.guardarPlan(plan);
      this.mostrar();
    });
    $("p-porcentaje").addEventListener("input", e => this.alCambiar("porcentajeColchon", e.target, 0, 100));
    $("p-colchon").addEventListener("input", e => this.alCambiar("colchon", e.target, 0, Infinity));
  }
};

if (Datos.actual) Plan.iniciar();
