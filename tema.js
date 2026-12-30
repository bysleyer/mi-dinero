/*
 * APARIENCIA: Automático (sigue al teléfono), Claro u Oscuro. Se elige en Más; en computadora, al final del menú.
 * Los colores están en tema.css: aquí solo se pone o se quita la clase "claro" en <html>.
 * Al abrir la pone arranque.js, para que no se vea un destello. Es de este aparato ("apariencia" en almacen.js).
 */
const Tema = {
  luz: matchMedia("(prefers-color-scheme: light)"),
  OPCIONES: [["auto", "Automático"], ["claro", "Claro"], ["oscuro", "Oscuro"]],
  elegido() { const v = Almacen.leer("apariencia"); return this.OPCIONES.some(o => o[0] === v) ? v : "auto"; },
  esClaro() { const v = this.elegido(); return v === "auto" ? this.luz.matches : v === "claro"; },

  pinta() {
    const claro = this.esClaro(), m = document.querySelector('meta[name="theme-color"]');
    document.documentElement.classList.toggle("claro", claro);
    if (m) m.content = claro ? "#f2f2f5" : "#070708";
    document.querySelectorAll("[data-apa]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.apa === this.elegido())));
  },
  // Se funde de uno a otro, si el teléfono puede y no pidió reducir movimiento
  cambia() {
    const igual = document.documentElement.classList.contains("claro") === this.esClaro();
    if (igual || document.hidden || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return this.pinta();
    const t = document.startViewTransition(() => this.pinta());
    [t.ready, t.finished].forEach(p => p.catch(() => {})); // si algo la corta, el color ya cambió
  },

  html() { return `<div class="apa" role="group" aria-label="Apariencia">${this.OPCIONES.map(o => `<button type="button" data-apa="${o[0]}">${o[1]}</button>`).join("")}</div>`; },
  iniciar() {
    const listas = document.querySelectorAll("#hoja-mas .hoja-lista"), ultima = listas[listas.length - 1], nav = $("nav");
    if (ultima) ultima.insertAdjacentHTML("afterend", `<div class="apa-caja"><b>Apariencia</b><small>Automático sigue el modo de tu teléfono</small>${this.html()}</div>`);
    if (nav) nav.insertAdjacentHTML("beforeend", `<div class="apa-nav"><b>Apariencia</b>${this.html()}</div>`);
    document.addEventListener("click", e => { const b = e.target.closest("[data-apa]"); if (b) { Almacen.guardar("apariencia", b.dataset.apa); this.cambia(); } });
    this.luz.addEventListener("change", () => this.cambia());
    document.addEventListener("visibilitychange", () => { if (!document.hidden) this.cambia(); }); // por si cambió con la app dormida
    this.pinta();
  }
};
Tema.iniciar();
