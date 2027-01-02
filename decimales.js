/*
 * DECIMALES: en todo campo de dinero (data-plata) el punto se pone solo mientras escribes, como en Anotar: 997 → 9.97 · 20000 → 200.00.
 * Un campo nuevo de dinero lleva: data-plata type="text" inputmode="numeric". Las horas, los días y los porcentajes no lo llevan.
 * Solo cambia lo que se ve en el campo mientras se escribe: no calcula ni guarda.
 */
const Decimales = {
  poner(t) { const d = String(t).replace(/\D/g, "").replace(/^0+/, "").slice(0, 9); return d === "" ? "" : d.padStart(3, "0").replace(/(\d{2})$/, ".$1"); },

  // Un número ya escrito o pegado: "1,250" · "12,50" · "$200". Si no se entiende, null
  leer(t) {
    let s = String(t).replace(/[^\d.,]/g, ""); const i = Math.max(s.lastIndexOf("."), s.lastIndexOf(",")), cola = s.length - i - 1;
    if (i >= 0) s = cola === 1 || cola === 2 ? s.slice(0, i).replace(/[.,]/g, "") + "." + s.slice(i + 1) : s[i] === "." && cola > 3 ? s.replace(/,/g, "") : s.replace(/[.,]/g, "");
    return s !== "" && isFinite(Number(s)) ? Number(s).toFixed(2) : null;
  },

  alFinal(i) { i.setSelectionRange(i.value.length, i.value.length); },

  iniciar() {
    const es = e => e.target.matches && e.target.matches("input[data-plata]");
    // Al entrar, lo que ya había queda con sus dos decimales: si no, "50" y un 5 más darían 5.05
    document.addEventListener("focusin", e => { if (!es(e) || e.target.value.trim() === "") return; const n = Number(e.target.value); if (n >= 0 && isFinite(n)) e.target.value = n.toFixed(2); });
    // Antes que los demás: cada pantalla ya lee el número con su punto. Lo que pone la app (no la persona) viene completo y no se toca
    document.addEventListener("beforeinput", e => { if (es(e)) this._antes = e.target.value; }, true);
    document.addEventListener("input", e => {
      if (!es(e) || !e.isTrusted) return;
      const i = e.target, pegado = !/^(insertText|delete)/.test(e.inputType || "insertText") && this.leer(i.value);
      const cero = /0/.test(i.value) && !/^delete/.test(e.inputType || ""); // un cero escrito vale: una cuenta puede tener $0
      // Con el cursor en medio, borrar quitaba solo el punto y volvía a salir: se quita el último número
      const n = t => t.replace(/\D/g, ""); if (/^deleteContentB/.test(e.inputType || "") && n(i.value) === n(this._antes || "")) i.value = n(i.value).slice(0, -1);
      i.value = this.poner(pegado || i.value) || (cero ? "0.00" : "");
      this.alFinal(i); this._puso = i.value;
    }, true);
    // Hay pantallas que vuelven a escribir el campo mientras tecleas: 6.50 quedaba en 6.5 y el cero siguiente se perdía
    window.addEventListener("input", e => { const i = e.target; if (es(e) && e.isTrusted && i.value !== this._puso && i.value !== "" && Number(i.value) === Number(this._puso)) { i.value = this._puso; this.alFinal(i); } });
    // Como el valor lo escribe la app, el iPhone no avisa ("change") al salir del campo y la pantalla no se enteraba. Si no avisó, se avisa aquí
    document.addEventListener("input", e => { if (es(e) && e.isTrusted) this._sinAvisar = e.target; });
    document.addEventListener("change", e => { if (e.target === this._sinAvisar) this._sinAvisar = null; }, true);
    document.addEventListener("focusout", e => { const i = e.target; if (i !== this._sinAvisar) return; this._sinAvisar = null; if (i.isConnected) i.dispatchEvent(new Event("change", { bubbles: true })); });
    // Los números se corren desde la derecha: el cursor va siempre al final, aunque se toque en medio. Lo seleccionado se respeta
    document.addEventListener("click", e => { if (es(e) && e.target.selectionStart === e.target.selectionEnd) this.alFinal(e.target); }, true);
  }
};
Decimales.iniciar();
