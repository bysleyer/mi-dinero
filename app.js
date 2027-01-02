/*
 * MI DINERO - lógica de la app
 *  - Almacen (almacen.js): guarda/lee en el dispositivo.
 *  - Datos: cifras de mis-datos.json (o datos-ejemplo.js) + cálculos con los movimientos.
 *  - Formularios: "Me pagaron", "Gasté", "Pagué una deuda".
 *  - Pantalla: dibuja lo que se ve.
 */

// ---------- Utilidades ----------
// Negativos con el mismo signo del resto de la app ("−$5.00", no "$-5.00"); -0 y lo que redondea a cero salen "$0.00"
const dinero = n => {
  const t = Math.abs(Number(n)).toLocaleString("es-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (Number(n) < 0 && t !== "0.00" ? "−" : "") + "$" + t;
};
// Igual que dinero(), pero sin ".00" cuando no hay centavos ($60 en vez de $60.00), como en el concepto
const dineroCorto = n => { const t = dinero(n); return t.endsWith(".00") ? t.slice(0, -3) : t; };

// Redondeo a centavos robusto contra el error binario (1.005 -> 1.01, 0.285 -> 0.29); simétrico para negativos
const redondear = n => {
  const r = Math.sign(n) * Math.round(Number((Math.abs(n) * 100).toPrecision(15))) / 100;
  return r === 0 ? 0 : r;
};

// Tope de cualquier monto que se escribe (el mismo de la hoja "+"): sin esto 1e308 pasa a Infinity, el JSON lo guarda como null y el respaldo ya no se puede importar
const MONTO_MAX = 9999999.99;
// Texto del error si el monto (ya redondeado) no es un número finito dentro del tope; "" si está bien
const errorDeTope = m => !isFinite(m) || Math.abs(m) > MONTO_MAX ? `El monto no puede pasar de ${dinero(MONTO_MAX)}.` : "";

// Fecha de hoy en formato AAAA-MM-DD (hora local)
function hoy() {
  const d = new Date();
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function fechaCorta(iso) {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

function escapar(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const $ = id => document.getElementById(id);

// La versión de la app (VERSION_APP) está en version.js

// Ingreso de tipo "cheque" (el pago del trabajo). Los "Otro ingreso" no cuentan como cheque.
// Los ingresos viejos sin tipo se toman como cheque.
const esCheque = m => m.tipo === "ingreso" && m.tipoIngreso !== "otro";

// Pregunta "¿Seguro?" dentro de la app (no usa la ventana del navegador,
// que no funciona en algunos lugares, como las páginas de claude.ai).
// Devuelve una promesa: true si toca "Sí", false si toca "No".
// texto: un texto, o { titulo, filas: [[nombre, monto]], nota } para preguntas con montos (ej.: Apartar)
function preguntar(texto, si = "Sí", no = "No") {
  return new Promise(resolver => {
    const caja = $("pregunta");
    if (texto && typeof texto === "object") {
      $("pregunta-texto").innerHTML = `<span class="pq-titulo">${escapar(texto.titulo || "")}</span>` +
        (texto.filas || []).map(([n, v]) => `<span class="pq-fila"><span>${escapar(n)}</span><b>${escapar(v)}</b></span>`).join("") +
        (texto.nota ? `<span class="pq-nota">${escapar(texto.nota)}</span>` : "");
      $("pregunta-texto").classList.add("pq-con-filas");
    } else {
      $("pregunta-texto").textContent = texto;
      $("pregunta-texto").classList.remove("pq-con-filas");
    }
    $("pregunta-si").textContent = si;
    $("pregunta-no").textContent = no;
    caja.hidden = false;
    $("pregunta-si").focus();
    const cerrar = valor => {
      caja.hidden = true;
      $("pregunta-si").onclick = $("pregunta-no").onclick = null;
      resolver(valor);
    };
    $("pregunta-si").onclick = () => cerrar(true);
    $("pregunta-no").onclick = () => cerrar(false);
  });
}

// ---------- Datos ----------
const Datos = {
  actual: null,

  origen: null, // "propios" (mis-datos.json) o "ejemplo"

  // Devuelve las cifras a usar, o null si es la primera vez en este dispositivo
  base: null,   // mis datos tal como se cargaron (mis-datos.json o los de ejemplo)
  _cache: {},

  cargar() {
    const propios = Almacen.leerDatos();
    if (propios) {
      this.base = propios;
      this.origen = "propios";
    } else if (Almacen.leerConfig().usarEjemplo) {
      if (!window.DATOS_EJEMPLO) throw new Error("No se encontró datos-ejemplo.js.");
      this.base = window.DATOS_EJEMPLO;
      this.origen = "ejemplo";
    }
    if (this.base) { this.recargar(); this.iniciarCargosRenta(); }
    return this.actual;
  },

  // Bloque 17: aplica los cambios de "Datos fijos" que valen en una fecha (desde ≤ fecha)
  enFecha(fecha) {
    const cambios = Almacen.leerCambiosDatos()
      .filter(c => !c.deshecho && c.desde <= fecha && CAMPOS_DATOS.some(x => x.id === c.campo && !x.destino))
      .sort((a, b) => a.creado.localeCompare(b.creado));
    const propios = Almacen.leerPagosPropios().filter(p => ReglasPago.activo(p, fecha)).map(p => ReglasPago.comoGasto(p, fecha));
    const clave = cambios.map(c => c.id).join(",") + "|" + Almacen.leerDeudasPropias().map(d => d.id).join(",") +
      "|" + propios.map(g => `${g.id}:${g.monto}:${g.venceDia}`).join(",");
    if (!this._cache[clave]) {
      const d = JSON.parse(JSON.stringify(this.base));
      cambios.forEach(c => CAMPOS_DATOS.find(x => x.id === c.campo).escribir(d, c.valor));
      this.calcularTransporte(d);
      // Deudas que agregué yo (ej.: un préstamo sin intereses)
      d.deudasAtrasadas = [...(d.deudasAtrasadas || []), ...Almacen.leerDeudasPropias()];
      // Pagos fijos que agregué yo (esenciales y suscripciones activos ese día)
      d.gastosFijos = [...(d.gastosFijos || []), ...propios];
      this._cache[clave] = d;
    }
    return this._cache[clave];
  },

  // Vuelve a armar las cifras de hoy (después de un cambio en "Datos fijos")
  recargar() {
    this._cache = {};
    this.actual = this.enFecha(hoy());
  },

  // Corre fn con las cifras que valen en esa fecha (ej.: la renta de diciembre)
  conFecha(fecha, fn) {
    const antes = this.actual;
    this.actual = this.enFecha(fecha);
    try { return fn(); } finally { this.actual = antes; }
  },

  // Transporte: por día = tren de ida + tren de vuelta + meta del taxi;
  // por semana = por día × días de trabajo. Se calcula de "detalleDia" en mis datos.
  calcularTransporte(datos = this.actual) {
    const t = datos.gastosFijos.find(g => g.id === "transporte");
    if (!t || !t.detalleDia) return;
    const d = t.detalleDia;
    t.porDia = redondear((d.trenIda || 0) + (d.trenVuelta || 0) + (d.taxi || 0));
    t.monto = redondear(t.porDia * (t.diasPorSemana || 4));
  },

  // Sin las que ahora son una tarjeta (cuentas.js): esas se cuentan en la tarjeta
  deudas() {
    const q = Cuentas.tarjetas().map(c => c.deudaId).filter(Boolean);
    return q.length ? this.actual.deudasAtrasadas.filter(d => !q.includes(d.id)) : this.actual.deudasAtrasadas;
  },
  deudasDeAntes() { return this.actual.deudasAtrasadas; },
  // Las deudas y las tarjetas, juntas: para saber cuánto debes y cuándo terminas
  todoLoQueDebes() { return [...this.deudas(), ...Cuentas.comoDeudas()]; },
  nombreDeuda(id) { return (this.todoLoQueDebes().find(d => d.id === id) || {}).nombre || id; },

  // ---------- Renta: el saldo de deudaRenta es TODO lo que debo en el portal ----------
  // La renta de cada mes se suma a ese saldo el día que LLEGA LA FACTURA (por defecto el 23 del mes anterior),
  // una sola vez por mes, aunque venza el día 1. Empieza en el primer vencimiento guardado en "rentaCargosDesde"
  // (los meses anteriores no se tocan).
  DIA_FACTURA_RENTA: 23,

  claveDe(d) {
    const p = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  },

  diaRenta(año, mes, datos = this.actual) {
    const g = datos.gastosFijos.find(x => x.id === "renta");
    const dia = (g && g.venceDia) || 1;
    return this.claveDe(new Date(año, mes, Math.min(dia, new Date(año, mes + 1, 0).getDate())));
  },

  // Día en que llega la factura de la renta que vence en (año, mes): el 23 del mes anterior (nunca después del vencimiento)
  diaFacturaRenta(año, mes, datos = this.actual) {
    const g = datos && datos.gastosFijos.find(x => x.id === "renta");
    const dia = (g && g.facturaDia) || this.DIA_FACTURA_RENTA;
    const ant = new Date(año, mes - 1, 1);
    const f = this.claveDe(new Date(ant.getFullYear(), ant.getMonth(), Math.min(dia, new Date(año, mes, 0).getDate())));
    const v = this.diaRenta(año, mes, datos);
    return f < v ? f : v;
  },

  iniciarCargosRenta() {
    if (Almacen.leer("rentaCargosDesde")) return;
    const h = new Date();
    let d = new Date(h.getFullYear(), h.getMonth(), 1);
    // La factura que ya llegó (o llega hoy) ya está en el portal: se empieza con la siguiente
    while (this.diaFacturaRenta(d.getFullYear(), d.getMonth()) <= hoy()) d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    // Es un valor inicial, no un cambio del dueño: no se sella "ahora" (así no le gana al de otro aparato)
    const antes = Almacen.aplicandoSync;
    Almacen.aplicandoSync = true;
    try { Almacen.guardar("rentaCargosDesde", this.diaRenta(d.getFullYear(), d.getMonth())); } finally { Almacen.aplicandoSync = antes; }
  },

  // Cargos de renta [{ fecha (vencimiento), cargo (día que llega la factura), monto }] con factura hasta "hasta"
  cargosRenta(hasta = hoy()) {
    const desde = Almacen.leer("rentaCargosDesde");
    if (!desde || !this.base) return [];
    const lista = [];
    const [a0, m0] = desde.split("-").map(Number);
    for (let i = 0; i < 600; i++) {
      const primero = new Date(a0, m0 - 1 + i, 1);
      const cargo = this.diaFacturaRenta(primero.getFullYear(), primero.getMonth());
      if (cargo > hasta) break;
      const datos = this.enFecha(this.claveDe(primero)); // el monto que vale ese mes (Datos fijos)
      const g = datos.gastosFijos.find(x => x.id === "renta");
      if (!g) continue;
      const fecha = this.diaRenta(primero.getFullYear(), primero.getMonth(), datos);
      // Si anotaste "Llegó el recibo" de ese mes, el cargo es lo que dice el recibo (leerRecibos: el almacén carga antes que pagos.js)
      const rec = Almacen.leerRecibos().find(r => r.pagoId === "renta" && r.mes === fecha.slice(0, 7));
      if (fecha >= desde) lista.push({ fecha, cargo: this.diaFacturaRenta(primero.getFullYear(), primero.getMonth(), datos), monto: rec ? rec.monto : g.monto });
    }
    return lista;
  },

  // Saldo de una deuda = monto en mis datos - pagos registrados ± ajustes a mano (+ cargos de renta)
  saldoDeuda(deudaId) {
    const deuda = this.deudas().find(d => d.id === deudaId);
    if (!deuda) return 0;
    // Se recorre en orden cronológico (fecha + creado; el desempate es el orden guardado): un ajuste FIJA el saldo a saldoNuevo
    // en su momento y lo posterior se aplica encima. Si es un ajuste viejo sin saldoNuevo, se usa la diferencia como respaldo.
    const eventos = Almacen.leerMovimientos()
      .filter(m => m.deudaId === deudaId && (m.tipo === "pagoDeuda" || m.tipo === "ajuste"))
      .map((m, i) => ({ clave: m.fecha + "|" + (m.creado || ""), i, m }));
    // Los cargos de renta entran el día que llega la factura (c.cargo), antes que los movimientos de ese día (clave vacía)
    if (deudaId === "deudaRenta") this.cargosRenta().forEach((c, i) => eventos.push({ clave: (c.cargo || c.fecha) + "|", i: -1 - i, cargo: c.monto }));
    eventos.sort((x, y) => x.clave < y.clave ? -1 : x.clave > y.clave ? 1 : x.i - y.i);
    let saldo = deuda.monto;
    for (const e of eventos) {
      if (e.cargo !== undefined) saldo += e.cargo;
      else if (e.m.tipo === "pagoDeuda") saldo -= e.m.monto;
      else if (typeof e.m.saldoNuevo === "number" && isFinite(e.m.saldoNuevo)) saldo = e.m.saldoNuevo;
      else saldo += e.m.diferencia;
    }
    return redondear(saldo);
  },

  // Saldo para MOSTRAR: en la renta no resta lo pagado por adelantado (la renta de un mes que todavía no se carga)
  saldoDeudaVista(deudaId) {
    const s = this.saldoDeuda(deudaId);
    // proyeccion.js se carga después de app.js: en el primer pintado todavía no existe (se corrige en cuanto carga)
    return deudaId === "deudaRenta" && typeof Proyeccion !== "undefined" ? redondear(s + Proyeccion.rentaAdelantada()) : s;
  },

  // Saldo que se reparte con lo que sobra: en la renta, solo lo ATRASADO (la renta del mes va en la cuenta)
  saldoReparto(deudaId) {
    const c = Cuentas.de(deudaId); if (c) return Cuentas.viejo(c); // una tarjeta: lo que ya debía (las compras tienen su pago en la cuenta)
    return deudaId === "deudaRenta" ? Proyeccion.rentaAtrasada() : this.saldoDeuda(deudaId);
  },

  deudaTotal() {
    return redondear(this.deudas().reduce((s, d) => s + Math.max(0, this.saldoDeudaVista(d.id)), 0) + Cuentas.debo());
  }
};

// ---------- Formularios ----------
// Orden = orden de los cuadritos de la hoja del + (4 por fila; "Otros" al final, a lo ancho)
const CATEGORIAS = ["Comida", "Súper", "Comida a domicilio", "Bebidas", "Snacks y bebidas", "Transporte", "Hijos", "Casa", "Salud",
                    "Ropa", "Teléfono", "Luz", "Internet", "Comisiones", "Otros"];
// v134: solo Súper (las compras de la semana) sale de lo apartado cada semana. Comida (comer fuera) y "Comida a domicilio" cuentan contra tu Libre.
const CATEGORIAS_COMIDA = ["Súper"];
const esComida = categoria => CATEGORIAS_COMIDA.includes(categoria);

// v113 · Lo que de verdad se guarda: el monto menos lo que te dieron en efectivo (solo en "Gasté")
function montoQueSeGuarda() {
  const m = Number($("f-monto").value);
  const ef = $("f-efectivo") ? Number($("f-efectivo").value) : 0;
  return ef > 0 && ef < m ? redondear(m - ef) : m;
}

const campoMonto = () => `
  <div class="campo campo-monto">
    <label for="f-monto">Monto</label>
    <div class="monto-caja"><span class="monto-signo" aria-hidden="true">$</span><input id="f-monto" data-plata type="text" inputmode="numeric" autocomplete="off" placeholder="0.00"></div>
  </div>`;

const campoFecha = () => `
  <div class="campo">
    <label for="f-fecha">Fecha</label>
    <input id="f-fecha" type="date" value="${hoy()}">
  </div>`;

const Formularios = {
  ingreso: {
    titulo: "Me pagaron",
    campos: () => `
      ` + campoMonto() + `
      <div class="campo">
        <label for="f-tipo-ingreso">Tipo</label>
        <select id="f-tipo-ingreso">
          <option value="cheque">Cheque</option>
          <option value="otro">Otro ingreso</option>
        </select>
      </div>` + campoFecha() + `
      <div class="campo" id="campo-horas">
        <label for="f-horas">Horas trabajadas <span class="opcional">(opcional)</span></label>
        <input id="f-horas" type="number" inputmode="decimal" step="0.5" min="0">
      </div>
      <div class="campo" id="campo-nota-ingreso" hidden>
        <label for="f-nota">Nota <span class="opcional">(opcional)</span></label>
        <input id="f-nota" type="text" maxlength="80">
      </div>`,
    leer(base) {
      // "Otro ingreso": sin horas, con nota. No cuenta como cheque.
      if ($("f-tipo-ingreso").value === "otro") {
        base.tipoIngreso = "otro";
        const nota = $("f-nota").value.trim();
        if (nota) base.nota = nota;
        return base;
      }
      base.tipoIngreso = "cheque";
      const horasTxt = $("f-horas").value.trim();
      if (horasTxt !== "") {
        const horas = Number(horasTxt);
        if (!(horas > 0)) return { error: "Las horas deben ser mayores que 0, o deja el campo vacío." };
        if (horas > 168) return { error: "Las horas no pueden pasar de 168." };
        base.horas = horas;
        base.nota = `${horas} horas`;
        // Bloque 7: lo que la app estimaba para esas horas (solo informativo)
        base.estimado = redondear(Jornadas.netoDeHoras(horas));
      }
      return base;
    }
  },

  gasto: {
    titulo: "Gasté",
    campos: () => `
      <p class="ayuda">Las facturas de <strong>este mes</strong> (teléfono, luz, internet) van aquí.
        Lo que debes de meses anteriores va en "Pagué una deuda".</p>` + campoMonto() + `
      <div class="campo">
        <label for="f-categoria">Categoría</label>
        <select id="f-categoria">
          <option value="">Elige una…</option>
          ${CATEGORIAS.map(c => `<option>${c}</option>`).join("")}
        </select>
      </div>
      <div class="campo">
        <label for="f-nota">Nota <span class="opcional">(opcional)</span></label>
        <input id="f-nota" type="text" maxlength="80">
      </div>
      <div class="campo">
        <label for="f-efectivo">Me dieron en efectivo <span class="opcional">(opcional)</span></label>
        <div class="monto-caja"><span class="monto-signo" aria-hidden="true">$</span><input id="f-efectivo" data-plata type="text" inputmode="numeric" autocomplete="off" placeholder="0.00"></div>
        <p class="ayuda">Si te devolvieron o te dieron parte en efectivo, solo se anota tu parte.</p>
      </div>
      <div class="campo pf-sino">
        <label for="f-pendiente"><input id="f-pendiente" type="checkbox"> Todavía está en proceso en el banco</label>
      </div>` + campoFecha() + `<div id="f-efecto" class="f-efecto" hidden></div>`,
    // Antes de guardar: cuánto le agrega este gasto a lo que falta (solo un gasto nuevo; no "Ya lo pagué" / "Ya lo compré")
    alCambiar() {
      clearTimeout(this._t);
      this._t = setTimeout(() => {
        const caja = $("f-efecto");
        if (!caja) return;
        const monto = montoQueSeGuarda(), fecha = $("f-fecha").value;
        const factura = Plan.CATEGORIAS_SERVICIOS.includes($("f-categoria").value);
        if (formularioExtra || !(monto > 0) || !fecha || factura) { caja.hidden = true; return; }
        // Comida y transporte ya están apartados en la cuenta: solo cuenta lo que pasa de lo apartado
        // (antes, registrar la comida de la semana decía "te faltan $X más" aunque ya estaba prevista)
        const cat = $("f-categoria").value;
        let previsto = 0;
        const beb = Bote.BEBIDAS.includes(cat) && !!Bote.bebidas();
        if (beb) previsto = Bote.bebidas().falta;
        if (cat === "Transporte" || esComida(cat)) {
          const pr = Proyeccion.calcular({ horizonte: 10 });
          previsto = redondear(-pr.lineas.filter(l => l.id === (esComida(cat) ? "comida" : "transporte") && l.monto < 0 &&
            (cat === "Transporte" ? l.fecha === hoy() && fecha === hoy() : l.fecha <= fecha && l.fecha >= Jornadas.sumarDias(fecha, -2)))
            .reduce((x, l) => x + l.monto, 0));
        }
        const extraReal = redondear(Math.max(0, monto - previsto));
        const e = extraReal > 0.005 ? Planeados.efectoRapido(extraReal, fecha) : { agrega: 0 };
        const vig = typeof Vigilante !== "undefined"
          ? Vigilante.previa({ tipo: "gasto", monto, fecha, categoria: $("f-categoria").value, nota: $("f-nota").value }) : "";
        caja.hidden = false;
        caja.className = "f-efecto " + (e.agrega > 0 || vig ? "negativo" : "positivo");
        caja.innerHTML = (vig ? vig + "<br>" : "") + (e.agrega > 0
          ? `Con este gasto, el ${Futuro.dia(e.diaAgrega)} te faltan <strong>${dinero(e.agrega)}</strong> más para tus pagos.
             <button type="button" class="enlace f-efecto-boton" data-ver-gasto>Ver qué hacer</button>`
          : previsto > 0.005 && extraReal <= 0.005 ? `Este gasto ya estaba apartado en tu cuenta (${beb ? "bebidas" : esComida(cat) ? "súper" : "transporte"}: ${dinero(previsto)}).
             <button type="button" class="enlace f-efecto-boton" data-ver-gasto>Ver detalle</button>`
          : `Con lo que ya tienes previsto, este gasto no deja ningún día sin dinero.
             <button type="button" class="enlace f-efecto-boton" data-ver-gasto>Ver detalle</button>`);
      }, 300);
    },
    leer(base) {
      const categoria = $("f-categoria").value;
      if (!categoria) return { error: "Elige una categoría." };
      base.categoria = categoria;
      const nota = $("f-nota").value.trim();
      if (nota) base.nota = nota;
      // v113 · Si te dieron parte en efectivo, solo cuenta tu parte (queda anotado cuánto fue en total)
      const efTxt = $("f-efectivo") ? $("f-efectivo").value.trim() : "";
      if (efTxt !== "") {
        const ef = redondear(Number(efTxt));
        if (!(ef >= 0)) return { error: "Lo que te dieron en efectivo no puede ser negativo." };
        if (!isFinite(ef) || ef > MONTO_MAX) return { error: `Lo que te dieron en efectivo no puede pasar de ${dinero(MONTO_MAX)}.` };
        if (ef > 0) {
          if (ef >= base.monto) return { error: "Lo que te dieron en efectivo debe ser menos que el monto. Si te lo dieron todo, no hay gasto que anotar." };
          base.montoTotal = base.monto;
          base.efectivoRecibido = ef;
          base.monto = redondear(base.monto - ef);
        }
      }
      // v113 · Cargo que el banco todavía no asienta
      if ($("f-pendiente") && $("f-pendiente").checked) base.pendiente = true;
      return base;
    }
  },

  pagoDeuda: {
    titulo: "Pagué una deuda",
    campos: () => `
      <p class="ayuda">Aquí va la <strong>renta</strong> y lo que debes de <strong>meses anteriores</strong>.
        Las facturas de este mes (teléfono, luz, internet) van en "Gasté".</p>
      ` + campoMonto() + `
      <div class="campo">
        <label for="f-deuda">¿A cuál deuda?</label>
        <select id="f-deuda">
          <option value="">Elige una…</option>
          ${Datos.deudas().map(d =>
            `<option value="${d.id}">${escapar(d.nombre)} (debes ${dinero(Datos.saldoDeudaVista(d.id))})</option>`
          ).join("")}
        </select>
      </div>
      <div class="campo" id="campo-renta-para" hidden>
        <label for="f-renta-para">¿Para qué es?</label>
        <select id="f-renta-para">
          <option value="">Elige…</option>
          ${opcionesDeRenta()}
          <option value="atrasada">Renta atrasada (lo que ya debías)</option>
        </select>
      </div>` + campoFecha(),
    // La renta: hay que saber si es la del mes que viene o lo atrasado (con "Ya lo pagué" ya se sabe)
    alCambiar() {
      $("campo-renta-para").hidden = $("f-deuda").value !== Plan.ID_DEUDA_RENTA || !!(formularioExtra && formularioExtra.vencimiento);
    },
    leer(base) {
      const deudaId = $("f-deuda").value;
      if (!deudaId) return { error: "Elige a cuál deuda le pagaste." };
      if (deudaId === Plan.ID_DEUDA_RENTA && !$("campo-renta-para").hidden) {
        if (!$("f-renta-para").value) return { error: "Elige para qué es: la renta del mes que viene o la renta atrasada." };
        base.rentaMes = $("f-renta-para").value;
      }
      const saldo = deudaId === Plan.ID_DEUDA_RENTA ? Proyeccion.topeRenta(base.rentaMes || ((formularioExtra || {}).vencimiento || "").replace(/^renta[^@]*@/, "")) : Datos.saldoDeuda(deudaId);
      if (base.monto > saldo) {
        return { error: `El monto es mayor que lo que debes en esa deuda (${dinero(saldo)}).` };
      }
      base.deudaId = deudaId;
      base.nota = Datos.deudas().find(d => d.id === deudaId).nombre;
      // Renta de un mes: la nota lo dice (antes quedaba "Renta atrasada" aunque fuera la de este mes)
      if (deudaId === Plan.ID_DEUDA_RENTA) {
        const mes = mesDeRentaVencimiento(formularioExtra) || (/^\d{4}-\d{2}-\d{2}$/.test(base.rentaMes || "") ? nombreMesRenta(base.rentaMes) : null);
        if (mes) base.nota = `Renta de ${mes}`;
      }
      return base;
    }
  },

  // "Planear pagos" de una deuda: lo que decidas pagar (cada semana o una vez) entra en tus cuentas
  planDeuda: {
    titulo: "Planear pagos",
    campos: () => `
      <p class="ayuda">Solo planea: no anota ningún pago. Cuando pagues, usa "Ya lo pagué".</p>
      <div class="campo">
        <label for="f-deuda">Deuda</label>
        <select id="f-deuda">${Datos.deudas().map(d => `<option value="${d.id}">${escapar(d.nombre)} (debes ${dinero(Datos.saldoReparto(d.id))})</option>`).join("")}</select>
      </div>
      <div class="campo">
        <label for="f-frecuencia">¿Cómo?</label>
        <select id="f-frecuencia"><option value="semanal">Cada semana</option><option value="una">Una sola vez</option></select>
      </div>` + campoMonto() + `
      <div class="ps-dos">
        <div class="campo"><label for="f-desde">Desde</label><input id="f-desde" type="date" value="${Proyeccion.metaRenta(Jornadas.sumarDias(hoy(), 7))}"></div>
        <div class="campo" id="campo-hasta"><label for="f-hasta">Hasta</label><input id="f-hasta" type="date"></div>
      </div>`,
    alCambiar() { $("campo-hasta").hidden = $("f-frecuencia").value === "una"; },
    guardar(error) {
      const monto = redondear(Number($("f-monto").value));
      const frecuencia = $("f-frecuencia").value, desde = $("f-desde").value, hasta = frecuencia === "una" ? desde : $("f-hasta").value;
      if (!(monto > 0)) return error("El monto tiene que ser mayor que 0.");
      if (errorDeTope(monto)) return error(errorDeTope(monto));
      const debes = redondear(Datos.saldoReparto($("f-deuda").value));
      if (frecuencia === "una" && monto > debes + 0.005) return error(`El monto no puede ser más de lo que debes (${dinero(debes)}).`);
      if (!desde) return error("Elige desde qué fecha.");
      if (frecuencia === "semanal" && !hasta) return error("Elige hasta qué fecha.");
      if (hasta < desde) return error("La fecha final tiene que ser después de la inicial.");
      Almacen.guardarPlanDeuda({ deudaId: $("f-deuda").value, monto, frecuencia, desde, hasta });
      cerrarFormulario();
      Pantalla.aviso("Plan de pagos guardado");
      window.dispatchEvent(new Event("movimientos-cambiaron"));
    }
  },

  // Botón rápido "Transporte": un gasto de Transporte con montos de un toque
  transporte: {
    titulo: "Transporte",
    campos: () => {
      const t = Transporte.resumen();
      return `
        <div class="ayuda transporte-info">
          <div>Hoy llevas: <strong>${dinero(t.hoy)}</strong></div>
          <div>Esta semana: <strong>${dinero(t.semana)}</strong> de ${dinero(t.semanal)}</div>
          ${t.hoy > t.porDia + 0.005 ? `<div class="transporte-alerta">⚠ Hoy ya pasaste de ${dinero(t.porDia)}</div>` : ""}
        </div>` + campoMonto() + `
        <div class="montos-rapidos">
          ${Transporte.montosRapidos().map(m =>
            `<button type="button" class="boton-chico" data-llenar-monto="${m.monto}" aria-pressed="false">${dinero(m.monto)}<small>${escapar(m.nombre)}</small></button>`
          ).join("")}
        </div>` + campoFecha() + (t.ultimoHoy
          ? `<button type="button" id="deshacer-transporte" class="boton-chico boton-borrar">Deshacer el último (${dinero(t.ultimoHoy.monto)})</button>` : "") + Transporte.htmlCierre();
    },
    leer(base) {
      base.tipo = "gasto";
      base.categoria = "Transporte";
      return base;
    },
    avisoDespues(mov) {
      return `Guardado: ${dinero(mov.monto)}. Hoy llevas ${dinero(Transporte.resumen().hoy)} en transporte.`;
    }
  },

  // Bloque 4: corregir el saldo de una deuda a mano
  ajuste: {
    titulo: "Ajustar saldo",
    permiteCero: true,
    campos: () => `
      <div class="campo">
        <label for="f-deuda">Deuda</label>
        <select id="f-deuda">
          ${Datos.deudas().map(d =>
            `<option value="${d.id}">${escapar(d.nombre)} (ahora ${dinero(d.id === Plan.ID_DEUDA_RENTA ? Proyeccion.rentaVencida() : Datos.saldoDeuda(d.id))})</option>`
          ).join("")}
        </select>
      </div>
      <div class="campo">
        <label for="f-monto" id="aj-etiqueta">Saldo real</label>
        <input id="f-monto" data-plata type="text" inputmode="numeric" autocomplete="off" placeholder="0.00">
      </div>
      <p class="ayuda" id="aj-renta" aria-live="polite" hidden></p>` + campoFecha(),
    // v155 · La renta se ajusta sin la del mes que aún no vence: la app ya la cuenta aparte. Se dice el total para compararlo con el portal.
    delMes() {
      const l = Proyeccion.rentaMeses(hoy(), Jornadas.sumarDias(hoy(), 62));
      return { lista: l.filter(c => c.cargada && !c.vencida && c.pendiente > 0.005), suma: redondear(l.filter(c => c.cargada && !c.vencida).reduce((s, c) => s + c.pendiente, 0)),
               adelanto: redondear(l.filter(c => !c.cargada).reduce((s, c) => s + c.pagado, 0)) };
    },
    alCambiar() {
      const renta = $("f-deuda").value === Plan.ID_DEUDA_RENTA, x = renta ? this.delMes() : null, hay = renta && x.lista.length > 0;
      $("aj-etiqueta").textContent = renta ? "¿Cuánto debes de renta que ya venció?" : "Saldo real";
      $("aj-renta").hidden = !hay;
      if (hay) $("aj-renta").textContent = `No sumes la renta de ${x.lista.map(c => `${nombreMesRenta(c.fecha)} (${dinero(c.pendiente)})`).join(" ni la de ")}: la app ya la cuenta aparte.` +
        ($("f-monto").value !== "" ? ` En total debes ${dinero(redondear(Number($("f-monto").value) + x.suma))}; compáralo con lo que te cobran.` : "");
    },
    leer(base) {
      const deudaId = $("f-deuda").value, x = deudaId === Plan.ID_DEUDA_RENTA ? this.delMes() : { suma: 0, adelanto: 0 };
      const nuevo = redondear(base.monto + x.suma - x.adelanto), diferencia = redondear(nuevo - Datos.saldoDeuda(deudaId));
      if (diferencia === 0) return { error: "Ese ya es el saldo que tienes anotado." };
      base.deudaId = deudaId;
      base.saldoNuevo = nuevo;
      base.diferencia = diferencia;
      base.nota = Datos.deudas().find(d => d.id === deudaId).nombre;
      return base;
    }
  }
};

let formularioAbierto = null;
let formularioExtra = null; // datos extra para el movimiento (ej.: qué vencimiento se pagó)

// "valores" (opcional) rellena el formulario, ej.: { deudaId: "deudaLuz", monto: 100 }
// "renta-0@2026-12-01" -> "diciembre" (null si el vencimiento no es de la renta)
// Las rentas que se pueden pagar: las vencidas sin pagar y las dos que siguen (la usan "Pagué una deuda" y la hoja del +)
function opcionesDeRenta() {
  const l = Proyeccion.rentaMeses(hoy(), Jornadas.sumarDias(hoy(), 62)).filter(c => c.pendiente > 0.005);
  return [...l.filter(c => c.vencida), ...l.filter(c => !c.vencida).slice(0, 2)].map(c => `<option value="${c.fecha}">Renta de ${nombreMesRenta(c.fecha)} (${c.vencida ? "venció" : "vence"} el ${fechaCorta(c.fecha)})</option>`).join("");
}
// Cómo se llama un movimiento: la renta de un mes es "Renta", no "Pago de deuda"
function nombreTipo(m) { return m.tipo === "pagoDeuda" && /^Renta de /.test(m.nota || "") ? "Renta" : NOMBRES_TIPO[m.tipo]; }
function nombreMesRenta(fecha) { return Jornadas.aFecha(fecha).toLocaleDateString("es", { month: "long" }); }
function mesDeRentaVencimiento(extra) {
  const m = extra && extra.vencimiento && /^renta(?:-\d+)?@(\d{4}-\d{2}-\d{2})(?:#\d+)?$/.exec(extra.vencimiento);
  return m ? nombreMesRenta(m[1]) : null;
}

function abrirFormulario(tipo, valores = {}) {
  formularioAbierto = tipo;
  formularioExtra = valores.extra || null;
  // Lo que un formulario puso debajo de Guardar (ej.: Pausar en Pagos fijos) no se queda para el siguiente
  document.querySelectorAll("#formulario .fuera-del-form").forEach(x => x.remove());
  $("cancelar").textContent = "Cancelar";
  $("aviso").hidden = true; // el aviso de lo anterior no tapa el formulario nuevo
  $("formulario").querySelector("button[type=submit]").textContent = "Guardar";
  const f = Formularios[tipo];
  $("form-titulo").textContent = f.titulo;
  $("formulario").dataset.tipo = tipo;
  $("form-titulo").dataset.ceja = { gasto: "Nuevo gasto", ingreso: "Nuevo ingreso", pagoDeuda: "Pago de deuda", transporte: "Nuevo gasto", jornada: "Tu jornada", corregirDinero: "Tu dinero", ajuste: "Debo", planDeuda: "Debo" }[tipo] || "Anotar";
  $("form-campos").innerHTML = f.campos();
  if (valores.deudaId && $("f-deuda")) $("f-deuda").value = valores.deudaId;
  if (valores.categoria && $("f-categoria")) {
    // Categoría que no está en la lista (ej.: "Navidad / Fiestas" de un gasto planeado)
    if (![...$("f-categoria").options].some(o => o.value === valores.categoria)) {
      $("f-categoria").insertAdjacentHTML("beforeend", `<option>${escapar(valores.categoria)}</option>`);
    }
    $("f-categoria").value = valores.categoria;
  }
  if (valores.nota && $("f-nota")) $("f-nota").value = valores.nota;
  if (valores.efectivo > 0 && $("f-efectivo")) $("f-efectivo").value = valores.efectivo;
  if (valores.pendiente && $("f-pendiente")) $("f-pendiente").checked = true;
  if (valores.monto != null) $("f-monto").value = redondear(valores.monto).toFixed(2);
  if (valores.fecha && $("f-fecha")) $("f-fecha").value = valores.fecha;
  if (valores.horas != null && $("f-horas")) $("f-horas").value = valores.horas;
  if (valores.selector) ponerSelectorDeTipo(tipo);
  if (tipo === "gasto") ponerChipsDeCategoria();
  if (f.alCambiar) f.alCambiar();
  if (["ingreso", "gasto", "pagoDeuda"].includes(tipo)) {
    $("f-monto").closest(".campo").insertAdjacentHTML("afterend", Comisiones.html("f"));
    Comisiones.campo("f", Comisiones.enForm());
    if (valores.comision != null && !$("f-comision-campo").hidden) { $("f-comision").value = valores.comision; $("f-comision").dataset.mano = "1"; }
  }
  // "Ya lo pagué" de la renta de un mes: el formulario habla de ESA renta, no de "una deuda de meses anteriores"
  const mesRenta = tipo === "pagoDeuda" ? mesDeRentaVencimiento(formularioExtra) : null;
  if (mesRenta) {
    $("form-titulo").textContent = `Pagué la renta de ${mesRenta}`;
    const ayuda = $("form-campos").querySelector(".ayuda");
    if (ayuda) ayuda.textContent = `Este pago cuenta para la renta de ${mesRenta}, no para lo que debes de meses anteriores.`;
    const op = $("f-deuda") && $("f-deuda").querySelector(`option[value="${Plan.ID_DEUDA_RENTA}"]`);
    if (op) op.textContent = `Renta de ${mesRenta} (${formularioExtra.vencimiento.split("@")[1].slice(0, 10) < hoy() ? "venció" : "vence"} el ${fechaCorta(formularioExtra.vencimiento.split("@")[1].slice(0, 10))})`;
  }
  $("form-error").textContent = "";
  ponerTextoGuardar();
  $("ventana").hidden = false;
  document.body.style.overflow = "hidden";
}

function limpiarErrorForm() {
  $("form-error").textContent = "";
  document.querySelectorAll("#form-campos .con-error").forEach(x => x.classList.remove("con-error"));
  document.querySelectorAll("#form-campos .campo-error").forEach(x => x.remove());
}

// "Guardar $5.00" (y "Guardar $12.00 en Transporte"): el botón dice lo que va a guardar
function ponerTextoGuardar() {
  const b = $("formulario").querySelector("button[type=submit]");
  const m = $("f-monto") ? (formularioAbierto === "gasto" ? montoQueSeGuarda() : Number($("f-monto").value)) : NaN;
  if (!["gasto", "transporte"].includes(formularioAbierto) || !(m > 0)) { b.textContent = "Guardar"; return; }
  const cat = formularioAbierto === "gasto" && $("f-categoria") ? $("f-categoria").value : "";
  b.textContent = `Guardar ${dinero(m)}${cat ? ` en ${cat}` : ""}`;
}

// Cambiar entre Gasté · Me pagaron · Pagué una deuda sin volver atrás (conserva el monto que ya escribiste)
const TIPOS_DINERO = [["gasto", "Gasté"], ["ingreso", "Me pagaron"], ["pagoDeuda", "Deuda"]];
function ponerSelectorDeTipo(tipo) {
  if (!TIPOS_DINERO.some(t => t[0] === tipo)) return;
  $("form-campos").insertAdjacentHTML("afterbegin",
    `<div class="chips chips-tipo" role="group" aria-label="Qué vas a anotar">${TIPOS_DINERO.map(([id, txt]) =>
      `<button type="button" class="chip" data-tipo-form="${id}" aria-pressed="${id === tipo}">${txt}</button>`).join("")}</div>`);
}

// Categorías de un gasto como chips (la lista de siempre queda escondida y es la que se guarda)
function ponerChipsDeCategoria() {
  const sel = $("f-categoria");
  if (!sel || (sel.value && !CATEGORIAS.includes(sel.value))) return; // categoría especial (ej.: Navidad): se queda la lista
  const campo = sel.closest(".campo");
  campo.hidden = true;
  campo.insertAdjacentHTML("afterend",
    `<div class="chips chips-categoria" role="group" aria-label="Categoría">${CATEGORIAS.map(c =>
      `<button type="button" class="chip" data-categoria="${c}" aria-pressed="${sel.value === c}">${c}</button>`).join("")}</div>`);
}

function cerrarFormulario() {
  $("ventana").hidden = true;
  formularioAbierto = null;
  document.body.style.overflow = "";
}

async function guardarFormulario(evento) {
  evento.preventDefault();
  const f = Formularios[formularioAbierto];
  // El error va junto al campo que hay que corregir (y se borra solo al corregirlo: limpiarErrorForm)
  const mostrarError = msg => {
    limpiarErrorForm();
    const junto = /categor/i.test(msg) ? document.querySelector("#form-campos .chips-categoria")
      : /monto/i.test(msg) && $("f-monto") ? $("f-monto").closest(".campo") : null;
    if (!junto) { $("form-error").textContent = msg; return; }
    junto.classList.add("con-error");
    junto.insertAdjacentHTML("afterend", `<p class="error campo-error" role="alert">${escapar(msg)}</p>`);
    const foco = junto.querySelector("input, button");
    if (foco) foco.focus({ preventScroll: false });
  };
  // Formularios que no son de dinero (ej.: jornadas) se guardan a su manera
  if (f.guardar) return f.guardar(mostrarError);

  const montoTxt = $("f-monto").value.trim();
  const monto = redondear(Number(montoTxt));
  if (montoTxt === "") return mostrarError("Escribe el monto.");
  if (f.permiteCero) {
    if (!(monto >= 0)) return mostrarError("El saldo no puede ser negativo.");
  } else if (!(monto > 0)) return mostrarError("El monto debe ser mayor que 0.");
  if (errorDeTope(monto)) return mostrarError(errorDeTope(monto));

  const fecha = $("f-fecha").value;
  if (!fecha) return mostrarError("Elige la fecha.");

  const mov = f.leer({ tipo: formularioAbierto, monto, fecha });
  if (mov.error) return mostrarError(mov.error);

  if (formularioExtra) Object.assign(mov, formularioExtra);
  // v113 · Cheque con horas: si el monto se aleja mucho de lo esperado, o parece tener dos números cambiados de lugar, se pregunta
  if (mov.tipo === "ingreso" && mov.tipoIngreso === "cheque" && mov.estimado != null) {
    const aviso = avisoDeCheque(mov.monto, mov.estimado);
    if (aviso) {
      const si = aviso.sugerido != null ? `Sí, usar ${dinero(aviso.sugerido)}` : "Sí, es correcto";
      const no = aviso.sugerido != null ? `No, dejar ${dinero(mov.monto)}` : "Volver a revisarlo";
      const acepto = await preguntar(aviso.texto, si, no);
      if (aviso.sugerido != null) { if (acepto) mov.monto = aviso.sugerido; }
      else if (!acepto) return; // "Volver a revisarlo": el formulario sigue abierto
    }
  }
  if ($("f-cuenta")) Cuentas.poner(mov, $("f-cuenta").value);
  // ¿Ya estaba dentro de lo que contaste al corregir tu dinero? Así no se cuenta dos veces.
  const inicial = ["ingreso", "gasto", "pagoDeuda"].includes(mov.tipo) && Dinero.podriaEstarIncluido(mov.fecha, mov);
  const textoInicial = inicial ? (() => {
    const cuando = new Date(inicial.momento).toLocaleString("es", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
    const c = inicial.cuenta, cr = c && c.tipo === "credito";
    return (!c ? `Corregiste tu dinero el ${cuando} a ${dinero(inicial.monto)}.\n` : cr ? `Agregaste ${c.nombre} el ${cuando}, debiendo ${dinero(inicial.monto)}.\n` : `El ${cuando} dijiste que en ${c.nombre} había ${dinero(inicial.monto)}.\n`) +
      `Este ${{ ingreso: "ingreso", gasto: "gasto", pagoDeuda: "pago" }[mov.tipo]} es del ${fechaCorta(mov.fecha)}: ¿ya estaba incluido en ese número?\n` +
      `Si sí, se guarda en tu historial pero no se vuelve a contar en ${cr ? "lo que debes" : "tu dinero"}.`;
  })() : "";
  // Tu consejero: si el gasto se pasa de una regla, pide la razón (y la pregunta de arriba va en el mismo paso)
  const rotas = typeof Vigilante !== "undefined" && mov.tipo === "gasto" ? Vigilante.revisar(mov) : [];
  if (rotas.length) {
    const r = await Vigilante.preguntar(rotas, inicial ? { texto: textoInicial } : null);
    if (!r) return; // "Volver": el formulario sigue abierto
    mov.razonFueraPlan = r.razon;
    mov.reglasFueraPlan = rotas.map(x => x.regla.id || x.regla.nombre);
    if (r.incluido) mov.incluidoEnCorreccion = true;
  } else if (inicial) {
    const incluido = await preguntar(textoInicial, "Sí, ya estaba incluido", "No, fue después");
    if (incluido) mov.incluidoEnCorreccion = true;
  }
  const com = await Comisiones.leer(mov);
  if (com && errorDeTope(com.monto)) return mostrarError(errorDeTope(com.monto));
  if (!(await Cuentas.seguro(com ? { ...mov, monto: redondear(mov.monto + com.monto) } : mov))) return; // quedaría en negativo y dijo "Cambiarlo": el formulario sigue abierto
  if (mov.vencimiento && mov.tipo === "gasto" && await Vencimientos.faltaResto(mov.vencimiento, mov.monto)) mov.parcial = true;
  if (!Comisiones.anotar(com, mov)) return mostrarError("No se pudo guardar en este dispositivo.");
  if (!registrarMovimiento(mov)) {
    if (mov.conComision) Almacen.borrarMovimiento(mov.conComision);
    return mostrarError("No se pudo guardar en este dispositivo.");
  }
  cerrarFormulario();
  if (f.avisoDespues) Pantalla.aviso(f.avisoDespues(mov), 4000);
}

// v113 · ¿El cheque escrito se parece a lo que la app esperaba para esas horas? Los cheques normales se alejan hasta ~$10
// (tarifa, horas extra, retenciones), así que solo se avisa si: dos números parecen cambiados de lugar (1,398.70 en vez de 1,389.70)
// o la diferencia es enorme. Devuelve null si todo está bien.
const CHEQUE_DIF_NORMAL = 8, CHEQUE_DIF_ENORME = 100, CHEQUE_SUGERIDO_MAX = 2;
function avisoDeCheque(monto, estimado) {
  const dif = Math.abs(monto - estimado);
  if (dif <= CHEQUE_DIF_NORMAL) return null;
  const dig = monto.toFixed(2).replace(".", "");
  let mejor = null;
  for (let i = 0; i < dig.length - 1; i++) {
    if (dig[i] === dig[i + 1]) continue;
    const v = Number(dig.slice(0, i) + dig[i + 1] + dig[i] + dig.slice(i + 2)) / 100;
    const d = Math.abs(v - estimado);
    if (d <= CHEQUE_SUGERIDO_MAX && (!mejor || d < mejor.d)) mejor = { v, d };
  }
  const base = `Escribiste ${dinero(monto)}, pero para esas horas la app esperaba unos ${dinero(estimado)} (${dinero(redondear(dif))} de diferencia).`;
  if (mejor) return { sugerido: redondear(mejor.v), texto: `${base}\n¿Se cambiaron dos números de lugar? ¿Quisiste escribir ${dinero(mejor.v)}?` };
  if (dif >= CHEQUE_DIF_ENORME) return { sugerido: null, texto: `${base}\n¿Está bien el monto?` };
  return null;
}

// v113 · "Ya se asentó": el banco ya lo cobró; deja de estar "en proceso" (si cambió el monto, se toca Editar)
function asentarMovimiento(id) {
  if (!Almacen.actualizarMovimiento(id, { pendiente: undefined })) return Pantalla.aviso("No se pudo guardar en este dispositivo.");
  Pantalla.actualizar();
  avisarCambioMovimientos();
  Pantalla.aviso("Listo: ya no está en proceso. Si el banco lo asentó con otro monto, toca Editar.", 5000);
}

// v104 · Editar: los gastos (de las categorías de la lista) y los "otros ingresos". Los cheques, los pagos de deuda,
// el colchón y los ajustes de saldo siguen con borrar y volver a anotar (mueven horas y saldos de deudas).
function esEditable(m) {
  if (m.tipo === "gasto") return !m.categoria || CATEGORIAS.includes(m.categoria);
  return m.tipo === "ingreso" && !esCheque(m);
}

// Cambia monto, categoría, nota y/o fecha de un movimiento ya guardado.
// Lo que el movimiento viejo sacó de los sobres (Renta, Servicios) vuelve al sobre, y se descuenta de nuevo según cómo queda.
// Devuelve el movimiento como estaba antes (para "Deshacer") o null si no se pudo.
function editarMovimiento(id, valores) {
  const viejo = Almacen.leerMovimientos().find(m => m.id === id);
  if (!viejo || !esEditable(viejo)) return null;
  const antes = { monto: viejo.monto, fecha: viejo.fecha, categoria: viejo.categoria, nota: viejo.nota, pendiente: viejo.pendiente };
  const nuevo = { ...viejo, ...valores };
  if (!nuevo.nota) delete nuevo.nota;
  Plan.moverSobreRenta(viejo.descontadoSobreRenta || 0);
  Plan.moverSobreServicios(viejo.descontadoSobreServicios || 0);
  delete nuevo.descontadoSobreRenta; delete nuevo.descontadoSobreServicios;
  const dRenta = Plan.cuantoDescontarDeRenta(nuevo), dServ = Plan.cuantoDescontarDeServicios(nuevo);
  const cambios = { monto: nuevo.monto, fecha: nuevo.fecha, categoria: nuevo.categoria, nota: nuevo.nota,
                    descontadoSobreRenta: dRenta > 0 ? dRenta : undefined, descontadoSobreServicios: dServ > 0 ? dServ : undefined,
                    pendiente: nuevo.pendiente ? true : undefined, editado: true };
  if (!Almacen.actualizarMovimiento(id, cambios)) {
    // No se pudo guardar: los sobres quedan como estaban
    Plan.moverSobreRenta(-(viejo.descontadoSobreRenta || 0));
    Plan.moverSobreServicios(-(viejo.descontadoSobreServicios || 0));
    return null;
  }
  Plan.moverSobreRenta(-dRenta);
  Plan.moverSobreServicios(-dServ);
  Pantalla.actualizar();
  avisarCambioMovimientos();
  return antes;
}

// Guarda un movimiento ya validado (lo usan el formulario y los registros rápidos)
function registrarMovimiento(mov) {
  Cuentas.poner(mov);
  // Pago a la renta: se descuenta del sobre de Renta (Bloque 3)
  const descuentoRenta = Plan.cuantoDescontarDeRenta(mov);
  if (descuentoRenta > 0) mov.descontadoSobreRenta = descuentoRenta;
  // Gasto en teléfono, luz o internet: se descuenta del sobre de Servicios (Bloque 5)
  const descuentoServicios = Plan.cuantoDescontarDeServicios(mov);
  if (descuentoServicios > 0) mov.descontadoSobreServicios = descuentoServicios;

  if (!Almacen.agregarMovimiento(mov)) return false;
  Plan.moverSobreRenta(-descuentoRenta);
  Plan.moverSobreServicios(-descuentoServicios);
  Pantalla.actualizar();
  if (mov.estimado != null) Pantalla.aviso(textoComparacion(mov) + textoComision(mov), 6000);
  else Pantalla.aviso(textoGuardado(mov) + textoComision(mov), 5000, { texto: "Deshacer", fn: () => deshacerMovimiento(mov.id) });
  avisarCambioMovimientos();
  return true;
}

// "… Y $6.99 de comisión"
function textoComision(mov) { const c = Comisiones.unida(mov); return c ? `. También ${dinero(c.monto)} de comisión` : ""; }

// "Guardado: $12 en Transporte" — dice qué se guardó
function textoGuardado(mov) {
  const m = dineroCorto(mov.monto);
  const c = Cuentas.de(mov.cuenta), con = c && c.tipo === "credito" && !mov.incluidoEnCorreccion ? ` con ${c.nombre}. La pagas ${Cuentas.fecha(Cuentas.sePaga(c, mov.fecha))}` : "";
  if (mov.tipo === "gasto") return `Guardado: ${m} en ${mov.categoria || "gastos"}${con}${consecuenciaGasto(mov)}`;
  if (mov.tipo === "ingreso") return `Guardado: te pagaron ${m}`;
  if (mov.tipo === "pagoDeuda") {
    const d = Datos.deudasDeAntes().find(x => x.id === mov.deudaId);
    return `Guardado: ${m} a ${d ? d.nombre : "la deuda"}`;
  }
  return "Guardado";
}

// Lo que pasó con este gasto, en una línea: cómo quedó Libre y cuánto queda de la regla en la que entra.
// El transporte (tren y taxi al trabajo) no se comenta: queda como siempre.
function consecuenciaGasto(mov) {
  if (mov.categoria === "Transporte") return "";
  try {
    const partes = [`Puedes gastar ${dinero(Plan.semanaReal().libre)}`];
    if (typeof Vigilante !== "undefined") {
      Vigilante.reglas().filter(r => Vigilante.entra(r, mov)).slice(0, 2).forEach(r => {
        const e = Vigilante.estado(r, mov.fecha);
        const nombre = r.nombre.replace(/\s*\(.*\)\s*$/, "");
        partes.push(r.maxVeces > 0 ? `${nombre} ${e.veces} de ${r.maxVeces}` : r.maxMonto > 0 ? `${nombre} ${dineroCorto(e.monto)} de ${dineroCorto(r.maxMonto)}` : "");
      });
    }
    return ". " + partes.filter(Boolean).join(" · ");
  } catch (e) { return ""; }
}

// "Deshacer" del aviso: borra el movimiento recién guardado sin preguntar (y devuelve lo que salió de los sobres)
function deshacerMovimiento(id) {
  const mov = Almacen.leerMovimientos().find(m => m.id === id);
  if (!mov) return;
  Almacen.borrarMovimiento(id);
  if (Comisiones.unida(mov)) Almacen.borrarMovimiento(mov.conComision);
  Plan.moverSobreRenta(mov.descontadoSobreRenta || 0);
  Plan.moverSobreServicios(mov.descontadoSobreServicios || 0);
  Pantalla.actualizar();
  Pantalla.aviso("Listo: no se guardó");
  avisarCambioMovimientos();
}

// "Estimé $X, te llegaron $Y, diferencia $Z" (Bloque 7)
function textoComparacion(mov) {
  const dif = redondear(mov.monto - mov.estimado);
  const signo = dif > 0 ? "+" : dif < 0 ? "−" : "";
  let libre = "";
  try { libre = `. Puedes gastar ${dinero(Plan.semanaReal().libre)}`; } catch (e) { /* sin esa cifra */ }
  return `Estimé ${dinero(mov.estimado)}, te llegaron ${dinero(mov.monto)}, diferencia ${signo}${dinero(Math.abs(dif))}${libre}`;
}

// Avisa a otras pantallas (ej.: Mis deudas) que los movimientos cambiaron
function avisarCambioMovimientos() {
  window.dispatchEvent(new Event("movimientos-cambiaron"));
}

// ---------- Dinero que tengo (arriba a la derecha) ----------
// Dinero inicial + ingresos − gastos − pagos de deuda registrados desde ese momento.
// Los ajustes de saldo y las jornadas no cuentan.
const Dinero = {
  actual() {
    if (Cuentas.hay()) return Cuentas.total();
    const inicial = Almacen.leerDineroInicial(); // { monto, fecha, momento } o null
    const desde = inicial ? inicial.momento : "";
    return redondear(Almacen.leerMovimientos()
      .filter(m => (!desde || m.creado > desde) && !m.incluidoEnCorreccion)
      .reduce((s, m) => {
        if (m.tipo === "ingreso") return s + m.monto;
        if (m.tipo === "gasto" || m.tipo === "pagoDeuda") return s - m.monto;
        return s;
      }, inicial ? Number(inicial.monto) || 0 : 0));
  },

  // ¿Un movimiento cuenta en el dinero de hoy? (se anotó después de la última corrección y no estaba incluido en ella)
  cuenta(m) {
    if (Cuentas.hay()) return Cuentas.vale(m);
    const inicial = Almacen.leerDineroInicial(), desde = inicial ? inicial.momento : "";
    return (!desde || m.creado > desde) && !m.incluidoEnCorreccion;
  },

  // La cuenta paso a paso: la última corrección y cada movimiento que cuenta desde entonces
  pasoAPaso() {
    if (Cuentas.hay()) return Cuentas.pasoAPaso();
    const inicial = Almacen.leerDineroInicial();
    const desde = inicial ? inicial.momento : "";
    const movs = Almacen.leerMovimientos()
      .filter(m => (!desde || m.creado > desde) && !m.incluidoEnCorreccion && ["ingreso", "gasto", "pagoDeuda"].includes(m.tipo))
      .sort((a, b) => a.creado.localeCompare(b.creado));
    return { inicial, movs, total: this.actual() };
  },

  // ¿Un movimiento con esta fecha pudo estar ya incluido en la última corrección?
  // Sí si es de antes del día en que corregiste, o del mismo día pero lo registras un día después.
  podriaEstarIncluido(fecha, mov = {}) {
    if (Cuentas.hay()) return Cuentas.incluido(Cuentas.cuentaDe(mov), fecha);
    const inicial = Almacen.leerDineroInicial();
    if (!inicial || !fecha) return null;
    if (fecha < inicial.fecha || (fecha === inicial.fecha && hoy() > inicial.fecha)) return inicial;
    return null;
  },

  // Valor escrito a mano en ¿Me alcanza?: vale solo hoy y hasta el siguiente movimiento
  manualVigente() {
    const l = Almacen.leerLineaTiempo();
    if (!l || l.dineroHoy == null || !l.momento) return null;
    const d = new Date(l.momento);
    const p = n => String(n).padStart(2, "0");
    const dia = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    if (dia !== hoy()) return null;
    if (Almacen.leerMovimientos().some(m => m.creado > l.momento)) return null;
    return l.dineroHoy;
  },

  mostrar() {
    const n = this.actual();
    const b = $("dinero-tengo");
    b.innerHTML = `<span class="dinero-etiqueta">Tengo</span><span class="dinero-cifra">${n < 0 ? "−" + dinero(-n) : dinero(n)}</span>`;
    b.classList.toggle("positivo", n > 0);
    b.classList.toggle("negativo", n < 0);
  }
};

// Formulario "Corregir mi dinero"
Formularios.corregirDinero = {
  titulo: "Corregir mi dinero",
  campos: () => `
    <p class="ayuda">Escribe cuánto tienes realmente hoy (efectivo + cuenta). Desde ahora se cuenta a partir de ese número.</p>
    <div class="campo">
      <label for="f-monto">Dinero que tengo hoy</label>
      <input id="f-monto" data-plata type="text" inputmode="numeric" autocomplete="off" placeholder="0.00">
    </div>`,
  async guardar(mostrarError) {
    const txt = $("f-monto").value.trim();
    const monto = redondear(Number(txt));
    if (txt === "" || !isFinite(monto)) return mostrarError("Escribe cuánto dinero tienes hoy.");
    if (errorDeTope(monto)) return mostrarError(errorDeTope(monto).replace("El monto", "Lo que tienes hoy"));
    const ok = await preguntar(
      `¿Guardar ${dinero(monto)} como tu dinero de hoy?\nLos movimientos anteriores ya no cuentan para este número (no se borran).`,
      "Sí, guardar");
    if (!ok) return;
    if (!Almacen.guardarDineroInicial({ monto, fecha: hoy(), momento: Almacen.ahora() })) {
      return mostrarError("No se pudo guardar en este dispositivo.");
    }
    cerrarFormulario();
    Pantalla.actualizar();
    Pantalla.aviso(`Guardado: tienes ${dinero(monto)}`);
    avisarCambioMovimientos();
  }
};

// ---------- Pantalla ----------
const NOMBRES_TIPO = { ingreso: "Ingreso", gasto: "Gasto", pagoDeuda: "Pago de deuda", ajuste: "Ajuste de saldo", traspaso: "Pasé dinero", pagoTarjeta: "Pagué la tarjeta" };

// Una fila de movimiento (la usan "Últimos movimientos" del inicio y la pantalla Movimientos: así no pueden diferir)
function filaMovimiento(m) {
  const esIngreso = m.tipo === "ingreso";
  const esAjuste = m.tipo === "ajuste";
  const esOtro = esIngreso && !esCheque(m);
  const titulo = m.tipo === "gasto" ? `Gasto · ${m.categoria}` : esOtro ? "Otro ingreso" : nombreTipo(m);
  const editable = esEditable(m);
  const detalle = [fechaCorta(m.fecha), m.nota, m.pendiente ? "en proceso" : "",
    m.efectivoRecibido ? `te dieron ${dinero(m.efectivoRecibido)} en efectivo (total ${dinero(m.montoTotal)})` : "",
    m.estimado != null && !esOtro ? textoComparacion(m) : ""]
    .filter(Boolean).map(escapar).join(" · ");
  return `
            <li>
              <div class="mov-info">
                <div class="mov-tipo">${escapar(titulo)}</div>
                <div class="mov-detalle">${detalle}</div>
                ${m.pendiente ? `<button class="enlace cambiar-tipo" data-asentar="${m.id}">Ya se asentó</button>` : ""}
                ${editable ? `<button class="enlace cambiar-tipo" data-editar="${m.id}" aria-label="Editar ${escapar(titulo)} de ${dinero(m.monto)}">Editar</button>` : ""}
                ${esIngreso ? `<button class="enlace cambiar-tipo" data-cambiar-tipo="${m.id}">${esOtro ? "Cambiar a Cheque" : "Cambiar a Otro ingreso"}</button>` : ""}
              </div>
              <span class="mov-monto ${esAjuste ? "neutro" : esIngreso ? "positivo" : "negativo"}">
                ${esAjuste ? "Saldo: " : esIngreso ? "+" : "−"}${dinero(m.monto)}
              </span>
              <button class="borrar" data-borrar="${m.id}" aria-label="Borrar">✕</button>
            </li>`;
}

const Pantalla = {
  actualizar() {
    $("deuda-total").textContent = dinero(Datos.deudaTotal());
    Dinero.mostrar();
    if (typeof Inicio !== "undefined") Inicio.mostrar(); // resumen de la semana (nav.js)
    try { if (typeof Xp !== "undefined") Xp.actualizar(); } catch (e) { /* el XP nunca debe romper el inicio */ }

    // Lunes a viernes, si no hay movimientos con fecha de hoy
    const diaSemana = new Date().getDay();
    const nadaHoy = !Almacen.leerMovimientos().some(m => m.fecha === hoy());
    $("aviso-hoy").hidden = !(diaSemana >= 1 && diaSemana <= 5 && nadaHoy);

    const ultimos = Almacen.leerMovimientos()
      .slice()
      .sort((a, b) => (b.fecha + b.creado).localeCompare(a.fecha + a.creado))
      .slice(0, 10);

    $("movimientos").innerHTML = ultimos.length === 0
      ? `<p class="vacio">Todavía no hay movimientos.</p>`
      : ultimos.map(filaMovimiento).join("");
  },

  // Aviso oscuro sobre la barra: dice qué pasó y, si se puede, trae "Deshacer" (accion = { texto, fn })
  aviso(texto, duracion = 2500, accion = null) {
    const el = $("aviso"), t = $("aviso-texto"), b = $("aviso-accion");
    // Primero se muestra y después se pone el texto: así VoiceOver lo anuncia
    el.hidden = false;
    t.textContent = "";
    requestAnimationFrame(() => { t.textContent = texto; });
    b.hidden = !accion;
    b.onclick = null;
    if (accion) {
      b.textContent = accion.texto || "Deshacer";
      b.onclick = () => { el.hidden = true; clearTimeout(this._t); accion.fn(); };
    }
    clearTimeout(this._t);
    this._t = setTimeout(() => { el.hidden = true; }, accion ? Math.max(duracion, 5000) : duracion);
  },

  mostrarError(mensaje) {
    $("estado-carga").innerHTML = `<span class="error">✗ No se pudieron cargar los datos.</span> ${escapar(mensaje)}`;
    this.sinDatos = true; // el menú no abre las pantallas que necesitan datos (ver Nav.NECESITAN_DATOS)
  }
};

async function borrarMovimiento(id) {
  const mov = Almacen.leerMovimientos().find(m => m.id === id);
  if (!mov) return;
  const com = Comisiones.unida(mov);
  const texto = `¿Borrar este movimiento?\n${nombreTipo(mov)} de ${dinero(mov.monto)} (${fechaCorta(mov.fecha)})${com ? `\nTambién se borra su comisión de ${dinero(com.monto)}.` : ""}`;
  if (!(await preguntar(texto, "Sí, borrar"))) return;
  Almacen.borrarMovimiento(id);
  if (Comisiones.unida(mov)) Almacen.borrarMovimiento(mov.conComision);
  // Si ese pago había salido del sobre de Renta, vuelve al sobre
  Plan.moverSobreRenta(mov.descontadoSobreRenta || 0);
  Plan.moverSobreServicios(mov.descontadoSobreServicios || 0);
  Pantalla.actualizar();
  Pantalla.aviso("Borrado");
  avisarCambioMovimientos();
}

// Cambia un ingreso entre "Cheque" y "Otro ingreso" (no cambia el monto ni la fecha)
function cambiarTipoIngreso(id) {
  const mov = Almacen.leerMovimientos().find(m => m.id === id);
  if (!mov || mov.tipo !== "ingreso") return;
  const nuevo = esCheque(mov) ? "otro" : "cheque";
  Almacen.actualizarMovimiento(id, { tipoIngreso: nuevo });
  Pantalla.actualizar();
  Pantalla.aviso(nuevo === "otro" ? "Ahora es Otro ingreso" : "Ahora es Cheque");
  avisarCambioMovimientos();
}

// ---------- Registros rápidos (Bloque 5) ----------
// Botón "Transporte": cuánto llevas hoy y esta semana, montos rápidos y deshacer
const Transporte = {
  gasto() {
    return Datos.actual.gastosFijos.find(g => g.id === "transporte");
  },

  // Montos de un toque (de mis datos); si no están, tren, taxi y día completo
  montosRapidos() {
    const g = this.gasto();
    if (Array.isArray(g.montosRapidos) && g.montosRapidos.length) return g.montosRapidos;
    // Un solo botón rápido: el tren. El taxi varía y se escribe a mano.
    const d = g.detalleDia || {};
    return d.trenIda ? [{ nombre: "Tren", monto: d.trenIda }] : [];
  },

  // Presupuesto de transporte entre dos fechas: solo los días que se reservan (sin feriados, días libres ni "No trabajé"),
  // con la misma regla que la cuenta de "Libre".
  presupuesto(inicio, fin) {
    const g = this.gasto();
    const jornadas = {};
    Almacen.leerJornadas().forEach(j => { jornadas[j.fecha] = j; });
    let dias = 0;
    for (let f = inicio; f <= fin; f = Jornadas.sumarDias(f, 1)) {
      const i = Jornadas.diasEntre(Plan.claveSemana(Jornadas.aFecha(f)), f);
      if (Proyeccion.diaConTransporte(f, i, g.diasPorSemana, jornadas)) dias++;
    }
    return redondear(dias * g.porDia);
  },

  resumen() {
    const g = this.gasto();
    const hoyClave = hoy();
    const lunes = Plan.claveSemana();
    const [a, m, d] = lunes.split("-").map(Number);
    const dom = new Date(a, m - 1, d + 6);
    const p = n => String(n).padStart(2, "0");
    const domingo = `${dom.getFullYear()}-${p(dom.getMonth() + 1)}-${p(dom.getDate())}`;
    const lista = Almacen.leerMovimientos().filter(x => x.tipo === "gasto" && x.categoria === "Transporte");
    const deHoy = lista.filter(x => x.fecha === hoyClave).sort((x, y) => x.creado.localeCompare(y.creado));
    return {
      hoy: redondear(deHoy.reduce((s, x) => s + x.monto, 0)),
      semana: redondear(lista.filter(x => x.fecha >= lunes && x.fecha <= domingo).reduce((s, x) => s + x.monto, 0)),
      semanal: this.presupuesto(lunes, domingo),
      porDia: g.porDia,
      ultimoHoy: deHoy[deHoy.length - 1] || null
    };
  },

  // "Eso fue todo el transporte de hoy": deja de reservar lo que falta de hoy (queda libre). Se puede reabrir.
  htmlCierre() {
    const e = Proyeccion.transporteDeEstaSemana();
    if (!e || !e.hoyCuenta) return "";
    if (e.cerrado) {
      return `<div class="transporte-cierre"><p class="ayuda">Dijiste que hoy ya no gastas más en transporte: no se reserva más para hoy.</p>
        <button type="button" id="cerrar-transporte" class="boton-chico">Reabrir el transporte de hoy</button></div>`;
    }
    return `<div class="transporte-cierre">
      <button type="button" id="cerrar-transporte" class="boton-chico">Eso fue todo el transporte de hoy</button>
      <p class="ayuda">${e.restoHoy > 0.005 ? `Dejas de reservar los ${dinero(e.restoHoy)} que faltaban de hoy y quedan libres.` : "Hoy ya cubriste tu meta; así avisas que no habrá más."}</p></div>`;
  },

  cerrarHoy() {
    const plan = Almacen.leerPlan();
    const hoyClave = hoy();
    const cerrar = plan.transporteCerradoEl !== hoyClave;
    plan.transporteCerradoEl = cerrar ? hoyClave : null;
    Almacen.guardarPlan(plan);
    Pantalla.aviso(cerrar ? "Listo: hoy ya no se reserva más transporte" : "Se vuelve a reservar el transporte de hoy");
    window.dispatchEvent(new Event("movimientos-cambiaron"));
    if (!$("ventana").hidden && formularioAbierto === "transporte") abrirFormulario("transporte");
  },

  // Borra el último gasto de transporte de hoy (con la misma función y pregunta que la ✕)
  async deshacerUltimo() {
    const ultimo = this.resumen().ultimoHoy;
    if (!ultimo) return;
    await borrarMovimiento(ultimo.id);
    if (!$("ventana").hidden && formularioAbierto === "transporte") abrirFormulario("transporte");
  }
};

// ---------- Instalar en el celular (solo cuando se abre desde una dirección web) ----------
function prepararInstalacion() {
  if (!/^https?:$/.test(location.protocol)) return; // abierto como archivo: no aplica
  if (window.MI_DINERO_SIN_INSTALAR) return;         // copia publicada en claude.ai: no se instala
  const enlace = document.createElement("link");
  enlace.rel = "manifest";
  enlace.href = "manifest.json";
  document.head.appendChild(enlace);
  if ("serviceWorker" in navigator) {
    // updateViaCache "none": siempre revisa si hay sw.js nuevo; update(): lo revisa en cada apertura
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
      .then(reg => reg.update())
      .catch(() => {});
  }
}
prepararInstalacion();

// ---------- Arranque ----------
try {
  // Primera vez en este dispositivo: respaldo.js muestra "Primera vez: cargar mis datos"
  if (!Datos.cargar()) throw "primera-vez";
  $("formulario").addEventListener("submit", guardarFormulario);
  // Tecla Esc (en el computador): cierra la ventana que esté encima
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    const abierto = id => $(id) && !$(id).hidden;
    if (abierto("vigilante")) $("vg-volver").click();
    else if (abierto("pregunta")) $("pregunta-no").click();
    else if (abierto("ventana")) cerrarFormulario();
    else if (abierto("hoja") && typeof Nav !== "undefined") Nav.cerrarHoja();
    else if (abierto("fu-dia")) $("fu-dia").hidden = true;
    else return;
    e.preventDefault();
  });
  $("cancelar").addEventListener("click", cerrarFormulario);
  $("movimientos").addEventListener("click", e => {
    const b = e.target.closest("[data-borrar]");
    if (b) borrarMovimiento(b.dataset.borrar);
    const c = e.target.closest("[data-cambiar-tipo]");
    if (c) cambiarTipoIngreso(c.dataset.cambiarTipo);
    const ed = e.target.closest("[data-editar]");
    if (ed) Nav.editarMovimiento(ed.dataset.editar);
    const asentado = e.target.closest("[data-asentar]");
    if (asentado) asentarMovimiento(asentado.dataset.asentar);
  });
  // "Me pagaron": con "Otro ingreso" se ocultan las horas y se muestra la nota
  $("form-campos").addEventListener("input", () => { limpiarErrorForm(); ponerTextoGuardar(); });
  $("form-campos").addEventListener("click", e => { if (e.target.closest("[data-categoria]")) limpiarErrorForm(); });
  $("form-campos").addEventListener("change", () => ponerTextoGuardar());
  ["input", "change"].forEach(t => $("form-campos").addEventListener(t, e => { if (e.target.id !== "f-comision") Comisiones.campo("f", Comisiones.enForm()); }));
  $("form-campos").addEventListener("input", e => {
    const f = Formularios[formularioAbierto];
    if (f && f.alCambiar && (e.target.id === "f-monto" || (formularioAbierto === "gasto" && e.target.id === "f-nota"))) f.alCambiar(e);
  });
  $("form-campos").addEventListener("change", e => {
    const f = Formularios[formularioAbierto];
    if (f && f.alCambiar) f.alCambiar(e);
    if (e.target.id !== "f-tipo-ingreso") return;
    const otro = e.target.value === "otro";
    $("campo-horas").hidden = otro;
    $("campo-nota-ingreso").hidden = !otro;
  });
  $("version-app").textContent = `Versión ${VERSION_APP.numero} · ${VERSION_APP.fecha}`;
  // Tocar "Tengo" muestra de dónde sale; desde ahí se puede corregir
  $("dinero-tengo").addEventListener("click", () => Explica.abrir("tengo"));
  document.addEventListener("click", e => {
    // v113 · Primero se intenta cuadrar (compara, anota la diferencia y se ve en el historial); corregir borra la cuenta de antes
    if (e.target.closest('[data-explica-accion="cuadrar"]')) { Nav.cerrarHoja(); return Nav.ir("resumen"); }
    if (!e.target.closest('[data-explica-accion="corregir"]')) return;
    Nav.cerrarHoja();
    abrirFormulario("corregirDinero", { monto: Dinero.actual() });
  });
  $("form-campos").addEventListener("click", e => {
    const t = e.target.closest("[data-tipo-form]");
    if (t && t.dataset.tipoForm !== formularioAbierto) {
      const m = $("f-monto") ? $("f-monto").value.trim() : "";
      return abrirFormulario(t.dataset.tipoForm, { selector: true, monto: m !== "" && Number(m) >= 0 ? Number(m) : undefined });
    }
    const c = e.target.closest("[data-categoria]");
    if (c) {
      $("f-categoria").value = c.dataset.categoria;
      $("f-categoria").dispatchEvent(new Event("change", { bubbles: true }));
      ponerTextoGuardar();
      document.querySelectorAll("[data-categoria]").forEach(x => x.setAttribute("aria-pressed", x === c));
    }
    const b = e.target.closest("[data-llenar-monto]");
    // Monto de un toque: se llena y se marca elegido, SIN abrir el teclado (así Guardar queda a la vista)
    if (b) {
      $("f-monto").value = Number(b.dataset.llenarMonto).toFixed(2);
      document.querySelectorAll("[data-llenar-monto]").forEach(x => x.setAttribute("aria-pressed", x === b));
      ponerTextoGuardar();
    }
    if (e.target.closest("#deshacer-transporte")) Transporte.deshacerUltimo();
    if (e.target.closest("#cerrar-transporte")) Transporte.cerrarHoy();
    if (e.target.closest("[data-ver-gasto]")) {
      const monto = Number($("f-monto").value), fecha = $("f-fecha").value;
      const pantalla = [...document.querySelectorAll("main.contenedor")].find(x => !x.hidden);
      cerrarFormulario();
      document.querySelectorAll("main.contenedor").forEach(x => { x.hidden = true; });
      Planeados.abrirTemporal(monto, fecha < hoy() ? hoy() : fecha, pantalla ? pantalla.id : "pantalla-inicio");
    }
  });
  Pantalla.actualizar();
} catch (e) {
  if (e !== "primera-vez") Pantalla.mostrarError(e.message);
}
