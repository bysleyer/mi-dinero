/*
 * PLAN DE UNA META (v160): ¿llego?, ¿qué pongo en cada cobro? y, si no llego, ¿qué cambio?
 * La cuenta es Metas.sugeridos, la misma de Hoy y de la lista. Aquí solo se prueba: nada de lo que se mueve en esta pantalla se guarda.
 * De entrada cuenta lo que gastas de más en una semana normal; "Sin gastar de más" lo quita.
 */
const MetaPlan = {
  p: {}, // lo que se prueba: { id, monto, fecha, precio, gasto, sin }
  nada() { return { monto: null, fecha: null, precio: null, gasto: null }; },
  probando() { const p = this.p; return p.monto != null || !!p.fecha || !!p.precio || p.gasto != null; },
  opciones() { const { monto, fecha, precio, gasto, sin } = this.p; return { monto, fecha, precio, gasto: sin ? 0 : gasto ?? Metas.deMasSemana() }; },

  cuenta(g, o) {
    const r = Metas.sugeridos(null, { ...o, id: g.id }).res[g.id], dados = r.pasos.filter(p => p.aporte > 0.005);
    return { ...r, llega: r.falta < 0.005, pasos: [...dados, ...r.tarde], cero: r.pasos.filter(p => !p.hoy && p.pedia > 0.005 && p.aporte <= 0.005).length, tope: Math.max(0, ...dados.map(p => p.aporte)) };
  },

  // Si no llega: solo lo que sí lo arregla, ya probado con la misma cuenta
  salidas(g, r, o) {
    const l = [], dc = f => Futuro.diaCorto(f), va = x => this.cuenta(g, { ...o, ...x });
    if (o.monto) { const t = va({ monto: null }); if (t.llega) l.push([`Pon hasta ${dineroCorto(t.tope)} por cobro`, `Así lo juntas para el ${dc(r.fecha)}`, { monto: null }]); }
    if (o.gasto >= 2 && va({ gasto: 0 }).llega) {
      let a = 0, b = Math.floor(o.gasto);
      while (a < b) { const m = Math.ceil((a + b) / 2); if (va({ gasto: m }).llega) a = m; else b = m - 1; }
      l.push([a > 0 ? `Gasta de más hasta ${dineroCorto(a)} por semana` : "No gastes nada de más", `${this.p.gasto == null ? "Una semana normal son" : "Ahora pruebas con"} ${dineroCorto(Math.round(o.gasto))}. Así llegas al ${dc(r.fecha)}`, { gasto: a }]);
    }
    // Con más tiempo el reparto cambia: se busca el primer cobro que de verdad alcanza
    if (r.logra) { const f = [r.logra, ...this.cobros(r.logra, 8)].find(f => va({ fecha: f }).llega); if (f) l.push([`Muévela al ${dc(f)}`, "Ese cobro la completas", { fecha: f }]); }
    // Si cuesta menos, a las otras metas les toca más: se busca hasta cuánto alcanza de verdad
    let y = 0, z = Math.floor(r.monto) - 1; const piso = Math.max(20, Math.ceil(Metas.aportado(g)) + 1);
    if (z >= piso && va({ precio: piso }).llega) { y = piso; while (y < z) { const m = Math.ceil((y + z) / 2); if (va({ precio: m }).llega) y = m; else z = m - 1; } }
    if (y) l.push([`Bájala a ${dineroCorto(y)}`, `Es lo que alcanzas a juntar para el ${dc(r.fecha)}`, { precio: y }]);
    return l.slice(0, 3);
  },
  cobros(desde, n) { const l = Metas._largo || Proyeccion.calcular({ horizonte: 730 }); return l.cheques.filter(c => c > desde).slice(0, n); },

  dibuja(g) {
    if (this.p.id !== g.id) this.p = { id: g.id, sin: false, ...this.nada() };
    const p = this.p, o = this.opciones(), r = this.cuenta(g, o), dc = f => Futuro.diaCorto(f), fuera = Metas.deMasSemana(), lleva = Metas.aportado(g), pct = n => Math.min(100, 100 * n / r.monto).toFixed(1);
    const s = this._salidas = r.llega ? [] : this.salidas(g, r, o), con = p.sin && r.llega && fuera >= 1 ? this.cuenta(g, { ...o, gasto: fuera }) : null, falta = Metas.falta(g);
    const max = Math.max(20, Math.ceil(falta / (falta > 400 ? 3 : 1))), paso = max > 300 ? 5 : 1, porCobro = p.monto ?? r.tope, sinPlan = Plan.sinPlan().total;
    let suma = lleva;
    const filas = r.pasos.map(x => { suma = redondear(suma + x.aporte); return `<li class="${x.tarde ? "tarde" : ""}"><span>${x.hoy ? "Hoy" : dc(x.fecha).replace(/^./, c => c.toUpperCase())}<small>${x.tarde ? "Después de tu fecha" : x.recortado ? `Tocaban ${dineroCorto(x.pedia)} y no alcanza` : `Llevarías ${dineroCorto(suma)}`}</small></span><b>${dineroCorto(x.aporte)}</b></li>`; });
    return `<section class="tarjeta pm-dice ${r.llega ? "si" : "no"}" aria-live="polite">
        <p class="pm-k">${this.probando() ? "Probando, no se guarda" : `Para el ${dc(r.fecha)}`}</p>
        <p class="pm-g">${r.llega ? "Sí llegas" : `Te faltarían ${dinero(r.falta)}`}</p>
        <p class="pm-p">${r.llega ? `Lo completas el ${dc(r.logra)}, poniendo hasta ${dineroCorto(porCobro)} por cobro.` : r.logra ? `Lo completarías el ${dc(r.logra)}.` : "No se completa en 2 años."}</p>
        ${fuera >= 1 ? `<p class="pm-k pm-base">${p.sin ? "Si solo gastas lo que está en tu plan." : p.gasto != null ? `Gastando ${dineroCorto(p.gasto)} de más por semana.` : `Ya cuenta ${dineroCorto(Math.round(fuera))} de más por semana, como en una semana normal.`}</p>` : ""}
        <div class="pm-barra"><i style="width:${pct(r.monto - r.falta)}%"></i><b style="width:${pct(lleva)}%"></b></div>
        <p class="pm-k">Llevas ${dinero(lleva)} de ${dinero(r.monto)}</p>
        ${con && !con.llega ? `<button type="button" class="pm-ojo" data-pm="sin" data-v="0"><b>Solo si gastas menos de lo normal</b><span>En una semana normal gastas ${dineroCorto(Math.round(fuera))} de más. Así te faltarían ${dinero(con.falta)}.</span></button>` : ""}
      </section>
      ${fuera >= 1 ? `<div class="pm-seg" role="group" aria-label="Cómo lo calculo"><i style="transform:translateX(${p.sin ? 100 : 0}%)"></i><button type="button" data-pm="sin" data-v="0" aria-pressed="${!p.sin}">Semana normal</button><button type="button" data-pm="sin" data-v="1" aria-pressed="${p.sin}">Sin gastar de más</button></div>` : ""}
      ${s.length ? `<section class="tarjeta pm-c"><h2>Cómo sí puedes</h2><div class="pm-sal">${s.map((x, i) => `<button type="button" data-pm="salida" data-v="${i}"><span><b>${escapar(x[0])}</b><small>${escapar(x[1])}</small></span><em>Probar</em></button>`).join("")}</div></section>` : ""}
      <section class="tarjeta pm-c"><h2>Prueba otro plan</h2>
        <div class="pm-fila"><span>Por cobro</span><b id="pm-v">${p.monto != null ? dineroCorto(p.monto) : `hasta ${dineroCorto(r.tope)}`}</b></div>
        <input type="range" id="pm-rango" min="${paso}" max="${max}" step="${paso}" value="${Math.max(paso, Math.round(porCobro))}" aria-label="Cuánto pones por cobro">
        <label class="pm-fila pm-fecha"><span>Para el día</span><span class="pm-dia"><b>${dc(r.fecha)}</b><input type="date" id="pm-fecha" min="${Jornadas.sumarDias(hoy(), 1)}" value="${r.fecha}"></span></label>
        ${this.probando() ? `<button type="button" class="pm-sec" data-pm="nada">Volver a mi plan</button>` : ""}
      </section>
      <section class="tarjeta pm-c"><h2>Cobro por cobro</h2>${filas.length ? `<ul class="pm-pasos">${filas.slice(0, 14).join("")}</ul>` : ""}${filas.length > 14 ? `<p class="pm-k">Y ${filas.length - 14} más.</p>` : ""}${r.cero ? `<p class="pm-k pm-cero">${r.cero === 1 ? "En 1 cobro no sobra" : `En ${r.cero} cobros no sobra`} nada para esta meta.</p>` : ""}
        <p class="pm-k">Ya están contados tus pagos, el súper, el transporte y tus otras metas.${sinPlan > 0.005 ? ` No cuenta ${dinero(sinPlan)} que debes sin un pago planeado.` : ""}</p></section>`;
  },

  // En la lista de Metas: la respuesta a la vista
  enLista(g, s) {
    if (!s || g.fechaLimite <= hoy() || Metas.falta(g) < 0.005) return "";
    if (s.falta < 0.005) return `<p class="pm-li si">Sí llegas</p>`;
    return Metas.deMasSemana() >= 1 && this.cuenta(g, { gasto: 0 }).llega ? `<p class="pm-li ojo">Llegas si gastas menos de lo normal</p>` : `<p class="pm-li no">No llegas: te faltarían ${dinero(s.falta)}</p>`;
  },

  // Aportar sale solo con el plan de verdad: lo que "te toca" es de ese, no del que se prueba
  alDibujar() { const a = $("mt-aportar"); if (a) a.hidden = !!this.p.sin || this.probando(); },
  pinta(arriba) {
    const g = Metas.leer(Metas.actual), z = $("pm"), y = scrollY; if (!g || !z) return;
    z.innerHTML = this.dibuja(g); this.alDibujar();
    arriba ? window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }) : window.scrollTo(0, y);
  },

  iniciar() {
    const caja = $("pantalla-meta");
    caja.addEventListener("click", e => {
      const b = e.target.closest("[data-pm]"); if (!b) return;
      const q = b.dataset.pm, v = Number(b.dataset.v);
      if (q === "sin") Object.assign(this.p, { sin: v === 1, gasto: null });
      if (q === "nada") Object.assign(this.p, this.nada());
      if (q === "salida") Object.assign(this.p, this._salidas[v][2]);
      this.pinta(q === "salida");
    });
    // Mientras se arrastra solo cambia la respuesta: si se redibujara la barra, se soltaría del dedo
    caja.addEventListener("input", e => {
      if (e.target.id !== "pm-rango") return;
      this.p.monto = Number(e.target.value); $("pm-v").textContent = dineroCorto(this.p.monto);
      if (!this._cuadro) this._cuadro = requestAnimationFrame(() => { this._cuadro = 0; const g = Metas.leer(Metas.actual), d = $("pm") && $("pm").querySelector(".pm-dice"); if (!g || !d) return; const t = document.createElement("div"); t.innerHTML = this.dibuja(g); d.replaceWith(t.querySelector(".pm-dice")); });
    });
    caja.addEventListener("change", e => {
      if (e.target.id === "pm-rango") this.pinta();
      if (e.target.id === "pm-fecha" && e.target.value > hoy()) { this.p.fecha = e.target.value; this.pinta(); }
    });
    const abrir = Metas.abrir; Metas.abrir = function () { MetaPlan.p = {}; return abrir.apply(this, arguments); }; // cada vez empieza en tu plan
  }
};
if (Datos.actual) MetaPlan.iniciar();
