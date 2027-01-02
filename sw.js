/*
 * SERVICE WORKER - hace que la app funcione sin internet.
 * Guarda una copia de los archivos de la app en el teléfono.
 * Con internet: siempre trae la versión más nueva (y actualiza la copia).
 * Sin internet (o si la red tarda mucho): usa la copia guardada.
 * Solo guarda archivos de la app; nunca tus datos (esos están en el almacén del navegador).
 */
const CACHE = "mi-dinero-v161"; // mismo número que VERSION_APP en version.js
const ESPERA_RED_MS = 4000;     // si la red tarda más, se usa la copia guardada
const ARCHIVOS = [
  "./",
  "./index.html",
  "./estilos.css",
  "./tema.css",
  "./tema.js",
  "./ventanas.css",
  "./metas-plan.css",
  "./bote.css",
  "./vidrio.css",
  "./tocarpago.js",
  "./deslizar.js",
  "./gaste.js",
  "./gaste.css",
  "./decimales.js",
  "./piel.css",
  "./datos-ejemplo.js",
  "./version.js",
  "./almacen.js",
  "./cuentas.js",
  "./campos.js",
  "./app.js",
  "./plan.js",
  "./jornadas.js",
  "./patrones.js",
  "./deudas.js",
  "./liberado.js",
  "./acuerdos.js",
  "./movimientos.js",
  "./resumen.js",
  "./calendario.js",
  "./planeados.js",
  "./ysigasto.js",
  "./metas.js",
  "./metas-plan.js",
  "./pagos.js",
  "./alcanza.js",
  "./escenarios.js",
  "./proyeccion.js",
  "./mover.js",
  "./futuro.js",
  "./colchon.js",
  "./datosfijos.js",
  "./pagosfijos.js",
  "./prestamo.js",
  "./acuerdo.js",
  "./sincronizar.js",
  "./nav.js",
  "./ordenhoy.js",
  "./explica.js",
  "./cubrir.js",
  "./avisos.js",
  "./consejero.js",
  "./mensajes.js",
  "./logros.js",
  "./xp.js",
  "./poses.js",
  "./piel.js",
  "./piel-debo.js",
  "./piel-futuro.js",
  "./piel-mas.js",
  "./motor.js",
  "./estratega.js",
  "./estratega.css",
  "./frases.js",
  "./avisosfono.js",
  "./avisosfono.css",
  "./cuentas.css",
  "./suave.js",
  "./cuentas-pantalla.js",
  "./aportes.js",
  "./comisiones.js",
  "./bote.js",
  "./bote3d.js",
  "./bote-pantalla.js",
  "./barra.css",
  "./barra.js",
  "./arranque.js",
  "./papelera.js",
  "./respaldo.js",
  "./candado.js",
  "./manifest.json",
  "./iconos/icono-180.png",
  "./iconos/icono-192.png",
  "./iconos/icono-512.png"
];

self.addEventListener("install", e => {
  // "reload": baja los archivos del servidor, no de la memoria del navegador
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(claves => Promise.all(claves.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  // Solo archivos de la propia app; nada de otros sitios.
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const guardado = () => cache.match(req, { ignoreSearch: true });
    // Respuesta buena = ok y, si es código/estilos/datos, que no sea una página HTML
    // (un portal cautivo contesta 200 con HTML en lugar del .js o .css)
    const esCodigo = /\.(js|css|json)$|manifest/i.test(new URL(req.url).pathname);
    const buena = r => !!r && r.ok && !(esCodigo && /text\/html/i.test(r.headers.get("content-type") || ""));
    try {
      // Primero la red ("no-cache": pregunta al servidor si hay versión nueva)
      const red = fetch(req, { cache: "no-cache" }).then(resp => {
        if (buena(resp)) cache.put(req, resp.clone());
        return resp;
      });
      const tarde = new Promise(resolver => setTimeout(resolver, ESPERA_RED_MS, null));
      const resp = await Promise.race([red, tarde]);
      if (buena(resp)) return resp;
      // Red lenta, con error (503/404...) o con un portal: copia guardada si existe
      const copia = await guardado();
      if (copia) return copia;
      return resp || (await red); // sin copia: lo que conteste la red, como último recurso
    } catch (err) {
      const copia = await guardado();
      if (copia) return copia;
      throw err;
    }
  })());
});

// ---------- Notificaciones (avisosfono.js) ----------
// Llega una señal vacía: el aviso ya está escrito en este teléfono. El iPhone exige mostrar siempre uno.
const cosas = (modo, f) => new Promise((si, no) => {
  const r = indexedDB.open("midinero-avisos", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("cosas");
  r.onerror = () => no(r.error);
  r.onsuccess = () => { const d = r.result, t = d.transaction("cosas", modo), s = t.objectStore("cosas"); let v; f(s, x => { v = x; }); t.oncomplete = () => { d.close(); si(v); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; };
});

self.addEventListener("push", e => {
  e.waitUntil((async () => {
    const ya = Date.now(); let tocan = [];
    try {
      tocan = await cosas("readwrite", (s, da) => {
        const a = s.get("lista"), b = s.get("llegaron");
        b.onsuccess = () => {
          const l = a.result || [], vence = l.filter(x => x.t <= ya + 60000 && x.t > ya - 6 * 3600000), nuevos = vence.filter(x => !x.visto);
          nuevos.forEach(x => { x.visto = true; });
          if (nuevos.length) { s.put(l, "lista"); s.put([...(b.result || []), ...nuevos].slice(-60), "llegaron"); }
          da(nuevos.length ? nuevos : vence.slice(-1)); // si ya salió, se repite el mismo encima (no uno nuevo)
        };
      }) || [];
    } catch (err) { /* sin almacén: sale el aviso general */ }
    if (!tocan.length) return self.registration.showNotification("Tienes algo que ver", { body: "Abre la app para ponerte al día.", tag: "general", icon: "iconos/icono-192.png", lang: "es" });
    for (const x of tocan) await self.registration.showNotification(x.titulo, { body: x.texto, tag: x.id, icon: "iconos/icono-192.png", lang: "es", data: x.a });
  })());
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil((async () => {
    if (e.notification.data) try { await cosas("readwrite", s => s.put({ a: e.notification.data, cuando: Date.now() }, "tocado")); } catch (err) { /* se abre igual */ }
    const v = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).find(c => c.url.startsWith(self.registration.scope));
    if (!v) return self.clients.openWindow("./index.html");
    try { await v.focus(); } catch (err) { /* ya está al frente */ }
    v.postMessage("aviso-tocado");
  })());
});
