/* PIEL NEGRA: cambia cómo se ve la app. No hace cuentas: todo sale de Plan, Proyeccion y Explica. */
const Piel = {
  ic(d) { return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; },

  // Los próximos 7 días: cobros, pagos y si ese día te falta
  semana(sem) {
    const N = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    return Array.from({ length: 7 }, (_, i) => {
      const f = Jornadas.sumarDias(hoy(), i), d = sem.pr.porDia[f] || { lineas: [], saldoFin: 0 };
      const cobra = d.lineas.some(l => l.monto > 0), paga = d.lineas.some(l => l.monto < 0 && l.tipo === "pago"), falta = d.saldoFin < -0.005;
      const di = [cobra ? "cobras" : "", paga ? "hay pagos" : "", falta ? "te falta dinero" : ""].filter(Boolean).join(", ");
      return `<button type="button" class="px-dia${i ? "" : " es-hoy"}${falta ? " falta" : ""}" data-p-dia="${f}" aria-label="${i ? Futuro.dia(f) : "Hoy"}${di ? ": " + di : ""}. Ver el día"><span>${i ? N[new Date(f + "T12:00").getDay()] : "Hoy"}</span><b>${+f.slice(8)}</b><i>${cobra ? '<u class="cobra"></u>' : ""}${paga ? '<u class="paga"></u>' : ""}</i></button>`;
    }).join("");
  },

  hoy() {
    const caja = $("inicio-semana"); if (!caja || caja.hidden) return;
    let s = document.getElementById("piel-semana"), t = document.getElementById("piel-pers");
    if (!s) {
      caja.insertAdjacentHTML("beforebegin", '<div id="piel-semana" class="px-semana" role="group" aria-label="Tus próximos 7 días"></div>');
      caja.querySelector(".kpis").insertAdjacentHTML("beforeend", '<div id="piel-pers" class="px-pers"></div>');
      caja.insertAdjacentHTML("afterend", `<div id="piel-rapidos" class="px-rapidos" role="group" aria-label="Anotar rápido">${[["gasto", "Gasté", '<path d="M7 17 17 7M9 7h8v8"/>'], ["ingreso", "Me pagaron", '<path d="M17 7 7 17M15 17H7V9"/>'], ["pagoDeuda", "Pagué deuda", '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M3 10h18"/>'], ["ysi", "¿Y si…?", '<path d="M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .9-1 1.7"/><path d="M12 17.5v.1"/>']].map(([k, n, d]) => `<button type="button" data-p-rap="${k}"><span>${this.ic(d)}</span>${n}</button>`).join("")}</div>`);
      s = document.getElementById("piel-semana"); t = document.getElementById("piel-pers");
    }
    const sem = Plan.semanaReal(), [p, dice] = Poses.actual(sem), sp = Plan.sinPlan(); // v156: lo que debes y no está en la cuenta
    s.innerHTML = this.semana(sem);
    const kl = caja.querySelector("#kpi-semana .kpi-libre") || caja.querySelector(".kpi-libre"); // guardado antes de redibujar el globo
    t.innerHTML = `<div class="px-dice"><div class="px-globo"><p>${escapar(dice.trim())}</p></div>${p === "falta" ? '<button type="button" class="px-cubrir" data-cubrir>¿Cómo lo cubro?</button>' : ""}${sp.total > 0.005 ? `<button type="button" class="px-debes" data-debes="${escapar(sp.lista[0].id)}">Debes ${dinero(sp.total)} sin un pago planeado</button>` : ""}</div>${Poses.img(p, "Tú: " + Poses.TODAS[p])}`;
    t.querySelector(".px-globo").prepend(kl); // "Puedes gastar" lo dice tu personaje, con su motivo debajo
    caja.dataset.pose = p; kl.toggleAttribute("data-cero", !(sem.libre > 0.005));
    t.classList.toggle("sin-yo", !Poses.imagenes[p]);
    this.iconos();
  },

  // Íconos redondos en los pagos y movimientos; fecha corta; Editar y borrar salen al tocar la fila
  iconos() {
    const C = Nav.ICONOS_CAT, casa = C.Casa;
    const de = t => /renta/i.test(t) ? ["casa", casa] : /luz/i.test(t) ? ["luz", C.Luz] : /internet/i.test(t) ? ["net", C.Internet] : /tel[eé]fono/i.test(t) ? ["tel", C["Teléfono"]] : ["otro", '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M3 10h18"/>'];
    document.querySelectorAll("#proximos-pagos > li:not(.px-ok)").forEach(li => { const n = li.querySelector(".mov-tipo"); if (!n) return; li.classList.add("px-ok"); const [k, d] = de(n.textContent); li.insertAdjacentHTML("afterbegin", `<span class="px-ico i-${k}">${this.ic(d)}</span>`); });
    document.querySelectorAll("#movimientos > li:not(.px-ok), #pantalla-movimientos ul.movimientos > li:not(.px-ok)").forEach(li => {
      const n = li.querySelector(".mov-tipo"), d = li.querySelector(".mov-detalle"); if (!n || !li.querySelector("[data-borrar]")) return;
      li.classList.add("px-ok");
      const m = n.textContent.trim().match(/^Gasto · (.+)$/), cat = m ? m[1] : n.textContent.trim() === "Renta" ? "Casa" : null;
      if (m && n.children.length === 0) n.textContent = cat;
      const k = { Comida: "comida", "Súper": "comida", "Comida a domicilio": "comida", Transporte: "viaje", Bebidas: "bebida", "Snacks y bebidas": "bebida", Luz: "luz", Internet: "net", "Teléfono": "tel", Casa: "casa" }[cat] || (cat || !/ingreso/i.test(n.textContent) ? "otro" : "entra");
      li.insertAdjacentHTML("afterbegin", `<span class="px-ico i-${k}">${this.ic(cat ? C[cat] || C.Otros : k === "entra" ? '<path d="M17 7 7 17M15 17H7V9"/>' : '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M3 10h18"/>')}</span>`);
      if (d && d.children.length === 0) d.textContent = d.textContent.replace(/(\d\d)\/(\d\d)\/(\d{4})/, (x, a, b, c) => { const f = `${c}-${b}-${a}`; return f === hoy() ? "Hoy" : f === Jornadas.sumarDias(hoy(), -1) ? "Ayer" : Futuro.diaCorto(f).replace(/^./, l => l.toUpperCase()); });
      if (li.parentElement.id === "movimientos" || li.closest("#mv-lista")) { // Hoy: cada movimiento es una tarjeta; sus botones van juntos abajo
        const acc = document.createElement("div"); acc.className = "px-acc"; acc.append(...li.querySelectorAll(".cambiar-tipo, .borrar")); li.append(acc);
        li.querySelector(".borrar").textContent = "Borrar";
      }
      li.tabIndex = 0; li.setAttribute("role", "button"); li.setAttribute("aria-expanded", "false");
    });
  },

  iniciar() {
    const mostrar = Inicio.mostrar;
    Inicio.mostrar = function () { const r = mostrar.apply(this, arguments); Piel.hoy(); return r; };
    // Si se abrió desde los botones de Hoy, cerrar vuelve a Hoy (no al menú de Anotar)
    const cerrar = Nav.cerrarHoja; let directo = false;
    Nav.cerrarHoja = function (volver) { const v = volver && !directo; directo = false; return cerrar.call(this, v); };
    new MutationObserver(() => this.iconos()).observe(document.body, { childList: true, subtree: true });
    // Buscar, junto a la campana
    $("campana").insertAdjacentHTML("beforebegin", `<button type="button" class="campana px-buscar" data-p-buscar aria-label="Buscar en tus movimientos">${this.ic('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>')}</button>`);
    document.querySelector('.nav-item[data-nav="futuro"] svg').innerHTML = '<path d="M4 17l5-6 4 3.5L20 6"/><path d="M15 6h5v5"/>';
    $("nav-registrar").insertAdjacentHTML("beforeend", '<span class="px-anotar">Anotar</span>');
    const T = { cuentas: ["viaje", Cuentas.BANCO], movimientos: ["viaje", '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'], resumen: ["comida", '<path d="M5 20V11M12 20V4M19 20v-6"/>'], plan: ["luz", '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7 8 6.5L20 7"/>'], consejero: ["tel", '<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>'], datosfijos: ["otro", '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'], progreso: ["casa", '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.500 9.700l5.900-.8z"/>'], respaldo: ["net", '<path d="M7 18.500a4.500 4.500 0 0 1-.5-9 6 6 0 0 1 11.500 1.500 3.800 3.800 0 0 1-.5 7.500z"/>'] };
    document.querySelectorAll(".hoja-tiles [data-nav], .hoja-lista [data-nav], .hoja-lista [data-cu]").forEach(b => { const t = T[b.dataset.nav || "cuentas"], i = b.querySelector(".tile-ico"); if (t && i) { i.className = "px-ico i-" + t[0]; i.innerHTML = this.ic(t[1]); } });
    const abre = li => { const v = li.classList.toggle("abierta"); li.setAttribute("aria-expanded", v); };
    document.addEventListener("click", e => {
      const d = e.target.closest("[data-p-dia]"); if (d) { Futuro._pr = Plan.semanaReal().pr; Futuro._prLargo = null; return Futuro.abrirDia(d.dataset.pDia); } // la misma cuenta de la tira, aunque no hayas abierto Futuro
      if (e.target.closest("[data-p-buscar]")) return Nav.ir("movimientos");
      const q = e.target.closest("[data-p-rap]");
      if (q) { if (q.dataset.pRap === "ysi") return document.querySelector('[data-registrar="ysigasto"]').click(); Nav.abrirHoja("registrar", q.dataset.pRap); directo = true; return; }
      const li = e.target.closest("li.px-ok:not(.pago-fila)"); if (li && !e.target.closest("button")) abre(li);
    });
    document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("li.px-ok:not(.pago-fila)")) { e.preventDefault(); abre(e.target); } });
    document.addEventListener("click", e => { const b = e.target.closest("[data-debes]"); if (!b) return; if (typeof Debo !== "undefined") Debo.abiertas.add(b.dataset.debes); Nav.ir("deudas"); const d = $("dx-" + b.dataset.debes); if (d) d.scrollIntoView({ block: "center" }); });
    window.addEventListener("personaje-cambio", () => this.hoy());
    this.hoy();
  }
};
if (Datos.actual && !Sync.soloVer()) { try { Piel.iniciar(); } catch (e) { console.error(e); } } // si algo del diseño falla, la app sigue funcionando
