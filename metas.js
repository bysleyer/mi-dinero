/*
 * METAS (v128; flecha en Lo que viene v129; v130: todos los gastos planeados son metas). Idea del dueño (24 y 25 dic 2026).
 * Reglas (sus palabras del 25 dic, maqueta 4 en propuestas/ysigasto del repositorio privado):
 *  - Todo gasto planeado que no se repite es una meta: no aparta nada de Libre; solo cuenta lo que él aporta.
 *  - La fecha es opcional. Las metas sin fecha van al final de la lista.
 *  - Ninguna meta recibe dinero primero: cada una recibe solo lo que él le aporte.
 *  - Meta sin fecha: no hay aporte sugerido; la app dice "a tu ritmo lo logras el …" según lo que lleva aportado.
 *  - Meta con fecha: dice cuánto toca por cobro para llegar. Las sugerencias de todas las metas se cuentan juntas: nunca se cuenta
 *    el mismo dinero dos veces y si un cobro no da para todas, se reparte parejo. Lo sugerido nunca usa dinero de un pago.
 *  - Llega la fecha sin juntarlo: pregunta si mueve la fecha o lo compra con lo que lleva.
 *  - Los gastos que se repiten se quedan como estaban (son pagos).
 *  - Lo aportado queda apartado (proyeccion.js lo resta desde hoy) hasta que lo compra; nunca más que el precio.
 *  - Un aporte se anota el día que se hace (dos el mismo día se suman); nunca más de lo que falta; si deja corto un pago, pregunta.
 * Se guarda como un gasto planeado con meta: { hechos: { AAAA-MM-DD: monto }, saltos: [inicio del cobro de "Esta vez no"] }.
 */
const Metas = {
  actual: null,
  origen: "pantalla-planeados",
  pendiente: null, // { fecha, monto } cuando el formulario se abrió desde "¿Y si gasto…?"
  moviendo: false,
  error: null,
  _largo: null,

  leer(id) { return Almacen.leerPlaneados().find(g => g.id === id); },
  esMeta(g) { return !!(g && g.meta); },

  // ---------- Pantalla de la meta ----------
  abrir(id, origen) {
    this.actual = id; this.origen = origen || (typeof Nav !== "undefined" ? Nav.visible() : "pantalla-planeados");
    document.querySelectorAll("main.contenedor").forEach(x => { x.hidden = true; });
    $("pantalla-meta").hidden = false; window.scrollTo(0, 0);
    this.mostrar();
    if (typeof Nav !== "undefined" && Nav.marcar) Nav.marcar();
  },
  cerrar() {
    $("pantalla-meta").hidden = true;
    if (this.origen === "pantalla-planeados") return Planeados.abrirLista();
    $(this.origen || "pantalla-inicio").hidden = false;
    window.dispatchEvent(new Event("movimientos-cambiaron"));
  },

  iniciar() {
    const main = document.createElement("main");
    main.id = "pantalla-meta"; main.className = "contenedor ysg mt"; main.hidden = true;
    document.body.insertBefore(main, $("pantalla-cuando"));
    main.addEventListener("click", e => {
      if (e.target.closest("#mt-volver")) return this.cerrar();
      const a = e.target.closest("[data-mt-aporte]"); if (a) return this.aportar(Number(a.dataset.mtAporte));
      const cb = e.target.closest("[data-mt-cambiar]"); if (cb) { this.editando = `${this.actual}@${cb.dataset.mtCambiar}`; return this.mostrar(); }
      if (e.target.closest("[data-mt-aporte-dejar]")) { this.editando = null; return this.mostrar(); }
      const ga = e.target.closest("[data-mt-aporte-guardar]"); if (ga) return this.cambiarAporte(ga.dataset.mtAporteGuardar, $("mt-aporte-nuevo").value);
      const ba = e.target.closest("[data-mt-aporte-borrar]"); if (ba) return this.cambiarAporte(ba.dataset.mtAporteBorrar, null);
      if (e.target.closest("[data-mt-saltar]")) return this.aportar(0, true);
      if (e.target.closest("[data-mt-otra]")) { const t = $("mt-otra").value.trim(); return this.aportar(t === "" ? 0 : Number(t)); }
      if (e.target.closest("[data-mt-mover]")) { this.moviendo = true; return this.mostrar(); }
      if (e.target.closest("[data-mt-guardar-fecha]")) { const v = $("mt-nueva-fecha").value; if (!v) { this.error = "Elige la nueva fecha."; return this.mostrar(); } return this.moverFecha(v); }
      if (e.target.closest("[data-mt-sin-fecha]")) return this.moverFecha(null);
    });
    document.addEventListener("click", e => {
      const b = e.target.closest("[data-meta-abrir]"); if (b) { this.abrir(b.dataset.metaAbrir, Nav.visible()); const a = "mtIr" in b.dataset && $("mt-aportar"); if (a) a.scrollIntoView({ block: "center" }); return; } // "Aportar" va directo a anotarlo
      const c = e.target.closest("[data-meta-comprar]"); if (c) Planeados.comprar(c.dataset.metaComprar);
    });
    window.addEventListener("movimientos-cambiaron", () => { this._largo = null; this.mostrar(); });
    this.convertir();
  }
};

