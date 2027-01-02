/* NOTIFICACIONES DEL TELÉFONO (Más → Notificaciones) y lo que el consejero recuerda haberte dicho.
 * El teléfono calcula y escribe los avisos con la cuenta de la app y los deja listos para sw.js (IndexedDB "midinero-avisos").
 * Al servidor (servidor/avisos.js, en Cloudflare) solo van las horas y la dirección de avisos de este teléfono: ni nombre, ni montos, ni textos.
 * Datos: "avisosTel" (tus ajustes) y "consejeroDijo" (lo que te dijo) se sincronizan y van en el respaldo; "avisosAqui" es solo de este aparato. */
const AvisosFono = {
  SERVIDOR: "https://avisos.bysleyer.workers.dev", DIAS: 30, ICONO: "iconos/icono-192.png", rinde: false,
  get IOS() { return /iPhone|iPad/.test(navigator.userAgent); },
  get app() { return this.rinde ? "Rinde" : "Mi dinero"; },
  // Lo que trae al empezar: todo se cambia en la pantalla y queda en los datos de la persona
  BASE: { nombre: "", tono: "suave", dominicano: false, malas: false, montos: true, hora: "08:00", noche: "21:30", consejo: "13:00", juntar: true, frec: "normal", maximo: 3, minimo: 10, recuerda: true, repite: 7,
    callar: true, desde: "22:00", hasta: "07:00", antesPago: 1, antesFalta: 7, sinAnotar: 2, cadaCopia: 7, pausa: "", vuelta: 0,
    pago: true, falta: true, cobro: true, copia: true, anotar: false, dia: true, nochei: true, consejero: true, porTope: true, porDemas: true, porSin: true, porVencido: true, porBien: true },
  DINERO() { const c = this.cfg(), n = (x, u) => `${x} ${x === 1 ? u : u + "s"} antes`; return [["pago", "Vence un pago", n(c.antesPago, "día")], ["falta", "Te va a faltar dinero", n(c.antesFalta, "día")], ["cobro", "Hoy cobras", "Para que anotes lo que llegó"],
    ...(this.rinde ? [["copia", "Guarda una copia", `Si llevas ${c.cadaCopia} días sin respaldo`]] : []), ["anotar", "Anota tus gastos", "De noche, solo si no anotaste nada"]]; },
  // CONTIGO: saludos y consejero
  CONTIGO: [["dia", "Buenos días", "Un saludo y algo que te motive"], ["nochei", "Buenas noches", "Para cerrar el día"], ["consejero", "Tu consejero", "Te habla cuando fallas y cuando vas bien"]],
  POR() { const c = this.cfg(); return [["porTope", "Te pasas de un tope"], ["porDemas", "Gastas más de lo que puedes"], ["porSin", `Pasas ${c.sinAnotar} ${c.sinAnotar === 1 ? "día" : "días"} sin anotar`], ["porVencido", "Algo venció y tienes para pagarlo"], ["porBien", "Vas bien"]]; },
  cfg() { return { ...this.BASE, ...Almacen.leerMapa("avisosTel") }; },
  pon(c) { Almacen.guardar("avisosTel", { ...Almacen.leerMapa("avisosTel"), ...c }); this.pintar(); this.pronto(); },
  // Este aparato: { id (código secreto para el servidor), on, enviado, cuando }
  aqui() { return Almacen.leerMapa("avisosAqui"); },
  ponAqui(c) { Almacen.guardar("avisosAqui", { ...this.aqui(), ...c }); },
  estado() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return this.IOS && !navigator.standalone ? "instala" : "nohay";
    return Notification.permission === "denied" ? "no" : this.aqui().on && Notification.permission === "granted" ? "si" : "";
  },

  // ---------- Cómo habla ----------
  elige(l, i) { return l[((i % l.length) + l.length) % l.length]; },
  nro(f) { return Math.round(Jornadas.aFecha(f) / 86400000); },
  llena(t, d = {}) { const n = this.cfg().nombre.trim();
    return t.replace("{,n}", n ? ", " + n : "").replace("¡Coño, {n}!", n ? `¡Coño, ${n}!` : "¡Coño!").replace(/\{(\w)\}/g, (m, k) => (k === "n" ? n : d[k] ?? m)); },
  frase(que, i, d) { const c = this.cfg(), f = FRASES[que][c.tono], l = c.dominicano ? "d" : "n", g = c.malas && f.g ? f.g[l] : [];
    return this.llena(this.elige(g.length ? (i % 2 ? f[l] : g) : f[l], g.length ? Math.floor(i / 2) : i), d); },
  titulo(que, i) { const c = this.cfg(), T = FRASES.TITULO, l = c.dominicano ? "d" : "n"; return this.llena(this.elige((que === "mejoro" ? T.bien : ["dia", "noche", "bien"].includes(que) ? T[que] : T.regano[c.tono])[l], i)); },
  habla(que, i, d) { return { titulo: this.titulo(que, i), texto: this.frase(que, i, d) }; },

  // ---------- Qué avisos tocan ----------
  // Qué diría el consejero hoy, con los números de la app
  esc() { return typeof escala === "function" ? escala() : 1; },
  // ---------- Lo que el consejero te ha mandado ----------
  tema: null,
  diario() { return Almacen.leerLista("consejeroDijo").filter(e => !e.borrado).sort((a, b) => (b.dia + b.hora).localeCompare(a.dia + a.hora)); },
  ponDiario(l) { // lo que sale de la lista queda marcado, para que no vuelva de otro aparato
    const vivos = new Set(l.slice(0, 60).map(e => e.id)), ya = Almacen.ahora();
    Almacen.guardar("consejeroDijo", [...l.slice(0, 60), ...Almacen.leerLista("consejeroDijo").filter(e => !vivos.has(e.id)).map(e => (e.borrado ? e : { id: e.id, borrado: true, modificado: ya }))]); },
  cambia(id, x) { this.ponDiario(this.diario().map(e => (e.id === id ? { ...e, ...x, modificado: Almacen.ahora() } : e))); },
  // Lo mismo no se repite en unos días, salvo que haya empeorado
  repetido(k) { const c = this.cfg(), h = hoy(), e = this.diario().find(e => !e.ejemplo && e.clave === k.clave); return !!e && this.nro(h) - this.nro(e.dia) < c.repite && !(k.v >= (e.v || 0) + c.minimo * this.esc() && e.resp !== "necesario"); },
  llego(a) { if (a.tipo !== "consejero" || !this.cfg().recuerda) return null; const id = `dijo-${a.dia}-${a.ejemplo ? "ejemplo-" + a.t : a.clave}`; if (Almacen.leerLista("consejeroDijo").some(e => e.id === id)) return id; // aunque lo hayas borrado
    const e = { id, modificado: Almacen.ahora(), que: a.que, clave: a.clave || "", v: a.v || 0, d: a.d || {}, dia: a.dia, hora: a.hora, titulo: a.titulo, texto: a.texto, abierto: false, ejemplo: !!a.ejemplo };
    if (a.de) this.cambia(a.de, { visto: true }); this.ponDiario([e, ...this.diario()]); return id; },
  consejos() {
    const c = this.cfg(), h = hoy(), out = [], mov = Almacen.leerMovimientos().filter(m => !m.borrado), limpio = n => n.replace(/\s*\([^)]*\)\s*$/, "").trim();
    if (c.porVencido) Vencimientos.entre(Vencimientos.desdeVencidos(h), Jornadas.sumarDias(h, -1)).filter(i => !i.alerta && !i.inmediato && !i.planeado).forEach(i => {
      const m = redondear(i.partes.filter(p => !p.pagado).reduce((a, p) => a + p.monto, 0)); if (m > 0.005 && Dinero.actual() >= m) out.push({ que: "vencido", clave: "vencido:" + i.claveMov, v: m, d: { p: limpio(i.nombre), x: dinero(m) } }); });
    if (c.porTope) Vigilante.reglas().forEach(r => { const l = Vigilante.llevas(r); if (r.maxMonto > 0 && l.monto > r.maxMonto + 0.005) out.push({ que: "tope", clave: `tope:${r.id || r.nombre}`, v: redondear(l.monto - r.maxMonto), d: { c: r.nombre, x: dinero(redondear(l.monto - r.maxMonto)) } }); });
    if (c.porDemas && (s => s.libre <= 0.005 && !(s.sinAnotar && s.llegaLibre > 0.005))(Plan.semanaReal())) { // con el cheque sin anotar no se sabe: no regaña
      const x = redondear(mov.filter(m => m.tipo === "gasto" && m.fecha === h && !["Súper", "Transporte"].includes(m.categoria) && !m.pagoClave && !m.vencimiento && !m.pagoFijo).reduce((a, m) => a + m.monto, 0)); if (x >= c.minimo * this.esc()) out.push({ que: "demas", clave: "demas", v: x, d: { x: dinero(x) } }); }
    const dias = new Set(mov.map(m => m.fecha)); let k = 0; while (dias.has(Jornadas.sumarDias(h, -k - (dias.has(h) ? 0 : 1)))) k++;
    if (c.porBien) this.diario().filter(e => e.que === "tope" && !e.ejemplo && !e.visto && this.nro(h) - this.nro(e.dia) >= 3).forEach(e => { // ¿le hizo caso?
      const r = Vigilante.reglas().find(r => `tope:${r.id || r.nombre}` === e.clave); if (!r || Vigilante.estado(r).pasado) return;
      const lunes = (d => { let x = d; do x = Jornadas.sumarDias(x, 1); while (Jornadas.aFecha(x).getDay() !== 1); return x; })(e.dia);
      if (!mov.some(m => m.tipo === "gasto" && (r.categorias || []).includes(m.categoria) && m.fecha > e.dia && m.fecha < lunes)) out.push({ que: "mejoro", clave: "mejoro:" + e.id, v: 0, de: e.id, d: { c: r.nombre, f: this.dia(e.dia) } }); });
    if (c.porBien && !out.length && k >= 3) out.push({ que: "bien", clave: "bien", v: 0, d: { k } });
    return out.filter(k => !this.repetido(k));
  },
  lista(dias) {
    const c = this.cfg(), h = hoy(), mas = (f, n) => Jornadas.sumarDias(f, n), fin = mas(h, dias), ya = new Date(), hm = d => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`, ahora = hm(ya);
    const pasa = (f, o) => f > h || (f === h && o > ahora), primera = (f, o) => (f >= h && pasa(f, o) ? f : mas(h, pasa(h, o) ? 0 : 1));
    const limpio = n => n.replace(/\s*\([^)]*\)\s*$/, "").trim(), y = l => (l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " y " + l[l.length - 1]);
    const callado = o => c.callar && (c.desde < c.hasta ? o >= c.desde && o < c.hasta : o >= c.desde || o < c.hasta), libre = o => (callado(o) ? c.hasta : o);
    const pr = Proyeccion.calcular({ chequeEscenario: Escenarios.config()[Futuro.estado().escenario], horizonte: 92 }), f = Proyeccion.faltante(pr), plata = [], otros = [];
    if (c.pago) {
      const por = {}, A = c.antesPago, en = A === 1 ? "Mañana" : `En ${A} días`;
      Vencimientos.entre(mas(h, A), mas(fin, A)).filter(i => !i.alerta && !i.inmediato).forEach(i => { const m = redondear(i.partes.filter(p => !p.pagado).reduce((a, p) => a + p.monto, 0)); if (m > 0.005) (por[i.fecha] = por[i.fecha] || []).push([limpio(i.nombre), m]); });
      Object.entries(por).forEach(([fe, l]) => { const dia = mas(fe, -A); if (pasa(dia, c.hora)) plata.push({ tipo: "pago", dia, vence: fe, hora: c.hora, titulo: l.length > 1 ? `${en} vencen ${l.length} pagos` : `${en} vence un pago`, texto: y(l.map(x => `${x[0]}: ${dinero(x[1])}`)) + ".", corto: "Abre la app para verlo." }); });
    }
    if (c.falta && f) { const dia = primera(mas(f.fecha, -c.antesFalta), c.hora);
      if (dia <= f.fecha) plata.push({ tipo: "falta", dia, hora: c.hora, titulo: `El ${this.dia(f.fecha)} te va a faltar dinero`, texto: `Faltan ${dinero(f.falta)}${f.cortos.length ? " para " + y(f.cortos) : ""}. Mira cómo cubrirlo.`, corto: "Abre la app para ver cómo cubrirlo." }); }
    if (c.cobro) pr.chequesInfo.filter(x => x.monto > 0.005 && pasa(x.fecha, c.hora)).forEach(x => plata.push({ tipo: "cobro", dia: x.fecha, hora: c.hora, titulo: "Hoy cobras", texto: `Esperas ${dinero(x.monto)}. Anota lo que llegó de verdad.`, corto: "Anota lo que llegó." }));
    // El consejero: lo de hoy sale en su próxima hora; “sin anotar” queda puesto para cuando se cumpla
    if (c.consejero) {
      const o1 = libre(c.consejo), d1 = primera(h, o1), cuantos = { poco: 1, normal: 1, mucho: 2 }[c.frec], salto = { poco: 3, normal: 1, mucho: 1 }[c.frec];
      this.consejos().slice(0, 3).forEach((k, i) => { const v = i % cuantos, dia = mas(d1, Math.floor(i / cuantos) * salto), [a, b] = o1.split(":").map(Number), o = v ? libre(`${String(Math.min(a + 4, 23)).padStart(2, "0")}:${String(b).padStart(2, "0")}`) : o1;
        otros.push({ tipo: "consejero", que: k.que, clave: k.clave, v: k.v, de: k.de, d: k.d, dia, hora: o, ...this.habla(k.que, this.nro(dia) + c.vuelta, k.d), corto: "Tu consejero te dejó un mensaje." }); });
      const u = Almacen.leerMovimientos().filter(m => !m.borrado).map(m => m.fecha).sort().pop();
      if (c.porSin && u && !this.repetido({ clave: "sinanotar:" + u, v: 0 })) { const dia = primera(mas(u, c.sinAnotar), o1); otros.push({ tipo: "consejero", que: "sinanotar", clave: "sinanotar:" + u, d: { k: c.sinAnotar }, si: "Solo si no anotas nada antes", dia, hora: o1, ...this.habla("sinanotar", this.nro(dia) + c.vuelta, { k: Math.max(c.sinAnotar, this.nro(dia) - this.nro(u)) }), corto: "Tu consejero te dejó un mensaje." }); }
    }
    if (this.rinde && c.copia) { const cf = Almacen.leerConfig(), u = cf.ultimoRespaldo || cf.primerUso; otros.push({ tipo: "copia", dia: primera(mas(u ? Resumen.aClave(new Date(u)) : h, c.cadaCopia), c.hora), hora: c.hora, titulo: "Guarda una copia", texto: `Llevas ${c.cadaCopia} días sin respaldo. Toma un minuto.`, corto: "Te toca hacer un respaldo." }); }
    const pausado = d => c.pausa && d <= c.pausa, sal = [];
    for (let d = h; d <= fin; d = mas(d, 1)) {
      let p = plata.filter(a => a.dia === d).sort((a, b) => "fpc".indexOf(a.tipo[0]) - "fpc".indexOf(b.tipo[0])), o = pausado(d) ? [] : otros.filter(a => a.dia === d); const n = this.nro(d) + c.vuelta;
      if (!pausado(d) && c.nochei && pasa(d, c.noche)) { const x = this.habla("noche", n); o.push({ tipo: "nochei", diario: true, dia: d, hora: c.noche, ...x, corto: x.texto }); }
      else if (!pausado(d) && !c.nochei && c.anotar && pasa(d, c.noche)) o.push({ ...this.anota(d), diario: true });
      if (!pausado(d) && c.dia && pasa(d, c.hora)) { const x = this.habla("dia", n), junta = c.juntar && p.length;
        o.unshift({ tipo: "dia", diario: !junta, con: junta ? p[0].tipo : "", dia: d, hora: c.hora, titulo: x.titulo, texto: (junta ? p.map(a => `${a.titulo}${a.tipo === "pago" ? ". " : ". "}${a.tipo === "falta" ? a.texto.replace(" Mira cómo cubrirlo.", "") : a.texto}`).join(" ") + " " : "") + x.texto, corto: (junta ? p.map(a => a.titulo + ".").join(" ") + " " : "") + x.texto, plata: junta ? p : null }); if (junta) p = []; }
      sal.push(...p, ...o.filter((a, i) => a.plata || i < c.maximo)); // lo de dinero no cuenta en el máximo
    }
    return sal.sort((a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora));
  },
  anota(dia = hoy()) { return { tipo: "anotar", dia, hora: this.cfg().noche, titulo: "¿Gastaste algo hoy?", texto: "Todavía no anotas nada. Toma 10 segundos.", corto: "Todavía no anotas nada." }; },
  dia(f) { return Jornadas.aFecha(f).toLocaleDateString("es", { weekday: "long", day: "numeric", month: "short" }).replace(/[.,]/g, ""); },
  cuando(f) { return f === hoy() ? "Hoy" : f === Jornadas.sumarDias(hoy(), 1) ? "Mañana" : this.dia(f).replace(/^./, x => x.toUpperCase()); },
  hora(h) { const [a, b] = h.split(":").map(Number); return `${a % 12 || 12}:${String(b).padStart(2, "0")} ${a < 12 ? "AM" : "PM"}`; },

  // ---------- Pantalla ----------
  ICO: { pago: ["luz", '<rect x="4" y="5.500" width="16" height="14" rx="3"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>'], falta: ["mal", '<path d="M12 4 3.500 19h17z"/><path d="M12 10v4M12 16.500v.1"/>'],
    cobro: ["comida", '<path d="M12 4v15M6 13l6 6 6-6"/>'], copia: ["net", '<path d="M7 18.500a4.500 4.500 0 0 1-.5-9 6 6 0 0 1 11.500 1.500 3.800 3.800 0 0 1-.5 7.500z"/>'], anotar: ["tel", '<path d="M5 19l1-4L16 5l3 3L9 18z"/>'],
    dia: ["", '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>'], nochei: ["", '<path d="M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500z"/>'], consejero: ["", '<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>'] },
  // Los del menú de esta pantalla
  ICO2: { habla: '<circle cx="12" cy="8.500" r="3.500"/><path d="M5 19.500a7 7 0 0 1 14 0"/>', horas: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>', lista: '<path d="M9 7h10M9 12h10M9 17h10M5 7v.1M5 12v.1M5 17v.1"/>' },
  CAMPANA: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15z"/><path d="M10 20.500a2 2 0 0 0 4 0"/>',
  ico(t) { return `<span class="af-ico af-${t}">${Piel.ic(this.ICO2[t] || this.ICO[t][1])}</span>`; },
  globo(a, tag = "div") { const t = this.cfg().montos ? a.texto : a.corto;
    return `<${tag} class="af-globo"${tag === "button" ? ' type="button" data-af-toca' : ""}><img src="${this.ICONO}" alt="" width="40" height="40"><span><b>${escapar(a.titulo)}</b><span>${escapar(t)}</span></span><time>${tag === "button" ? "ahora" : this.hora(a.hora)}</time></${tag}>`; },
  sw(id, nombre, nota, si, ic = "") { return `<label class="af-fila">${ic}<span><b>${nombre}</b>${nota ? `<small>${nota}</small>` : ""}</span><input type="checkbox" role="switch" data-af="${id}" ${si ? "checked" : ""}></label>`; },
  seg(id, ops, v, nombre) { return `<div class="af-seg" role="group" aria-label="${nombre}">${ops.map(o => `<button type="button" data-af-seg="${id}" data-v="${o[0]}" aria-pressed="${o[0] === v}">${o[1]}</button>`).join("")}</div>`; },
  mas(id, nombre, nota, v, min, max, paso = 1, ver = v) { return `<div class="af-fila"><span><b>${nombre}</b>${nota ? `<small>${nota}</small>` : ""}</span><div class="af-mas"><button type="button" data-af-mas="${id}" data-d="-${paso}" data-min="${min}" data-max="${max}" aria-label="Menos: ${nombre}" ${v <= min ? "disabled" : ""}>−</button><output>${ver}</output><button type="button" data-af-mas="${id}" data-d="${paso}" data-min="${min}" data-max="${max}" aria-label="Más: ${nombre}" ${v >= max ? "disabled" : ""}>+</button></div></div>`; },
  reloj(id, nombre, nota, v) { return `<label class="af-fila"><span><b>${nombre}</b>${nota ? `<small>${nota}</small>` : ""}</span><input type="time" data-af-hora="${id}" value="${v}"></label>`; },
  // Un renglón que se abre: ícono, nombre y resumen. Con los avisos apagados se puede abrir y leer, pero no cambiar
  pliega(id, ic, nombre, resumen, html, libre = false) { return `<details class="af-pl" data-af-pl="${id}" ${this._abre.has(id) ? "open" : ""}><summary>${this.ico(ic)}<span><b>${nombre}</b><small>${resumen}</small></span></summary><div class="af-den ${libre || this._on ? "" : "af-off"}" ${libre || this._on ? "" : "inert"}>${html}</div></details>`; },
  // Abre o cierra deslizando: lo de adentro se descubre al mismo ritmo que baja lo de abajo, así no se enciman los textos
  desliza(d) {
    const abre = this._mueve && this._mueve.d === d ? !this._mueve.abre : !d.open, id = d.dataset.afPl;
    if (this._mueve) this._mueve.fin();
    this._abre[abre ? "add" : "delete"](id); d.classList.toggle("af-cierra-ya", !abre);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !d.animate) { d.open = abre; d.classList.remove("af-cierra-ya"); return; }
    d.open = true;
    const den = d.lastElementChild, h = den.offsetHeight, card = d.closest(".tarjeta"), sig = e => { const l = []; while ((e = e.nextElementSibling)) l.push(e); return l; };
    const o = { duration: Math.min(520, 340 + h / 5), easing: "cubic-bezier(.4,.05,.2,1)", fill: "both" }, va = (e, k) => e.animate(abre ? k : [...k].reverse(), o);
    const l = [va(den, [{ clipPath: `inset(0 0 ${h}px 0)` }, { clipPath: "inset(0)" }]), va(card, [{ clipPath: `inset(0 0 ${h}px 0 round 28px)` }, { clipPath: "inset(0 round 28px)" }]),
      ...[...sig(d), ...sig(card), ...sig(card.parentElement)].map(e => va(e, [{ transform: `translateY(${-h}px)` }, { transform: "none" }]))];
    const m = this._mueve = { d, abre, fin: () => { if (this._mueve !== m) return; this._mueve = null; d.open = abre; d.classList.remove("af-cierra-ya"); l.forEach(x => x.cancel()); } };
    l[0].onfinish = m.fin;
    // Primero se dibuja quieto y luego se mueve: si no, el iPhone pierde los primeros cuadros y pega un brinco
    l.forEach(x => x.pause()); requestAnimationFrame(() => requestAnimationFrame(() => { if (this._mueve === m) l.forEach(x => x.play()); }));
  },
  _abre: new Set(), _sit: "dia", _i: 0,
  SIT: [["dia", "Buenos días"], ["noche", "Buenas noches"], ["tope", "Pasaste un tope"], ["demas", "Gastaste de más"], ["sinanotar", "Sin anotar"], ["vencido", "Pago vencido"], ["bien", "Vas bien"], ["mejoro", "Le hiciste caso"]],
  prueba() { const c = this.cfg(), e = this.esc(), d = { tope: { c: "Bebidas", x: dinero(12 * e) }, demas: { x: dinero(25 * e) }, sinanotar: { k: c.sinAnotar }, vencido: { p: "Luz", x: dinero(40 * e) }, bien: { k: 7 }, mejoro: { c: "Bebidas", f: this.dia(Jornadas.sumarDias(hoy(), -6)) } }[this._sit];
    const x = this.habla(this._sit, this._i, d), r = !["dia", "noche"].includes(this._sit); return { tipo: r ? "consejero" : this._sit === "dia" ? "dia" : "nochei", que: this._sit, ejemplo: true, d, dia: hoy(), hora: r ? c.consejo : this._sit === "dia" ? c.hora : c.noche, ...x, corto: r ? "Tu consejero te dejó un mensaje." : x.texto }; },
  pintar() {
    const c = this.cfg(), est = this.estado(), on = est === "si", caja = $("af-cuerpo"), ae = document.activeElement, foco = ae && caja.contains(ae) ? [...ae.attributes].filter(a => a.name.startsWith("data-") && a.name !== "data-min" && a.name !== "data-max").map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join("") : ""; let l = [], mal = false;
    try { l = this.lista(14); } catch (e) { mal = true; console.error(e); }
    if (this._mueve) this._mueve.fin();
    this._l = l; this._on = on; const p = l[0], H = h => this.hora(h), sig = (n, u) => `${n} ${n === 1 ? u : u + "s"}`;
    const arriba = est === "instala" ? `<p class="af-ceja">Notificaciones</p><h2 class="af-resp">Ábrela desde tu pantalla de inicio</h2><p class="af-nota">El iPhone solo deja avisar a las apps instaladas. En Safari toca <b>Compartir → Agregar a Inicio</b> y entra desde ese ícono.</p>`
      : est === "nohay" ? `<p class="af-ceja">Notificaciones</p><h2 class="af-resp">Este aparato no puede avisarte</h2><p class="af-nota">${this.IOS ? "Hace falta iOS 16.4 o más nuevo." : "Ábrela en Chrome, instálala en tu pantalla de inicio y entra desde ahí."}</p>`
      : est === "no" ? `<p class="af-ceja">Notificaciones</p><h2 class="af-resp af-falta-t">Tu teléfono no deja avisarte</h2>
        <p class="af-nota">${this.IOS ? "Actívalas en <b>Ajustes → Notificaciones → Mi dinero</b>" : "Permite las notificaciones de Mi dinero en los ajustes de tu teléfono"} y vuelve aquí.</p><button type="button" class="af-b" data-af-ya>Ya las activé</button>`
      : !on ? `<p class="af-ceja">Notificaciones</p><h2 class="af-resp">Están apagadas</h2><p class="af-nota">Te acompaño en el día y te aviso antes de que venza un pago, aunque no abras la app.</p>
        ${p ? this.globo(p) : ""}<button type="button" class="af-b" data-af-activa ${this._pide ? "disabled" : ""}>${this._pide ? "Activando…" : "Activar notificaciones"}</button>${this._err ? `<p class="af-nota af-mal" role="alert">${this._err}</p>` : ""}`
      : mal ? `<p class="af-ceja">Próximo aviso</p><h2 class="af-resp">No pude calcularlo</h2><p class="af-nota">Revisa cómo cobras en <b>Cobro y presupuesto</b> y vuelve a entrar.</p>`
      : p ? `<p class="af-ceja">Próximo aviso</p><h2 class="af-resp">${this.cuando(p.dia)}, ${H(p.hora)}</h2>${this.globo(p)}${this._sin ? `<p class="af-nota af-mal" role="status">No pude guardar las horas. Lo intento otra vez cuando haya internet.</p>` : ""}<button type="button" class="af-b af-b2" data-af-ver="0">Ver cómo se verá</button>`
      : `<p class="af-ceja">Próximo aviso</p><h2 class="af-resp">Nada en 14 días</h2><p class="af-nota">${[...this.DINERO(), ...this.CONTIGO].some(t => c[t[0]]) ? "No hay nada cerca." : "Tienes todos los avisos apagados. Prende alguno abajo."}</p>`;
    const pr = this.prueba(), filas = l.map((a, i) => [a, i]).filter(x => !x[0].diario), diarios = ["dia", "nochei"].filter(t => c[t]).map(t => [t, l.findIndex(a => a.tipo === t)]).filter(x => x[1] >= 0);
    const fila = (a, i, t, s, em) => `<button type="button" class="af-fila af-ir" data-af-ver="${i}">${this.ico(a.con || a.tipo)}<span><b>${escapar(t)}</b><small>${escapar(s)}</small><em>${em}</em></span></button>`;
    const sws = l => l.map(t => this.sw(t[0], t[1], t[2], c[t[0]], this.ico(t[0]))).join(""), sub = x => `<h3 class="af-sub">${x}</h3>`;
    const din = this.DINERO(), [bd, bn, cj] = this.CONTIGO, cada = { poco: "Cada 3 días como mucho", normal: "Uno al día como mucho", mucho: "Hasta dos al día" }[c.frec], duras = c.malas && c.tono !== "suave";
    const res = {
      dinero: `${din.filter(x => c[x[0]]).length} de ${din.length} prendidos`,
      saludos: c.dia && c.nochei ? "Mañana y noche" : c.dia ? "Solo en la mañana" : c.nochei ? "Solo en la noche" : "Apagados",
      consejero: c.consejero ? cada : "Apagado",
      habla: { suave: "Suave", directo: "Directo", duro: "Sin pelos" }[c.tono] + (c.dominicano ? ", dominicano" : "") + (duras ? ", con malas palabras" : ""),
      horas: `${H(c.hora)} y ${H(c.noche)}, hasta ${c.maximo} al día`
    };
    caja.innerHTML = `<section class="tarjeta af-top">${arriba}</section>
      <div>
      <h2 class="af-h">Tus avisos</h2><section class="tarjeta af-filas">
        ${this.pliega("dinero", "pago", "Pagos y dinero", res.dinero, sws(din) + sub("Con cuánto tiempo") + this.mas("antesPago", "Días antes de un pago", "", c.antesPago, 1, 7) + this.mas("antesFalta", "Días antes de que falte", "", c.antesFalta, 1, 21) + (this.rinde ? this.mas("cadaCopia", "Días sin respaldo", "", c.cadaCopia, 1, 30) : ""))}
        ${this.pliega("saludos", "dia", "Saludos", res.saludos, sws([bd, bn]))}
        ${this.pliega("consejero", "consejero", "Tu consejero", res.consejero, this.sw("consejero", "Que te hable", cj[2], c.consejero)
          + `<div class="af-fila af-col"><b>Cada cuánto</b>${this.seg("frec", [["poco", "Poco"], ["normal", "Normal"], ["mucho", "Mucho"]], c.frec, "Frecuencia del consejero")}<small>${cada}</small></div>`
          + sub("Por qué te habla") + this.POR().map(x => this.sw(x[0], x[1], "", c[x[0]])).join("") + this.mas("sinAnotar", "Días sin anotar", "", c.sinAnotar, 1, 7) + this.mas("minimo", "Gasto mínimo para hablarte", "Por menos de esto no te dice nada", c.minimo, 5, 100, 5, dineroCorto(c.minimo * this.esc()))
          + sub("Lo que recuerda") + this.sw("recuerda", "Recordar lo que te dijo", "Sigue la conversación y lo guarda en Tu consejero, Sobre ti", c.recuerda) + (c.recuerda ? this.mas("repite", "Días sin repetir lo mismo", "Salvo que haya empeorado", c.repite, 1, 30) : ""))}
        ${this.pliega("habla", "habla", "Cómo te habla", res.habla, `<label class="af-fila"><span><b>Tu nombre</b></span><input type="text" data-af-txt="nombre" value="${escapar(c.nombre)}" maxlength="20" autocomplete="off" placeholder="Sin nombre"></label>
        <div class="af-fila af-col"><b>Tono</b>${this.seg("tono", [["suave", "Suave"], ["directo", "Directo"], ["duro", "Sin pelos"]], c.tono, "Tono")}</div>
        ${this.sw("dominicano", "Hablar dominicano", "", c.dominicano)}
        <label class="af-fila ${c.tono === "suave" ? "af-no" : ""}"><span><b>Malas palabras</b><small>${c.tono === "suave" ? "No van con el tono suave" : "Se leen con el teléfono bloqueado"}</small></span><input type="checkbox" role="switch" data-af="malas" ${duras ? "checked" : ""} ${c.tono === "suave" ? "disabled" : ""}></label>
        <div class="af-fila af-col"><b>Óyelo</b><div class="af-chips" role="group" aria-label="Situación">${this.SIT.map(s => `<button type="button" data-af-sit="${s[0]}" aria-pressed="${s[0] === this._sit}">${s[1]}</button>`).join("")}</div>${this.globo(pr)}
          <div class="af-dos"><button type="button" class="af-b af-b2" data-af-otra>Otra frase</button><button type="button" class="af-b af-b2" data-af-manda>Mándamelo</button></div><small>${this._mandado || "Ejemplo con montos inventados"}</small></div>`)}
        ${this.pliega("horas", "horas", "Horas y límites", res.horas, this.reloj("hora", "Mañana", "Buenos días, pagos y cobros", c.hora) + this.reloj("noche", "Noche", "Buenas noches y anotar", c.noche) + this.reloj("consejo", "Consejero", c.frec === "mucho" ? "El segundo, 4 horas después" : "", c.consejo) + this.sw("callar", "Horas de silencio", "El consejero espera; lo demás llega a la hora que pusiste", c.callar) + (c.callar ? this.reloj("desde", "Desde", "", c.desde) + this.reloj("hasta", "Hasta", "", c.hasta) : "")
          + sub("Límites") + this.mas("maximo", "Máximo al día", "Los pagos y lo que falte no cuentan: siempre llegan", c.maximo, 1, 6) + this.sw("juntar", "Juntar en un solo aviso", "Los buenos días traen los pagos de ese día", c.juntar) + this.sw("montos", "Mostrar montos", c.montos ? "Se leen con el teléfono bloqueado" : "Solo dice que hay algo que ver", c.montos))}
      </section>
      <section class="tarjeta af-filas af-sola ${on ? "" : "af-off"}" ${on ? "" : "inert"}><div class="af-fila af-col"><b>Pausa</b>${this.seg("pausa", [["", "No"], ["0", "Hoy"], ["2", "3 días"], ["6", "7 días"]], !c.pausa || c.pausa < hoy() ? "" : String(Math.min(6, Math.max(0, this.nro(c.pausa) - this.nro(hoy())))), "Pausa")}<small>${c.pausa && c.pausa >= hoy() ? `Hasta el ${this.dia(c.pausa)}. Lo de tu dinero sigue llegando.` : "Lo de tu dinero sigue llegando."}</small></div></section>
      ${on && l.length ? `<section class="tarjeta af-filas af-sola">${this.pliega("proximos", "lista", "Próximos 14 días", "Qué te va a llegar y cuándo", `${diarios.map(([t, i]) => fila({ tipo: t }, i, t === "dia" ? "Buenos días" : "Buenas noches", t === "dia" ? "Con una frase distinta" : c.anotar ? "Y te recuerda anotar si no lo hiciste" : "Con una frase distinta", `${t === "dia" ? "Cada mañana" : "Cada noche"}, ${H(l[i].hora)}`)).join("")}
        ${!c.nochei && c.anotar ? fila({ tipo: "anotar" }, "n", "Anota tus gastos", "Solo si no anotaste nada", `Cada noche, ${H(c.noche)}`) : ""}
        ${filas.map(([a, i]) => a.plata ? fila(a, i, a.plata.map(x => x.titulo).join(" · "), c.montos ? a.plata.map(x => x.texto).join(" ") : a.plata[0].corto, `${this.cuando(a.dia)}, ${H(a.hora)}, con los buenos días`) : fila(a, i, a.tipo === "consejero" ? "Tu consejero" : a.titulo, c.montos ? a.texto : a.corto, `${this.cuando(a.dia)}, ${H(a.hora)}${a.si ? `. ${a.si}` : ""}`)).join("")}`)}</section>` : ""}${on ? `<button type="button" class="af-b af-b2 af-apaga" data-af-apaga>Apagar en este teléfono</button>` : ""}</div>
      <details class="tarjeta af-priv"><summary>Qué sale de tu teléfono</summary><ul><li><b>Sale:</b> las horas en que hay que despertar la app y la dirección de avisos de este teléfono.</li><li><b>No sale:</b> tu nombre, montos, pagos ni deudas.</li><li>Las guarda un servidor de avisos en Cloudflare. Se borran si apagas las notificaciones o pasan 60 días sin abrir la app.</li><li>A esa hora llega una señal vacía y tu teléfono escribe el aviso. Las frases ya vienen en la app.</li><li>Abre la app de vez en cuando: los avisos usan lo último que guardaste.</li></ul></details>`;
    if (foco) { const x = caja.querySelector(foco); if (x) x.focus({ preventScroll: true }); }
  },
  abrir() { document.querySelectorAll("main.contenedor").forEach(x => { x.hidden = true; }); $("pantalla-avisosfono").hidden = false; window.scrollTo(0, 0); this.pintar(); },

  // ---------- Simulación del iPhone ----------
  // ---------- De verdad: permiso, horas y servidor ----------
  async pide(ruta, metodo = "GET", datos, seguir) {
    this._paso = "servidor"; const r = await fetch(this.SERVIDOR + ruta, { method: metodo, cache: "no-store", credentials: "omit", keepalive: !!seguir, signal: AbortSignal.timeout(15000), headers: { Authorization: "Bearer " + this.aqui().id }, ...(datos ? { body: JSON.stringify(datos) } : {}) });
    if (!r.ok) throw Object.assign(new Error("servidor " + r.status), { estado: r.status }); const j = await r.json(); this._paso = "telefono"; return j;
  },
  async suscribe() { // la dirección de avisos de este teléfono
    const reg = await navigator.serviceWorker.ready, ya = await reg.pushManager.getSubscription(), { llave } = await this.pide("/llave");
    const k = Uint8Array.from(atob(llave.replace(/-/g, "+").replace(/_/g, "/")), x => x.charCodeAt(0));
    if (ya) { const v = ya.options && ya.options.applicationServerKey && new Uint8Array(ya.options.applicationServerKey); if (v && v.length === k.length && v.every((x, i) => x === k[i])) return ya; await ya.unsubscribe(); }
    return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
  },
  async activar() {
    if (this._pide) return; this._err = ""; let p; try { p = Notification.requestPermission(); } catch (e) { p = Promise.resolve("denied"); } // pegado al toque: así lo exige el iPhone
    this._pide = true; this._paso = "telefono"; this.pintar();
    try {
      if ((await p) === "granted") {
        if (!this.aqui().id) this.ponAqui({ id: btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "") });
        await this.suscribe(); this.ponAqui({ on: true, enviado: "" }); await this.enviar();
      }
    } catch (e) { console.error(e); this._err = navigator.onLine === false ? "Necesitas internet para activarlas."
      : (this._paso === "servidor" ? "Tu teléfono no pudo hablar con el servidor de avisos. Prueba con otra red: apaga el wifi y toca otra vez." : "Tu teléfono no pudo activarlas. Cierra la app del todo, ábrela y toca otra vez.") + ` <small>Detalle: ${escapar(`${e.name}: ${e.message}`.slice(0, 140))}</small>`; }
    this._pide = false; this.pintar(); window.scrollTo(0, 0);
  },
  async apagar() {
    this.ponAqui({ on: false, enviado: "" }); this._mandado = ""; this.pintar(); window.scrollTo(0, 0);
    try { await this.guardaSW("lista", []); } catch (e) { /* sin almacén */ }
    try { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (e) { console.error(e); }
    try { await this.pide("/telefono", "DELETE"); this.ponAqui({ id: "" }); } catch (e) { console.error(e); } // si falla, el servidor lo borra al ver que la dirección ya no existe
  },
  // Lo que lee sw.js con la app cerrada
  bd() { return new Promise((si, no) => { const r = indexedDB.open("midinero-avisos", 1); r.onupgradeneeded = () => r.result.createObjectStore("cosas"); r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); }); },
  async guardaSW(k, v) { const d = await this.bd(); try { await new Promise((si, no) => { const t = d.transaction("cosas", "readwrite"); t.objectStore("cosas").put(v, k); t.oncomplete = si; t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } },
  async guardaLista(l) { const d = await this.bd(), ya = Date.now(); try { await new Promise((si, no) => { const t = d.transaction("cosas", "readwrite"), s = t.objectStore("cosas"), r = s.get("lista"); // lo que ya tocaba se queda: su señal puede venir en camino
    r.onsuccess = () => s.put([...(r.result || []).filter(x => x.t <= ya && x.t > ya - 21600000), ...l.filter(x => x.t > ya)], "lista"); t.oncomplete = si; t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } },
  async sacaSW(k) { const d = await this.bd(); try { return await new Promise((si, no) => { const t = d.transaction("cosas", "readwrite"), s = t.objectStore("cosas"), r = s.get(k); let v; r.onsuccess = () => { v = r.result; s.delete(k); }; t.oncomplete = () => si(v); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } },
  momento(a) { const [y, m, d] = a.dia.split("-").map(Number), [h, n] = a.hora.split(":").map(Number); return new Date(y, m - 1, d, h, n).getTime(); },
  _prueba: null,
  pronto() { clearTimeout(this._t); this._t = setTimeout(() => this.enviar(), 1200); },
  // Vuelve a calcular los avisos, los deja listos en el teléfono y manda las horas si cambiaron
  async enviar(seguir) {
    clearTimeout(this._t); this._t = null; if (this.estado() !== "si") return;
    if (this._va) { this._otra = true; return; } this._va = true;
    try {
      await this.recoge();
      const c = this.cfg(), ya = Date.now(), l = this.lista(this.DIAS).map(a => { const t = this.momento(a); return { id: `${t}-${a.tipo}-${a.clave || a.vence || ""}`, t, titulo: a.titulo, texto: c.montos ? a.texto : a.corto, a: { tipo: a.tipo, con: a.con, que: a.que, clave: a.clave, v: a.v, de: a.de, d: a.d, dia: a.dia, hora: a.hora, titulo: a.titulo, texto: a.texto } }; });
      if (this._prueba && this._prueba.t > ya - 60000) l.push(this._prueba);
      await this.guardaLista(l);
      const horas = [...new Set(l.map(x => x.t))].filter(t => t > ya).sort((a, b) => a - b).slice(0, 250), q = this.aqui(), firma = horas.join();
      if (q.enviado !== firma || !(ya - q.cuando < 3 * 86400000)) { const s = await this.suscribe(); await this.pide("/horas", "PUT", { direccion: s.endpoint, horas }, seguir); this.ponAqui({ enviado: firma, cuando: ya }); }
      if (this._sin) { this._sin = false; this.siVisible(); }
    } catch (e) { console.error(e); this._sin = true; this.siVisible(); }
    this._va = false; if (this._otra) { this._otra = false; this.pronto(); }
  },
  siVisible() { if (!$("pantalla-avisosfono").hidden) this.pintar(); },
  // Lo que llegó con la app cerrada pasa al diario; si tocaste uno, se abre su pantalla
  async recoge() {
    if (this._rec) return this._rec;
    return (this._rec = (async () => { try { const l = (await this.sacaSW("llegaron")) || []; l.forEach(x => this.llego(x.a)); const t = await this.sacaSW("tocado"); if (t && Date.now() - t.cuando < 120000) this.toca(t.a); } catch (e) { console.error(e); } this._rec = null; })());
  },
  async manda() {
    const p = this.prueba(), t = Date.now() + 10000, d = new Date(t); this._prueba = { id: "prueba-" + t, t, titulo: p.titulo, texto: this.cfg().montos ? p.texto : p.corto, a: { ...p, t, hora: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` } };
    this._mandado = "Te llega en unos 10 segundos. Bloquea el teléfono. Si no lo ves, revisa si tienes puesto un modo de concentración o No molestar."; this.pintar(); await this.enviar(); if (this._sin) { this._mandado = "No se pudo mandar. Revisa tu internet."; this.pintar(); }
  },
  bloqueo(a) {
    const [h, m] = a.hora.split(":").map(Number);
    this.capa(`<div class="af-cal">${this.dia(a.dia).replace(/^./, x => x.toUpperCase())}</div><div class="af-reloj">${h % 12 || 12}:${String(m).padStart(2, "0")}</div>${this.globo(a)}<p>Así se verá con el teléfono bloqueado</p><button type="button" class="af-cierra" data-af-cierra>Volver</button>`, "af-lock");
  },
  capa(html, cl) { this.quita(); this._foco = document.activeElement; const d = document.createElement("div"); d.id = "af-capa"; d.className = cl; d.innerHTML = html; document.body.append(d); d.querySelector("button").focus({ preventScroll: true }); },
  quita() { const d = $("af-capa"); if (d) d.remove(); },
  toca(a) { const id = this.llego(a), t = a.con || a.tipo; this.quita(); if (!$("hoja").hidden) Nav.cerrarHoja();
    if (t === "consejero") { if (id) { this.cambia(id, { abierto: true }); this.tema = id; } Estratega.tab = "ahora"; return Nav.ir("consejero"); }
    Nav.ir(t === "copia" ? "respaldo" : "inicio");
    if (t === "falta") Cubrir.abrir(); else if (t === "cobro" || t === "anotar") Nav.abrirHoja("registrar"); else if (t === "pago") $("proximos-pagos").scrollIntoView({ block: "center" }); },

  // ---------- En la pantalla del consejero ----------
  // El tema abierto: el que tocaste, o el de hoy si entras por tu cuenta y no lo has contestado
  temaHoy() { const l = this.diario(); return l.find(e => e.id === this.tema) || l.find(e => e.dia === hoy() && !e.resp && !e.cerrado && !e.ejemplo) || null; },
  temaHtml() {
    const e = this.temaHoy(); if (!e) return ""; if (!e.abierto) this.cambia(e.id, { abierto: true });
    const cuando = `${e.dia === hoy() ? "hoy" : "el " + this.dia(e.dia)} a las ${this.hora(e.hora)}`, bs = l => `<div class="es-fila">${l.map(([k, t]) => `<button type="button" data-af-resp="${k}" data-id="${e.id}">${t}</button>`).join("")}</div>`;
    let info = "", ops = [["listo", "Entendido"]];
    if (e.que === "tope") {
      const r = e.ejemplo ? null : Vigilante.reglas().find(r => `tope:${r.id || r.nombre}` === e.clave);
      if (r) { const l = Vigilante.llevas(r), g = Almacen.leerMovimientos().filter(m => !m.borrado && m.tipo === "gasto" && (r.categorias || []).includes(m.categoria) && m.fecha >= Plan.claveSemana()).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 3);
        info = `<p>Llevas <b>${dinero(l.monto)}</b> de ${dinero(r.maxMonto)} esta semana.</p>${g.length ? `<ul class="af-gastos">${g.map(m => `<li><span>${escapar(m.nota || m.categoria)}</span><b>${dinero(m.monto)}</b></li>`).join("")}</ul>` : ""}`; }
      ops = [["paro", "Paro hasta el lunes"], ["necesario", "Fue necesario"]];
    } else if (e.que === "demas") { const c = e.ejemplo ? null : Proyeccion.calcular({ chequeEscenario: Escenarios.config()[Futuro.estado().escenario], horizonte: 92 }).chequesInfo.find(x => x.fecha > hoy() && x.monto > 0);
      info = c ? `<p>Puedes gastar <b>${dinero(Math.max(0, Plan.semanaReal().libre))}</b>. Cobras el ${this.dia(c.fecha)}.</p>` : ""; ops = [["cubrir", "Ver cómo reponerlo"], ["necesario", "Fue necesario"]];
    } else if (e.que === "sinanotar") ops = [["anotar", "Anotar ahora"], ["listo", "No gasté nada"]];
    else if (e.que === "vencido") { info = `<p>Si ya lo pagaste, márcalo para que la cuenta lo vea.</p>`; ops = [["pagos", "Ir al pago"], ["listo", "Lo pago hoy"]]; }
    else ops = [["estrategia", "Ver qué sigue"], ["listo", "Gracias"]];
    return `<section class="tarjeta es af-tema"><p class="g">Te escribí ${cuando}</p><h2>${escapar(e.titulo)}</h2><p class="af-dijo">${escapar(e.texto)}</p>${e.ejemplo ? '<p class="g">Ejemplo con montos inventados</p>' : info}${e.resp ? `<p class="af-yo">${escapar(e.dije || "")}</p><p class="af-dijo">${escapar(e.contesta || "")}</p>${bs([["cierra", "Cerrar"]])}` : bs(ops)}</section>`;
  },
  responde(k, id, dije) {
    if (k === "cierra") { this.cambia(id, { cerrado: true }); this.tema = null; return Estratega.mostrar(); }
    if (["paro", "necesario", "listo"].includes(k)) { this.cambia(id, { resp: k, dije, contesta: this.frase(k, 0) }); this.tema = id; return Estratega.mostrar(); }
    this.cambia(id, { cerrado: true, hizo: k }); this.tema = null;
    if (k === "cubrir") { Nav.ir("inicio"); Cubrir.abrir(); } else if (k === "anotar") Nav.abrirHoja("registrar"); else if (k === "pagos") { Nav.ir("inicio"); $("proximos-pagos").scrollIntoView({ block: "center" }); } else { Estratega.tab = "estrategia"; Estratega.mostrar(); window.scrollTo(0, 0); }
  },
  oficinaHtml() {
    const l = this.diario(), HIZO = { cubrir: "Viste cómo reponerlo", anotar: "Fuiste a anotar", pagos: "Fuiste al pago", estrategia: "Viste tu estrategia" };
    $("es-dijo").querySelector("small").textContent = l.length ? String(l.length) : "";
    $("es-dijo").lastElementChild.innerHTML = l.length ? `<ul class="es-exp">${l.map(e => `<li><h3>${escapar(e.titulo)}</h3><p>${escapar(e.texto)}</p><p class="g">${e.ejemplo ? "Ejemplo · " : ""}${this.cuando(e.dia)}, ${this.hora(e.hora)} · ${e.resp ? `Le dijiste: ${escapar(e.dije)}` : e.hizo ? HIZO[e.hizo] : e.abierto ? "Lo abriste" : "Sin abrir"}</p><button type="button" data-af-tema="${e.id}">Volver a esto</button></li>`).join("")}</ul><button type="button" class="es-bot sec" data-af-olvida>Borrar esta lista</button>`
      : `<p class="g">${this.cfg().recuerda ? "Todavía no te ha mandado nada." : "Apagaste que recuerde. Se prende en Notificaciones, Ajustes."}</p>`;
  },
  enConsejero() {
    const x = document.createElement("details"); x.id = "es-dijo"; x.innerHTML = '<summary>Lo que te ha dicho<small></small></summary><div class="cuerpo"></div>'; $("es-dec").after(x);
    const a0 = Estratega.ahora, o0 = Estratega.oficina, c0 = Estratega.contexto;
    Estratega.ahora = function () { return AvisosFono.temaHtml() + a0.call(this); };
    Estratega.oficina = function () { o0.call(this); AvisosFono.oficinaHtml(); };
    Estratega.contexto = function () { const l = AvisosFono.diario().filter(e => !e.ejemplo).slice(0, 3); return c0.call(this) + (l.length ? "\nLo último que me avisó mi app: " + l.map(e => `${AvisosFono.cuando(e.dia).toLowerCase()}, “${e.texto}”${e.resp ? ` (contesté: ${e.dije.toLowerCase()})` : ""}`).join("; ") + "." : ""); };
    $("pantalla-consejero").addEventListener("click", ev => { const b = ev.target.closest("button"), d = b && b.dataset; if (!b) return;
      if (d.afResp) this.responde(d.afResp, d.id, b.textContent); else if (d.afTema) { this.tema = d.afTema; Estratega.tab = "ahora"; Estratega.mostrar(); window.scrollTo(0, 0); }
      else if ("afOlvida" in d) { if (b.dataset.seguro) { this.ponDiario([]); this.tema = null; this.oficinaHtml(); } else { b.dataset.seguro = "1"; b.textContent = "¿Seguro? Toca otra vez para borrar"; } } });
  },

  iniciar() {
    const m = document.createElement("main"); m.id = "pantalla-avisosfono"; m.className = "contenedor"; m.hidden = true;
    m.innerHTML = '<button type="button" class="volver volver-principal" data-af-volver>← Volver</button><h1>Notificaciones</h1><div id="af-cuerpo"></div>'; $("pantalla-respaldo").after(m);
    Nav.SECCIONES.avisosfono = () => this.abrir(); Nav.MARCA["pantalla-avisosfono"] = "avisosfono"; Nav.EN_MAS.push("avisosfono");
    const r = document.querySelector('#hoja-mas [data-nav="respaldo"]'), b = r.cloneNode(true); b.dataset.nav = "avisosfono";
    b.querySelector("b").textContent = "Notificaciones"; b.querySelector("small").textContent = "Avisos en tu teléfono"; const i = b.querySelector(".px-ico"); i.className = "px-ico i-luz"; i.innerHTML = Piel.ic(this.CAMPANA); r.before(b);
    const pc = document.querySelector('.nav-item[data-nav="respaldo"]'); if (pc) { const q = pc.cloneNode(true); q.dataset.nav = "avisosfono"; q.querySelector(".nav-ico").textContent = "🔔"; q.querySelector(".nav-txt").textContent = "Notificaciones"; pc.before(q); }
    [b, document.querySelector('.nav-item[data-nav="avisosfono"]')].forEach(x => x && x.addEventListener("click", e => { e.stopPropagation(); Nav.ir("avisosfono"); }));
    this.enConsejero();
    document.addEventListener("click", e => { const t = s => e.target.closest(s); let x;
      if (t("[data-af-volver]")) Nav.ir("inicio"); else if (t("[data-af-activa]") || t("[data-af-ya]")) this.activar(); else if (t("[data-af-apaga]")) this.apagar(); else if (t("[data-af-manda]")) this.manda();
      else if ((x = t("[data-af-ver]"))) this.bloqueo(x.dataset.afVer === "n" ? this.anota() : this._l[+x.dataset.afVer]);
      else if (t("[data-af-cierra]")) { this.quita(); this.pintar(); if (this._foco && this._foco.isConnected) this._foco.focus(); }
      else if ((x = t("[data-af-seg]"))) { const v = x.dataset.v; this.pon({ [x.dataset.afSeg]: x.dataset.afSeg === "pausa" && v !== "" ? Jornadas.sumarDias(hoy(), +v) : v }); }
      else if ((x = t("[data-af-mas]"))) { const k = x.dataset; this.pon({ [k.afMas]: Math.min(+k.max, Math.max(+k.min, this.cfg()[k.afMas] + +k.d)) }); }
      else if ((x = t("[data-af-sit]"))) { this._sit = x.dataset.afSit; this._mandado = ""; const s = document.querySelector(".af-chips").scrollLeft; this.pintar(); document.querySelector(".af-chips").scrollLeft = s; }
      else if (t("[data-af-otra]")) { this._i++; this._mandado = ""; const s = document.querySelector(".af-chips").scrollLeft; this.pintar(); document.querySelector(".af-chips").scrollLeft = s; } });
    document.addEventListener("click", e => { const s = e.target.closest(".af-pl > summary"); if (s) { e.preventDefault(); this.desliza(s.parentElement); } });
    document.addEventListener("change", e => { const a = e.target.dataset; if (a.af) this.pon({ [a.af]: e.target.checked }); else if (a.afTxt) this.pon({ [a.afTxt]: e.target.value.trim() }); else if (a.afHora && e.target.value) this.pon({ [a.afHora]: e.target.value }); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && $("af-capa")) this.quita(); });
    ["movimientos-cambiaron", "jornadas-cambiaron"].forEach(n => window.addEventListener(n, () => this.pronto()));
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { this.recoge(); this.siVisible(); this.pronto(); } else if (this._t) this.enviar(true); });
    window.addEventListener("online", () => this.pronto());
    if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => { if (e.data === "aviso-tocado") this.recoge(); });
    if (this.aqui().on) { this.recoge(); this.pronto(); }
  }
};
if (Datos.actual && !Sync.soloVer()) { try { AvisosFono.iniciar(); } catch (e) { console.error(e); } }
