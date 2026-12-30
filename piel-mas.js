/* MÁS: la hoja de Más y sus pantallas. No hace cuentas ni cambia botones: ordena lo que ya dibuja la app. */
const MasPiel = {
  el(h) { const t = document.createElement("template"); t.innerHTML = h.trim(); return t.content.firstElementChild; },
  tras(o, n, f) { const v = o[n]; o[n] = function () { const r = v.apply(this, arguments); f.apply(o, arguments); return r; }; },
  sec(id) { return $(id).closest("section"); },
  // Fila que se abre: título, dato corto a la derecha y adentro lo de siempre
  fila(id, t, dato, ...hijos) { const d = this.el(`<details${id ? ` id="${id}"` : ""}><summary><span>${t}</span><b>${dato}</b></summary><div></div></details>`); d.lastElementChild.append(...hijos); return d; },
  icono(cat) {
    const k = { Comida: "comida", "Súper": "comida", "Comida a domicilio": "comida", Transporte: "viaje", Bebidas: "bebida", "Snacks y bebidas": "bebida", Luz: "luz", Internet: "net", "Teléfono": "tel", Casa: "casa", Renta: "casa" }[cat] || "otro";
    return `<span class="px-ico i-${k}">${Piel.ic(cat === "Renta" ? Nav.ICONOS_CAT.Casa : Nav.ICONOS_CAT[cat] || Nav.ICONOS_CAT.Otros)}</span>`;
  },
  ESCUDO: '<path d="M12 3.5 5 6v5.5c0 4.300 2.900 7.300 7 9 4.100-1.700 7-4.700 7-9V6z"/>',

  // ---------- La hoja de Más: lista por grupos, sin mosaicos ----------
  hoja() {
    document.querySelectorAll("#hoja-mas .hoja-tiles").forEach(u => {
      u.className = "hoja-lista mx-lista";
      u.querySelectorAll("button").forEach(b => { b.className = ""; const i = b.querySelector(".px-ico"), n = b.querySelector("b"), s = b.querySelector("small"), x = this.el('<span class="mx-txt"></span>'); x.append(n, s); b.replaceChildren(i, x); });
    });
  },

  // ---------- Movimientos ----------
  armarMovimientos() {
    const c = this.el('<section class="tarjeta mx-mov"></section>'), m = document.querySelector("#pantalla-movimientos .mv-mes");
    $("mv-resumen").before(c); c.append(m, $("mv-resumen"));
    document.querySelector(".mv-busca > span").innerHTML = Piel.ic('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>');
  },
  movimientos() {
    if ($("pantalla-movimientos").hidden) return;
    const l = Movimientos.filtrados(), s = t => redondear(l.filter(m => m.tipo === t).reduce((a, m) => a + m.monto, 0)), r = $("mv-resumen");
    document.querySelector(".mx-mov").hidden = !Movimientos.todos().length;
    if (l.length) r.innerHTML = `<p>${l.length} ${l.length === 1 ? "movimiento" : "movimientos"}</p><dl class="mx-tres">${[["Gastos", s("gasto"), ""], ["Ingresos", s("ingreso"), "entra"], ["A deudas", s("pagoDeuda"), ""], ["A tarjetas", s("pagoTarjeta"), ""]].filter(x => x[1] > 0).map(x => `<div><dt>${x[0]}</dt><dd class="${x[2]}">${dinero(x[1])}</dd></div>`).join("")}</dl>`;
    Piel.iconos();
    [...$("mv-mes").options].forEach(o => { o.textContent = o.textContent.charAt(0).toUpperCase() + o.textContent.slice(1); });
    // El día ya está en el título del grupo: en la fila solo queda la nota
    document.querySelectorAll("#mv-lista .mov-detalle").forEach(d => {
      const t = d.firstChild; if (!t || t.nodeType !== 3) return;
      t.data = t.data.trim().replace(/^(Hoy|Ayer|[A-ZÁÉ][a-záé]{2} \d{1,2} [a-z]{3,4})( · |$)/, "");
      if (!d.textContent.trim()) d.hidden = true;
    });
  },

  // ---------- A dónde va ----------
  armarResumen() {
    const m = $("pantalla-resumen"), cats = this.sec("r-categorias"), sel = m.querySelector(".selector"), cuadra = this.sec("r-ultimo");
    [["semana", "Semana"], ["mes", "Mes"], ["cuatro", "4 semanas"]].forEach(([p, t]) => { const b = sel.querySelector(`[data-periodo="${p}"]`); b.setAttribute("aria-label", b.textContent); b.textContent = t; });
    cats.before(this.el('<section id="mx-salio" class="tarjeta"></section>'));
    $("r-totales").hidden = true; cats.append($("r-tendencia-nota"));
    const ci = $("abrir-cierre"); ci.className = "mx-ir"; ci.innerHTML = `<span><b>Cierre del mes</b><small>Cómo quedó y contra el mes pasado</small></span>`; cats.after(ci);
    cuadra.classList.add("mx-cuadra");
    const f = this.el('<div class="fila-cobre"></div>'), i = $("r-dinero"); i.before(f); f.append(i, $("r-revisar")); $("r-partes").after($("r-resultado"), $("r-acciones"));
    i.placeholder = "0.00";
  },
  resumen() {
    if ($("pantalla-resumen").hidden) return;
    const c = Resumen.calcular(Resumen.periodo), sale = redondear(c.totalGastado + c.pagosDeudas);
    $("mx-salio").innerHTML = `<p class="dx-k">${{ semana: "Esta semana salieron", mes: "Este mes salieron", cuatro: "En 4 semanas salieron" }[Resumen.periodo]}</p><p class="dx-cifra">${dinero(sale)}</p>
      <dl class="mx-tres"><div><dt>Gastos</dt><dd>${dinero(c.totalGastado)}</dd></div><div><dt>A deudas</dt><dd>${dinero(c.pagosDeudas)}</dd></div><div><dt>Entró</dt><dd class="entra">${dinero(c.ingresos)}</dd></div></dl>`;
    document.querySelectorAll("#r-categorias > li").forEach(li => {
      const n = li.querySelector(".deuda-nombre").textContent, x = this.el('<div class="mx-cat"></div>');
      x.append(...li.childNodes); li.append(this.el(this.icono(n)), x);
      if (li.className.trim() === "cat") li.classList.add("sin-tope");
    });
  },
  cuadra() {
    const p = Dinero.pasoAPaso(), rev = Almacen.leerRevision();
    $("r-ultimo").innerHTML = `<span class="dx-k">La app dice que tienes</span><span class="dx-cifra">${Futuro.plata(p.total)}</span><span>${rev && rev.momento ? `Lo contaste ${Resumen.hace(rev.momento)}: ${dinero(rev.monto)}.` : "Todavía no lo has contado."}${p.inicial ? ` Corregiste tu dinero a ${dinero(p.inicial.monto)} el ${Resumen.momentoTexto(p.inicial.momento)}.` : ""}</span>`;
  },

  // ---------- Cierre del mes ----------
  cierre() {
    const c = $("cm-contenido"), s1 = c.querySelector(".tarjeta"), f = s1 && s1.querySelector(":scope > .cm-f"); if (!f) return;
    const b = f.querySelector("b"), t = f.querySelector("span").textContent.replace(" (lo registrado)", ""), tramo = s1.querySelector("h2 .opcional");
    f.remove(); s1.querySelector("h2").replaceWith(this.el(`<h2 class="dx-k">${t}${tramo ? " " + tramo.textContent : ""}</h2>`));
    b.classList.add("dx-cifra"); s1.querySelector("h2").after(b);
    c.querySelectorAll(".cm-cat").forEach(x => {
      const k = x.querySelector(".cm-fila b").textContent, d = this.el('<div class="mx-cat"></div>'); d.append(...x.childNodes); x.append(this.el(this.icono(k)), d);
      const s = d.querySelector("small"); // "que del 1 al 28 de noviembre" ya lo dice el título
      if (s && !s.children.length) s.textContent = s.textContent.replace(/ que (del 1 al \d+ de|en) [a-záéíóú]+(?= \(|$)/i, "").replace(/ %\)/, "\u00a0%)");
    });
  },

  // ---------- Plan y sobres ----------
  armarPlan() {
    const so = this.sec("p-sobres"), se = this.sec("p-semana"), ing = this.sec("p-ingreso-origen"), col = this.sec("p-colchon");
    so.prepend(this.el('<div id="mx-apartar" class="tarjeta"></div>')); $("mx-apartar").append($("apartar-texto"), $("apartar"));
    ing.before(se); // primero cómo va la semana, luego de dónde sale el ingreso
    col.classList.add("mx-col"); col.querySelector("h2").insertAdjacentHTML("afterend", '<p class="dx-cifra" id="mx-colchon"></p>');
    col.querySelector(".resumen").hidden = true; $("mx-colchon").after(col.querySelector(".barra"), $("p-barra-texto"));
  },
  plan() {
    const ap = Plan.cuantoApartar(Plan._sem), hay = redondear(ap.renta + ap.servicios), t = $("apartar-texto"), caja = $("mx-apartar");
    caja.querySelectorAll(".dx-k, .dx-cifra").forEach(x => x.remove());
    caja.insertAdjacentHTML("afterbegin", hay > 0.005 ? `<p class="dx-k">Por apartar esta semana</p><p class="dx-cifra">${dinero(hay)}</p>` : '<p class="dx-k">Por apartar esta semana</p><p class="dx-cifra bien">Nada, ya está</p>');
    if (hay > 0.005 && !$("apartar").disabled) { t.textContent = `${[ap.renta > 0.005 ? `${dinero(ap.renta)} para la renta` : "", ap.servicios > 0.005 ? `${dinero(ap.servicios)} para servicios` : ""].filter(Boolean).join(" y ")}.`; }
    $("apartar").textContent = "Apartar"; $("apartar").hidden = !(hay > 0.005);
    document.querySelectorAll("#p-sobres .p-sobre").forEach(s => {
      const n = s.querySelector(".sobre-nombre").textContent, x = this.el('<div class="mx-cat"></div>');
      x.append(...s.childNodes); s.append(this.el(n === "Renta" ? this.icono("Renta") : n === "Servicios" ? this.icono("Luz") : `<span class="px-ico">${Piel.ic(this.ESCUDO)}</span>`), x);
    });
    $("p-semana").prepend($("p-semana").querySelector(".p-reparto"), ...$("p-semana").querySelectorAll(":scope > .pc-hueco"));
    const s = Almacen.leerPlan ? Number($("p-colchon").value) || 0 : 0; $("mx-colchon").textContent = dinero(s);
  },

  // ---------- Consejero ----------
  armarConsejero() {
    const m = $("pantalla-consejero"), nota = this.sec("cj-nota"), duda = this.sec("cj-pregunta"), com = this.sec("cj-comentarios");
    com.before(nota, duda); // primero lo que haces tú; los comentarios viejos, al final
    m.querySelectorAll("[data-sec]").forEach(s => s.classList.add("mx-cj"));
  },
  consejero() {
    if ($("pantalla-consejero").hidden) return;
    const c = Consejero.leer(), inf = $("cj-informe"), op = inf.querySelector(":scope > .opcional");
    this.sec("cj-informe").querySelector("h2").textContent = op ? op.textContent : "Lo más importante"; // de cuándo es, a la vista
    const pr = document.querySelector("#cj-pasos .cj-prioridades"), ps = document.querySelector("#cj-pasos .cj-pasos-lista");
    const sub = document.querySelector("#cj-pasos .cj-sub"); if (sub) sub.remove();
    if (ps) ps.querySelectorAll(".cj-paso").forEach(li => { const o = li.querySelector(".opcional"); if (o) { o.textContent = o.textContent.replace(/^ · /, ""); li.prepend(o); } });
    if (pr && ps) { const d = this.el(`<details class="cj-mas mx-orden"><summary>El plan en orden (${pr.children.length})</summary></details>`); pr.before(d); d.append(pr); }
    document.querySelectorAll("#cj-reglas > li").forEach(li => {
      const n = li.querySelector(".cj-regla > span:first-child"), q = li.querySelector(":scope > .opcional"); if (!n) return;
      const x = n.textContent.match(/^(.*?)\s*(\(.*\))?\s*$/s); if (x && x[2] && !/[()]/.test(x[2].slice(1, -1))) n.innerHTML = `${escapar(x[1])}<small>${escapar(x[2].slice(1, -1))}</small>`; else n.innerHTML = escapar(Poses.limpio(n.textContent)) + `<small>${escapar(n.textContent)}</small>`;
      if (q) { const d = this.el('<details class="cj-mas"><summary>Por qué este tope</summary></details>'); q.before(d); d.append(q); }
    });
    ["cj-comentarios", "cj-notas"].forEach(id => { // los 2 más nuevos a la vista, el resto plegado
      const cs = [...$(id).children]; if (cs.length <= 3) return;
      const li = this.el(`<li><details class="cj-mas"><summary>Ver anteriores (${cs.length - 2})</summary><ul class="movimientos cj-lista"></ul></details></li>`); li.querySelector("ul").append(...cs.slice(2)); $(id).append(li);
    });
    const f = this.sec("cj-fuera"); f.classList.toggle("mx-nada", !!$("cj-fuera").querySelector(".ayuda"));
  },

  // ---------- Datos fijos ----------
  armarDatos() {
    const h = this.sec("df-historial"); h.querySelector("h2").remove(); h.className = "tarjeta dx-filas"; h.append(this.fila("mx-hist", "Historial de cambios", "", $("df-historial")));
    $("df-secciones").classList.add("mx-secs");
    document.querySelector("#pantalla-datosfijos > .estado").textContent = "Lo que cambies aplica desde la fecha que elijas. Lo que ya pasó no se recalcula.";
  },
  datos() {
    if ($("pantalla-datosfijos").hidden) return;
    const v = id => { const c = DatosFijos.campo(id); return DatosFijos.texto(c, DatosFijos.valorHoy(c)); };
    const dato = { ingresos: () => `${v("pagoPorHora")} la hora`, prestamos: () => `Amigo: ${v("amigoSaldo")}`, colchon: () => `Meta: ${v("colchonMeta")}`, comida: () => `Súper: ${v("comidaNormal")}` };
    const D = { ingresos: ["entra", '<path d="M17 7 7 17M15 17H7V9"/>'], prestamos: ["otro", Debo.PERSONA], colchon: ["otro", this.ESCUDO], comida: ["comida", Nav.ICONOS_CAT["Súper"]] };
    document.querySelectorAll("#df-secciones > details").forEach(d => {
      const k = d.dataset.dfSeccion, s = d.querySelector("summary"); d.classList.remove("tarjeta");
      s.innerHTML = `<span class="px-ico i-${D[k][0]}">${Piel.ic(D[k][1])}</span><h2>${s.textContent.trim()}</h2><b>${escapar(dato[k]())}</b>`;
    });
    const n = $("df-historial").querySelectorAll("li").length; $("mx-hist").querySelector("summary b").textContent = n || "Nada";
  },

  // ---------- Respaldo ----------
  armarRespaldo() {
    const sy = this.sec("sy-ahora"), re = this.sec("descargar-respaldo"), ca = $("candado-tarjeta"), pa = $("papelera"), csv = this.sec("bajar-csv"), mas = document.querySelector("#pantalla-respaldo > .mas-opciones");
    sy.prepend($("sy-estado"), $("sy-detalle")); sy.classList.add("mx-sync"); sy.querySelector("h2").after(...[]);
    const filas = this.el('<section class="tarjeta dx-filas mx-resp"></section>'); re.after(filas);
    const mete = (s, id, t) => { s.querySelector("h2").remove(); const d = this.fila(id, t, "", ...s.childNodes); s.className = ""; s.append(d); return s; };
    filas.append(mete(ca, "mx-candado", "Candado"), pa, $("copias"), mete(csv, "mx-csv", "Para una hoja de cálculo"), mas);
    pa.className = "papelera"; mas.className = "mas-opciones";
    pa.querySelector("summary").innerHTML = '<span>Borrados recientes</span><b id="papelera-cuenta"></b>'; mas.querySelector("summary").innerHTML = "<span>Copiar o cargar un respaldo</span><b></b>";
  },
  respaldo() {
    const b = document.querySelector("#mx-candado > summary b"); b.textContent = !$("candado-quitar-ajuste").hidden ? "Activado" : !$("candado-activar").hidden ? "Apagado" : "No disponible";
  },

  // ---------- Mi progreso y logros ----------
  armarProgreso() {
    const yo = () => { const c = document.querySelector("#pantalla-progreso .xp-pg-cabeza"), v = c.querySelector(".px-yo"); if (v) v.remove(); c.insertAdjacentHTML("beforeend", Poses.img("racha", "Tú")); };
    yo(); window.addEventListener("personaje-cambio", yo);
    const l = $("xp-pg-logros").closest("section"); l.classList.add("mx-logros");
  },
  progreso() {
    $("xp-pg-temas").querySelectorAll('button[data-tema="menta"] b').forEach(b => { b.textContent = "Azul"; });
    document.querySelectorAll("#xp-pg-iconos .xp-candado").forEach(c => { c.innerHTML = Piel.ic('<rect x="5.5" y="10.5" width="13" height="9" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'); });
  },

  iniciar() {
    this.hoja(); this.armarMovimientos(); this.armarResumen(); this.armarPlan(); this.armarConsejero(); this.armarDatos(); this.armarRespaldo(); this.armarProgreso();
    this.tras(Movimientos, "mostrar", () => this.movimientos());
    this.tras(Resumen, "mostrar", () => this.resumen()); this.tras(Resumen, "mostrarUltimaRevision", () => this.cuadra());
    this.tras(Cierre, "mostrar", () => this.cierre());
    this.tras(Plan, "mostrar", () => this.plan());
    this.tras(Consejero, "mostrar", () => this.consejero());
    this.tras(DatosFijos, "mostrar", () => this.datos());
    this.tras(Respaldo, "mostrar", () => this.respaldo());
    this.tras(Xp, "pintarProgreso", () => this.progreso());
    this.respaldo();
  }
};
if (Datos.actual && !Sync.soloVer()) { try { MasPiel.iniciar(); } catch (e) { console.error(e); } } // si algo del diseño falla, la app sigue funcionando