// ---------- Las cuentas y las pantallas de las metas ----------
{
  const r2 = n => Math.round(n * 100) / 100;
  const dc = f => Futuro.diaCorto(f);
  const may = s => s.replace(/^./, x => x.toUpperCase());

  // ---------- Gastos planeados de antes (con fecha elegida) pasan a ser metas ----------
  // Una sola vez por dispositivo (v130): así la última vez de un gasto que dejó de repetirse se queda como estaba
  Metas.convertir = function () {
    if (localStorage.getItem("mi-dinero:metas-v130")) return;
    localStorage.setItem("mi-dinero:metas-v130", "1");
    const lista = Almacen.leerTodosLosPlaneados();
    let cambio = false;
    lista.forEach(g => {
      if (g.borrado || g.meta || Planeados.repetido(g) || Planeados.comprado(g)) return;
      if ((g.elegido || []).some((_, i) => Planeados.parteComprada(g, i))) return; // ya comprado en parte: se deja como estaba
      g.meta = { hechos: {} }; g.elegido = null; g.enPartes = false; g.partes = 1; cambio = true;
    });
    if (cambio) Almacen.guardar("planeados", lista);
  };

  // ---------- La cuenta ----------
  const M = Metas;
  M.sumaHechos = g => r2(Object.values((g.meta || {}).hechos || {}).reduce((s, v) => s + Number(v), 0));
  // Lo aportado nunca pasa del precio: si bajó el precio, lo de más vuelve a Libre
  M.aportado = g => Math.min(g.monto, M.sumaHechos(g));
  M.deMas = g => r2(Math.max(0, M.sumaHechos(g) - g.monto));
  M.falta = g => r2(Math.max(0, g.monto - M.aportado(g)));
  M.vivas = () => Almacen.leerPlaneados().filter(g => M.esMeta(g) && !Planeados.comprado(g));

  // Los cobros: el periodo de un cobro va de su viernes hasta el día antes del siguiente
  M.cobros = (pr) => pr.cheques.filter(c => c > hoy());
  M.inicioPeriodo = (pr) => {
    const fut = M.cobros(pr);
    const paso = fut.length > 1 ? Jornadas.diasEntre(fut[0], fut[1]) : 7;
    return Jornadas.sumarDias(fut[0] || hoy(), -paso);
  };
  M.aportoEstePeriodo = (g, pr) => {
    const ini = M.inicioPeriodo(pr);
    const h = (g.meta || {}).hechos || {};
    return Object.keys(h).some(f => f >= ini && f <= hoy()) || ((g.meta || {}).saltos || []).includes(ini);
  };

  // A su ritmo: lo que lleva entre los cobros que han pasado desde su primer aporte (el de ahora cuenta)
  M.ritmo = (g, pr) => {
    const h = (g.meta || {}).hechos || {};
    const fechas = Object.keys(h).filter(f => Number(h[f]) > 0.005).sort();
    if (!fechas.length) return null;
    const paso = (() => { const fut = M.cobros(pr); return fut.length > 1 ? Jornadas.diasEntre(fut[0], fut[1]) : 7; })();
    const ini = M.inicioPeriodo(pr);
    const periodos = fechas[0] >= ini ? 1 : 1 + Math.ceil(Jornadas.diasEntre(fechas[0], ini) / paso);
    const porCobro = r2(M.aportado(g) / periodos);
    const falta = M.falta(g);
    if (falta < 0.005) return { porCobro, logra: null, completo: true };
    const k = Math.ceil(falta / porCobro - 1e-9);
    const prL = M._largo || (M._largo = Proyeccion.calcular({ horizonte: 730, sinAportes: ["colchon", "meta"] }));
    const fut = prL.cheques.filter(c => c > hoy());
    return { porCobro, logra: fut[k - 1] || null, cobros: k };
  };

  // Aportes sugeridos de TODAS las metas con fecha, a la vez: en cada cobro, lo que toca a cada una (lo que le falta entre
  // los cobros que le quedan). Si lo libre de ese cobro no alcanza para todas, se reparte parejo (ninguna va primero).
  // Lo libre de un cobro = lo más bajo de ahí en adelante, menos lo ya sugerido antes (así nunca se cuenta el mismo dinero dos veces).
  // v160: cuenta también lo que gastas de más en una semana normal (M.deMasSemana). Para probar otro plan sin guardarlo (metas-plan.js):
  // o = { id, monto: por cobro, fecha, precio, gasto: de más por semana }.
  M.deMasSemana = () => typeof Motor === "undefined" ? 0 : Motor.sinEsperar().semana;
  M.sugeridos = (extra = null, o = {}) => {
    const metas = M.vivas().filter(g => g.fechaLimite && g.fechaLimite >= hoy()).map(g => ({ g, id: g.id, monto: g.monto, fecha: g.fechaLimite, resta: M.falta(g) }));
    metas.filter(x => x.id === o.id).forEach(x => { x.fecha = o.fecha || x.fecha; x.monto = o.precio || x.monto; x.resta = r2(Math.max(0, x.monto - M.aportado(x.g))); x.tope = o.monto || null; });
    const gasto = o.gasto ?? M.deMasSemana(), queda = (p, f) => p.porDia[f].saldoFin - gasto * Jornadas.diasEntre(hoy(), f) / 7;
    if (extra) metas.push({ ...extra, resta: extra.monto });
    const hasta = metas.reduce((m, x) => x.fecha > m ? x.fecha : m, hoy());
    const pr = Proyeccion.calcular({ horizonte: Math.max(92, Jornadas.diasEntre(hoy(), hasta) + 35), sinAportes: ["meta"] });
    const fechas = Object.keys(pr.porDia).sort(), min = {};
    let m = Infinity;
    for (let i = fechas.length - 1; i >= 0; i--) { m = Math.min(m, queda(pr, fechas[i])); min[fechas[i]] = m; }
    const ini = M.inicioPeriodo(pr);
    const puntos = [hoy(), ...M.cobros(pr).filter(c => c <= hasta)];
    const pasos = {}; metas.forEach(x => { pasos[x.id] = []; });
    let usado = 0;
    puntos.forEach((f, pi) => {
      const libre = Math.max(0, r2((min[f] ?? 0) - usado));
      const piden = metas.map(x => {
        if (x.resta < 0.005 || f > x.fecha) return 0;
        if (pi === 0 && x.g && M.aportoEstePeriodo(x.g, pr)) return 0; // ya aportó (o dijo "esta vez no") en este cobro
        if (x.tope) return Math.min(x.resta, x.tope);
        const quedan = puntos.filter((p, j) => j >= pi && p <= x.fecha).length;
        const ultimo = puntos.filter(p => p <= x.fecha).slice(-1)[0] === f;
        return ultimo ? x.resta : Math.min(x.resta, Math.ceil(x.resta / Math.max(1, quedan)));
      });
      const total = piden.reduce((s, v) => s + v, 0);
      const factor = total > libre + 0.005 ? libre / total : 1;
      metas.forEach((x, i) => {
        const a = factor < 1 ? Math.floor(piden[i] * factor) : r2(piden[i]); // si no alcanza para todas: parejo, en dólares enteros
        x.resta = r2(x.resta - a); usado = r2(usado + a);
        pasos[x.id].push({ fecha: f, hoy: f === hoy(), aporte: a, pedia: r2(piden[i]), recortado: factor < 1 && piden[i] > 0.005 });
      });
    });
    // ¿Cuándo se completa cada una si sigue lo sugerido? Si no llega a su fecha, con lo libre de los cobros que siguen
    const prL = M._largo || (M._largo = Proyeccion.calcular({ horizonte: 730, sinAportes: ["colchon", "meta"] }));
    const fl = Object.keys(prL.porDia).sort(), minL = {};
    m = Infinity;
    for (let i = fl.length - 1; i >= 0; i--) { m = Math.min(m, queda(prL, fl[i])); minL[fl[i]] = m; }
    const res = {};
    metas.forEach(x => {
      const con = pasos[x.id].filter(p => p.aporte > 0.005);
      let logra = x.resta < 0.005 ? (con.slice(-1)[0] || {}).fecha || hoy() : null, tarde = [], va = 0;
      if (!logra) {
        const extraUsado = usado; // lo sugerido a todas ya no está libre
        for (const c of prL.cheques.filter(c => c > x.fecha)) {
          const queda = r2(x.resta - va), libre = r2(minL[c] - extraUsado - va), a = Math.min(queda, x.tope || queda, libre >= queda - 0.005 ? queda : Math.floor(libre));
          if (a > 0.005) { tarde.push({ fecha: c, aporte: r2(a), tarde: true }); va = r2(va + a); }
          if (va >= x.resta - 0.005) { logra = c; break; }
        }
      }
      res[x.id] = { pasos: pasos[x.id], tarde, fecha: x.fecha, monto: x.monto, falta: x.resta, logra, siguiente: pasos[x.id].find(p => p.aporte > 0.005) || null };
    });
    return { res, pr, ini };
  };

  M.estado = g => {
    const pr = Proyeccion.calcular({ horizonte: 92 });
    const s = g.fechaLimite && g.fechaLimite >= hoy() ? M.sugeridos().res[g.id] : null;
    return { pr, s, ritmo: M.ritmo(g, pr), falta: M.falta(g), aportado: M.aportado(g), vencida: !!g.fechaLimite && g.fechaLimite <= hoy() && M.falta(g) > 0.005 };
  };

  M.apartados = (excluirPlaneado = null) => {
    const fuera = [].concat(excluirPlaneado || []);
    let lista = [];
    try { lista = Almacen.leerPlaneados(); } catch (e) { return []; }
    return lista.filter(g => M.esMeta(g) && !fuera.includes(g.id) && !Planeados.comprado(g))
      .map(g => ({ id: g.id, nombre: g.nombre, monto: M.aportado(g) })).filter(a => a.monto > 0.005);
  };

  M.crear = ({ nombre, monto, fecha, categoria = "Otros", tipo = "necesito", nota = "" }) =>
    Almacen.guardarPlaneado({ nombre, monto, fechaLimite: fecha || null, categoria, tipo, nota, enPartes: false, partes: 1, meta: { hechos: {} } }).id;

  // Cambia los aportes y deja "Deshacer" (v131)
  M.ponerAportes = function (id, meta, aviso, deshacer = true) {
    const g = M.leer(id);
    if (!g) return;
    const antes = JSON.parse(JSON.stringify(g.meta || { hechos: {} }));
    Almacen.guardarPlaneado({ id, meta });
    M.error = null; M.editando = null; M._largo = null;
    Planeados.alCambiar();
    M.mostrar();
    Pantalla.aviso(aviso, 5000, deshacer ? { texto: "Deshacer", fn: () => M.ponerAportes(id, antes, "Listo: quedó como antes", false) } : null);
  };

  // ¿Sacar esta cantidad de lo libre deja corto un pago? Entonces pregunta. Devuelve false si dijiste que no.
  M.puedeSacar = async function (monto, pregunta, si) {
    const libre = Plan.semanaReal().libre;
    if (monto <= libre + 0.005) return true;
    const pr = Proyeccion.calcular({ horizonte: 92, extras: [{ fecha: hoy(), monto: -monto, nombre: "aporte" }] });
    const peor = Object.keys(pr.porDia).sort().reduce((p, f) => !p || pr.porDia[f].saldoFin < pr.porDia[p].saldoFin ? f : p, null);
    const corto = r2(-pr.porDia[peor].saldoFin);
    return corto <= 0.005 || preguntar(`Hoy tienes ${dinero(libre)} libres. Con ${dinero(monto)}${pregunta === "¿Lo cambio igual?" ? " más" : ""} te quedarías corto ${dinero(corto)} para tus pagos el ${Jornadas.textoDia(peor).toLowerCase()}.\n${pregunta}`, si, "No");
  };

  // v131 · Corregir un aporte ya anotado (su fecha no cambia) o borrarlo
  M.cambiarAporte = async function (fecha, valor) {
    if (typeof Sync !== "undefined" && Sync.soloVer && Sync.soloVer()) return Pantalla.aviso("En Solo ver no se guardan cambios");
    const g = M.leer(M.actual), viejo = Number(((g && g.meta || {}).hechos || {})[fecha]);
    if (!(viejo > 0)) return;
    const hechos = { ...g.meta.hechos };
    if (valor === null) { delete hechos[fecha]; return M.ponerAportes(g.id, { ...g.meta, hechos }, `Aporte de ${dinero(viejo)} borrado`); }
    const v = r2(Number(valor)), tope = r2(g.monto - M.sumaHechos(g) + viejo);
    if (!(v > 0)) { M.errorAporte = "Escribe cuánto fue. Si no aportaste, toca Borrar aporte."; return M.mostrar(); }
    if (v === r2(viejo)) { M.editando = null; return M.mostrar(); }
    if (v > viejo && v > tope + 0.005) { M.errorAporte = `Con eso pasarías el precio. Lo más que cabe es ${dinero(Math.max(0, tope))}.`; return M.mostrar(); }
    if (v > viejo && !(await M.puedeSacar(r2(v - viejo), "¿Lo cambio igual?", "Sí, cambiarlo"))) return;
    hechos[fecha] = v;
    M.ponerAportes(g.id, { ...g.meta, hechos }, `Aporte cambiado a ${dinero(v)}`);
  };

  // ---------- Aportar: se anota HOY (dos aportes el mismo día se suman) ----------
  M.aportar = async function (monto, esSalto = false) {
    if (typeof Sync !== "undefined" && Sync.soloVer && Sync.soloVer()) return Pantalla.aviso("En Solo ver no se guardan cambios");
    const g = M.leer(M.actual);
    if (!g) return;
    const meta = { hechos: { ...((g.meta || {}).hechos || {}) }, saltos: [...((g.meta || {}).saltos || [])] };
    if (esSalto) {
      const ini = M.inicioPeriodo(Proyeccion.calcular({ horizonte: 92 }));
      if (!meta.saltos.includes(ini)) meta.saltos.push(ini);
      return M.ponerAportes(g.id, { ...g.meta, ...meta }, "Listo: lo que falta se reparte en los otros cobros");
    }
    if (!(monto > 0)) { M.error = "Escribe cuánto aportaste."; return M.mostrar(); }
    let v = r2(monto), aviso = `Aporte de ${dinero(v)} anotado`;
    const falta = M.falta(g);
    if (v > falta + 0.005) { v = falta; aviso = `Solo faltaban ${dinero(falta)}: anoté ${dinero(falta)}`; }
    // ¿Te deja corto para un pago? Se pregunta antes de anotarlo
    if (!(await M.puedeSacar(v, "¿Lo anoto igual?", "Sí, anotarlo"))) return;
    meta.hechos[hoy()] = r2((Number(meta.hechos[hoy()]) || 0) + v);
    M.ponerAportes(g.id, { ...g.meta, ...meta }, aviso);
  };

  M.moverFecha = function (fecha) {
    const g = M.leer(M.actual);
    if (!g) return;
    if (fecha && fecha <= hoy()) { M.error = "Elige un día que viene."; return M.mostrar(); }
    Almacen.guardarPlaneado({ id: g.id, fechaLimite: fecha || null });
    M.error = null; M.moviendo = false;
    Planeados.alCambiar(fecha ? `Nueva fecha: ${dc(fecha)}` : "Ahora no tiene fecha");
    M.mostrar();
  };

  // ---------- Textos ----------
  M.lineaRitmo = (g, e) => {
    if (e.falta < 0.005) return `Ya lo juntaste completo.`;
    if (!e.ritmo) return g.fechaLimite ? "" : "Anota tu primer aporte y te digo cuándo lo logras.";
    const t = e.ritmo.logra ? `lo logras el ${dc(e.ritmo.logra)}` : "lo logras en más de 2 años";
    let tiempo = "";
    if (g.fechaLimite && e.ritmo.logra && g.fechaLimite >= hoy()) {
      const d = Jornadas.diasEntre(g.fechaLimite, e.ritmo.logra);
      tiempo = d <= 0 ? ", a tiempo" : d < 63 ? `, ${d} ${d === 1 ? "día" : "días"} después de tu fecha` : `, ${Math.floor(d / 7)} semanas después de tu fecha`;
    }
    return `A tu ritmo (${dineroCorto(e.ritmo.porCobro)} por cobro) ${t}${tiempo}.`;
  };

  // ---------- Pantalla de la meta ----------
  M.mostrar = function () {
    const caja = $("pantalla-meta");
    if (!caja || caja.hidden) return;
    const g = M.leer(M.actual);
    if (!g) return M.cerrar();
    const e = M.estado(g), s = e.s;
    const pct = n => Math.min(100, 100 * n / g.monto).toFixed(1);
    const sig = s && s.siguiente;
    const llega = s ? r2(g.monto - s.falta) : e.aportado;
    const err = M.error ? `<p class="mt-error" role="alert">${escapar(M.error)}</p>` : "";
    M.error = null;
    const libre = Plan.semanaReal().libre;

    let decision = "";
    if (e.vencida) {
      decision = `<section class="tarjeta mt-decidir">
          <p class="ysg-v-dia">${g.fechaLimite === hoy() ? "Hoy es el día" : `Llegó el ${dc(g.fechaLimite)}`}</p>
          <p class="mt-a-titulo">Llevas ${dineroCorto(e.aportado)} de ${dineroCorto(g.monto)}</p>
          <p class="ysg-nota">Te faltan ${dinero(e.falta)}. ¿Qué hacemos?</p>
          ${M.moviendo ? `<div class="mt-mover"><label class="ysg-otra">Nueva fecha <input id="mt-nueva-fecha" type="date" min="${Jornadas.sumarDias(hoy(), 1)}"></label>
              <button class="boton-mediano" data-mt-guardar-fecha>Guardar fecha</button>
              <button class="enlace" data-mt-sin-fecha>Dejarlo sin fecha</button></div>`
            : `<div class="mt-a-botones">
              <button class="boton-grande deuda" data-mt-mover>Mover la fecha</button>
              <button class="boton-mediano" data-meta-comprar="${g.id}">Comprarlo con lo que llevo</button>
            </div>`}
          ${err}
        </section>`;
    }

    const aportar = e.falta > 0.005 && !e.vencida ? `<section class="tarjeta mt-aportar" id="mt-aportar">
          ${sig ? `<p class="ysg-v-dia">${sig.hoy ? "Hoy" : may(dc(sig.fecha)) + " · día de cobro"}</p>
          <p class="mt-a-titulo">Te toca ${dineroCorto(sig.aporte)}</p>
          <p class="ysg-nota">Para llegar al ${dc(g.fechaLimite)}${sig.recortado ? `. Ese cobro no da para todas tus metas: se repartió parejo` : ""}.</p>`
          : `<p class="mt-a-titulo">¿Cuánto aportas?</p>
          <p class="ysg-nota">Hoy tienes ${dinero(libre)} libres.</p>`}
          <div class="mt-a-botones">
            ${sig && sig.hoy ? `<button class="boton-grande deuda" data-mt-aporte="${sig.aporte}">Aporté ${dineroCorto(sig.aporte)}</button>` : ""}
            <div class="mt-a-otra"><label class="ysg-monto chico"><span>$</span><input id="mt-otra" data-plata type="text" inputmode="numeric" autocomplete="off" placeholder="${sig && sig.hoy ? "Otra cantidad" : "Cantidad"}"></label>
              <button class="boton-mediano" data-mt-otra>Aporté esto</button></div>
            ${sig && sig.hoy ? `<button class="enlace" data-mt-saltar>Esta vez no puedo</button>` : ""}
          </div>
          ${err}
        </section>` : "";

    const hechos = Object.entries((g.meta || {}).hechos || {}).filter(([, v]) => Number(v) > 0.005).sort((a, b) => b[0].localeCompare(a[0]));
    const errAporte = M.errorAporte ? `<p class="mt-error" role="alert">${escapar(M.errorAporte)}</p>` : "";
    M.errorAporte = null;
    const editor = (f, v) => `<div class="mt-editar"><label class="ysg-monto chico"><span>$</span><input id="mt-aporte-nuevo" data-plata type="text" inputmode="numeric" autocomplete="off" value="${Number(v).toFixed(2)}" aria-label="Aporte correcto"></label>
        ${errAporte}<button type="button" class="boton-chico lleno" data-mt-aporte-guardar="${f}">Guardar</button>
        <button type="button" class="boton-chico" data-mt-aporte-borrar="${f}">Borrar aporte</button>
        <button type="button" class="enlace" data-mt-aporte-dejar>Cancelar</button></div>`;
    const listaHechos = hechos.length ? `<ul class="mt-pasos">${hechos.map(([f, v]) => `<li class="mt-paso hecho"><span class="mt-p-dia">${f === hoy() ? "Hoy" : may(dc(f))}</span><span class="mt-p-aporte">✓ ${dineroCorto(Number(v))}</span><span class="mt-p-nota">Aportado</span>${M.editando === `${g.id}@${f}` ? editor(f, v) : `<button type="button" class="enlace mt-cambiar" data-mt-cambiar="${f}">Cambiar</button>`}</li>`).join("")}</ul>` : `<p class="ysg-nota">Todavía no has aportado.</p>`;
    const vienen = s ? s.pasos.filter(p => p.aporte > 0.005) : [];
    const listaVienen = vienen.length ? `<h2 class="mt-h2b">Lo que te toca</h2><ul class="mt-pasos">${vienen.map(p => `<li class="mt-paso${sig && p.fecha === sig.fecha ? " sig" : ""}"><span class="mt-p-dia">${p.hoy ? "Hoy" : may(dc(p.fecha))}${p.hoy ? "" : ' <span class="ysg-cobro">cobro</span>'}</span><span class="mt-p-aporte">${dineroCorto(p.aporte)}</span><span class="mt-p-nota">${p.recortado ? "No da para todas: parejo" : "Sugerido"}</span></li>`).join("")}</ul>` : "";

    const estadoFecha = !g.fechaLimite ? "" : e.vencida ? "" : s && s.falta > 0.005
      ? `<p class="mt-estado rojo">Con lo que te toca, para el ${dc(g.fechaLimite)} te faltarían ${dinero(s.falta)}.${s.logra ? ` Lo completarías el ${dc(s.logra)}.` : ""}</p>`
      : e.falta > 0.005 ? `<p class="mt-estado">Si aportas lo que te toca, lo juntas para el ${dc(g.fechaLimite)}.</p>` : "";
    const ritmo = M.lineaRitmo(g, e);
    const plan = typeof MetaPlan !== "undefined" && !!s && e.falta > 0.005 && !e.vencida; // ¿llego? y cómo (metas-plan.js)
    caja.innerHTML = `
        <button id="mt-volver" class="volver">← Volver</button>
        <p class="ceja">Meta · ${g.fechaLimite ? `para el ${dc(g.fechaLimite)}` : "sin fecha"}</p>
        <h1>${escapar(g.nombre)}</h1>
        ${plan ? `<div id="pm">${MetaPlan.dibuja(g)}</div>${aportar}<div class="mt-progreso"></div>` : `<section class="tarjeta mt-progreso">
          <p class="mt-lleva"><b>${dineroCorto(e.aportado)}</b> de ${dineroCorto(g.monto)}</p>
          <div class="ysg-j-barra"><div class="ysg-j-llega ${s && s.falta > 0.005 ? "corto" : ""}" style="width:${pct(llega)}%"></div><div class="ysg-j-ya" style="width:${pct(e.aportado)}%"></div></div>
          ${estadoFecha}
          ${ritmo ? `<p class="mt-estado">${ritmo}</p>` : ""}
          ${M.deMas(g) > 0.005 ? `<p class="ysg-nota">Aportaste ${dinero(M.deMas(g))} más de lo que cuesta: eso vuelve a lo que puedes gastar.</p>` : ""}
          ${e.falta < 0.005 ? `<div class="mt-a-botones"><button class="boton-grande deuda" data-meta-comprar="${g.id}">Ya lo compré</button></div>` : ""}
        </section>
        ${decision}${aportar}`}
        <section class="tarjeta">
          <h2>Tus aportes</h2>
          ${listaHechos}
          ${plan ? (ritmo ? `<p class="ysg-nota">${ritmo}</p>` : "") : listaVienen}
          <p class="ysg-nota">Lo que puedes gastar solo baja cuando anotas un aporte.</p>
        </section>`;
    if (plan) MetaPlan.alDibujar();
  };

  // ---------- Lo que viene (Inicio) ----------
  M.enLoQueViene = function (venc) {
    const lista = $("proximos-pagos");
    if (!lista) return;
    if (typeof Futuro === "undefined") { if (!this._esperando) { this._esperando = true; window.addEventListener("load", () => venc.mostrar(), { once: true }); } return; }
    const hasta = Jornadas.sumarDias(hoy(), venc.DIAS_ADELANTE);
    const filas = [];
    const vivas = M.vivas();
    const sug = vivas.some(g => g.fechaLimite && g.fechaLimite >= hoy()) ? M.sugeridos().res : {};
    const fila = (fecha, tipo, detalle, monto, boton) => {
      const dias = venc.diasHasta(fecha);
      return { fecha, html: `<li class="pago-fila mt-fila ${dias <= 3 ? "amarillo" : ""}">
            <div class="mov-info"><div class="mov-tipo">${tipo} <span class="marca-meta">meta</span></div><div class="mov-detalle">${detalle}</div></div>
            <div class="pago-lado"><span class="mov-monto">${monto}</span>
              <svg class="pago-flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>${boton}</div>
          </li>` };
    };
    vivas.forEach(g => {
      const falta = M.falta(g), ap = M.aportado(g);
      if (falta < 0.005) { filas.push(fila(hoy(), `${escapar(g.nombre)}: ya lo juntaste`, `${dineroCorto(ap)} de ${dineroCorto(g.monto)}`, dineroCorto(ap), `<button class="boton-chico lleno" data-meta-comprar="${g.id}">Ya lo compré</button>`)); return; }
      if (g.fechaLimite && g.fechaLimite <= hoy()) { filas.push(fila(hoy(), `${escapar(g.nombre)}: ${g.fechaLimite === hoy() ? "hoy es el día" : "llegó la fecha"}`, `Llevas ${dineroCorto(ap)} de ${dineroCorto(g.monto)}`, dineroCorto(ap), `<button class="boton-chico lleno" data-meta-abrir="${g.id}">Decidir</button>`)); return; }
      const s = sug[g.id] && sug[g.id].siguiente;
      if (s && s.fecha <= hasta && !(typeof Aportes !== "undefined" && Aportes.paraMeta(g.id))) { // si ya programaste un aporte, ese es el que sale
        const dias = venc.diasHasta(s.fecha);
        filas.push(fila(s.fecha, `Aporte para ${escapar(g.nombre)}`, `${venc.cuandoCorto(s.fecha, dias).replace("Vence", "Toca")} · llevas ${dineroCorto(ap)} de ${dineroCorto(g.monto)}`, dineroCorto(s.aporte), `<button class="boton-chico lleno" data-meta-abrir="${g.id}" data-mt-ir>Aportar</button>`));
      }
    });
    if (!filas.length) return;
    if (lista.querySelector(".vacio")) lista.innerHTML = "";
    const previas = venc._filas || [];
    filas.forEach(f => {
      const lis = [...lista.children].filter(x => x.tagName === "LI" && !x.classList.contains("mt-fila"));
      const antes = lis.find((x, i) => previas[i] && previas[i].item.fecha > f.fecha);
      const t = document.createElement("template"); t.innerHTML = f.html.trim();
      antes ? lista.insertBefore(t.content.firstChild, antes) : lista.appendChild(t.content.firstChild);
    });
  };

  M.guardarDesdeFormulario = mostrarError => Formularios.planeado.guardar(mostrarError);
}
if (Datos.actual) Metas.iniciar();
