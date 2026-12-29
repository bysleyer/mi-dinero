/*
 * SERVIDOR DE AVISOS (Cloudflare Workers, plan gratis).
 * Solo despierta el teléfono a la hora de cada aviso. No sabe quién eres ni qué dice el aviso:
 * guarda la dirección para avisarle a ese teléfono y las horas. El texto lo escribe el teléfono (sw.js).
 * Cada teléfono tiene su propio cajón, su propia llave de firma (nace aquí y nunca sale) y un código secreto que solo él conoce.
 */
import { DurableObject } from "cloudflare:workers";

const MAX_HORAS = 300, DIA = 86400000, OLVIDAR = 60 * DIA; // si un teléfono no vuelve en 60 días, se borra lo suyo
// Solo los servicios de avisos de los navegadores: así nadie usa este servidor para llamar a otros sitios
const SERVICIOS = [/^web\.push\.apple\.com$/, /\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const direccionBuena = d => { try { const u = new URL(d); return typeof d === "string" && d.length < 1200 && u.protocol === "https:" && !u.port && !u.username && SERVICIOS.some(r => r.test(u.hostname)); } catch { return false; } };

export class Telefono extends DurableObject {
  async llave() {
    let k = await this.ctx.storage.get("llave");
    if (!k) {
      const p = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
      k = { privada: await crypto.subtle.exportKey("jwk", p.privateKey), publica: b64(await crypto.subtle.exportKey("raw", p.publicKey)) };
      await this.ctx.storage.put("llave", k); await this.ctx.storage.setAlarm(Date.now() + OLVIDAR);
    }
    return k.publica;
  }
  async horas(direccion, horas) {
    if (!(await this.ctx.storage.get("llave"))) return false;
    await this.ctx.storage.put({ direccion, horas, visto: Date.now(), fallas: 0 }); await this.siguiente(); return true;
  }
  async siguiente() {
    const m = await this.ctx.storage.get(["horas", "visto"]), h = m.get("horas") || [];
    await this.ctx.storage.setAlarm(h.length ? Math.max(h[0], Date.now() + 500) : (m.get("visto") || Date.now()) + OLVIDAR);
  }
  async borra() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  async alarm() {
    const m = await this.ctx.storage.get(["horas", "visto", "direccion", "llave", "fallas"]), ya = Date.now() + 1000, h = m.get("horas") || [], tocan = h.filter(x => x <= ya);
    if (!tocan.length) { if (!h.length && Date.now() - (m.get("visto") || 0) >= OLVIDAR - DIA) return this.borra(); return this.siguiente(); }
    const st = await this.manda(m.get("direccion"), m.get("llave"));
    if (st === 404 || st === 410) return this.borra(); // el teléfono quitó los avisos
    const f = (m.get("fallas") || 0) + 1;
    if ((st === 0 || st === 429 || st >= 500) && f <= 3) { await this.ctx.storage.put("fallas", f); return this.ctx.storage.setAlarm(Date.now() + f * 60000); }
    await this.ctx.storage.put({ horas: h.filter(x => x > ya), fallas: 0, ultimo: st }); await this.siguiente();
  }
  async manda(direccion, llave) { // señal vacía, firmada (VAPID)
    try {
      const t = o => b64(new TextEncoder().encode(JSON.stringify(o))), base = t({ typ: "JWT", alg: "ES256" }) + "." + t({ aud: new URL(direccion).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: this.env.CONTACTO });
      const k = await crypto.subtle.importKey("jwk", llave.privada, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
      const firma = b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, new TextEncoder().encode(base)));
      const r = await fetch(direccion, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(10000), headers: { Authorization: "vapid t=" + base + "." + firma + ", k=" + llave.publica, TTL: "14400", Urgency: "high", "Content-Length": "0" } });
      const motivo = r.ok ? "" : (await r.text()).slice(0, 120);
      console.log(JSON.stringify({ aviso: r.status, servicio: new URL(direccion).hostname, motivo })); // solo la respuesta: ni dirección ni código
      return r.status;
    } catch (e) { console.log(JSON.stringify({ aviso: 0, motivo: String(e && e.name) })); return 0; }
  }
}

export default {
  async fetch(req, env) {
    const o = req.headers.get("Origin") || "", si = env.ORIGENES.split(",").includes(o);
    const h = { "Access-Control-Allow-Origin": si ? o : "null", Vary: "Origin", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
    const di = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...h, "Content-Type": "application/json" } });
    if (!si) return di({ error: "origen" }, 403);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...h, "Access-Control-Allow-Methods": "GET, PUT, DELETE", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Max-Age": "86400" } });
    const id = (req.headers.get("Authorization") || "").replace(/^Bearer /, ""), ruta = new URL(req.url).pathname;
    if (!/^[A-Za-z0-9_-]{43}$/.test(id)) return di({ error: "codigo" }, 401);
    if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get("CF-Connecting-IP") || "x" })).success) return di({ error: "despacio" }, 429);
    const tel = env.TELEFONO.get(env.TELEFONO.idFromName(id));
    if (req.method === "GET" && ruta === "/llave") return di({ llave: await tel.llave() });
    if (req.method === "DELETE" && ruta === "/telefono") { await tel.borra(); return di({ ok: true }); }
    if (req.method === "PUT" && ruta === "/horas") {
      const t = await req.text(); if (t.length > 12000) return di({ error: "grande" }, 413);
      let j; try { j = JSON.parse(t); } catch { return di({ error: "texto" }, 400); }
      if (!j || !direccionBuena(j.direccion) || !Array.isArray(j.horas) || j.horas.length > MAX_HORAS) return di({ error: "datos" }, 400);
      const ya = Date.now(), l = [...new Set(j.horas)]; if (!l.every(x => Number.isInteger(x) && x > ya - DIA && x < ya + 60 * DIA)) return di({ error: "horas" }, 400);
      return (await tel.horas(j.direccion, l.sort((a, b) => a - b))) ? di({ ok: true, horas: l.length }) : di({ error: "llave" }, 409);
    }
    return di({ error: "ruta" }, 404);
  }
};
