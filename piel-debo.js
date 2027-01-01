/* DEBO: ordena la pantalla de deudas y la de pagos fijos. No hace cuentas ni cambia botones: mueve lo que ya dibujan Deudas y PagosFijos. */
const Debo = {
  abiertas: new Set(),
  CARTA: '<rect x="3" y="5.500" width="18" height="13" rx="3"/><path d="M3 10h18"/>',
  PERSONA: '<circle cx="12" cy="8" r="3.800"/><path d="M4.500 20a7.500 7.500 0 0 1 15 0"/>',
  icono(t) {
    const C = Nav.ICONOS_CAT, [k, d] = /renta/i.test(t) ? ["casa", C.Casa] : /luz/i.test(t) ? ["luz", C.Luz] : /internet/i.test(t) ? ["net", C.Internet] : /tel[eé]fono/i.test(t) ? ["tel", C["Teléfono"]] : /amigo/i.test(t) ? ["otro", this.PERSONA] : ["otro", this.CARTA];
    return `<span class="px-ico i-${k}">${Piel.ic(d)}</span>`;
  },

  // El próximo pago ya planeado de esa deuda (60 días): lo mismo que sale en "Lo que viene"
  proximo(id) {
    const partes = Vencimientos.entre(Vencimientos.desdeVencidos(), // también lo que venció y no se pagó
       Jornadas.sumarDias(hoy(), 60)).flatMap(i => i.partes.filter(p => !p.pagado && p.accion && p.accion.deudaId === id).map(p => ({ fecha: i.vencio || i.fecha, monto: p.monto })));
    if (!partes.length) return null;
    const fecha = partes.map(p => p.fecha).sort()[0];
    return { fecha, monto: redondear(partes.filter(p => p.fecha === fecha).reduce((s, p) => s + p.monto, 0)) };
  },

  armar() {
    const m = $("pantalla-deudas");
    m.querySelector(".pestanas").remove();
    m.querySelectorAll("[data-sec]").forEach(s => s.removeAttribute("data-sec"));
    const lista = $("d-lista").closest("section"), auto = $("d-automaticas").closest("section"), pagar = $("d-pagar").closest("section"), fin = $("d-fechas").closest("section"), aporte = $("d-aporte");
    lista.classList.add("dx-lista"); auto.hidden = true;
    $("d-libertad").insertAdjacentHTML("beforebegin", '<section id="dx-total" class="tarjeta dx-total"></section>');
    lista.insertAdjacentHTML("afterend", '<details id="dx-pagadas" class="dx-pagadas" hidden><summary></summary><ul class="lista-deudas"></ul></details><section id="dx-filas" class="tarjeta dx-filas"></section>');
    const fila = (id, t, ...hijos) => { const d = document.createElement("details"); d.id = id; d.innerHTML = `<summary><span>${t}</span><b></b></summary><div></div>`; d.lastElementChild.append(...hijos); return d; };
    pagar.querySelector("h2").remove(); fin.querySelector("h2").remove();
    [pagar, fin].forEach(s => { s.className = "dx-dentro"; });
    aporte.classList.remove("tarjeta");
    $("dx-filas").append(fila("dx-semana", "Pagar esta semana", pagar), aporte, fila("dx-fin", "Día de libertad", $("d-libertad"), fin));
    m.insertBefore($("d-liberado"), lista);
  },

  tarjeta(li) {
    const id = li.querySelector("[data-ajustar]").dataset.ajustar, d = Datos.deudas().find(x => x.id === id), saldo = Datos.saldoDeudaVista(id), pagada = saldo <= Deudas.CERO, px = pagada ? null : this.proximo(id);
    const pct = d.monto > 0 ? Math.min(100, Math.max(0, Math.round((d.monto - saldo) / d.monto * 100))) : 100, ab = this.abiertas.has(id);
    // La renta junta lo atrasado y lo del mes: se dicen por separado sin tener que abrirla
    const mes = id === Plan.ID_DEUDA_RENTA && !pagada ? Proyeccion.rentaMeses().filter(c => c.cargada && c.pendiente > 0.005) : [], atr = mes.length ? Proyeccion.rentaAtrasada() : 0;
    const nombre = mes.length ? "Renta" : d.nombre;
    const partes = mes.length ? [atr > 0.005 ? `${dinero(atr)} atrasada` : "", ...mes.map(c => `${dinero(c.pendiente)} de ${Jornadas.aFecha(c.fecha || c.limite).toLocaleDateString("es", { month: "long" })}`)].filter(Boolean).join(" + ") : "";
    const pronto = px && Jornadas.diasEntre(hoy(), px.fecha) <= 7;
    const det = document.createElement("div"); det.className = "dx-det"; det.id = "dx-" + id; det.hidden = !ab;
    li.querySelector(".deuda-cabeza").remove(); li.querySelectorAll(".barra").forEach(b => b.remove());
    det.append(...li.childNodes);
    const at = [...det.querySelectorAll(".deuda-sub")].find(p => /^Atrasada:/.test(p.textContent)); if (at) { at.className = "dx-parte"; det.prepend(at); }
    li.className = "dx" + (pagada ? " pagada" : "");
    li.innerHTML = `<button type="button" class="dx-cab" data-dx="${escapar(id)}" aria-expanded="${ab}" aria-controls="dx-${escapar(id)}">${this.icono(d.nombre)}
      <span class="dx-txt"><span class="dx-nom">${escapar(nombre)}</span>${partes ? `<span class="dx-sub">${partes}</span>` : ""}<span class="dx-sub${pronto ? " pronto" : ""}">${pagada ? "Pagada" : px && px.fecha < hoy() ? `${dinero(px.monto)} sin pagar, venció el ${Futuro.diaCorto(px.fecha)}` : px ? (partes && Math.abs(px.monto - saldo) < 0.005 ? `Toca pagarla el ${Futuro.diaCorto(px.fecha)}` : `${dinero(px.monto)} el ${Futuro.diaCorto(px.fecha)}`) : "Sin pagos planeados"}</span></span>
      <span class="dx-num"><span>${pagada ? dineroCorto(d.monto) : dineroCorto(saldo)}</span>${pagada ? "" : `<small>Pagado ${pct} %</small>`}</span></button>${pagada ? "" : `<div class="dx-barra" aria-hidden="true"><i style="width:${pct}%"></i></div>`}`;
    li.append(det);
    return pagada;
  },

  deudas() {
    if ($("pantalla-deudas").hidden) return;
    const li = [...$("d-lista").children, ...$("d-automaticas").children], pag = $("dx-pagadas"), ul = pag.querySelector("ul"); ul.innerHTML = "";
    let n = 0; li.forEach(x => { if (this.tarjeta(x)) { ul.append(x); n++; } else $("d-lista").append(x); });
    pag.hidden = !n; pag.querySelector("summary").textContent = `Ya pagadas (${n})`;
    if (!$("d-lista").children.length) $("d-lista").innerHTML = '<li class="dx dx-nada">No debes nada.</li>';
    const av = Deudas.avanceTotal();
    $("dx-total").innerHTML = `<p class="dx-k">Debes en total</p><p class="dx-cifra">${dinero(Datos.deudaTotal())}</p>` + (av.original > 0 ? `<div class="dx-barra" role="img" aria-label="Pagado ${av.pct} por ciento"><i style="width:${av.pct}%"></i></div><p class="dx-pie"><span>${Cuentas.tarjetas().length ? "De lo que ya debías, pagaste" : "Pagaste"} ${dinero(av.pagado)}</span><span>${av.pct} %</span></p>` : "");
    const sem = Plan.semanaReal().gastos.filter(l => l.id === "prestamo" || l.id === "plandeuda"); // lo mismo que lista Deudas.mostrarPagos
    $("dx-semana").querySelector("summary b").textContent = sem.length ? dinero(-sem.reduce((s, l) => s + l.monto, 0)) : "Nada";
  },

  fijos() {
    const m = $("pantalla-pagosfijos"); if (m.hidden) return;
    m.querySelectorAll(".pf-grupo").forEach(g => {
      const h = g.querySelector("h2"), ay = g.querySelector(".pf-ayuda"), tot = g.querySelector(".pf-total");
      if (ay && !g.querySelector(".pf-que")) { const d = document.createElement("details"); d.className = "pf-que"; d.innerHTML = "<summary>¿Qué va aquí?</summary>"; if (g.id === "pf-orden") d.firstChild.textContent = "¿Cómo funciona?"; ay.replaceWith(d); d.append(ay); }
      if (tot && h) h.textContent = h.textContent.replace(/ al mes$/, "") + " al mes";
      g.querySelectorAll(".pf-fila").forEach(f => { if (!f.querySelector(".px-ico")) f.insertAdjacentHTML("afterbegin", this.icono(f.querySelector(".pf-nombre").textContent)); });
    });
  },

  iniciar() {
    this.armar();
    const tras = (o, n, f) => { const v = o[n]; o[n] = function () { const r = v.apply(this, arguments); f(); return r; }; };
    tras(Deudas, "mostrar", () => this.deudas());
    tras(Deudas, "mostrarLibertad", () => { const f = $("d-libertad").querySelector(".fecha"); $("dx-fin").querySelector("summary b").textContent = f ? f.textContent.replace("Todavía no se alcanza", "Aún no se alcanza") : ""; });
    tras(Deudas, "mostrarAporte", () => { $("d-aporte-resumen").innerHTML = `<span>Mi aporte</span><b>${escapar(Plan.textoAporte().replace(/\s*\(.*\)$/, ""))}</b>`; });
    tras(PagosFijos, "mostrar", () => this.fijos());
    document.addEventListener("click", e => {
      const b = e.target.closest("[data-dx]"); if (!b) return;
      const id = b.dataset.dx, v = !this.abiertas.has(id); this.abiertas[v ? "add" : "delete"](id);
      b.setAttribute("aria-expanded", v); $("dx-" + id).hidden = !v;
    });
  }
};
if (Datos.actual && !Sync.soloVer()) { try { Debo.iniciar(); } catch (e) { console.error(e); } } // si algo del diseño falla, la app sigue funcionando
