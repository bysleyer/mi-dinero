/* Frases de las notificaciones. n = español neutro, d = dominicano, g = con malas palabras (solo si la persona las prende).
 * {n} nombre · {x} monto · {c} categoría · {p} pago · {k} días. Se regaña lo que se hizo, nunca lo que no se controla. */
const FRASES = {
  dia: {
    suave: { n: ["Que tengas un día tranquilo.", "Un paso a la vez. Hoy también cuenta.", "Lo que hiciste ayer ya suma.", "Tómate tu tiempo y arranca bien.", "Hoy es un buen día para estar en paz."],
      d: ["Que te vaya bien, con calma y sin coger lucha.", "Suave, que el día da para todo.", "Arranca con tu cafecito y dale pa'lante.", "Hoy se puede, tú verás.", "Un chin cada día y se llega lejos."] },
    directo: { n: ["Elige una cosa importante y termínala.", "Empieza por lo difícil. Lo demás sale solo.", "Lo que repites cada día es lo que te cambia.", "Hoy no tiene que ser perfecto, tiene que hacerse.", "Tienes el día entero. Úsalo."],
      d: ["Ponte pa' lo tuyo desde temprano.", "Menos bulto y más hacer. Dale.", "Coge impulso, que hoy se guaya la yuca.", "Lo tuyo no lo va a hacer nadie más. Arranca.", "El que madruga coge lo mejor. Ya tú estás en pie."],
      g: { n: ["Deja la pendejada de “mañana” y empieza hoy."], d: ["Deja la pendejada de “ahorita” y dale."] } },
    duro: { n: ["Nadie va a venir a hacerlo por ti. Levántate.", "Las ganas no importan. Hazlo igual.", "Ayer ya pasó. Hoy no hay excusa.", "O avanzas hoy o te quejas mañana.", "Pies al piso. Ya."],
      d: ["¡Arriba! Que los cuartos no caen del cielo.", "¿Y esa cara? Lávatela y ponte pa' tu vaina.", "Hoy no hay cuento ni allante. A lo que vinimos.", "Si no lo haces tú, ¿quién? Muévete.", "El sueño no paga la luz. Dale."],
      g: { n: ["Levántate, carajo, que el día no espera.", "Hoy haces lo que dijiste, sin tanta mierda."], d: ["¡Párate, coño, que el día no te va a esperar!", "Hoy se hace lo que hay que hacer, carajo. Dale.", "Ni ahorita ni un carajo: ahora."] } } },
  noche: {
    suave: { n: ["Descansa. Hiciste lo que pudiste y eso vale.", "Suelta el día. Mañana hay otra oportunidad.", "Duerme bien, te lo ganaste.", "Un día más cumplido. Buen descanso."],
      d: ["Acuéstate en paz, que ya lo de hoy pasó.", "Suelta eso y descansa. Mañana se sigue.", "Dale a esa almohada, que te lo ganaste.", "Un día más pa' la cuenta. Descansa."] },
    directo: { n: ["Deja lista la ropa y la mente. Mañana arrancas ya.", "Piensa en una cosa que hiciste bien. Ahora duerme.", "Teléfono lejos. Dormir también es avanzar.", "Cierra el día. Mañana se empuja otra vez."],
      d: ["Suelta el teléfono y duérmete, que mañana hay que guayar.", "Lo de hoy ya se hizo. A dormir, que mañana e' otro día.", "Deja to' listo pa' mañana y acuéstate.", "Ya tú hiciste lo tuyo. A descansar."],
      g: { n: ["Suelta esa vaina de teléfono y duerme."], d: ["Suelta esa jodida pantalla y duérmete."] } },
    duro: { n: ["¿Cumpliste hoy? Si no, mañana sin excusas. A dormir.", "Apaga eso. El que no duerme no rinde.", "Mañana no se negocia. Descansa.", "Se acabó el día. Mañana quiero más."],
      d: ["Apaga eso ya, que mañana tú no te paras.", "¿Hiciste lo tuyo? Si no, mañana te toca doble. Acuéstate.", "Ta' bueno de Instagram. A la cama.", "Mañana no quiero cuento. Duérmete."],
      g: { n: ["Apaga esa mierda y duerme, que mañana hay que cumplir."], d: ["Apaga esa mierda y acuéstate, que mañana hay que guayar.", "¿Tú no piensas dormir, coño? Suelta eso."] } } },
  tope: {
    suave: { n: ["Pasaste tu tope de {c} por {x}. No pasa nada: frena hasta el lunes."], d: ["Se te fue la mano en {c} por {x}. Suave, frena un chin hasta el lunes."] },
    directo: { n: ["Te pasaste {x} del tope de {c}. Hasta el lunes, cero.", "{c}: {x} por encima del tope. El tope lo pusiste tú."], d: ["Te pasaste {x} en {c}. Coge la seña y para hasta el lunes.", "{c} va {x} por encima. Ese tope lo pusiste tú, ponte en eso."],
      g: { n: ["{x} por encima en {c}. Deja la pendejada y frena."], d: ["{x} de más en {c}. Deja la jodienda y frena."] } },
    duro: { n: ["¿Para qué pones un tope si no lo vas a cumplir? {x} de más en {c}.", "{x} de más en {c}. Eso no fue un error, fue falta de disciplina. Para ya."], d: ["¿Y qué fue? {x} de más en {c}. El tope no e' un adorno.", "¿Tú te crees que los cuartos salen de una mata? {x} de más en {c}. Para eso ya.", "Mucho allante con el tope y mira: {x} de más en {c}."],
      g: { n: ["¿Qué carajo pasó con {c}? {x} de más. Para ya.", "{x} de más en {c}. Déjate de mierdas y cumple tu tope."], d: ["¡Coño, {n}! {x} de más en {c}. ¿Tú ta' en olla y botando los cuartos?", "¿Qué carajo e' lo tuyo con {c}? {x} de más. Para esa vaina."] } } },
  demas: {
    suave: { n: ["Hoy gastaste {x} y lo que queda ya tiene dueño. Mejor espera al próximo cobro."], d: ["Gastaste {x} y lo que queda ta' comprometido. Aguanta un chin hasta que cobres."] },
    directo: { n: ["Gastaste {x} de dinero que ya era para un pago. No gastes más hasta cobrar.", "Puedes gastar $0 y gastaste {x}. Mira de dónde lo repones."], d: ["Esos {x} eran de un pago. Amárrate hasta que cobres.", "Tú podías gastar $0 y soltaste {x}. Busca de dónde reponerlo."],
      g: { n: ["Gastaste {x} que no tenías. No jodas más con eso hasta cobrar."], d: ["Soltaste {x} que no eran tuyos. No jodas y amárrate."] } },
    duro: { n: ["No tenías para gastar y gastaste {x}. ¿Quién va a pagar lo que falta?", "Tener dinero en la cuenta no es poder gastarlo. {x} de más. Para."], d: ["Tú no tenías ni pa' un mabí y soltaste {x}. ¿Y quién paga lo otro?", "Ver cuartos en la cuenta no e' tener cuartos. {x} de más. Frena."],
      g: { n: ["No tenías un carajo para gastar y gastaste {x}. ¿En serio?"], d: ["No tenías ni un maldito chele libre y soltaste {x}. ¿Qué e' la vaina?", "¡Coño! {x} que no se podían tocar. Guarda esa tarjeta."] } } },
  sinanotar: {
    suave: { n: ["Llevas {k} días sin anotar. Ponte al día en un minuto."], d: ["Van {k} días sin anotar. Ven, que eso e' un minutico."] },
    directo: { n: ["{k} días sin anotar. Así los números no sirven. Entra y ponlos al día."], d: ["{k} días sin anotar. Así yo no te puedo ayudar. Entra y ponte al día."],
      g: { n: ["{k} días sin anotar. Deja la vagancia, carajo."], d: ["{k} días sin anotar. Deja la vagancia, coño."] } },
    duro: { n: ["{k} días sin anotar. Esconderte de los números no los cambia. Entra ya.", "¿{k} días? ¿Qué gastaste que no quieres que vea?"], d: ["¿{k} días sin anotar? ¿Y tú ta' escondiéndote de los números? Entra ya.", "{k} días sin dar la cara. ¿Qué fue lo que compraste que no quieres que yo vea?"],
      g: { n: ["{k} días sin anotar una mierda. Entra ya y ponte al día."], d: ["¿{k} días sin anotar ni un carajo? ¿Tú quiere' salir de deuda o no?", "¡Dizque organizándote! {k} días sin anotar una mierda. Entra."] } } },
  vencido: {
    suave: { n: ["{p} ({x}) ya venció y tienes para pagarlo. Quítatelo de encima hoy."], d: ["{p} ({x}) ya se venció y tú tienes con qué. Sal de eso hoy."] },
    directo: { n: ["{p} venció y el dinero está ahí. Paga los {x} hoy."], d: ["{p} se venció y los cuartos tan ahí. Paga esos {x} hoy."],
      g: { n: ["{p} venció y tienes los {x}. Paga esa vaina hoy."], d: ["{p} sin pagar y tú con los {x} ahí. Paga esa vaina ya."] } },
    duro: { n: ["Tienes los {x} y {p} sigue sin pagar. ¿Qué estás esperando, el recargo? Paga."], d: ["Tú con los {x} arriba y {p} sin pagar. ¿Qué tú espera', el recargo? Paga eso."],
      g: { n: ["Tienes los {x}. ¿Por qué carajo {p} sigue sin pagar? Paga ya."], d: ["¿Pero qué coño e'? {p} sin pagar y los {x} ahí. Paga eso ya."] } } },
  mejoro: {
    suave: { n: ["Te hablé el {f} por {c} y desde ahí no te has pasado. Gracias por escuchar."], d: ["Te hablé el {f} por {c} y desde ahí tú va' bien. Así da gusto."] },
    directo: { n: ["Desde que te hablé el {f}, nada de más en {c}. Eso es cumplir."], d: ["Desde el {f} que te hablé, ni un chele de más en {c}. Tamo' en eso."] },
    duro: { n: ["Te peleé el {f} por {c} y cumpliste. Ahora mantenlo."], d: ["Te peleé el {f} por {c} y cogiste la seña. ¡Eso e'! Ahora no te me aflojes."],
      g: { n: ["Te peleé el {f} por {c} y cumpliste. Así, carajo."], d: ["Te peleé el {f} por {c} y cogiste la seña. ¡Así e', coño!"] } } },
  paro: { suave: { n: ["Gracias. Lo anoto y confío en ti."], d: ["Dale, lo anoto y confío en ti."] }, directo: { n: ["Anotado. El lunes lo miramos."], d: ["Anotado. El lunes hablamos de eso."] }, duro: { n: ["Lo anoto. El lunes te lo cobro."], d: ["Ta' anotao'. El lunes te lo saco en cara si no cumple'."] } },
  necesario: { suave: { n: ["Entiendo, a veces toca. No te lo repito."], d: ["Te entiendo, a veces toca. No te lo repito."] }, directo: { n: ["Está bien. No te lo repito, pero la cuenta sigue igual."], d: ["Ta' bien. No te lo repito, pero la cuenta sigue igual."] }, duro: { n: ["Te creo esta vez. La cuenta no cambia: cuida lo que queda."], d: ["Te la paso esta ve'. Pero la cuenta no cambia: cuida lo que queda."] } },
  listo: { suave: { n: ["Muy bien. Queda anotado."], d: ["Qué bien. Queda anotado."] }, directo: { n: ["Bien. Queda anotado."], d: ["Eso. Queda anotado."] }, duro: { n: ["Eso quería oír. Queda anotado."], d: ["Eso era lo que yo quería oír. Anotao'."] } },
  bien: {
    suave: { n: ["Llevas {k} días anotando. Se nota el cuidado. Sigue así."], d: ["Van {k} días anotando. Qué bien, tú va' suave."] },
    directo: { n: ["{k} días anotando seguido. Así se sale adelante."], d: ["{k} días anotando sin fallar. Tamo' en eso."], g: { n: ["{k} días seguidos. Buen trabajo, carajo."], d: ["{k} días seguidos. ¡Eso e', carajo!"] } },
    duro: { n: ["{k} días sin fallar. Bien. Ahora no lo sueltes.", "{k} días anotando. Eso es disciplina. No te confíes."], d: ["{k} días sin fallar. ¡Eso e' lo que e'! Ahora no te me duermas.", "Mírate: {k} días. Ya tú ta' cogiendo la seña."],
      g: { n: ["{k} días seguidos. Así, carajo. No aflojes."], d: ["¡Coño, {k} días! Así e' que se hace. No me afloje' ahora."] } } }
};
FRASES.TITULO = {
  dia: { n: ["Buenos días{,n}"], d: ["Buenos días{,n}", "Buen día{,n}"] }, noche: { n: ["Buenas noches{,n}"], d: ["Buenas noches{,n}"] },
  regano: { suave: { n: ["Ojo con esto{,n}"], d: ["Ojo ahí{,n}"] }, directo: { n: ["Tenemos que hablar{,n}"], d: ["Ven acá{,n}"] }, duro: { n: ["¿Qué pasó{,n}?"], d: ["¿Y qué e' lo que e'{,n}?", "¿Y entonces{,n}?"] } },
  bien: { n: ["Vas bien{,n}"], d: ["¡Eso ahí{,n}!"] } };
