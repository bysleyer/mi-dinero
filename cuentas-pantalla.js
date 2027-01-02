/*
 * CUENTAS Y TARJETAS: lo que se ve. Las hojas "Tu dinero", la tarjeta, agregar, pasar dinero y pagar;
 * "¿Con qué pagaste?" al anotar, y lo que cambia en Hoy, Debo, Movimientos y ¿Cuadra?. Las cuentas están en cuentas.js.
 */
Object.assign(Cuentas, {
  I: {
    efectivo: '<rect x="2.5" y="6" width="19" height="12" rx="2.500"/><circle cx="12" cy="12" r="2.600"/><path d="M6 9.500v5M18 9.500v5"/>',
    banco: Cuentas.BANCO,
    ahorro: '<rect x="3.500" y="4.500" width="17" height="14" rx="3"/><circle cx="12" cy="11.500" r="3.200"/><path d="M7 18.500v2M17 18.500v2"/>',
    credito: '<rect x="3" y="5.500" width="18" height="13" rx="3"/><path d="M3 10h18"/>',
    pasar: '<path d="M4 8.500h15M15 4.500l4 4-4 4M20 15.500H5M9 11.500l-4 4 4 4"/>'
  },
  TIPOS: {
    efectivo: ["Efectivo", "Lo que llevas encima o guardas en casa"],
    banco: ["Cuenta o débito", "Tu cuenta del banco. La tarjeta de débito usa este dinero"],
    ahorro: ["Ahorros", "Dinero que no quieres gastar"],
    credito: ["Tarjeta de crédito", "Compras ahora y la pagas después"]
  },
  COLOR: { efectivo: "entra", banco: "viaje", ahorro: "luz", credito: "casa" },

  // ---------- Dibujo ----------
  ico(c, t = c.tipo) { return `<span class="px-ico i-${this.COLOR[t]}">${Piel.ic(this.I[t])}</span>`; },
  fila(c) {
    const cr = c.tipo === "credito", e = cr && this.estado(c), n = cr ? Math.max(0, e.deuda) : this.saldo(c);
    const sub = !cr ? (c.enTengo ? { efectivo: "En la mano", banco: "Cuenta o débito", ahorro: "Suma en Tengo" }[c.tipo] : "No suma en Tengo") : e.vencido ? `Venció ${this.fecha(e.vencido.fecha)}: ${dinero(e.vencido.monto)}` : e.toca ? `Pagas ${dinero(e.toca.monto)} ${this.fecha(e.toca.fecha)}` : e.deuda > 0.005 ? "Sin pago mensual" : "No debes nada";
    return `<button type="button" data-cu="${cr ? "tarjeta" : "cuenta"}" data-id="${escapar(c.id)}">${this.ico(c)}<span class="mx-txt"><b>${escapar(c.nombre)}</b><small class="${cr && e.vencido ? "cu-mal" : ""}">${sub}</small></span><span class="cu-num">${cr ? "<small>Debes</small>" : ""}${dinero(n)}</span></button>`;
  },
  grupo(t, l) { return l.length ? `<h3 class="cu-h">${t}</h3><div class="hoja-lista mx-lista cu-lista">${l.map(c => this.fila(c)).join("")}</div>` : ""; },
  boton(que, texto, clase = "", extra = "") { return `<button type="button" class="${clase || "boton-grande guardar"}" data-cu="${que}" ${extra}>${texto}</button>`; },
  campo(id, etq, val = "", o = {}) {
    return `<label class="cu-campo${o.plata ? " plata" : ""}" for="${id}"><span>${etq}</span><i>${o.plata ? `<u>$</u>` : ""}<input id="${id}" type="text" ${o.texto ? 'maxlength="24" autocapitalize="sentences"' : `${o.plata ? "data-plata " : ""}inputmode="numeric"`} autocomplete="off" value="${escapar(String(val))}" placeholder="${o.ph || (o.plata ? "0.00" : "")}"></i></label>`;
  },
  num(id) { const el = $(id); if (!el) return 0; const t = el.value.trim().replace(/[\s,]/g, ""); return t === "" ? 0 : /^\d+(\.\d+)?$/.test(t) ? redondear(Number(t)) : NaN; },
  chips(l, sel, attr) { return l.map(c => `<button type="button" class="chip" ${attr}="${escapar(c.id)}" aria-pressed="${c.id === sel}">${escapar(c.nombre)}</button>`).join(""); },

  VISTAS: {
    inicio() {
      const s = this, t = Dinero.actual(), n = s.enTengo().length, av = s.dinero().filter(c => !c.enTengo);
      if (!s.hay()) return ["Tu dinero", `<p class="dx-k">Tienes</p><p class="dx-cifra">${Explica.signo(t)}</p>
        <div class="cu-vacio">${s.ico(null, "banco")}<p><b>Hoy está todo junto</b>Sepáralo en efectivo, banco y tarjetas para saber dónde está cada parte.</p></div>
        ${s.boton("tipos", "Agregar cuenta o tarjeta")}<button type="button" class="cu-sec cu-ancho" data-explica-accion="corregir">Corregir el monto</button>${s.boton("detalle", "¿De dónde sale este número?", "enlace cu-link")}`];
      return ["Tu dinero", `<p class="dx-k">Tienes</p><p class="dx-cifra">${Explica.signo(t)}</p><p class="cu-motivo">${n === 1 ? "En una cuenta" : `Sumando ${n} cuentas`}${av.length ? `. Sin contar ${dinero(redondear(av.reduce((x, c) => x + s.saldo(c), 0)))} de ahorros` : ""}</p>
        ${s.grupo("Lo que puedes usar", s.enTengo())}${s.grupo("Aparte", av)}${s.grupo("Tarjetas de crédito", s.tarjetas())}
        <div class="cu-dos">${s.dinero().length > 1 ? s.boton("pasar", "Pasar dinero", "cu-sec") : ""}${s.boton("tipos", "Agregar", "cu-sec")}</div>${s.boton("detalle", "¿De dónde sale este número?", "enlace cu-link")}`];
    },
    detalle() { return ["¿De dónde sale Tengo?", Explica.tengoDetalle().html]; },
    tipos() {
      return ["¿Qué quieres agregar?", `<div class="hoja-lista mx-lista cu-lista cu-tipos">${Object.entries(this.TIPOS).map(([k, [n, d]]) => `<button type="button" data-cu="nueva" data-id="${k}">${this.ico(null, k)}<span class="mx-txt"><b>${n}</b><small>${d}</small></span></button>`).join("")}</div>
        <p class="cu-nota">Nunca te pedimos el número de la tarjeta, la clave ni el código. Solo un nombre para reconocerla.</p>`];
    },
    nueva(tipo) { return [this.TIPOS[tipo][0], this.form({ tipo, enTengo: tipo !== "ahorro" })]; },
    editar(id) { const c = this.de(id); return [`Editar ${c.nombre}`, this.form(c)]; },
    cuenta(id) {
      const c = this.de(id), movs = Almacen.leerMovimientos().filter(m => m.creado > c.momento && this.delta(m, id)).sort((a, b) => (b.fecha + b.creado).localeCompare(a.fecha + a.creado)).slice(0, 8), n = this.saldo(c);
      return [c.nombre, `<p class="dx-k">Aquí tienes</p><p class="dx-cifra${n < 0 ? " falta" : ""}">${Explica.signo(n)}</p><p class="cu-motivo">${c.enTengo ? "Suma en lo que tienes y puedes gastar" : "No suma en Tengo ni en lo que puedes gastar"}</p>
        <div class="cu-dos">${this.dinero().length > 1 ? this.boton("pasar", "Pasar dinero", "cu-sec", `data-id="${id}"`) : ""}${this.boton("saldo", "Corregir saldo", "cu-sec", `data-id="${id}"`)}</div>
        <h3 class="cu-h">Últimos movimientos</h3>${movs.length ? `<ul class="resumen ex-lista">${movs.map(m => Explica.fila(this.titulo(m), this.delta(m, id), this.dia(m.fecha))).join("")}</ul>` : '<p class="vacio">Todavía no hay movimientos en esta cuenta.</p>'}
        ${this.boton("editar", "Editar cuenta", "enlace cu-link", `data-id="${id}"`)}`];
    },
    saldo(id) {
      const c = this.de(id);
      return ["Corregir saldo", `<p class="cu-motivo">La app dice que en ${escapar(c.nombre)} tienes ${dinero(this.saldo(c))}. Escribe lo que hay de verdad.</p>${this.campo("cu-monto", "Hay de verdad", "", { plata: 1 })}<p class="error" id="cu-error" role="alert"></p>${this.boton("guardar-saldo", "Guardar saldo", "", `data-id="${id}"`)}`];
    },
    pasar(id) {
      const l = this.dinero(), p = this._pasar = { de: id && this.de(id) ? id : this.principal().id }; p.a = (l.find(c => c.id !== p.de) || {}).id;
      return ["Pasar dinero", `${this.campo("cu-monto", "¿Cuánto?", "", { plata: 1 })}<h3 class="cu-h" id="cu-de">Sale de</h3><div class="cu-chips" role="group" aria-labelledby="cu-de">${this.chips(l, p.de, "data-cu-de")}</div>
        <h3 class="cu-h" id="cu-a">Entra a</h3><div class="cu-chips" role="group" aria-labelledby="cu-a">${this.chips(l, p.a, "data-cu-a")}</div><p class="cu-nota" id="cu-dice"></p><p class="error" id="cu-error" role="alert"></p>${this.boton("guardar-pasar", "Pasar")}`];
    },
    tarjeta(id) {
      const c = this.de(id), e = this.estado(c), t = e.toca, v = e.vencido, sig = v ? e.futuro[0] : e.futuro[1], libre = c.limite ? redondear(c.limite - e.deuda) : 0;
      const por = g => [g.compras > 0.005 ? `${dinero(g.compras)} de compras` : "", g.viejo > 0.005 ? `${dinero(g.viejo)} de lo que ya debías` : ""].filter(Boolean).join(" y ");
      const recien = e.compras.slice().sort((a, b) => (b.fecha + b.creado).localeCompare(a.fecha + a.creado)).slice(0, 8);
      const arriba = v ? `<p class="dx-k cu-mal">Venció ${this.fecha(v.fecha)}</p><p class="dx-cifra">${dinero(v.monto)}</p><p class="cu-motivo">Ese dinero sigue apartado. ¿Pagaste la tarjeta?</p>
          <div class="cu-tres">${this.boton("pagar", "Ya la pagué", "", `data-id="${id}"`)}${this.boton("abonar", "Aboné una parte", "cu-sec", `data-id="${id}"`)}${this.boton("no-puedo", "Este mes no puedo", "cu-sec", `data-id="${id}"`)}</div>`
        : t ? `<p class="dx-k">Te toca pagar ${this.fecha(t.fecha)}</p><p class="dx-cifra">${dinero(t.monto)}</p><p class="cu-motivo">${por(t)}. Ya está contado en lo que puedes gastar.</p>${this.boton("pagar", "Ya la pagué", "", `data-id="${id}"`)}`
        : e.deuda > 0.005 ? `<p class="dx-k">Debes en esta tarjeta</p><p class="dx-cifra">${dinero(e.deuda)}</p><p class="cu-motivo">Di cuánto le pagas al mes y la app lo aparta.</p>${this.boton("editar", "Poner pago mensual", "", `data-id="${id}"`)}`
        : `<p class="dx-k">Te toca pagar</p><p class="dx-cifra bien">Nada, vas al día</p>`;
      return [c.nombre, `${arriba}
        <dl class="cu-datos">${sig ? `<div><dt>Pago siguiente, ${this.dia(sig.fecha)}</dt><dd>${dinero(sig.monto)}</dd></div>` : ""}<div><dt>Debes en total</dt><dd>${dinero(Math.max(0, e.deuda))}</dd></div>${c.limite ? `<div><dt>Te queda de crédito</dt><dd>${dinero(Math.max(0, libre))}</dd></div>` : ""}</dl>
        ${c.limite ? `<p class="cu-nota">El crédito no es dinero tuyo: nunca suma en Tengo.</p>` : ""}
        <h3 class="cu-h">Compras con esta tarjeta</h3>${recien.length ? `<ul class="resumen ex-lista cu-compras">${recien.map(m => { const q = e.quedan.find(x => x.mov === m); return `<li><span>${escapar(this.titulo(m))}<span class="detalle">${this.dia(m.fecha)} · ${q ? `${q.fecha < hoy() ? "venció" : "se paga"} ${this.fecha(q.fecha)}` : "ya pagada"}</span></span><span>${dinero(m.monto)}</span></li>`; }).join("")}</ul>` : '<p class="vacio">Cuando gastes con esta tarjeta, sale aquí.</p>'}
        <div class="cu-dos">${this.boton("cargo", "Anotar un cargo", "cu-sec", `data-id="${id}"`)}${this.boton("editar", "Editar tarjeta", "cu-sec", `data-id="${id}"`)}</div>`];
    },
    pagar(id) { return this.formPagar(id, false); },
    abonar(id) { return this.formPagar(id, true); },
    "no-puedo"(id) {
      const c = this.de(id), v = this.estado(c).vencido, prueba = this.estado({ ...c, saltos: [...(c.saltos || []), ...v.fechas] }), n = prueba.futuro[0];
      return ["Este mes no puedo", `<p class="cu-motivo">Los ${dinero(v.monto)} dejan de estar apartados y vuelven a contar en lo que puedes gastar. <b>La deuda sigue.</b></p>
        ${n ? `<dl class="cu-datos"><div><dt>Tu próximo pago, ${this.dia(n.fecha)}</dt><dd>${dinero(n.monto)}</dd></div></dl>` : ""}<p class="cu-nota">El banco puede cobrarte interés o un cargo por no pagar. Si te llega, anótalo en la tarjeta. Aunque sea un abono pequeño, ayuda.</p>
        ${this.boton("abonar", "Mejor abono algo", "", `data-id="${id}"`)}${this.boton("saltar", "Pasarlo al próximo pago", "cu-sec cu-ancho", `data-id="${id}"`)}`];
    }
  },
  irAPagar(id, monto) { this.pila = [["tarjeta", id]]; this.ver("pagar", id, 0); if (monto > 0) { $("cu-monto").value = Number(monto).toFixed(2); this.alEscribir(); } },
  formPagar(id, abono) {
    const c = this.de(id), e = this.estado(c), t = e.toca, l = this.dinero();
    const p = this._pago = { id, de: this.ultima("pago", l), resto: "seguir", toca: t ? t.monto : 0, deuda: e.deuda };
    return [abono ? "Aboné una parte" : `Pago de ${c.nombre}`, `${this.campo("cu-monto", "¿Cuánto pagaste?", abono || !t ? "" : t.monto.toFixed(2), { plata: 1 })}
      <div class="cu-chips">${t ? `<button type="button" class="chip" data-cu-pon="${t.monto}">Lo de este pago ${dinero(t.monto)}</button>` : ""}<button type="button" class="chip" data-cu-pon="${e.deuda}">Todo ${dinero(e.deuda)}</button></div>
      <h3 class="cu-h" id="cu-con">¿De dónde salió?</h3><div class="cu-chips" role="group" aria-labelledby="cu-con">${this.chips(l, p.de, "data-cu-de")}</div>
      <label class="en-ca cu-dia" for="cu-fecha"><span>¿Qué día fue?</span><span class="en-fecha"><input id="cu-fecha" type="date" required min="${c.desde}" max="${hoy()}" value="${hoy()}"><i aria-hidden="true">Elige el día</i></span></label>
      <div id="cu-resto" hidden></div><p class="cu-nota" id="cu-dice"></p><p class="error" id="cu-error" role="alert"></p>${this.boton("guardar-pago", "Guardar pago")}`];
  },
  // Una tarjeta que ya estaba como deuda en Debo: pasa a ser esta tarjeta y no se cuenta dos veces
  enDebo() { return Datos.deudas().filter(d => d.id !== "deudaRenta" && !d.automatico && Datos.saldoDeuda(d.id) > 0.005); },
  mensual(id) { const p = Almacen.leerPlanesDeuda().find(x => x.deudaId === id && x.frecuencia !== "una"); return p ? redondear(p.frecuencia === "mensual" ? p.monto : p.monto * 52 / 12) : 0; },
  elegirDeuda(id) {
    const f = this._form, d = this.enDebo().find(x => x.id === id), antes = f.deudaId; f.deudaId = d ? id : null;
    if (d) { $("cu-monto").value = Datos.saldoDeuda(id).toFixed(2); $("cu-pagoviejo").value = this.mensual(id) || ""; if (!$("cu-nombre").value.trim() || f.puso) { $("cu-nombre").value = d.nombre.slice(0, 24); f.puso = true; } }
    else if (antes) { $("cu-monto").value = $("cu-pagoviejo").value = ""; if (f.puso) $("cu-nombre").value = ""; f.puso = false; }
    document.querySelectorAll("[data-cu-deuda]").forEach(b => b.setAttribute("aria-pressed", b.dataset.cuDeuda === (f.deudaId || "")));
    $("cu-deudanota").textContent = d ? `Sale de tu lista de deudas y queda aquí. No se cuenta dos veces.` : "";
  },
  form(c) {
    const cr = c.tipo === "credito", nuevo = !c.id, t = this.TIPOS[c.tipo][0], hay = this.hay() ? this.total() : Dinero.actual();
    this._form = { tipo: c.tipo, id: c.id || null, enTengo: !!c.enTengo, origen: nuevo && !cr && c.tipo !== "ahorro" && hay > 0.005 ? "estaba" : "nuevo" };
    const sale = this.hay() ? this.nombre(this.principal()) : "";
    const debo = cr && nuevo ? this.enDebo() : [];
    return `${debo.length ? `<h3 class="cu-h" id="cu-deb">¿Ya la tienes anotada en Debo?</h3><div class="cu-chips" role="group" aria-labelledby="cu-deb"><button type="button" class="chip" data-cu-deuda="" aria-pressed="true">No, es otra</button>${debo.map(d => `<button type="button" class="chip" data-cu-deuda="${escapar(d.id)}" aria-pressed="false">Es ${escapar(d.nombre)}</button>`).join("")}</div><p class="cu-nota" id="cu-deudanota"></p>` : ""}
      ${this.campo("cu-nombre", "Nombre", c.nombre || "", { texto: 1, ph: cr ? "Ej.: Visa azul" : c.tipo === "efectivo" ? "Efectivo" : c.tipo === "ahorro" ? "Ahorros" : "Ej.: Banco" })}
      ${cr ? `<div class="cu-par">${this.campo("cu-pago", "La pagas el día", c.pago || "", { ph: "Ej.: 30" })}${this.campo("cu-corte", "Corta el día (opcional)", c.corte || "", { ph: "Ej.: 5" })}</div>
        <p class="cu-nota">El corte es el día que el banco cierra la cuenta del mes. Lo que compras después se paga el mes siguiente. Si no lo sabes, déjalo vacío.</p>
        ${nuevo ? this.campo("cu-monto", "Lo que ya debes hoy", "", { plata: 1 }) : ""}
        <div id="cu-viejo" ${nuevo || !(c.base > 0) ? "hidden" : ""}>${this.campo("cu-pagoviejo", "¿Cuánto le pagas al mes a eso?", c.pagoViejo || "", { plata: 1 })}<p class="cu-nota">Lo que compres desde hoy va aparte y se paga completo.</p></div>
        ${this.campo("cu-limite", "Límite (opcional)", c.limite || "", { plata: 1 })}`
      : `${nuevo ? this.campo("cu-monto", "¿Cuánto hay ahora?", "", { plata: 1 }) : ""}
        ${nuevo && hay > 0.005 ? `<h3 class="cu-h" id="cu-ori">¿Ese dinero ya estaba en tus ${dinero(hay)}?</h3><div class="cu-chips" role="group" aria-labelledby="cu-ori"><button type="button" class="chip" data-cu-ori="estaba" aria-pressed="${this._form.origen === "estaba"}">Sí, ya estaba</button><button type="button" class="chip" data-cu-ori="nuevo" aria-pressed="${this._form.origen === "nuevo"}">No, súmalo</button></div>
          <p class="cu-nota" id="cu-orinota" data-sale="${escapar(sale)}"></p>` : ""}
        ${nuevo ? "" : `<h3 class="cu-h" id="cu-que">¿Qué es?</h3><div class="cu-chips" role="group" aria-labelledby="cu-que">${["efectivo", "banco", "ahorro"].map(k => `<button type="button" class="chip" data-cu-tipo="${k}" aria-pressed="${k === c.tipo}">${this.TIPOS[k][0]}</button>`).join("")}</div>`}
        <button type="button" class="cu-inter" role="switch" aria-checked="${!!c.enTengo}" data-cu-tengo><span><b>Sumar en Tengo</b><small>Y contarlo en lo que puedes gastar</small></span><i></i></button>`}
      <p class="error" id="cu-error" role="alert"></p>${this.boton("guardar", nuevo ? `Agregar ${cr ? "tarjeta" : "cuenta"}` : "Guardar cambios")}
      ${nuevo ? "" : c.principal ? '<p class="cu-nota">Es tu cuenta principal: aquí va lo que no dice de qué cuenta es.</p>' : this.boton("borrar", `Quitar ${cr ? "tarjeta" : "cuenta"}`, "enlace cu-link cu-mal", `data-id="${c.id}"`)}`;
  },
  titulo(m) {
    if (m.tipo === "traspaso") return `De ${this.nombre(this.de(m.cuenta))} a ${this.nombre(this.de(m.a))}`;
    if (m.tipo === "pagoTarjeta") return `Pago: ${(this.de(m.tarjeta) || { nombre: "tarjeta" }).nombre}`;
    return Explica.nombreMov(m);
  },

  // ---------- Moverse dentro de la hoja ----------
  pila: [],
  abrir(vista, id) { this.pila = []; this.ver(vista, id, 0); },
  ver(vista, id, dir = 1) {
    if (dir >= 0) this.pila.push([vista, id]);
    const [titulo, html] = this.VISTAS[vista].call(this, id), h = $("hoja-explica"), atras = this.pila.length > 1;
    // Todo lo que cambia el alto va aquí adentro, para que la ventana se deslice una sola vez hasta el alto final
    const arma = () => {
      h.innerHTML = `<div class="cu">${atras ? `<button type="button" class="cu-atras" data-cu="atras"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 6 8.500 12l6 6"/></svg>Atrás</button>` : ""}${html}</div>`;
      if (dir === 0) Nav.abrirHoja("explica", titulo); else { $("hoja-titulo-barra").textContent = titulo; document.querySelector(".hoja-caja").scrollTop = 0; }
      this.largas(h); h.dataset.cu = vista;
      if (vista === "nueva" && $("cu-deb")) { const d = this.enDebo().find(x => /tarjeta|visa|master|cr[eé]dito|amex/i.test(x.nombre)); if (d) this.elegirDeuda(d.id); }
      this.alEscribir();
    };
    $("hoja").hidden ? arma() : Suave.cambia(document.querySelector(".hoja-caja"), arma);
    if (typeof Recorrido !== "undefined") Recorrido.mira();
    if (dir && !Suave.quieto()) h.firstElementChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" }); // sin moverse de lado: la ventana ya se está deslizando
  },
  atras() { this.pila.pop(); const p = this.pila[this.pila.length - 1]; p ? this.ver(p[0], p[1], -1) : Nav.cerrarHoja(); },
  // Después de guardar: primero se cierra la ventana y luego se actualiza lo demás, igual que al anotar un gasto.
  // (En Rinde v6 volvía a la vista de antes y en el iPhone se quedaba en el formulario, con la cuenta ya guardada.)
  listo(texto) { const a = document.activeElement; if (a && a.matches("#hoja input")) a.blur(); this.pila = []; Nav.cerrarHoja(); this.cambio(texto); },
  error(t, id) { $("cu-error").textContent = t; const el = id && $(id); if (el) { (el.closest(".cu-campo") || el.closest(".en-fecha")).classList.add("con-error"); el.focus({ preventScroll: true }); el.scrollIntoView({ block: "center" }); } },
  cambio(texto) { Pantalla.actualizar(); avisarCambioMovimientos(); if (texto) Pantalla.aviso(texto, $("hoja").hidden ? 5000 : 2600); },

  // Lo que se va diciendo mientras escribes
  alEscribir() {
    document.querySelectorAll(".cu .con-error").forEach(x => x.classList.remove("con-error")); if ($("cu-error")) $("cu-error").textContent = "";
    const v = (this.pila[this.pila.length - 1] || [])[0], m = this.num("cu-monto");
    if (v === "nueva" && $("cu-viejo")) $("cu-viejo").hidden = !(m > 0);
    if ($("cu-orinota")) { const s = $("cu-orinota").dataset.sale; const hay = s ? this.saldo(this.principal()) : Dinero.actual(), queda = redondear(hay - (m || 0)), otra = s || "Mi dinero";
      $("cu-orinota").textContent = this._form.origen === "estaba" ? (!(m > 0) ? (s ? `Sale de ${s}, donde hay ${dinero(hay)}.` : "Escribe el monto y te digo qué pasa con lo demás.") : queda < -0.005 ? `${s ? `En ${s}` : "En total"} solo hay ${dinero(hay)}.` : !s && queda < 0.005 ? "Es todo lo que tienes: queda en esta cuenta." : `Los otros ${dinero(queda)} quedan en "${otra}"${s ? "" : ". Después le cambias el nombre"}.`) : this._form.enTengo ? "Tengo sube esa cantidad." : "Queda aparte: Tengo no cambia."; }
    if (v === "pasar") {
      const p = this._pasar, de = this.de(p.de), a = this.de(p.a), n = this.saldo(de);
const d = $("cu-dice"), pasa = m > n + 0.005; d.classList.toggle("cu-ojo", pasa);
      if (pasa) d.textContent = `En ${de.nombre} solo hay ${dinero(n)}.`;
      else if (!!de.enTengo === !!a.enTengo) d.textContent = `En ${de.nombre} hay ${dinero(n)}. ${de.enTengo ? "Tengo no cambia: solo se mueve de lugar." : "No cambia lo que tienes."}`;
      else if (!(m > 0)) d.textContent = `En ${de.nombre} hay ${dinero(n)}. ${de.enTengo ? `Lo que pases a ${a.nombre} deja de sumar en Tengo.` : `Lo que pases a ${a.nombre} vuelve a sumar en Tengo.`}`;
      else {
        const x = Plan.semanaReal().libre; this._pruebaDio = de.enTengo ? -m : m; let y; try { y = Plan.semanaReal().libre; } finally { this._pruebaDio = 0; }
        const falta = de.enTengo && !(y > 0.005) && x > 0.005; d.classList.toggle("cu-ojo", falta);
        d.innerHTML = `Tengo ${de.enTengo ? "baja" : "sube"} ${dinero(m)}. ${Math.abs(x - y) < 0.005 ? `Puedes gastar sigue en ${dinero(x)}.` : `Puedes gastar ${y < x ? "baja" : "sube"} de ${dinero(x)} a <b>${dinero(y)}</b>.`}${falta ? " Parte de ese dinero ya va para tus pagos." : ` No cuenta como ${de.enTengo ? "gasto" : "cobro"}.`}`;
      }
    }
    if (v === "pagar" || v === "abonar") {
      const p = this._pago, de = this.de(p.de), n = this.saldo(de), falta = redondear(p.toca - m), parte = m > 0 && falta > 0.005, r = $("cu-resto");
      document.querySelectorAll("[data-cu-pon]").forEach(b => b.setAttribute("aria-pressed", Math.abs(Number(b.dataset.cuPon) - m) < 0.005));
      const c = this.de(p.id), vence = this.estado(c).vencido;
      r.hidden = !(parte && vence);
      if (parte && vence) r.innerHTML = `<h3 class="cu-h" id="cu-que">Quedan ${dinero(falta)}. ¿Qué hago con eso?</h3><div class="cu-chips" role="group" aria-labelledby="cu-que"><button type="button" class="chip" data-cu-resto="seguir" aria-pressed="${p.resto === "seguir"}">Sigue apartado</button><button type="button" class="chip" data-cu-resto="pasar" aria-pressed="${p.resto === "pasar"}">Pasa al próximo pago</button></div>`;
      $("cu-dice").textContent = m > n && m > 0 ? `En ${de.nombre} solo hay ${dinero(n)}.` : parte && !vence ? `Quedan ${dinero(falta)} para el mismo día.` : m > p.toca + 0.005 && m <= p.deuda + 0.005 && p.toca ? `Pagas ${dinero(redondear(m - p.toca))} de más: terminas antes.` : `En ${de.nombre} hay ${dinero(n)}.`;
    }
  },

  // ---------- Guardar ----------
  HACER: {
    atras() { this.atras(); },
    "guardar-saldo"(id) {
      const m = this.num("cu-monto"); if ($("cu-monto").value.trim() === "" || !(m >= 0)) return this.error("Escribe cuánto hay.", "cu-monto");
      this.guardar({ id, base: m, momento: Almacen.ahora() }); this.listo(`Listo: en ${this.de(id).nombre} hay ${dinero(m)}`);
    },
    "guardar-pasar"() {
      const m = this.num("cu-monto"), p = this._pasar, de = this.de(p.de);
      if (!(m > 0)) return this.error("Escribe cuánto.", "cu-monto"); if (m > this.saldo(de) + 0.005) return this.error(`En ${de.nombre} no hay tanto.`, "cu-monto");
      Almacen.agregarMovimiento({ tipo: "traspaso", monto: m, fecha: hoy(), cuenta: p.de, a: p.a, nota: `De ${de.nombre} a ${this.de(p.a).nombre}` });
      this.listo(`Pasaste ${dinero(m)} a ${this.de(p.a).nombre}`);
    },
    async "guardar-pago"() {
      const m = this.num("cu-monto"), p = this._pago, c = this.de(p.id), v = this.estado(c).vencido;
      if (!(m > 0)) return this.error("Escribe cuánto pagaste.", "cu-monto"); if (m > p.deuda + 0.005) return this.error(`En esta tarjeta debes ${dinero(p.deuda)}.`, "cu-monto");
      const f = $("cu-fecha").value; if (!f) return this.error("Elige qué día la pagaste.", "cu-fecha"); if (f > hoy()) return this.error("Ese día todavía no llega.", "cu-fecha");
      if (f < c.desde) return this.error(`Agregaste ${c.nombre} ${this.fecha(c.desde)}: un pago de antes ya está en lo que debías.`, "cu-fecha");
      // Si contaste el dinero de esa cuenta después de pagar, ese pago ya estaba restado: baja la deuda, pero no la cuenta otra vez
      const inc = this.incluido(p.de, f), de = this.nombre(this.de(p.de)), ya = inc && await preguntar(`Corregiste lo que hay en ${de} después de ese día.\n¿Este pago ya estaba restado?`, "Sí, ya estaba", "No, réstalo");
      if (!ya && !(await this.seguro({ tipo: "pagoTarjeta", monto: m, fecha: f, cuenta: p.de }))) return;
      this.recordar("pago", p.de);
      const t = this.estado(c).toca, cubre = t && m >= t.monto - 0.005;
      if (!Almacen.agregarMovimiento({ tipo: "pagoTarjeta", monto: m, fecha: f, cuenta: p.de, tarjeta: p.id, nota: c.nombre, ...(cubre ? { vencimiento: `tarjeta-${c.id}@${t.fecha}` } : {}), ...(ya ? { incluidoEnCorreccion: true } : {}) })) return this.error("No se pudo guardar en este teléfono.");
      if (v && p.resto === "pasar" && m < p.toca) this.guardar({ id: c.id, saltos: [...(c.saltos || []), ...v.fechas] });
      this.listo(`Pagaste ${dinero(m)} de ${c.nombre}. Puedes gastar ${dinero(Plan.semanaReal().libre)}`);
    },
    saltar(id) {
      const c = this.de(id), v = this.estado(c).vencido; this.guardar({ id, saltos: [...(c.saltos || []), ...v.fechas] });
      this.listo(`Pasó al próximo pago. Puedes gastar ${dinero(Plan.semanaReal().libre)}`);
    },
    cargo(id) { Nav.cerrarHoja(); this._pre = id; Nav.abrirHoja("registrar", "gasto"); Nav.elegirCategoriaHoja("Comisiones", false); $("hoja-nota").value = "Interés o cargo"; Nav.textoBotonHoja(); },
    async borrar(id) {
      const c = this.de(id), n = c.tipo === "credito" ? this.deuda(c) : this.saldo(c);
      if (Math.abs(n) > 0.005) return this.error(c.tipo === "credito" ? `Todavía debes ${dinero(n)}. Págala primero.` : `Todavía hay ${dinero(n)}. Pásalo a otra cuenta primero.`);
      this.guardar({ id, borrado: true }); this.listo(`${c.nombre} ya no está`);
    },
    guardar() {
      const f = this._form, cr = f.tipo === "credito", nombre = $("cu-nombre").value.trim() || (cr ? "" : this.TIPOS[f.tipo][0].replace("Cuenta o débito", ""));
      if (!nombre) return this.error("Ponle un nombre.", "cu-nombre");
      if (this.lista().some(c => c.id !== f.id && c.nombre.toLowerCase() === nombre.toLowerCase())) return this.error("Ya tienes una con ese nombre.", "cu-nombre");
      const m = f.id ? 0 : this.num("cu-monto"), c = { id: f.id || undefined, nombre, tipo: f.tipo };
      if (Number.isNaN(m)) return this.error("El monto debe ser un número.", "cu-monto");
      if (cr) {
        const dia = id => { const n = this.num(id); return n === 0 ? 0 : Number.isInteger(n) && n <= 31 ? n : NaN; }, pago = dia("cu-pago"), corte = dia("cu-corte");
        if (!pago) return this.error("Escribe qué día la pagas, del 1 al 31.", "cu-pago"); if (Number.isNaN(corte)) return this.error("El corte es un día, del 1 al 31.", "cu-corte");
        const pv = this.num("cu-pagoviejo"), lim = this.num("cu-limite"); if (Number.isNaN(pv)) return this.error("Debe ser un número.", "cu-pagoviejo"); if (Number.isNaN(lim)) return this.error("El límite debe ser un número.", "cu-limite");
        if (m > 0 && !(pv > 0)) return this.error("Escribe cuánto le pagas al mes a lo que ya debes.", "cu-pagoviejo");
        Object.assign(c, { pago, corte: corte || null, pagoViejo: pv || 0, limite: lim || 0 }); if (f.deudaId) c.deudaId = f.deudaId;
      } else c.enTengo = f.enTengo;
      if (!f.id) {
        const hay = this.hay() ? this.total() : Dinero.actual();
        if (!cr && f.origen === "estaba" && m > (this.hay() ? this.saldo(this.principal()) : hay) + 0.005) return this.error(this.hay() ? `En ${this.principal().nombre} no hay tanto. Elige "No, súmalo".` : `Hoy tienes ${dinero(hay)}. Elige "No, súmalo" si es dinero aparte.`, "cu-monto");
        if (!cr && !this.hay() && f.origen === "estaba" && Math.abs(m - hay) < 0.005) {
          const di = Almacen.leerDineroInicial();
          this.guardar({ ...c, id: this.PRINCIPAL, borrado: false, principal: true, base: di ? Number(di.monto) || 0 : 0, momento: di ? di.momento : "", desde: hoy() });
          this.listo(`${nombre} ya está en tu dinero`); return;
        }
        this.estrenar(nombre);
        const antes = this.principal(), ahora = Almacen.ahora();
        if (!cr && f.origen === "estaba" && m > 0) this.guardar({ id: antes.id, base: redondear(antes.base - m) });
        Object.assign(c, { base: m, momento: ahora, desde: hoy() });
      }
      this.guardar(c); this.listo(f.id ? "Cambios guardados" : `${nombre} ya está en tu dinero`);
     
    }
  },
  // ---------- Con qué cuenta, al anotar ----------
  enHoja() {
    const d = $("cu-hoja"), t = Nav.tipoHoja(), l = this.paraTipo(t); if (!d) return;
    d.hidden = !this.PREGUNTA[t] || l.length < 2; if (d.hidden) return;
    if (!l.some(c => c.id === this._elegida) || this._de !== t) { this._elegida = this._pre || this.ultima(t, l); this._pre = null; this._de = t; }
    d.innerHTML = `<p class="hoja-etiqueta" id="cu-hoja-etq">${this.PREGUNTA[t]}</p><div class="cu-chips" role="group" aria-labelledby="cu-hoja-etq">${this.chips(l, this._elegida, "data-cu-con")}</div><p class="cu-nota" id="cu-hoja-dice"></p>`;
    this.diceHoja();
  },
  diceHoja() {
    const p = $("cu-hoja-dice"), c = this.de(this._elegida); if (!p || !c || $("cu-hoja").hidden) return;
    const m = Number($("hoja-monto").value), dio = Nav.efectivoHoja(), n = c.tipo === "credito" ? 0 : this.saldo(c), sale = Nav.tipoHoja() !== "ingreso";
    p.classList.toggle("cu-ojo", c.tipo !== "credito" && sale && m > n);
    const ed = Nav.editando && Almacen.leerMovimientos().find(x => x.id === Nav.editando);
    p.innerHTML = c.tipo === "credito" ? this.efecto(c, ed ? 0 : m, Nav.fechaHoja() || hoy(), dio) : sale && m > n ? `Aquí solo hay ${dinero(n)}.` : `Aquí hay ${dinero(n)}${c.enTengo ? "" : ". No suma en Tengo"}.`;
    if (dio > 0) p.insertAdjacentHTML("beforeend", ` Los ${dinero(dio)} que te dieron entran a ${escapar(this.efectivo().nombre)}.`);
  },

  // Qué cambia si compras esto con la tarjeta: la misma proyección, con la compra puesta y sin ella
  efecto(c, m, f, dio = 0) {
    const cuando = `Tengo no baja. La pagas <b>${this.fecha(this.sePaga(c, f))}</b>`; if (!(m > 0)) return cuando + ".";
    const a = Plan.semanaReal().libre; this._prueba = { tipo: "gasto", cuenta: c.id, monto: m, fecha: f }; this._pruebaDio = dio && this.efectivo().enTengo ? dio : 0; let b; try { b = Plan.semanaReal().libre; } finally { this._prueba = null; this._pruebaDio = 0; }
    return a - b > 0.005 ? `${cuando}. Puedes gastar baja de ${dinero(a)} a <b>${dinero(b)}</b>.` : a > 0.005 ? `${cuando} con lo que cobras antes, así que Puedes gastar sigue en ${dinero(a)}.` : `${cuando}. Hoy no tienes dinero libre.`;
  },

  largas(z) { z.querySelectorAll(".dx-cifra").forEach(x => x.classList.toggle("cu-larga", x.textContent.trim().length > 12)); }, // millones con centavos: más pequeño, para que quepa

  // ---------- ¿Cuadra mi dinero?, cuenta por cuenta ----------
  cuadre() {
    this.largas($("r-ultimo"));
    const hay = this.hay(), junto = $("r-dinero").closest(".campo"); let caja = $("cu-cuadra");
    junto.hidden = $("r-partes").hidden = hay; if (!hay) { if (caja) caja.remove(); return; }
    if (!caja) { junto.insertAdjacentHTML("beforebegin", '<div id="cu-cuadra" class="cu"></div>'); caja = $("cu-cuadra"); }
    const antes = {}; caja.querySelectorAll("input").forEach(x => { antes[x.id] = x.value; });
    caja.innerHTML = this.enTengo().map((c, i) => this.campo(`cu-q${i}`, escapar(c.nombre), antes[`cu-q${i}`] || "", { plata: 1, ph: `La app dice ${this.saldo(c).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` })).join("");
    caja.insertAdjacentHTML("beforeend", '<p class="cu-nota">Escribe lo que hay de verdad en cada una. Lo que dejes vacío no se compara.</p><button type="button" class="boton-chico lleno cu-rev" data-cu="revisar">Revisar</button>');
  },
  revisarCuadre() {
    const l = this.enTengo(), res = $("r-resultado"), acc = $("r-acciones"); acc.innerHTML = "";
    const x = l.map((c, i) => { const vacio = $(`cu-q${i}`).value.trim() === "", app = this.saldo(c), hay = vacio ? app : this.num(`cu-q${i}`); return { c, vacio, app, hay, dif: redondear(hay - app) }; });
    const lleno = x.filter(y => !y.vacio), mal = lleno.find(y => !(y.hay >= 0));
    if (!lleno.length || mal) { res.className = "mensaje-sobrante negativo"; res.textContent = mal ? `Revisa lo que escribiste en ${mal.c.nombre}: debe ser un número.` : "Escribe lo que hay en una cuenta por lo menos."; return; }
    const no = lleno.filter(y => Math.abs(y.dif) >= Resumen.CUADRA);
    res.className = `mensaje-sobrante ${no.length ? "aviso" : "cuadra"}`;
    res.textContent = no.length ? `${no.length === 1 ? `${no[0].c.nombre} no coincide.` : `${no.length} cuentas no coinciden.`} Mira qué falta:` : `✓ Cuadra: ${lleno.length === l.length ? "todo coincide" : `${lleno.map(y => y.c.nombre).join(" y ")} ${lleno.length > 1 ? "coinciden" : "coincide"}`}.`;
    acc.innerHTML = no.map(y => `<div class="cu-dif"><p><b>${escapar(y.c.nombre)}</b> ${y.dif < 0 ? `Hay ${dinero(-y.dif)} menos de lo que dice la app. ¿Se te pasó un gasto?` : `Hay ${dinero(y.dif)} más de lo que dice la app. ¿Falta anotar algo que entró?`}</p>
      <button type="button" class="boton-chico lleno" data-cu="falta" data-id="${escapar(y.c.id)}" data-monto="${y.dif}">${y.dif < 0 ? "Anotar el gasto" : "Anotar lo que entró"}</button><button type="button" class="boton-chico" data-cu="dejar" data-id="${escapar(y.c.id)}" data-monto="${y.hay}">Dejarla en ${dinero(y.hay)}</button></div>`).join("");
    const app = this.total(); Almacen.guardarRevision({ monto: redondear(x.reduce((s, y) => s + y.hay, 0)), momento: Almacen.ahora(), app, diferencia: redondear(x.reduce((s, y) => s + y.dif, 0)) });
    this.cuadre();
  },

  // ---------- Conectarse con la app ----------
  tras(o, n, f) { const v = o[n]; o[n] = function () { const r = v.apply(this, arguments); f.apply(this, arguments); return r; }; },
  conectar() {
    const C = this;
    C.tras(Dinero, "mostrar", () => { if (C.enTengo().length > 1) $("dinero-tengo").insertAdjacentHTML("beforeend", `<span class="cu-pie">En ${C.enTengo().length} cuentas</span>`); });
    const pagar = Vencimientos.pagar; Vencimientos.pagar = function (clave) { const c = C.tarjetas().find(t => clave.startsWith(`tarjeta-${t.id}@`)); return c ? C.irAPagar(c.id) : pagar.call(this, clave); };
    // Tengo abre tus cuentas; la explicación de siempre queda un toque más adentro
    const abrir = Explica.abrir;
    Explica.tengoDetalle = function () { const r = Explica.tengo(); if (C.hay()) r.html = r.html.replace(/<button type="button" class="(boton-grande|enlace) ex-corregir"[^]*?<\/button>/g, "").replace(/<span>Corregiste tu dinero[^<]*<\/span>/, "<span>Lo que había en tus cuentas</span>").replace(/<p class="ex-ayuda">[^]*?<\/p>/, '<p class="ex-ayuda">Las compras con crédito no salen aquí: bajan tu dinero el día que pagas la tarjeta. Si un saldo no coincide, corrígelo en su cuenta.</p>'); return r; };
    Explica.abrir = function (que) { return que === "tengo" ? C.abrir("inicio") : abrir.call(this, que); };
    // La hoja de anotar
    $("hoja-fecha-campo").insertAdjacentHTML("afterend", '<div id="cu-hoja" hidden></div>');
    const abrirHoja = Nav.abrirHoja; Nav.abrirHoja = function (cual) { if (cual === "registrar") C._elegida = null; return abrirHoja.apply(this, arguments); };
    C.tras(Nav, "ponerCategoriasHoja", () => C.enHoja()); C.tras(Nav, "textoBotonHoja", () => C.diceHoja()); C.tras(Nav, "ponerFechaHoja", () => C.diceHoja());
    C.tras(Nav, "editarMovimiento", id => { const m = Almacen.leerMovimientos().find(x => x.id === id); if (m && C.hay()) { C._elegida = C.cuentaDe(m); C._de = Nav.tipoHoja(); C.enHoja(); } });
    const edic = Nav.guardarEdicion; Nav.guardarEdicion = async function () {
      const id = this.editando, m = Almacen.leerMovimientos().find(x => x.id === id), nueva = C._elegida, cambia = m && C.hay() && nueva && nueva !== C.cuentaDe(m);
      if (m && m.tipo === "gasto" && C.hay() && (C.vale(m) || cambia)) { // lo que ya restaba vuelve a la cuenta antes de mirar; si solo cambias el día o la nota no pregunta
        const antes = cambia || !C.vale(m) ? 0 : -C.delta(m, C.cuentaDe(m)), nuevo = { ...m, cuenta: cambia ? nueva : C.cuentaDe(m), monto: redondear(Number($("hoja-monto").value)) };
        if ((cambia || nuevo.monto > m.monto) && !(await C.seguro(nuevo, antes))) return;
      }
      const r = edic.apply(this, arguments);
      if (cambia) { Almacen.actualizarMovimiento(id, { cuenta: nueva }); C.cambio(`Cambiado: ahora es de ${C.de(nueva).nombre}`); } return r;
    };
    const guardarHoja = Nav.guardarHoja; Nav.guardarHoja = function () { C._usar = $("cu-hoja").hidden ? null : C._elegida; const r = guardarHoja.apply(this, arguments); C._usar = null; return r; };
    // Los otros formularios ("Ya lo pagué", transporte) preguntan lo mismo
    const formu = abrirFormulario; abrirFormulario = function (tipo, o = {}) {
      if (tipo === "pagoDeuda" && C.de(o.deudaId)) return C.irAPagar(o.deudaId, o.monto);
      if (tipo === "corregirDinero" && C.hay()) return C.enTengo().length === 1 ? C.abrir("saldo", C.enTengo()[0].id) : C.abrir("inicio");
      const r = formu.apply(this, arguments), l = C.PREGUNTA[tipo] ? C.paraTipo(tipo) : [];
      if (l.length > 1) { const s = C._usar || C.ultima(tipo, l); $("form-campos").insertAdjacentHTML("beforeend", `<div class="campo"><label for="f-cuenta">${C.PREGUNTA[tipo]}</label><select id="f-cuenta">${l.map(c => `<option value="${escapar(c.id)}"${c.id === s ? " selected" : ""}>${escapar(c.nombre)}</option>`).join("")}</select></div>`); }
      return r;
    };
    C.tras(Resumen, "mostrarUltimaRevision", () => C.cuadre());
    const revisar = Resumen.revisar; Resumen.revisar = function () { return C.hay() ? C.revisarCuadre() : revisar.call(this); };
    C.tras(Resumen, "mostrarDetalle", () => { if (C.hay()) { const d = $("r-detalle"); d.innerHTML = d.innerHTML.replace("Corregiste tu dinero", "Lo que había en tus cuentas").replace(/<p class="estado">[^]*?<\/p>/, '<p class="estado">Las compras con crédito no salen aquí: bajan tu dinero el día que pagas la tarjeta.</p>'); } });
    // Listas: de qué cuenta fue cada movimiento
    const fila = filaMovimiento; filaMovimiento = function (m) { const h = fila.apply(this, arguments); return m.tipo === "traspaso" ? h.replace(/mov-monto negativo">\s*−/, 'mov-monto neutro">') : h; };
    C.tras(Piel, "iconos", () => {
      if (!C.hay()) return; let ms = null;
      document.querySelectorAll("#movimientos > li.px-ok:not(.cu-ok), #pantalla-movimientos ul.movimientos > li.px-ok:not(.cu-ok)").forEach(li => {
        li.classList.add("cu-ok"); ms = ms || Almacen.leerMovimientos(); const m = ms.find(x => x.id === li.querySelector("[data-borrar]").dataset.borrar); if (!m) return;
        if (m.tipo === "traspaso" && li.querySelector(".px-ico")) li.querySelector(".px-ico").innerHTML = Piel.ic(C.I.pasar);
        const c = C.de(C.cuentaDe(m)); if (c && C.PREGUNTA[m.tipo] || c && m.tipo === "pagoTarjeta") li.querySelector(".mov-info").insertAdjacentHTML("beforeend", `<span class="cu-de${c.tipo === "credito" ? " cr" : ""}">${Piel.ic(C.I[c.tipo])}${escapar(c.nombre)}</span>`);
      });
      document.querySelectorAll("#proximos-pagos > li").forEach(li => { const b = li.querySelector('[data-pagar-venc^="tarjeta-"]'); if (b && !li.classList.contains("cu-ok")) { li.classList.add("cu-ok"); const i = li.querySelector(".px-ico"); if (i) { i.className = "px-ico i-casa"; i.innerHTML = Piel.ic(C.I.credito); } b.insertAdjacentHTML("afterend", `<button class="boton-chico" data-cu="abrir-tarjeta" data-id="${b.dataset.pagarVenc.slice(8).split("@")[0]}">Ver tarjeta</button>`); } });
    });
    // Debo: la tarjeta va primero y abre su hoja
    C.tras(Deudas, "mostrar", () => {
      const l = C.tarjetas().filter(c => C.deuda(c) > 0.005), ul = $("d-lista"); ul.querySelectorAll(".cu-debo").forEach(x => x.remove()); if (!l.length) return;
      const nada = ul.querySelector(".dx-nada"); if (nada) nada.remove();
      // "Pagar esta semana" también cuenta lo que toca de las tarjetas (es la misma cuenta de la semana)
      const sem = Plan.semanaReal().gastos.filter(x => x.id === "tarjeta"), pag = $("d-pagar");
      if (sem.length) {
        const otros = Plan.semanaReal().gastos.filter(x => x.id === "prestamo" || x.id === "plandeuda"), filas = sem.map(x => `<li><span>${escapar(x.nombre)}<span class="detalle">${Futuro.diaCorto(x.fecha)}</span></span><span>${dinero(-x.monto)}</span></li>`).join("");
        $("dx-semana").querySelector("summary b").textContent = dinero(-[...sem, ...otros].reduce((t, x) => t + x.monto, 0));
        const lista = pag.querySelector("ul.resumen"), vacio = pag.querySelector(".vacio"); if (lista) lista.insertAdjacentHTML("afterbegin", filas); else if (vacio) vacio.outerHTML = `<ul class="resumen">${filas}</ul>`;
      }
      ul.insertAdjacentHTML("afterbegin", l.map(c => { const e = C.estado(c), t = e.toca; return `<li class="dx cu-debo"><button type="button" class="dx-cab" data-cu="abrir-tarjeta" data-id="${c.id}">${C.ico(c)}<span class="dx-txt"><span class="dx-nom">${escapar(c.nombre)}</span><span class="dx-sub${e.vencido || t && Jornadas.diasEntre(hoy(), t.fecha) <= 7 ? " pronto" : ""}">${e.vencido ? `Venció ${C.fecha(e.vencido.fecha)}` : t ? `${dinero(t.monto)} ${C.fecha(t.fecha)}` : "Sin pago mensual"}</span></span><span class="dx-num"><span>${dineroCorto(e.deuda)}</span></span></button></li>`; }).join(""));
    });
    document.addEventListener("click", e => {
      const x = e.target.closest("[data-cu], [data-cu-de], [data-cu-a], [data-cu-pon], [data-cu-resto], [data-cu-ori], [data-cu-deuda], [data-cu-tipo], [data-cu-tengo], [data-cu-con]"); if (!x || x.id === "hoja-explica") return; // la ventana misma lleva data-cu: no es un botón
      const d = x.dataset, marca = (q, v) => document.querySelectorAll(`[${q}]`).forEach(b => b.setAttribute("aria-pressed", b.getAttribute(q) === v));
      if (d.cuCon != null) { C._elegida = d.cuCon; marca("data-cu-con", d.cuCon); return C.diceHoja(); }
      if (d.cuDe != null) { const p = C._pasar, v = C.pila[C.pila.length - 1][0]; if (v === "pasar") { if (p.a === d.cuDe) { p.a = p.de; marca("data-cu-a", p.a); } p.de = d.cuDe; } else C._pago.de = d.cuDe; marca("data-cu-de", d.cuDe); return C.alEscribir(); }
      if (d.cuA != null) { const p = C._pasar; if (p.de === d.cuA) { p.de = p.a; marca("data-cu-de", p.de); } p.a = d.cuA; marca("data-cu-a", d.cuA); return C.alEscribir(); }
      if (d.cuPon != null) { $("cu-monto").value = Number(d.cuPon).toFixed(2); return C.alEscribir(); }
      if (d.cuResto != null) { C._pago.resto = d.cuResto; return marca("data-cu-resto", d.cuResto); }
      if (d.cuOri != null) { C._form.origen = d.cuOri; marca("data-cu-ori", d.cuOri); return C.alEscribir(); }
      if (d.cuDeuda != null) { C.elegirDeuda(d.cuDeuda); return C.alEscribir(); }
      if (d.cuTipo != null) { C._form.tipo = d.cuTipo; return marca("data-cu-tipo", d.cuTipo); }
      if (d.cuTengo != null) { C._form.enTengo = !C._form.enTengo; x.setAttribute("aria-checked", C._form.enTengo); return C.alEscribir(); }
      if (d.cu === "cuentas") return C.abrir("inicio");
      if (d.cu === "abrir-tarjeta") return C.abrir("tarjeta", d.id);
      if (d.cu === "falta") { const n = Number(d.monto); C._usar = d.id; abrirFormulario(n < 0 ? "gasto" : "ingreso", { monto: Math.abs(n) }); C._usar = null; if (n > 0) { $("f-tipo-ingreso").value = "otro"; $("f-tipo-ingreso").dispatchEvent(new Event("change", { bubbles: true })); } return; }
      if (d.cu === "revisar") return Resumen.revisar();
      if (d.cu === "dejar") { C.guardar({ id: d.id, base: Number(d.monto), momento: Almacen.ahora() }); C.cambio(`Listo: en ${C.de(d.id).nombre} hay ${dinero(Number(d.monto))}`); return C.revisarCuadre(); }
      if (C.HACER[d.cu]) return C.HACER[d.cu].call(C, d.id);
      if (C.VISTAS[d.cu]) C.ver(d.cu, d.id, 1);
    });
    // Con el teclado abierto, tocar una opción no cierra el teclado: la hoja saltaba y el toque se perdía
    $("hoja").addEventListener("mousedown", e => { if (e.target.closest("[data-cu-con], .cu button") && document.activeElement && document.activeElement.matches("#hoja input")) e.preventDefault(); });
    $("hoja-explica").addEventListener("input", e => { if (e.target.closest(".cu")) C.alEscribir(); });
    $("hoja-explica").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches(".cu input")) { e.preventDefault(); e.target.blur(); } });
  }
});
if (Datos.actual && !Sync.soloVer()) { try { Cuentas.conectar(); Pantalla.actualizar(); avisarCambioMovimientos(); } catch (e) { console.error(e); } }
