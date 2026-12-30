/*
 * SUAVE: cómo suben y cambian de alto las ventanas de abajo. Solo movimiento: no abre, no cierra ni guarda nada.
 * 1. Al abrir: primero se dibuja fuera de la pantalla y después sube. Si empezaba a subir mientras se dibujaba,
 *    el iPhone perdía los primeros cuadros y se veía un brinco.
 * 2. Al cambiar de vista dentro de la misma ventana: se desliza de un alto al otro, en vez de saltar.
 * Con "Reducir movimiento" no se anima.
 */
const Suave = {
  MS: 560,
  get CURVA() { const c = getComputedStyle(document.documentElement).getPropertyValue("--resorte").trim(); return CSS.supports("transition-timing-function", c) ? c : "ease-in-out"; },
  quieto() { return innerWidth >= 900 || matchMedia("(prefers-reduced-motion: reduce)").matches; },

  sube(v) {
    const c = v.querySelector(".hoja-caja, .ventana-caja"); if (!c || this.quieto()) return;
    c.style.transition = "none"; c.style.transform = "translateY(100%)";
    let ya = false; const va = () => { if (ya) return; ya = true; c.style.transition = c.style.transform = ""; };
    requestAnimationFrame(() => requestAnimationFrame(va)); // un cuadro para dibujarla y el siguiente para subir
    setTimeout(va, 250); // si el teléfono no da cuadros, que nunca se quede abajo
  },

  // "hacer" cambia lo de adentro; la ventana llega deslizándose a su nuevo alto
  cambia(c, hacer) {
    const antes = c.getBoundingClientRect(); hacer();
    if (this._a) { this._a.cancel(); this._a = null; }
    if (this.quieto() || !(antes.height > 0)) return;
    const d = c.getBoundingClientRect().top - antes.top; if (Math.abs(d) < 2) return;
    // Si queda más baja, debajo se vería un hueco mientras baja: lo tapa una sombra de su mismo color
    const tapa = `0 ${Math.max(0, Math.ceil(d))}px 0 0 ${getComputedStyle(c).backgroundColor}`;
    this._a = c.animate([{ transform: `translateY(${-d}px)`, boxShadow: tapa }, { transform: "none", boxShadow: tapa }], { duration: this.MS, easing: this.CURVA });
  },

  iniciar() {
    // Se entera sola de cada ventana que se abre, antes de que se pinte
    const o = new MutationObserver(l => l.forEach(m => { if (m.oldValue !== null && !m.target.hidden) this.sube(m.target); }));
    document.querySelectorAll(".hoja, .ventana").forEach(v => o.observe(v, { attributes: true, attributeFilter: ["hidden"], attributeOldValue: true }));
  }
};
Suave.iniciar();
