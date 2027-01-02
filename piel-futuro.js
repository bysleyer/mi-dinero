/* FUTURO: ordena Mi dinero, Metas y Días trabajados. No hace cuentas: usa las que ya dejó hechas Futuro (_prLargo), Planeados y Calendario. */
const FuturoPiel = {
  BOLSA: '<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/>', ESCUDO: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3Z"/>', META: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  ico(c, d) { return `<span class="px-ico i-${c}">${Piel.ic(d)}</span>`; },

  armar() {
    const m = $("pantalla-futuro");
    m.querySelector(".pestanas").remove(); m.querySelectorAll("[data-sec]").forEach(s => s.removeAttribute("data-sec"));
    const graf = $("fu-grafica").closest("section"), cal = $("fu-mes").closest("section");
    graf.classList.add("fx-graf"); $("fu-grafica").hidden = $("fu-leyenda").hidden = true; // el dueño: "la gráfica no me aporta nada" 
    graf.querySelector("h2").remove(); graf.insertAdjacentHTML("afterbegin", '<div id="fx-cifra" aria-live="polite"></div>');
    const acc = document.createElement("div"); acc.className = "fx-acc"; $("fu-ysi").textContent = "¿Y si…?"; $("fu-ysi").setAttribute("aria-label", "¿Y si…? Probar antes de decidir"); acc.append($("fu-ysi"), $("fu-libre"));
    const h = document.createElement("h2"); h.className = "fx-h"; h.textContent = "Tus preguntas";
    const h2 = h.cloneNode(); h2.textContent = "Día por día"; cal.classList.add("fx-cal");
    const nota = $("fu-mes").querySelector(".estado"), d = document.createElement("details"); d.className = "fx-que"; d.innerHTML = "<summary>¿Qué significa cada color?</summary>"; nota.replaceWith(d); d.append(nota);
    nota.innerHTML = nota.innerHTML.replace("azul ◇", "borde azul ◇");
    $("fu-tarjetas").classList.add("tarjeta");
    m.append(graf, acc, h2, cal, $("fu-colchon"), $("fu-arrastre"), h, $("fu-tarjetas"));
    // Metas: agregar y probar van juntos, debajo de la lista
    const sim = $("pl-ysigasto").closest("section"), a2 = document.createElement("div"); a2.className = "fx-acc fx-acc-metas"; a2.append($("pl-agregar"), $("pl-ysigasto")); sim.replaceWith(a2); $("pl-lista").closest("section").classList.add("fx-metas");
    // Días trabajados: primero lo que ganaste, luego el mes
    const p = $("pantalla-calendario"), mes = $("cal-mes").closest("section"), lib = $("cal-libres").closest("section");
    mes.classList.add("fx-mes"); p.insertBefore(mes, p.querySelector(".cal-tarjeta")); p.querySelector(".cal-tarjeta").querySelector(".cal-titulo").after($("cal-hoy")); $("cal-hoy").textContent = "Hoy";
    $("abrir-libres").textContent = "+ Agregar"; const c = document.createElement("div"); c.className = "fx-cab"; c.append(lib.querySelector("h2"), $("abrir-libres")); lib.prepend(c);
    lib.insertAdjacentHTML("beforeend", '<details class="fx-que" id="fx-pasados" hidden><summary></summary><ul class="movimientos"></ul></details>');
  },

  dinero() {
    if ($("pantalla-futuro").hidden || !Futuro._prLargo) return;
    const pr = Futuro._prLargo, f = Futuro.fechas(pr).find(x => pr.porDia[x].saldoFin < -0.005); // la misma respuesta que "¿Cuándo me quedo sin dinero?"
    // Lo que decía la gráfica y no la cifra: qué día deja de faltarte
    const sale = f && Futuro.fechas(pr).find(x => x > f && pr.porDia[x].saldoFin > -0.005);
    $("fx-cifra").innerHTML = f ? `<p class="dx-k">El ${Futuro.dia(f)} te faltan</p><p class="dx-cifra falta">${dinero(-pr.porDia[f].saldoFin)}</p><p class="fx-sale">${sale ? `El ${Futuro.dia(sale)} ya no te falta: te quedan <b>${dinero(pr.porDia[sale].saldoFin)}</b>` : "Sigue faltando en los próximos 3 meses"}</p>`
      : `<p class="dx-k">Próximos 3 meses</p><p class="dx-cifra bien">No te quedas sin dinero</p>`;
    // v156: lo que gastas sin planearlo no se resta aquí; se dice, con la misma semana normal de Tu consejero, Estrategia
    const fu = Motor.sinEsperar().semana;
    if (fu >= 1) $("fx-cifra").insertAdjacentHTML("beforeend", `<button type="button" class="fx-mas" data-fuera>Sueles gastar ${dineroCorto(Math.round(fu))} más por semana. Aquí no se resta</button>`);
    const t = $("fu-tarjetas"); t.firstElementChild.remove();
    t.querySelectorAll(".fu-pregunta").forEach(s => { s.classList.remove("tarjeta"); const g = s.querySelector(".fu-grande"); g.textContent = g.textContent.replace(/^No se alcanza en (\d+) años con estos números$/, "No se alcanza en $1 años"); });
    const co = $("fu-colchon"), atr = co.querySelector(".renta-atrasada"), renta = co.querySelector(".renta-linea");
    if (atr && renta) renta.append(atr);
    co.querySelectorAll(".mini-titulo").forEach(x => { const r = x.parentElement.classList.contains("renta-linea"); x.insertAdjacentHTML("beforebegin", this.ico(r ? "casa" : "otro", r ? Nav.ICONOS_CAT.Casa : this.ESCUDO)); });
  },

  // Las semanas que ya pasaron enteras salían vacías: no se dibujan
  recortarMes() {
    const g = $("fu-calendario"), pr = Futuro._prLargo, h = Jornadas.aFecha(Futuro.fechas(pr)[0]);
    // Los días del mes de al lado que caen en la misma semana también dicen cuánto queda (el 1 de enero no puede salir en gris si ese día falta)
    const ini = Plan.claveSemana(new Date(h.getFullYear(), h.getMonth() + Futuro.mesVista, 1));
    [...g.children].forEach((x, i) => {
      const f = Jornadas.sumarDias(ini, i), d = pr.porDia[f]; if (!d || !x.classList.contains("mv-fuera")) return;
      const s = d.saldoFin, color = s < -0.005 ? "fu-rojo" : s < Futuro.CERCA_DE_CERO ? "fu-amarillo" : "fu-verde", libre = Proyeccion.esLibre(f), cobro = d.lineas.some(l => l.tipo === "cheque");
      const vence = [...new Set(d.lineas.filter(l => l.tipo === "pago" && l.letra).map(l => l.letra))].join("");
      x.outerHTML = `<button class="dia ${color} fx-vecino${libre ? " libre" : ""}" data-fu-dia="${f}" aria-label="${Futuro.diaCorto(f)}: te quedan ${Futuro.plata(s)}${cobro ? ", cobras" : ""}${libre ? ", día libre" : ""}"><span class="dia-num">${Jornadas.aFecha(f).getDate()}${libre ? "<small>◇</small>" : ""}</span>${cobro ? '<span class="marca-cobro">$</span>' : ""}${vence ? `<span class="marca-vence">${vence}</span>` : ""}<span class="fu-saldo">${s < 0 ? "−" : ""}${Futuro.cifraCorta(Math.abs(s))}</span></button>`;
    });
    while (g.children.length > 7 && [...g.children].slice(0, 7).every(x => x.classList.contains("mv-fuera"))) for (let i = 0; i < 7; i++) g.firstElementChild.remove();
  },

  // Semana: arriba cómo termina; abajo solo los días en que entra o sale dinero. El detalle completo sigue al tocar el día.
  semana(pr) {
    const todos = Futuro.fechas(pr), lunes = Jornadas.sumarDias(Plan.claveSemana(Jornadas.aFecha(todos[0])), Futuro.semana * 7);
    const fs = [0, 1, 2, 3, 4, 5, 6].map(i => Jornadas.sumarDias(lunes, i)).filter(f => pr.porDia[f]); if (!fs.length) return;
    const i0 = todos.indexOf(fs[0]), antes = i0 > 0 ? pr.porDia[todos[i0 - 1]].saldoFin : pr.inicial, fin = pr.porDia[fs[fs.length - 1]].saldoFin;
    const lin = fs.flatMap(f => pr.porDia[f].lineas), suma = s => redondear(lin.filter(l => (l.monto >= 0) === s).reduce((t, l) => t + Math.abs(l.monto), 0));
    const plata = n => n < -0.005 ? `−${dinero(-n)}` : dinero(Math.max(0, n)), no = f => pr.noCaben.filter(x => x.fecha === f), con = fs.filter(f => pr.porDia[f].lineas.length || no(f).length), sin = fs.filter(f => !con.includes(f));
    const corto = f => Jornadas.aFecha(f).toLocaleDateString("es", { weekday: "short" }).replace(".", "");
    $("fu-sem-lista").innerHTML = `
      <li class="fs-res"><p class="dx-k">${fin < -0.005 ? "Al terminar la semana te faltan" : "Terminas la semana con"}</p><p class="fs-fin ${fin < -0.005 ? "falta" : ""}">${dinero(Math.abs(fin))}</p>
        <dl><div><dt>${Futuro.semana === 0 ? "Hoy tienes" : "Empiezas con"}</dt><dd>${plata(antes)}</dd></div><div><dt>Entra</dt><dd class="entra">+${dinero(suma(true))}</dd></div><div><dt>Sale</dt><dd>−${dinero(suma(false))}</dd></div></dl></li>` +
      con.map(f => { const d = pr.porDia[f], mal = d.saldoFin < -0.005; return `
      <li><button type="button" class="fs-dia" data-fu-dia="${f}" aria-label="${Jornadas.textoDia(f)}: ver el detalle">
        <span class="fs-fecha${f === hoy() ? " hoy" : ""}"><small>${corto(f)}</small><b>${Jornadas.aFecha(f).getDate()}</b></span>
        <span class="fs-cosas">${d.lineas.map(l => `<span class="fs-l"><span>${escapar(Poses.limpio(l.nombre))}</span><span class="${l.monto >= 0 ? "entra" : ""}">${l.monto >= 0 ? "+" : "−"}${dinero(Math.abs(l.monto))}</span></span>`).join("")}${no(f).map(x => `<span class="fs-l fs-no"><span>${escapar(x.nombre)}</span><span>No te cabe</span></span>`).join("")}
          <span class="fs-l fs-queda"><span>${mal ? "Te faltan" : "Te quedan"}</span><span class="${mal ? "falta" : ""}">${dinero(Math.abs(d.saldoFin))}</span></span></span></button></li>`; }).join("") +
      (sin.length ? `<li class="fs-nada">${con.length ? `Sin movimientos: ${sin.map(corto).join(", ")}` : "Esta semana no entra ni sale nada"}</li>` : "");
  },

  metas() {
    if ($("pantalla-planeados").hidden) return;
    document.querySelectorAll("#pl-lista > li.pl-item").forEach(li => {
      const c = li.querySelector(".deuda-cabeza"); if (!c || c.querySelector(".px-ico")) return;
      c.insertAdjacentHTML("afterbegin", li.classList.contains("meta") ? this.ico("net", this.META) : this.ico("otro", this.BOLSA));
      const m = li.querySelector(".marca-meta"); if (m) m.remove(); // aquí todas son metas
    });
  },

  mes() {
    if ($("pantalla-calendario").hidden) return;
    document.querySelectorAll("#cal-semanas .dia-horas").forEach(x => { x.textContent = x.textContent.replace(/^✓ /, "").replace(/^✕ no$/, "no").replace(/^◇ libre$/, "libre"); });
    const v = [...$("cal-mes").children].map(l => l.lastElementChild.textContent);
    $("cal-mes").closest("section").querySelector("h2").textContent = `Pago estimado de ${Calendario.MESES[Calendario.mes].toLowerCase()}`;
    let r = $("fx-resumen"); if (!r) { r = document.createElement("div"); r.id = "fx-resumen"; $("cal-mes").before(r); $("cal-mes").hidden = true; }
    r.innerHTML = `<p class="dx-cifra">${v[3]}</p><ul><li><b>${v[0]}</b> días trabajados</li><li><b>${v[1]}</b> sin trabajar</li><li><b>${v[2]}</b> en total</li></ul>`;
  },

  libres() { // los que ya pasaron se guardan; los que se pueden convertir en falta siguen a la vista
    const h = hoy(), ds = Almacen.leerDiasLibres(), caja = $("fx-pasados"), ul = caja.querySelector("ul"); ul.innerHTML = "";
    [...$("cal-libres").children].forEach(li => { const b = li.querySelector("[data-borrar-libre]"), d = b && ds.find(x => x.id === b.dataset.borrarLibre); if (d && (d.hasta || d.desde) < h && !li.querySelector("[data-convertir-libre]")) ul.append(li); });
    caja.hidden = !ul.children.length; caja.querySelector("summary").textContent = `Ya pasaron (${ul.children.length})`;
    if (!$("cal-libres").children.length) $("cal-libres").innerHTML = '<li class="vacio">No tienes días libres por venir.</li>';
  },

  iniciar() {
    this.armar();
    const tras = (o, n, f) => { const v = o[n]; o[n] = function () { const r = v.apply(this, arguments); f(); return r; }; };
    tras(Futuro, "mostrar", () => this.dinero()); tras(Futuro, "dibujarCalendario", () => this.recortarMes()); const ds = Futuro.dibujarSemana; Futuro.dibujarSemana = function (pr) { ds.call(this, pr); FuturoPiel.semana(pr); }; tras(Planeados, "mostrarLista", () => this.metas());
    tras(Calendario, "mostrar", () => this.mes()); tras(Calendario, "mostrarLibres", () => this.libres());
  }
};
if (Datos.actual && !Sync.soloVer()) { try { FuturoPiel.iniciar(); } catch (e) { console.error(e); } } // si algo del diseño falla, la app sigue funcionando
