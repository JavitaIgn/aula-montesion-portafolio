(function(){
"use strict";
var CFG = window.__ROBI_CFG;
var root = document.getElementById('robi');
var log = root.querySelector('.rb-log');
var input = root.querySelector('.rb-input');
var IDX = {}; var ORDER = [];          // IDX[m][c] = {pres,guia,pistas,ctrl,sol,videos:[],sec}
var MODS = {};         // MODS[m] = {secid, test, cierre, cert}
var ctx = {m:null, c:null, lastPistas:null};
var origin = location.origin;

/* ---------- utilidades ---------- */
function norm(s){ return (s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[¿?¡!.,;:()"“”'«»]/g,' ').replace(/\s+/g,' ').trim(); }
function esc(s){ return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function has(t, arr){ for(var i=0;i<arr.length;i++){ if(t.indexOf(arr[i])>=0) return true; } return false; }
function rx(t, r){ return r.test(t); }
function pick(a){ return a[Math.floor(Math.random()*a.length)]; }
function lev(a,b){ if(Math.abs(a.length-b.length)>2) return 9; var d=[],i,j; for(i=0;i<=a.length;i++){d[i]=[i];} for(j=0;j<=b.length;j++){d[0][j]=j;} for(i=1;i<=a.length;i++){for(j=1;j<=b.length;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));}} return d[a.length][b.length]; }
var STOP = ' el la los las un una unos unas de del al a y o que es son en por para con me mi mis tu te se lo le les como cual cuales donde cuando quien quienes porque pq xq hay esta este esto eso esa no si ya muy mas pero sobre significa significado quiere decir explica explicame dime decir sabes saber ayuda ayudame necesito quiero puedo tengo hola profe robi oye clase modulo palabra '.split(' ');
function tokens(t){ return norm(t).split(' ').filter(function(w){ return w.length>2 && STOP.indexOf(w)<0; }); }

/* ---------- interfaz ---------- */
function speak(text){
  try{ if(!window.speechSynthesis) return; speechSynthesis.cancel(); var u=new SpeechSynthesisUtterance(text); u.lang='es-CL'; u.rate=0.95;
    var v=speechSynthesis.getVoices().filter(function(x){return /^es/.test(x.lang);}); if(v.length) u.voice=v.filter(function(x){return x.lang==='es-CL'||x.lang==='es-419'||x.lang==='es-MX';})[0]||v[0];
    speechSynthesis.speak(u);}catch(e){}
}
function scroll(){ log.scrollTop = log.scrollHeight; }
function addUser(text){ var d=document.createElement('div'); d.className='rb-msg rb-user'; d.textContent=text; log.appendChild(d); scroll(); }
function addBot(html, chips){
  var typing=document.createElement('div'); typing.className='rb-msg rb-bot rb-typing'; typing.innerHTML='<span></span><span></span><span></span>'; log.appendChild(typing); scroll();
  setTimeout(function(){
    typing.remove();
    var w=document.createElement('div'); w.className='rb-row';
    w.innerHTML='<div class="rb-av">🤖</div><div class="rb-msg rb-bot">'+html+'<button class="rb-say" title="Escuchar" aria-label="Escuchar respuesta">🔊</button></div>';
    log.appendChild(w);
    w.querySelector('.rb-say').onclick=function(){ var c=w.querySelector('.rb-msg').cloneNode(true); c.querySelectorAll('button,.rb-chips').forEach(function(x){x.remove();}); speak(c.innerText); };
    w.querySelectorAll('[data-say]').forEach(function(b){ b.onclick=function(){ handle(b.getAttribute('data-say'), b.textContent); }; });
    w.querySelectorAll('[data-open]').forEach(function(b){ b.onclick=function(){ var t=document.getElementById(b.getAttribute('data-open')); if(t){ t.style.display='block'; b.remove(); scroll(); } }; });
    w.querySelectorAll('[data-quiz]').forEach(function(b){ b.onclick=function(){ quizAnswer(b); }; });
    if(chips && chips.length){ var c=document.createElement('div'); c.className='rb-chips'; chips.forEach(function(ch){ var b=document.createElement('button'); b.textContent=ch[0]; b.onclick=function(){ handle(ch[1]||ch[0], ch[0]); }; c.appendChild(b); }); log.appendChild(c); }
    scroll();
  }, 450+Math.min(900, html.length*2));
}
function link(url, text){ return '<a class="rb-link" href="'+url+'" target="_self">'+text+'</a>'; }
function btn(say, text){ return '<button class="rb-inbtn" data-say="'+esc(say)+'">'+text+'</button>'; }
var uid=0;

/* ---------- estructura del curso (en vivo desde Moodle) ---------- */
function loadCourse(cb, tries){
  tries=tries||0;
  if(typeof window.require!=='function' || !window.require.defined){ if(tries<100) return setTimeout(function(){ loadCourse(cb, tries+1); }, 100); return cb(false); }
  try{
    require(['core/ajax'], function(ajax){
      ajax.call([{methodname:'core_courseformat_get_state', args:{courseid:CFG.course}}])[0].then(function(r){
        var st=JSON.parse(r), cms={}; st.cm.forEach(function(c){ cms[c.id]=c; });
        st.section.forEach(function(s){
          var m=s.number; if(m<1||m>7) return; IDX[m]={}; MODS[m]={secid:s.id, url:origin+'/course/section.php?id='+s.id};
          var cur=null;
          s.cmlist.forEach(function(id){
            var c=cms[id]; if(!c) return; var n=c.name; var mm;
            if((mm=n.match(/^Clase (\d+)$/))){ cur=+mm[1]; IDX[m][cur]={videos:[], anchor:origin+'/course/section.php?id='+s.id+'#module-'+id}; return; }
            var url=c.url||(origin+'/course/section.php?id='+s.id+'#module-'+id);
            if(c.istrackeduser && c.completionstate!==undefined && c.uservisible!==false) ORDER.push({m:m,c:cur,name:n,url:url,done:(c.isoverallcomplete===true)||(c.completionstate>0)});
            if(/Prueba de M[oó]dulo/i.test(n)){ MODS[m].test={url:url,name:n}; return; }
            if(/certificado/i.test(n)){ MODS[m].cert={url:url,name:n}; return; }
            if(/^Cierre/i.test(n)){ MODS[m].cierre={url:url}; return; }
            if(!cur||!IDX[m][cur]) return; var k=IDX[m][cur];
            if(/Pistas/i.test(n)) k.pistas=url;
            else if(/- Presentaci/i.test(n)) k.pres=url;
            else if(/- Gu[ií]a/i.test(n)) k.guia=url;
            else if(/- Controlito/i.test(n)) k.ctrl=url;
            else if(/- Solucionario/i.test(n)) k.sol=url;
            else if(/- Video/i.test(n)){ k.videos.push({url:url, name:n.replace(/^Clase \d+ - Video - /,'')}); }
            else if(/R[uú]brica/i.test(n)) k.rubrica=url;
          });
        });
        cb(true);
      }).catch(function(){ cb(false); });
    });
  }catch(e){ cb(false); }
}

/* ---------- conocimiento ---------- */
var DICT = (CFG.dict||[]).map(function(d){ var keys=[norm(d[0])]; (d[2]||'').split(',').forEach(function(a){ a=norm(a); if(a) keys.push(a); }); return {t:d[0], d:d[1], k:keys, src:d[3]||''}; });
function findTerm(q){
  q=norm(q); if(!q) return null;
  var best=null;
  DICT.forEach(function(e){ e.k.forEach(function(k){ if(k===q) best=best||e; }); });
  if(best) return best;
  DICT.forEach(function(e){ e.k.forEach(function(k){ if(!best && k.length>3 && (q===k+'s'||q===k+'es'||k===q+'s')) best=e; }); });
  if(best) return best;
  var bd=9; DICT.forEach(function(e){ e.k.forEach(function(k){ if(k.length>=5){ var d=lev(q,k); if(d<bd && d<=(k.length>8?2:1)){ bd=d; best=e; } } }); });
  return best;
}
function termsInText(t){
  var nt=' '+norm(t)+' ', found=[];
  DICT.forEach(function(e){ for(var i=0;i<e.k.length;i++){ var k=e.k[i]; if(k.length>=4 && nt.indexOf(' '+k+' ')>=0){ found.push(e); break; } } });
  found.sort(function(a,b){ return b.t.length-a.t.length; });
  return found;
}
function topicTitle(m,c){ var t=(CFG.topics||{})[m+'.'+c]; if(t) return t[0]; var k=IDX[m]&&IDX[m][c]; if(k&&k.videos.length) return k.videos[0].name.replace(/\s+/g,' ').replace(/^./,function(x){return x.toUpperCase();}); return ''; }
function modName(m){ return (CFG.modules||{})[m]||''; }

/* ---------- respuestas ---------- */
function classCard(m,c, focus){
  var k=IDX[m]&&IDX[m][c]; ctx.m=m; ctx.c=c;
  if(!k){ return addBot('Mmm… no encontré la <b>Clase '+c+'</b> en el <b>Módulo '+m+'</b>. Cada módulo tiene 8 clases. ¿Quieres ver la lista?', [['📚 Ver clases del módulo '+m,'modulo '+m]]); }
  var t=topicTitle(m,c);
  var h='<b>📘 Módulo '+m+' · Clase '+c+'</b>'+(t?'<br><i>'+esc(t)+'</i>':'')+'<div class="rb-steps">';
  var step=1;
  if(k.videos.length) k.videos.forEach(function(v){ h+='<div>'+(step++)+'. 🎬 '+link(v.url,'Ver el video'+(k.videos.length>1?': '+esc(v.name):''))+'</div>'; });
  if(k.pres) h+='<div>'+(step++)+'. 📊 '+link(k.pres,'Presentación')+'</div>';
  if(k.guia) h+='<div>'+(step++)+'. 📝 '+link(k.guia,'Guía (descárgala, complétala y súbela)')+'</div>';
  if(k.pistas) h+='<div>'+(step)+'. 💡 '+link(k.pistas,'Pistas para tu guía')+'</div>', step++;
  if(k.ctrl) h+='<div>'+(step++)+'. ✅ '+link(k.ctrl,'Controlito')+' <small>(se abre cuando entregas la guía)</small></div>';
  if(k.sol) h+='<div>'+(step++)+'. 🔑 '+link(k.sol,'Solucionario')+' <small>(se abre al aprobar el controlito)</small></div>';
  if(k.rubrica) h+='<div>'+(step++)+'. 📋 '+link(k.rubrica,'Rúbrica')+'</div>';
  h+='</div>';
  var chips=[];
  if(CFG.pistas && CFG.pistas[m+'.'+c]) chips.push(['💡 Dame pistas aquí','pistas '+m+'.'+c]);
  if(c<8) chips.push(['➡️ Clase '+(c+1),'modulo '+m+' clase '+(c+1)]);
  if(c>1) chips.push(['⬅️ Clase '+(c-1),'modulo '+m+' clase '+(c-1)]);
  addBot(h, chips);
}
function moduleCard(m){
  if(!IDX[m]) return addBot('Este curso tiene 7 módulos. Escríbeme un número del 1 al 7, por ejemplo: <i>módulo 3</i>.', [['Módulo 1','modulo 1'],['Módulo 4','modulo 4'],['Módulo 7','modulo 7']]);
  ctx.m=m; ctx.c=null;
  var h='<b>📚 Módulo '+m+(modName(m)?': '+esc(modName(m)):'')+'</b><div class="rb-steps">';
  Object.keys(IDX[m]).forEach(function(c){ var t=topicTitle(m,+c); h+='<div>'+btn('modulo '+m+' clase '+c,'Clase '+c)+(t?' '+esc(t):'')+'</div>'; });
  h+='</div>';
  if(MODS[m].test) h+='🏆 Al final está la '+link(MODS[m].test.url,'Prueba del Módulo '+m)+'. Si sacas 4,0 o más, ¡ganas una insignia!';
  if(MODS[m].cert) h+='<br>🎓 Aquí también está tu '+link(MODS[m].cert.url,'certificado del curso')+'.';
  h+='<br>'+link(MODS[m].url,'➡️ Ir al Módulo '+m);
  addBot(h);
}
function pistasReply(m,c, actIdx, note){
  var P=CFG.pistas&&CFG.pistas[m+'.'+c]; ctx.m=m; ctx.c=c;
  if(!P){ var k=IDX[m]&&IDX[m][c]; return addBot('Para esta clase todavía no tengo pistas guardadas 🙈. Revisa bien la presentación y el video, ¡ahí está casi todo! Si sigues con dudas, pregúntale a tu profe en el foro.', [['📘 Ver la clase','modulo '+m+' clase '+c],['💬 Preguntar a la profe','foro']]); }
  if(actIdx==null){
    var h='<b>💡 Pistas · Módulo '+m+', Clase '+c+'</b><br>'+(topicTitle(m,c)?'<i>'+esc(topicTitle(m,c))+'</i><br>':'')+(note?esc(note):'¿En qué parte de la guía estás?')+'<div class="rb-steps">';
    P.forEach(function(a,i){ h+='<div>'+btn('pista '+m+'.'+c+' '+(i+1), esc(a[0]))+'</div>'; });
    h+='</div>';
    return addBot(h);
  }
  var a=P[actIdx]; if(!a) return pistasReply(m,c,null);
  var id='rbp'+(uid++);
  ctx.lastPistas={m:m,c:c,i:actIdx};
  var h='<b>📝 '+esc(a[0])+'</b><div class="rb-p1"><span class="rb-tag">Pista 1</span> '+a[1]+'</div>'+
        '<button class="rb-inbtn rb-orange" data-open="'+id+'">🔎 ¿Todavía te cuesta? Ver Pista 2</button>'+
        '<div class="rb-p2" id="'+id+'" style="display:none"><span class="rb-tag rb-tag2">Pista 2</span> '+a[2]+'</div>';
  var chips=[]; if(P[actIdx+1]) chips.push(['➡️ Siguiente actividad','pista '+m+'.'+c+' '+(actIdx+2)]); chips.push(['📋 Todas las actividades','pistas '+m+'.'+c]);
  addBot(h, chips);
}
function defReply(e){
  var h='<b>📖 '+esc(e.t)+'</b><br>'+esc(e.d);
  var rel=searchClasses(e.t+' '+e.k.join(' '), 4).filter(function(x){return x.s>=3;}).slice(0,2);
  if(rel.length){ h+='<br><small>Lo ves en: '+rel.map(function(r){return btn('modulo '+r.m+' clase '+r.c,'M'+r.m+' · Clase '+r.c);}).join(' ')+'</small>'; }
  var chips=[['🎲 Otra palabra al azar','palabra al azar']]; if(CFG.glossaryUrl) chips.push(['📖 Abrir el diccionario','diccionario']);
  addBot(h, chips);
}
function searchClasses(text, n){
  var tk=tokens(text); if(!tk.length) return [];
  var res=[];
  Object.keys(CFG.topics||{}).forEach(function(key){ if(key.indexOf('.')<0) return; var t=CFG.topics[key]; var hay=' '+norm(t[0]+' '+t[1])+' ';
    var P=(CFG.pistas||{})[key]; var hay2=P?' '+norm(P.map(function(a){return a[0]+' '+a[1]+' '+a[2];}).join(' ').replace(/<[^>]+>/g,' '))+' ':'';
    var s=0; tk.forEach(function(w){ var root=w.length>5?w.slice(0,w.length-1):w; if(hay.indexOf(' '+w)>=0) s+=3; else if(hay.indexOf(root)>=0) s+=2; else if(hay2.indexOf(' '+w)>=0) s+=1; });
    if(s>0){ var p=key.split('.'); res.push({m:+p[0],c:+p[1],s:s}); } });
  if(!(CFG.topics&&Object.keys(CFG.topics).length>8)){ // cursos sin temas propios: usar nombres de videos
    Object.keys(IDX).forEach(function(m){ Object.keys(IDX[m]).forEach(function(c){ var k=IDX[m][c]; var hay=' '+norm(k.videos.map(function(v){return v.name;}).join(' ')+' '+(modName(m)))+' '; var s=0; tk.forEach(function(w){ if(hay.indexOf(w)>=0) s+=2; }); if(s>0) res.push({m:+m,c:+c,s:s}); }); });
  }
  res.sort(function(a,b){ return b.s-a.s || a.m-b.m || a.c-b.c; });
  return res.slice(0,n||3);
}

/* ---------- preguntas frecuentes ---------- */
var FORUM = function(){ return CFG.forumUrl ? link(CFG.forumUrl,'💬 Pregúntale a tu profe') : '💬 el foro <b>Pregúntale a tu profe</b>'; };
var FAQ = [
 {id:'saludo', test:function(t){ return rx(t,/^(hola+|holi+|buenas?|buenos dias|buenas tardes|buenas noches|hey|ola|wena+s?|que tal|alo)( .*)?$/) && t.split(' ').length<=4; },
  run:function(){ addBot(pick(['¡Hola! 😄 ¿En qué te ayudo hoy?','¡Hola, hola! 👋 Soy Robi. ¿Qué necesitas?','¡Qué bueno verte! 🌟 ¿Qué quieres aprender hoy?']), mainChips()); }},
 {id:'gracias', test:function(t){ return has(t,['gracias','grax','grasias','muchas gracias','te pasaste','genial','buenisimo','perfecto','bacan','entendi']) && t.split(' ').length<=6; },
  run:function(){ addBot(pick(['¡De nada! 😊 Sigue así, lo estás haciendo muy bien.','¡Con gusto! 💪 Si necesitas algo más, aquí estoy.','¡Para eso estoy! 🌟']), mainChips()); }},
 {id:'chao', test:function(t){ return rx(t,/^(chao+|adios|nos vemos|hasta luego|bye|me voy|chaito)/); },
  run:function(){ addBot('¡Chao! 👋 Que te vaya súper bien. ¡Vuelve cuando quieras!'); }},
 {id:'quien', test:function(t){ return has(t,['quien eres','que eres','como te llamas','tu nombre','eres un robot','eres humano','eres real','eres una ia','eres chatgpt','inteligencia artificial']); },
  run:function(){ addBot('Soy <b>Robi</b> 🤖, el ayudante de tu curso. No soy una persona ni una inteligencia artificial: soy un programa que conoce el material del colegio. Te ayudo a encontrar tus clases, te explico palabras difíciles, te doy pistas para tus guías y te cuento cómo usar el aula. Lo que me escribes no se envía a nadie: se queda en tu computador.'); }},
 {id:'respuestas', test:function(t){ return has(t,['dame la respuesta','dame las respuestas','dime la respuesta','dime las respuestas','respuestas del','respuestas de la','respuesta de la pregunta','hazme la tarea','haz la tarea','hazme la guia','resuelve','resuelveme','copiar','respuestas del controlito','respuestas de la prueba']); },
  run:function(){ addBot('Eso no te lo puedo dar 🙈… ¡porque quiero que <b>tú</b> lo logres! Pero sí puedo darte <b>pistas</b> paso a paso. Dime en qué clase estás (por ejemplo: <i>pistas módulo 3 clase 2</i>).'+(ctx.m&&ctx.c?'':''), ctx.m&&ctx.c?[['💡 Pistas de la Clase '+ctx.c,'pistas '+ctx.m+'.'+ctx.c]]:[]); }},
 {id:'empezar', test:function(t){ return has(t,['como empiezo','que hago primero','por donde empiezo','como funciona','que tengo que hacer','que debo hacer','orden de la clase','pasos de la clase','como se hace una clase','como uso','como se usa']); },
  run:function(){ addBot('<b>Cada clase tiene 4 pasos</b> 🪜<div class="rb-steps"><div>1. 🎬📊 Mira el <b>video</b> y la <b>presentación</b>.</div><div>2. 📝 Descarga la <b>guía</b>, complétala y <b>súbela</b>.</div><div>3. ✅ Responde el <b>controlito</b> (se abre cuando entregas la guía).</div><div>4. 🔑 Revisa el <b>solucionario</b> (se abre al aprobar el controlito) y corrige tu guía.</div></div>Al final de cada módulo hay una <b>prueba</b>. ¡Si la apruebas ganas una insignia! 🏅', [['📤 ¿Cómo subo la guía?','como subo la guia'],['📚 Ver Módulo 1','modulo 1']]); }},
 {id:'subir', test:function(t){ return has(t,['subir','subo','entregar','entrego','enviar la guia','mandar la guia','agregar entrega','entrega','adjuntar','foto de la guia','sacar foto']) && !has(t,['controlito']); },
  run:function(){ addBot('<b>📤 Cómo entregar tu guía</b><div class="rb-steps"><div>1. Entra a <b>Clase N - Guía</b>.</div><div>2. Descarga el archivo y complétalo (en el computador o impreso).</div><div>3. Si la hiciste en papel, sácale <b>fotos claras</b> a cada hoja, con buena luz.</div><div>4. Presiona el botón <b>“Agregar entrega”</b>.</div><div>5. Arrastra tu archivo o fotos al recuadro (o usa el ícono de la flechita para buscarlos).</div><div>6. Presiona <b>“Guardar cambios”</b>. ¡Listo! ✅</div></div><small>Si no te resulta, pídele ayuda a un adulto de tu casa o escríbele a tu profe.</small>', [['💬 Preguntar a la profe','foro']]); }},
 {id:'ctrlbloq', test:function(t){ return has(t,['controlito']) && has(t,['no puedo','no me deja','bloque','candado','no aparece','no se abre','no abre','cerrado','no disponible','no puedo entrar']); },
  run:function(){ addBot('🔒 El <b>controlito</b> se abre cuando ya <b>entregaste la guía</b> de esa clase. Revisa que hayas presionado <b>“Guardar cambios”</b> al subirla. Si ya la subiste y sigue con candado, recarga la página (tecla F5). Si aún no se abre, avísale a tu profe en '+FORUM()+'.'); }},
 {id:'solbloq', test:function(t){ return has(t,['solucionario']) ; },
  run:function(){ addBot('🔑 El <b>solucionario</b> se abre cuando <b>apruebas el controlito</b> de esa clase. Sirve para revisar y corregir tu guía, no para copiar 😉. Si no aprobaste, ¡puedes volver a intentarlo!'); }},
 {id:'ctrl', test:function(t){ return has(t,['controlito','que es un control','control de la clase']); },
  run:function(){ addBot('✅ El <b>controlito</b> es una mini prueba de cada clase, con pocas preguntas, para ver qué aprendiste. Se abre cuando entregas la guía. Al aprobarlo se abre el <b>solucionario</b>.'); }},
 {id:'prueba', test:function(t){ return has(t,['prueba','examen','evaluacion final']) && !has(t,['controlito','como me fue','nota','notas','calificacion']); },
  run:function(){ var m=ctx.m||1; addBot('🏆 Al final de cada módulo hay una <b>Prueba de Módulo</b>. Para aprobarla necesitas una nota de <b>4,0 o más</b>. ¡Y si apruebas, ganas una <b>insignia</b> del módulo! 🏅<br>Consejo: antes de la prueba repasa tus guías corregidas con el solucionario y las palabras del diccionario.'+(MODS[m]&&MODS[m].test?'<br>'+link(MODS[m].test.url,'Ir a la Prueba del Módulo '+m):''), [['📚 Ver un módulo','modulos']]); }},
 {id:'insignia', test:function(t){ return has(t,['insignia','medalla','premio','trofeo','badge']); },
  run:function(){ addBot('🏅 Ganas una <b>insignia</b> cada vez que apruebas la <b>Prueba de un Módulo</b> con 4,0 o más. ¡Aparece una animación cuando la ganas!<br>Puedes ver todas tus insignias aquí: '+link(origin+'/badges/mybadges.php','Mis insignias')+'.'); }},
 {id:'certificado', test:function(t){ return has(t,['certificado','diploma']); },
  run:function(){ var c=null; Object.keys(MODS).forEach(function(m){ if(MODS[m].cert) c=MODS[m].cert; }); addBot('🎓 El <b>certificado del curso</b> se gana cuando apruebas <b>las 7 pruebas de módulo</b>. Está al final del Módulo 7.'+(c?' '+link(c.url,'Ver mi certificado'):'')); }},
 {id:'notas', test:function(t){ return has(t,['nota','notas','calificacion','calificaciones','como me fue','puntaje']); },
  run:function(){ addBot('📊 Puedes ver tus notas aquí: '+link(origin+'/grade/report/user/index.php?id='+CFG.course,'Mis calificaciones de este curso')+'.'); }},
 {id:'progreso', test:function(t){ return has(t,['progreso','barra','marcar como hecha','marcar como hecho','avance','porcentaje','cuanto me falta']); },
  run:function(){ addBot('📈 La <b>barra de colores</b> de cada módulo muestra cuánto llevas. Avanza cuando ves las presentaciones, entregas guías y apruebas controlitos y pruebas. Si ves un botón <b>“Marcar como hecha”</b>, presiónalo cuando termines esa parte.'); }},
 {id:'video', test:function(t){ return has(t,['video']) && has(t,['no carga','no funciona','no se ve','no anda','no puedo ver','no se escucha','negro','error']); },
  run:function(){ addBot('🎬 Si el video no carga: <div class="rb-steps"><div>1. Revisa que tengas internet.</div><div>2. Recarga la página (tecla F5).</div><div>3. Sube el volumen del computador y del video.</div><div>4. Prueba con otro navegador (Chrome funciona muy bien).</div></div>Si sigue sin funcionar, avísale a tu profe en '+FORUM()+'.'); }},
 {id:'archivo', test:function(t){ return has(t,['no abre','no se abre','no puedo abrir','pdf','word','descargar','descargo','archivo']) ; },
  run:function(){ addBot('📂 Para abrir un archivo: haz clic en él. Si es <b>PDF</b> se abre en el navegador. Si es <b>Word</b> se descarga: búscalo en la carpeta <b>Descargas</b> y ábrelo con Word o Google Docs. Si no te resulta, pídele ayuda a un adulto de tu casa.'); }},
 {id:'clave', test:function(t){ return has(t,['contrasena','clave','password','no puedo entrar','olvide','usuario']); },
  run:function(){ addBot('🔐 Si olvidaste tu contraseña, pídele a un adulto de tu casa que se comunique con el colegio. <b>Nunca compartas tu contraseña</b> con otros niños ni la escribas en el foro.'); }},
 {id:'foro', test:function(t){ return t==='foro' || has(t,['preguntarle a la profe','pregunta a la profe','preguntar a la profe','hablar con la profe','escribirle a la profe','escribir a la profe','contactar','profesora','profesor']); },
  run:function(){ addBot('💬 Puedes escribirle a tu profe en '+FORUM()+'. Escribe un título corto (por ejemplo: <i>Duda Clase 3 - Módulo 2</i>) y cuenta tu pregunta. Tus compañeros también verán la respuesta, así que no escribas datos privados como tu dirección o tu teléfono.'); }},
 {id:'diccionario', test:function(t){ return t==='diccionario' || has(t,['abrir el diccionario','glosario']); },
  run:function(){ addBot(CFG.glossaryUrl?'📖 Aquí está '+link(CFG.glossaryUrl,'el diccionario del curso')+'. También puedes preguntarme a mí: <i>¿qué es un cenote?</i>':'Pregúntame cualquier palabra, por ejemplo: <i>¿qué es una fracción?</i>'); }},
 {id:'cursos', test:function(t){ return has(t,['otros cursos','mis cursos','matematica','ciencias','lenguaje','historia']) && has(t,['ir','donde','curso','cursos','abrir','ver']); },
  run:function(){ addBot('📚 Tus cursos: '+link(origin+'/my/courses.php','Mis cursos')+'.'); }},
 {id:'aburrido', test:function(t){ return has(t,['aburrido','aburrida','me aburro','lata','cansado','cansada','sueno','no quiero estudiar','flojera']); },
  run:function(){ addBot(pick(['¡Te entiendo! 😅 Haz una <b>pausa activa</b>: párate, estira los brazos hacia el cielo, da 10 saltitos y toma agua. ¡Después sigues con más energía! 💧','Un truco: trabaja <b>15 minutos</b> concentrado y luego descansa 5. ¡Tu cerebro lo agradece! 🧠✨','¿Y si jugamos un poquito para despertar? 🎲'] ), [['🎲 Jugar','jugar'],['🤓 Dato curioso','dato curioso']]); }},
 {id:'triste', test:function(t){ return has(t,['triste','me siento mal','lloro','llorando','me siento solo','me siento sola','estoy solo','estoy sola','tengo miedo','nadie me quiere','me molestan','bullying','me pegan','me hacen bullying','me insultan']); },
  run:function(){ addBot('💛 Siento mucho que te sientas así. Lo que sientes es importante. Por favor, <b>cuéntaselo a un adulto de confianza</b>: tu mamá, tu papá, alguien de tu familia o tu profe. Ellos te pueden ayudar.<br>Si alguien te está molestando o haciendo daño, <b>no es tu culpa</b> y es muy valiente contarlo. 🤗'); }},
 {id:'chiste', test:function(t){ return has(t,['chiste','broma','algo gracioso','hazme reir','adivinanza']); },
  run:function(){ addBot(pick(CFG.jokes||['¿Qué le dijo un número 0 a un 8? ¡Qué lindo cinturón! 😄'])); }},
 {id:'dato', test:function(t){ return has(t,['dato curioso','datos curiosos','sabias que','curiosidad','algo interesante']); },
  run:function(){ addBot('🤓 <b>¿Sabías que…?</b><br>'+pick(CFG.facts||['¡Tu cerebro sigue aprendiendo incluso mientras duermes!']), [['🤓 Otro dato','dato curioso']]); }},
 {id:'hora', test:function(t){ return has(t,['que hora es','que dia es','fecha de hoy']); },
  run:function(){ var d=new Date(); addBot('🕒 Hoy es '+d.toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long'})+' y son las '+d.toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'})+'.'); }},
 {id:'grosero', test:function(t){ return rx(t,/\b(weon|weona|hueon|aweonao|ctm|conchetumare|culiao|ql|mierda|puta|puto|idiota|estupido|tonto|tonta|imbecil|maricon|tarado|pesado|feo)\b/); },
  run:function(){ addBot('Hey, aquí hablamos con respeto 🙂. Si estás molesto, respira profundo… ¿Te ayudo con algo del curso?', mainChips()); }}
];
var CRISIS = ['matarme','me quiero morir','quiero morir','morirme','suicid','hacerme dano','cortarme','no quiero vivir','me hago dano','me pegan en mi casa','me tocan','abusan','abuso'];

/* ---------- juego ---------- */
var quizState=null;
function quiz(){
  var pool=DICT.filter(function(e){ return e.d.length<200; }); if(pool.length<4) pool=DICT;
  if(pool.length<4){ return addBot('Todavía no tengo suficientes palabras para jugar 😅'); }
  var right=pick(pool), opts=[right];
  while(opts.length<3){ var o=pick(pool); if(opts.indexOf(o)<0) opts.push(o); }
  opts.sort(function(){ return Math.random()-0.5; });
  var safe=esc(right.d).replace(new RegExp(right.t.split(' ')[0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'ig'),'_____');
  var id='q'+(uid++); quizState={id:id, right:right};
  addBot('🎲 <b>¿Qué palabra es?</b><br><i>“'+safe+'”</i><div class="rb-steps">'+opts.map(function(o){ return '<div><button class="rb-inbtn" data-quiz="'+id+'|'+(o===right?1:0)+'">'+esc(o.t)+'</button></div>'; }).join('')+'</div>');
}
function quizAnswer(b){
  var p=b.getAttribute('data-quiz').split('|'); if(!quizState||quizState.id!==p[0]) return;
  var box=b.closest('.rb-msg'); box.querySelectorAll('[data-quiz]').forEach(function(x){ x.disabled=true; if(x.getAttribute('data-quiz').split('|')[1]==='1') x.classList.add('rb-ok'); });
  if(p[1]==='1'){ addBot(pick(['¡Correcto! 🎉','¡Bien hecho! 🌟','¡Muy bien! 💪'])+' La palabra era <b>'+esc(quizState.right.t)+'</b>.', [['🎲 Otra','jugar'],['🎮 Más juegos','zona de juegos'],['🏠 Menú','menu']]); }
  else { b.classList.add('rb-no'); addBot('¡Casi! 😅 La respuesta era <b>'+esc(quizState.right.t)+'</b>. ¡Inténtalo con otra!', [['🎲 Otra','jugar'],['🎮 Más juegos','zona de juegos'],['🏠 Menú','menu']]); }
  quizState=null;
}

function mainChips(){
  var c=[['📚 Mis clases','modulos'],['🧩 Ayuda con mi guía','ayuda guia'],['📖 ¿Qué significa…?','que significa'],['✅ ¿Qué me toca?','que me toca'],['📤 ¿Cómo subo la guía?','como subo la guia'],['🏅 Insignias y pruebas','insignias'],['🎲 Jugar','jugar']];
  if(typeof AI!=='undefined' && AI.supported && !AI.wanted()) c.push(['🧠 Modo IA','activar ia']);
  return c;
}

/* ---------- arreglo de palabras mal escritas ---------- */
var FIX = {q:'que',k:'que',ke:'que',xq:'porque',pq:'porque',porq:'porque',nose:'no se',nos:'nos',ntp:'no te preocupes',tb:'tambien',tmb:'tambien',xfa:'por favor',porfa:'por favor',pls:'por favor',
  gia:'guia',jia:'guia',guai:'guia',guias:'guias',guiaa:'guia',ejersicio:'ejercicio',ejercisio:'ejercicio',ejerccio:'ejercicio',ejercico:'ejercicio',ejecicio:'ejercicio',ejercicios:'ejercicio',
  actividades:'actividad',activida:'actividad',actibidad:'actividad',controlitos:'controlito',contorlito:'controlito',controlto:'controlito',control:'controlito',
  entinedo:'entiendo',entiedo:'entiendo',entindo:'entiendo',etiendo:'entiendo',entendi:'entiendo',entendio:'entiendo',cacho:'entiendo',caxo:'entiendo',pesco:'entiendo',
  modlo:'modulo',mdulo:'modulo',moudlo:'modulo',clas:'clase',calse:'clase',clace:'clase',klase:'clase',preguta:'pregunta',pregnta:'pregunta',
  ayudaa:'ayuda',ayudame:'ayudame',ayudenme:'ayudame',aiuda:'ayuda',profee:'profe',profesora:'profe',profesor:'profe',tia:'profe',miss:'profe'};
function fixTypos(t){ return t.split(' ').map(function(w){ return FIX.hasOwnProperty(w)?FIX[w]:w; }).join(' '); }

var NUMW={uno:1,una:1,primera:1,primer:1,primero:1,dos:2,segunda:2,segundo:2,tres:3,tercera:3,tercer:3,tercero:3,cuatro:4,cuarta:4,cuarto:4,cinco:5,quinta:5,quinto:5,seis:6,sexta:6,sexto:6,siete:7,septima:7,septimo:7,ocho:8,octava:8,octavo:8,nueve:9,diez:10};
function parseClass(t, tr){
  var m=null,c=null,r;
  if((r=(tr||t).match(/\b([1-7])\s*[.,\-]\s*([1-8])\b/))){ m=+r[1]; c=+r[2]; }
  if((r=t.match(/(?:modulo|mod|unidad)\s*(?:n(?:ro|umero)?\s*)?([1-7])\b/))) m=+r[1];
  if((r=t.match(/(?:clase|leccion)\s*(?:n(?:ro|umero)?\s*)?([1-8])\b/))) c=+r[1];
  if(c==null && (r=t.match(/(?:clase|leccion) (uno|dos|tres|cuatro|cinco|seis|siete|ocho)\b/))) c=NUMW[r[1]];
  if(c==null && (r=t.match(/\b(primera|segunda|tercera|cuarta|quinta|sexta|septima|octava) clase/))) c=NUMW[r[1]];
  if(m==null && (r=t.match(/modulo (uno|dos|tres|cuatro|cinco|seis|siete)\b/))) m=NUMW[r[1]];
  if(m==null && (r=t.match(/\b(primer|segundo|tercer|cuarto|quinto|sexto|septimo) modulo/))) m=NUMW[r[1]];
  return {m:m,c:c};
}
function parseAct(t){
  var r=t.match(/(?:ejercicio|actividad|item|pregunta|parte|problema|punto|numero|desafio|reto)\s*(?:n(?:ro|umero)?\s*)?(\d{1,2})\b/);
  if(r) return +r[1];
  r=t.match(/(?:ejercicio|actividad|item|pregunta|parte|problema|punto|desafio) (uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/); if(r) return NUMW[r[1]];
  r=t.match(/\b(primera|primer|segunda|segundo|tercera|tercer|cuarta|cuarto|quinta|quinto|sexta|sexto) (?:actividad|pregunta|parte|ejercicio|item)/); if(r) return NUMW[r[1]];
  return null;
}
var GUIDE_W=['guia','ejercicio','actividad','item','tarea','problema','desafio','crucigrama','sopa de letras','tabla','mapa conceptual','verdadero o falso','seleccion multiple','pareados','completar'];
var HARD_W=['no entiendo','no se','no me sale','no me resulta','no puedo','ayuda','ayudame','como se hace','como hago','como lo hago','como se responde','como respondo','me cuesta','dificil','complicado','explica','explicame','que hay que hacer','que tengo que hacer','que hago','que piden','que significa','no comprendo','pista','estoy perdido','estoy perdida','me perdi','confundido','confundida','no le entiendo','enredado'];
function numsIn(title){
  var t=norm(title).replace(/\b(\d+) a (\d+)\b/g,function(m0,a,b){ var o=[]; for(var i=+a;i<=+b&&i-a<15;i++) o.push(i); return o.join(' '); });
  var out=[]; (t.match(/\b\d+\b/g)||[]).forEach(function(x){ out.push(+x); }); return out;
}

/* ---------- ayuda con la guía ---------- */
function guideHelp(m,c,n, userText){
  ctx.m=m; ctx.c=c; ctx.pend=null;
  var P=CFG.pistas&&CFG.pistas[m+'.'+c];
  if(P){
    if(n!=null){ for(var i=0;i<P.length;i++){ if(numsIn(P[i][0]).indexOf(n)>=0) return pistasReply(m,c,i); }
      return pistasReply(m,c,null,'No encontré el número '+n+' exacto, pero aquí están todas las partes de la guía. ¿Cuál es la tuya?'); }
    return pistasReply(m,c,null);
  }
  return studyHelp(m,c,n,userText);
}
function studyHelp(m,c,n,userText){
  var k=IDX[m]&&IDX[m][c]; var t=topicTitle(m,c);
  var h='<b>🧩 Ayuda para '+(n!=null?'el ejercicio '+n+' de ':'')+'la guía · Módulo '+m+', Clase '+c+'</b>'+(t?'<br><i>'+esc(t)+'</i>':'');
  h+='<br>¡Vamos paso a paso! Prueba esto:<div class="rb-steps">'+(CFG.tips||[
    '1. 📖 Lee la instrucción <b>dos veces</b>, despacito. Subraya lo que te piden hacer.',
    '2. 🔍 Busca las palabras difíciles: pregúntamelas a mí.',
    '3. 🎬 Vuelve a mirar el video y la presentación de la clase: ahí está la explicación.',
    '4. ✏️ Inténtalo, aunque no estés seguro. ¡Equivocarse también es aprender!',
    '5. 🔑 Cuando apruebes el controlito, el solucionario te mostrará cómo se hacía.'
  ]).map(function(x){ return '<div>'+x+'</div>'; }).join('')+'</div>';
  var links=[]; if(k){ k.videos.forEach(function(v){ links.push(link(v.url,'🎬 Video'+(v.name?': '+esc(v.name):''))); }); if(k.pres) links.push(link(k.pres,'📊 Presentación')); if(k.guia) links.push(link(k.guia,'📝 Guía')); }
  if(links.length) h+='<b>Repasa aquí:</b><br>'+links.join('<br>');
  var words=userText?termsInText(userText):[]; if(words.length) h+='<div class="rb-steps">'+words.slice(0,2).map(function(x){ return '<div>📖 <b>'+esc(x.t)+':</b> '+esc(x.d)+'</div>'; }).join('')+'</div>';
  h+='<br>Si después de esto sigues con dudas, escríbele a tu profe en '+FORUM()+' contando qué ejercicio es y qué parte no entiendes. 💪';
  addBot(h, [['📖 Preguntar una palabra','que significa'],['📘 Ver la clase','modulo '+m+' clase '+c]]);
}
function askModuleFor(n){
  ctx.pend={act:n};
  addBot('¡Te ayudo! 🧩 '+(n!=null?'Para encontrar el <b>ejercicio '+n+'</b>, ':'')+'dime de qué <b>módulo</b> es tu guía:', [1,2,3,4,5,6,7].filter(function(m){ return IDX[m]; }).map(function(m){ return ['Módulo '+m,'elegir modulo '+m]; }));
}
function askClassFor(m){
  var n=ctx.pend?ctx.pend.act:null;
  addBot('¿Y de qué <b>clase</b> del Módulo '+m+'?', Object.keys(IDX[m]||{}).map(function(c){ var t=topicTitle(m,+c); return ['Clase '+c+(t?' · '+t.split(' ').slice(0,3).join(' ')+'…':''),'guia '+m+'.'+c+' '+(n!=null?n:0)]; }));
}

/* ---------- avance del estudiante ---------- */
function nextTask(){
  if(!ORDER.length) return addBot('Para ver qué te toca, entra a tu curso y revisa el primer elemento que no tenga el ✅. ¡Siempre se avanza en orden!');
  var nx=null; for(var i=0;i<ORDER.length;i++){ if(!ORDER[i].done){ nx=ORDER[i]; break; } }
  if(!nx) return addBot('🎉 ¡Increíble! Ya completaste todo lo que hay en este curso. ¡Felicitaciones! 🏆');
  var done=ORDER.filter(function(x){return x.done;}).length;
  var h='✅ Llevas <b>'+done+' de '+ORDER.length+'</b> actividades completadas.<br>👉 Lo que te toca ahora: <b>Módulo '+nx.m+(nx.c?', Clase '+nx.c:'')+'</b> — '+link(nx.url,esc(nx.name.replace(/^Clase \d+ - /,'')));
  if(/Gu[ií]a/.test(nx.name)) h+='<br><small>Recuerda: descárgala, complétala y súbela con “Agregar entrega”.</small>';
  if(/Controlito/.test(nx.name)) h+='<br><small>Se abre cuando entregaste la guía de esa clase.</small>';
  if(nx.c) ctx.m=nx.m, ctx.c=nx.c;
  addBot(h, [['📈 ¿Cómo voy en cada módulo?','como voy'],['🧩 Ayuda con esa guía','ayuda guia']]);
}
function progress(){
  if(!ORDER.length) return nextTask();
  var h='<b>📈 Tu avance</b><div class="rb-steps">';
  for(var m=1;m<=7;m++){ var a=ORDER.filter(function(x){return x.m===m;}); if(!a.length) continue; var d=a.filter(function(x){return x.done;}).length; var p=Math.round(100*d/a.length);
    h+='<div>Módulo '+m+': <span style="display:inline-block;width:110px;height:10px;background:#e9ecef;border-radius:6px;vertical-align:middle;overflow:hidden"><span style="display:block;height:100%;width:'+p+'%;background:linear-gradient(90deg,#69db7c,#4dabf7)"></span></span> '+p+'%'+(p===100?' 🏅':'')+'</div>'; }
  addBot(h+'</div>', [['✅ ¿Qué me toca?','que me toca']]);
}

/* ---------- más preguntas frecuentes ---------- */
var NOENT = [ {test:function(t){ return has(t,['no entiendo nada','no entiendo','no se nada','todo es dificil','es muy dificil','me cuesta todo']); },
  run:function(){ addBot('💛 ¡Tranquilo! Vamos de a poquito. ¿Qué es lo que no entiendes?', [['🧩 Un ejercicio de la guía','ayuda guia'],['📖 Una palabra','que significa'],['📘 Una clase','modulos'],['🖥️ Cómo usar el aula','que hago primero'],['💬 Preguntar a la profe','foro']]); }}];
var FAQ2 = [
 {test:function(t){ return has(t,['zona de juegos','mas juegos','otros juegos','juegos del curso','quiero jugar mas']); },
  run:function(){ var z={2:1589,8:1590,9:1591}[CFG.course]; addBot('🎮 ¡En la <b>Zona de juegos</b> hay memorice, trivia, adivina la palabra, carreras y mucho más! '+(z?link(origin+'/mod/page/view.php?id='+z,'👉 Ir a la Zona de juegos'):'')); }},
 {test:function(t){ return has(t,['profe no me responde','profe no responde','no me contesta','no me han respondido','nadie me responde']); },
  run:function(){ addBot('⏳ Tu profe responde apenas puede, ¡ten paciencia! Mientras tanto, revisa si alguien ya hizo la misma pregunta en '+FORUM()+'. Si es algo urgente, pídele a un adulto de tu casa que se comunique con el colegio.'); }},
 {test:function(t){ return has(t,['tengo una pregunta','tengo una duda','una consulta','te quiero preguntar','te puedo preguntar','puedo preguntarte']) && t.split(' ').length<=7; },
  run:function(){ addBot('¡Claro! 😊 Escríbeme tu pregunta. Por ejemplo: <i>“no entiendo el ejercicio 2 de la clase 3”</i>, <i>“¿qué es '+(DICT.length?esc(pick(DICT).t.toLowerCase()):'una palabra')+'?”</i> o <i>“¿cómo subo la guía?”</i>', mainChips()); }},
 {test:function(t){ return has(t,['editar entrega','cambiar la guia','cambiar mi guia','cambiar el archivo','me equivoque de archivo','subi mal','subi otra','borrar la entrega','borrar mi entrega','volver a subir','subir de nuevo','reemplazar','corregir la entrega','subi la guia equivocada']); },
  run:function(){ addBot('✏️ Si la guía todavía está abierta, entra a ella y presiona <b>“Editar entrega”</b>. Ahí puedes borrar el archivo (ícono de la basurita) y subir el correcto. Después presiona <b>“Guardar cambios”</b>. Si no aparece el botón, avísale a tu profe en '+FORUM()+'.'); }},
 {test:function(t){ return has(t,['cuando cierra','cuando se cierra','hasta cuando','plazo','fecha limite','fecha de entrega','se me paso','atrasado','atrasada','llegue tarde','entregue tarde','muy tarde','vencio','vencida','ya cerro','fecha']); },
  run:function(){ addBot('📅 Debajo del nombre de cada guía aparecen las fechas de <b>Apertura</b> y <b>Cierre</b>. Si se te pasó la fecha, <b>igual intenta subirla</b> y avísale a tu profe en '+FORUM()+'. ¡Lo importante es que aprendas y no te quedes atrás! 💪', [['✅ ¿Qué me toca?','que me toca']]); }},
 {test:function(t){ return has(t,['reprobe','repobre','me fue mal','saque mala nota','mala nota','no aprobe','no pase','me saque un','otro intento','reintentar','volver a dar','repetir el','intentos','dar de nuevo']); },
  run:function(){ addBot('💛 ¡Tranquilo! Una nota no dice cuánto vales. Haz esto:<div class="rb-steps"><div>1. Mira otra vez el video y la presentación de esa clase.</div><div>2. Revisa las pistas y las palabras difíciles.</div><div>3. Si aparece el botón <b>“Reintentar”</b> o <b>“Realizar otro intento”</b>, ¡vuelve a intentarlo!</div><div>4. Si no aparece, pregúntale a tu profe en '+FORUM()+'.</div></div>¡Equivocarse es parte de aprender! 🌱'); }},
 {test:function(t){ return has(t,['impresora','imprimir','cuaderno','a mano','en papel','escribir en el computador','en el computador','en word']); },
  run:function(){ addBot('🖨️ ¡No necesitas impresora! Tienes dos opciones:<div class="rb-steps"><div>1. 💻 Completar la guía en el computador (se abre con Word o Google Docs) y subir el archivo.</div><div>2. 📓 Escribir las respuestas en tu cuaderno, poniendo el número de cada actividad, y subir fotos claras.</div></div><small>Si tienes dudas sobre qué forma prefiere tu profe, pregúntale en el foro.</small>'); }},
 {test:function(t){ return has(t,['camara','foto','fotos','celular','telefono','desde el cel']); },
  run:function(){ addBot('📸 Para subir fotos de tu guía:<div class="rb-steps"><div>1. Saca la foto con buena luz, la hoja derecha y que se lea bien.</div><div>2. Si usas el celular, entra al aula desde el navegador del celular, abre la guía y presiona <b>“Agregar entrega”</b>.</div><div>3. Toca el recuadro de archivos y elige tus fotos.</div><div>4. Presiona <b>“Guardar cambios”</b>.</div></div>'); }},
 {test:function(t){ return has(t,['rubrica']); }, run:function(){ addBot('📋 Una <b>rúbrica</b> es una tabla que muestra cómo se va a revisar tu trabajo: qué cosas debe tener para que esté “Logrado”. ¡Léela antes de empezar y úsala para revisar tu trabajo al final!'); }},
 {test:function(t){ return has(t,['cuantas clases','cuantos modulos','cuanto dura','cuanto falta','cuando termino','cuando se termina']); },
  run:function(){ addBot('📚 El curso tiene <b>7 módulos</b>. Cada módulo tiene <b>8 clases</b> y al final una <b>prueba</b>. Cuando apruebas las 7 pruebas, ¡ganas tu certificado! 🎓', [['📈 ¿Cómo voy?','como voy']]); }},
 {test:function(t){ return has(t,['como vuelvo','volver al curso','ir al curso','inicio del curso','pagina principal','donde estan mis clases','donde estan las clases','me perdi en la pagina']); },
  run:function(){ addBot('🧭 Para volver al inicio del curso: '+link(origin+'/course/view.php?id='+CFG.course,'Ir a mi curso')+'. También puedes usar el botón ☰ de la izquierda para ver todas las clases.'); }},
 {test:function(t){ return has(t,['no tengo internet','sin internet','se corto el internet','se cae el internet','lento','se demora']); },
  run:function(){ addBot('🌐 Si el internet anda lento: cierra otras pestañas y programas, acércate al router (el aparato del wifi) y recarga la página con F5. Puedes descargar la guía cuando tengas internet y completarla sin conexión.'); }},
 {test:function(t){ return has(t,['se borro','se me borro','perdi mi guia','perdi lo que','se cerro','se me cerro','no se guardo']); },
  run:function(){ addBot('😟 ¡Uy! Para que no te pase: <b>guarda tu guía seguido</b> en tu computador mientras trabajas. Si la estabas haciendo en Word, búscala en <b>Descargas</b> o en <b>Documentos</b>. Si se perdió, descárgala de nuevo desde la clase. ¡Tú puedes! 💪'); }},
 {test:function(t){ return has(t,['saltar','saltarme','puedo hacer otra clase','adelantarme','en desorden','sin ver el video']); },
  run:function(){ addBot('🪜 Las clases se hacen <b>en orden</b>: algunas partes se abren solo cuando terminas la anterior (por ejemplo, el controlito se abre cuando entregas la guía). ¡Así aprendes paso a paso!'); }},
 {test:function(t){ return has(t,['como estudio','como estudiar','estudiar para la prueba','preparar la prueba','repasar','repaso','tecnicas de estudio']); },
  run:function(){ addBot('📚 <b>Cómo estudiar para la prueba</b><div class="rb-steps"><div>1. Revisa tus guías corregidas con el solucionario.</div><div>2. Haz una lista de las palabras importantes y pregúntamelas.</div><div>3. Explícale a alguien de tu casa lo que aprendiste: ¡si lo puedes explicar, lo sabes!</div><div>4. Juega conmigo a adivinar palabras 🎲.</div><div>5. Duerme bien la noche antes. 😴</div></div>', [['🎲 Jugar','jugar']]); }},
 {test:function(t){ return has(t,['concentrar','concentro','me distraigo','distraido','distraida']); },
  run:function(){ addBot('🎯 Trucos para concentrarte: aleja el celular y la tele 📵, ten agua cerca 💧, trabaja 15 minutos y descansa 5, y empieza por lo más fácil para entrar en calor. ¡Tú puedes!'); }},
 {test:function(t){ return has(t,['no se escucha','sin sonido','no tiene sonido','volumen']); },
  run:function(){ addBot('🔊 Revisa: 1) el volumen del computador, 2) el volumen del video (el parlantito abajo del video), 3) que no tengas audífonos desconectados. Si sigue sin sonido, recarga la página.'); }},
 {test:function(t){ return has(t,['letra chica','muy chico','agrandar','zoom','no veo bien','se ve chico']); },
  run:function(){ addBot('🔍 Para agrandar la página: mantén apretada la tecla <b>Ctrl</b> y presiona <b>+</b>. Para achicarla: <b>Ctrl</b> y <b>−</b>. ¡También puedes tocar 🔊 para que te lea mis respuestas!'); }},
 {test:function(t){ return has(t,['te quiero','eres genial','eres lindo','eres el mejor','me caes bien','eres bacan','eres chistoso']); },
  run:function(){ addBot(pick(['¡Aww, gracias! 🥰 Tú también eres genial.','¡Me alegraste el día! 😊🤖','¡Gracias! Me encanta ayudarte. 💙'])); }},
 {test:function(t){ return has(t,['cuantos anos tienes','donde vives','tienes amigos','que te gusta','eres hombre','eres mujer','comes','duermes','tienes familia','como estas','estas bien']); },
  run:function(){ addBot(pick(['Soy un robot, así que no como ni duermo 😄. Vivo dentro del aula de tu colegio y lo que más me gusta es ayudar a niños como tú.','¡Estoy súper bien, gracias por preguntar! 🤖✨ ¿Y tú, cómo vas con tus clases?','Mis amigos son todos los niños del colegio… ¡incluyéndote a ti! 💙'])); }},
 {test:function(t){ return has(t,['mamá','mama','papá','papa','apoderado']) && has(t,['ayuda','como','puede','ver']); },
  run:function(){ addBot('👨‍👩‍👧 Tu mamá, papá o apoderado puede sentarse contigo y revisar: qué te toca (pregúntame “¿qué me toca?”), tus notas y tus insignias. ¡Y siempre pueden escribirle a tu profe!'); }}
];

/* ---------- cerebro ---------- */
function handle(raw, shown){
  var text=(raw||'').trim(); if(!text) return;
  addUser(shown||text);
  var t=fixTypos(norm(text));
  var tr=fixTypos(text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[¿?¡!]/g,' ').replace(/\s+/g,' ').trim());

  if(has(t,CRISIS)){
    return addBot('💛 Gracias por contármelo. Lo que sientes es muy importante y <b>no estás solo ni sola</b>. Por favor, <b>ahora mismo cuéntaselo a un adulto de confianza</b>: tu mamá, tu papá, alguien de tu familia o tu profe.<br>También puedes pedirle a un adulto que llame gratis al <b>*4141</b> (línea de ayuda, todos los días, a toda hora). Si estás en peligro ahora, llama al <b>131</b> (ambulancia) o al <b>133</b> (Carabineros).');
  }
  // comandos internos de los botones
  var r;
  if((r=tr.match(/^pista (\d)\.(\d) (\d+)$/))) return pistasReply(+r[1],+r[2],+r[3]-1);
  if((r=tr.match(/^pistas (\d)\.(\d)$/))) return pistasReply(+r[1],+r[2],null);
  if((r=tr.match(/^guia (\d)\.(\d) (\d+)$/))) return guideHelp(+r[1],+r[2],+r[3]||null);
  if((r=t.match(/^elegir modulo (\d)$/))) return askClassFor(+r[1]);
  if(t==='activar ia ahora') return AI.enable();
  if(t==='activar ia'||has(t,['modo ia','activar la ia','prender la ia','encender la ia','usar la ia','cerebro ia'])){ if(has(t,['desactivar','apagar'])) return AI.disable(); return AI.wanted()?addBot('🧠 Mi modo IA ya está activado. ¡Pregúntame lo que quieras sobre tus materias!'):AI.offer(); }
  if(has(t,['desactivar ia','apagar ia','desactivar la ia','apagar la ia','quitar la ia'])) return AI.disable();
  if(t==='menu'||t==='inicio'||t==='ayuda'||has(t,['que puedes hacer','en que me ayudas','que sabes hacer','que haces','para que sirves'])) return addBot('Puedo ayudarte con esto 👇', mainChips());
  if(FAQ2[0].test(t)) return FAQ2[0].run(t);
  if(t==='jugar'||has(t,['juguemos','jugar','juego','quiz','trivia','adivinar'])) return quiz();
  if(t==='palabra al azar') return defReply(pick(DICT));
  if(t==='modulos'||t==='mis clases'||t==='clases'||has(t,['ver mis clases','ver las clases','lista de clases'])) return addBot('¿Qué módulo quieres ver?', [1,2,3,4,5,6,7].filter(function(m){return IDX[m];}).map(function(m){ return ['Módulo '+m+(modName(m)?' · '+modName(m).split(' ').slice(0,3).join(' ')+'…':''),'modulo '+m]; }));
  if(t==='que significa') return addBot('¡Escríbeme la palabra que no entiendes! 📖 Por ejemplo: <i>¿qué es '+(DICT.length?esc(DICT[Math.min(5,DICT.length-1)].t.toLowerCase()):'una palabra')+'?</i>');
  if(t==='ayuda guia'||has(t,['ayuda con mi guia','ayuda con la guia'])){ if(ctx.m&&ctx.c) return guideHelp(ctx.m,ctx.c,null,''); return askModuleFor(null); }
  if(has(t,['que me toca','que sigue','que tengo que hacer hoy','que debo hacer ahora','que hago ahora','que me falta','que me queda','siguiente actividad','donde quede','en que quede'])) return nextTask();
  if(has(t,['como voy','cuanto llevo','mi avance','mi progreso','cuanto me falta','en que voy'])) return progress();

  var pc=parseClass(t, tr), act=parseAct(t);
  var guideWord=has(t,GUIDE_W), hardWord=has(t,HARD_W), wantsPistas=has(t,['pista','pistas']);
  var isGuideHelp = wantsPistas || (guideWord && hardWord) || (act!=null && (hardWord||guideWord));
  if(ctx.pend && (t.split(' ').length>4 || has(t,['video','presentacion','nota','insignia','prueba']))) ctx.pend=null;
  if(ctx.pend){
    if((r=t.match(/^([1-8])$/))){ if(ctx.pend.m==null && +r[1]<=7) pc.m=+r[1]; else pc.c=+r[1]; }
    if(pc.m!=null||pc.c!=null) isGuideHelp=true; else if(!isGuideHelp) ctx.pend=null;
    if(act==null && ctx.pend) act=ctx.pend.act;
  }

  if(isGuideHelp){
    var m=pc.m!=null?pc.m:(ctx.pend&&ctx.pend.m)||ctx.m, c=pc.c!=null?pc.c:(pc.m==null?ctx.c:null);
    if(m!=null && c!=null) return guideHelp(m,c,act,text);
    if(m!=null){ ctx.pend={act:act,m:m}; return askClassFor(m); }
    return askModuleFor(act);
  }
  if(pc.c==null && pc.m!=null && !has(t,['prueba'])) return moduleCard(pc.m);
  if(pc.c!=null){
    var m2=pc.m!=null?pc.m:ctx.m;
    if(m2==null){ ctx.c=pc.c; return addBot('¿De qué módulo es la <b>Clase '+pc.c+'</b>?', [1,2,3,4,5,6,7].filter(function(x){return IDX[x];}).map(function(x){ return ['Módulo '+x, 'modulo '+x+' clase '+pc.c]; })); }
    if(has(t,['video'])){ var k=IDX[m2]&&IDX[m2][pc.c]; if(k&&k.videos.length){ ctx.m=m2;ctx.c=pc.c; return addBot('🎬 '+k.videos.map(function(v){return link(v.url,'Video: '+esc(v.name));}).join('<br>')); } }
    return classCard(m2,pc.c);
  }

  for(var j=0;j<FAQ2.length;j++){ if(FAQ2[j].test(t)) return FAQ2[j].run(t); }
  for(var i=0;i<FAQ.length;i++){ if(FAQ[i].test(t)) return FAQ[i].run(t); }
  if(NOENT[0].test(t) && !termsInText(t).length) return NOENT[0].run(t);

  if(AI.wanted() && /^(por que|porque|como era|como eran|como vivian|como hacian|como se|como funciona|cuentame|explicame|que paso|para que|cual es la diferencia|en que se parecen|que hacian|que comian|quien invento|por que es importante|que pasaria)/.test(t) && !/^(que es|que son|que significa)/.test(t)) return AI.ask(text, termsInText(t), searchClasses(t,3));
  // definiciones y "cómo se hace"
  var q=t.replace(/^(y |oye |profe |robi |hola |me puedes decir |puedes decirme |me podrias decir |sabes |dime |explicame |explica |define |definicion de |significado de |el significado de |ensename |enseñame |no entiendo |no se )+/,'')
         .replace(/^(que|quien|quienes|cual|cuales) (es|son|era|eran|fue|fueron|significa|significan|quiere decir|seria) /,'')
         .replace(/^como (se )?(hace|hacen|hago|calcula|calculo|resuelve|resuelvo|saca|saco|lee|leo|usa|uso|hacer|calcular|resolver|leer)? ?/,'')
         .replace(/^(que|q) (es|son) /,'').replace(/^(un|una|el|la|los|las|lo) /,'').replace(/ (en|de) (historia|matematica|ciencias|la clase|el modulo).*$/,'').trim();
  var e=findTerm(q) || (q.split(' ').length<=3 ? findTerm(q.split(' ').slice(-1)[0]) : null);
  if(e) return defReply(e);
  var inText=termsInText(t);
  if(inText.length===1 && t.split(' ').length<=9) return defReply(inText[0]);

  // búsqueda por tema / IA
  var res=searchClasses(t,3);
  if(AI.wanted()) return AI.ask(text, inText, res);
  if(fallbackSearch(t, inText, res)!==false) return;
  if(guideWord || hardWord){ return addBot('¡Te ayudo! 💛 ¿Qué necesitas?', [['🧩 Ayuda con un ejercicio de la guía','ayuda guia'],['📖 Entender una palabra','que significa'],['📘 Ver una clase','modulos'],['💬 Preguntar a la profe','foro']]); }
  addBot(pick(['Mmm… 🤔 no estoy seguro de entenderte.','¡Uy! Esa no me la sé 😅.','Hmm, todavía no sé responder eso 🙈.'])+' Prueba escribiéndolo de otra forma, por ejemplo: <i>“no entiendo el ejercicio 2 de la clase 3 del módulo 1”</i> o <i>“¿qué es '+(DICT.length?esc(pick(DICT).t.toLowerCase()):'una palabra')+'?”</i>.'+(AI.supported?' O activa mi <b>🧠 modo IA</b> para preguntas más libres.':'')+' También puedes preguntarle a tu profe en '+FORUM()+'.', AI.supported?[['🧠 Activar modo IA','activar ia']].concat(mainChips()):mainChips());
}

/* ---------- 🧠 modo IA (funciona dentro del computador del alumno) ---------- */
var AI = (function(){
  var MODELS = ['Qwen2.5-1.5B-Instruct-q4f16_1-MLC','Qwen2.5-0.5B-Instruct-q4f16_1-MLC'];
  var LIB = 'https://esm.run/@mlc-ai/web-llm@0.2.89';
  var engine=null, loading=null, history=[], modelUsed=null;
  function store(k,v){ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v); }catch(e){ return null; } }
  var api = {
    supported: false, // desactivado: la IA en el navegador se congeló en computadores con gráficos integrados (prueba 11-12-2026)
    checkAdapter: function(){ try{ return navigator.gpu.requestAdapter().then(function(a){ return !!a; }).catch(function(){ return false; }); }catch(e){ return Promise.resolve(false); } },
    ready: false,
    wanted: function(){ return api.supported && store('robi_ai_on')==='1'; },
    disable: function(){ store('robi_ai_on','0'); addBot('Listo, apagué mi modo IA 🧠💤. Seguiré respondiendo con el material del colegio. Si quieres volver a activarlo, escribe <i>activar IA</i>.'); },
    offer: function(){
      if(!api.supported) return addBot('🛠️ Mi modo IA está en pausa por ahora. ¡Pero igual puedo ayudarte con tus clases, palabras difíciles, pistas y cómo usar el aula! 😊', mainChips());
      addBot('🧠 <b>Modo IA de Robi</b><br>Puedo activar un “cerebro” de inteligencia artificial que funciona <b>dentro de tu computador</b> (no se envía nada a internet) para responder preguntas más libres.<div class="rb-steps"><div>⬇️ La primera vez descarga cerca de <b>1 GB</b> (puede tardar unos minutos). Después queda guardado.</div><div>⚠️ Es una IA pequeña: <b>a veces se equivoca</b>. Revisa siempre con tu material o tu profe.</div><div>👨‍👩‍👧 Pídele permiso a un adulto antes de activarlo.</div></div>', [['✅ Sí, activar modo IA','activar ia ahora'],['❌ Ahora no','menu']]);
    },
    load: function(){
      if(engine) return Promise.resolve(engine);
      if(loading) return loading;
      var bar=progressBubble();
      loading = import(LIB).then(function(webllm){
        function tryModel(i){
          if(i>=MODELS.length) throw new Error('sin modelo');
          return webllm.CreateMLCEngine(MODELS[i], { initProgressCallback: function(p){ bar.set(p.progress||0, p.text||''); } })
            .then(function(e){ modelUsed=MODELS[i]; return e; })
            .catch(function(err){ console.warn('Robi IA', MODELS[i], err); return tryModel(i+1); });
        }
        return tryModel(0);
      }).then(function(e){ engine=e; api.ready=true; bar.done(true); return e; })
        .catch(function(err){ loading=null; bar.done(false); store('robi_ai_on','0'); throw err; });
      return loading;
    },
    enable: function(){
      if(!api.supported) return api.offer();
      api.checkAdapter().then(function(ok){
      if(!ok){ store('robi_ai_on','0'); return addBot('😕 Tu computador no tiene una tarjeta de video compatible con el modo IA (o el navegador la tiene bloqueada). Prueba cerrando y abriendo Chrome. Igual sigo ayudándote con el material del colegio 💙'); }
      store('robi_ai_on','1');
      api.load().then(function(){ addBot('🧠✨ ¡Mi modo IA está listo! Ahora puedes preguntarme lo que quieras sobre tus materias. Por ejemplo: <i>¿por qué los incas construían terrazas?</i>'); })
        .catch(function(){ addBot('😕 No pude activar el modo IA en este computador (puede que no tenga suficiente memoria). Igual sigo ayudándote con el material del colegio 💙'); });
      });
    },
    ask: function(text, inText, res){
      var bad = BLOCK.some(function(w){ return norm(text).indexOf(w)>=0; });
      if(bad) return addBot('Esa pregunta no es para este espacio 🙂. Si algo te preocupa, conversa con un adulto de confianza. ¿Te ayudo con algo de tus clases?', mainChips());
      var bub=streamBubble('🧠 Pensando…'); var t0=Date.now(), got=false; var tick=setInterval(function(){ if(!got) bub.set('🧠 Pensando… '+Math.round((Date.now()-t0)/1000)+' s'); },1000);
      api.load().then(function(e){
        var context=buildContext(text, inText, res);
        var sys='Eres Robi, un robot ayudante amable de un colegio cristiano online en Chile (Colegio MonteSion). Hablas con niños y niñas de 4° básico (9 y 10 años). Materia de este curso: '+CFG.subject+'.\n'+
          'REGLAS:\n- Responde SIEMPRE en español de Chile, con palabras simples, frases cortas y un tono cálido. Máximo 6 oraciones. Puedes usar 1 o 2 emojis.\n'+
          '- Habla solo de temas escolares y de aprendizaje. Si te preguntan algo que no es para niños (violencia, sexo, drogas, cosas que dan miedo) o algo personal, di con cariño que eso no lo puedes responder y que hablen con un adulto de confianza.\n'+
          '- NO resuelvas los ejercicios de la guía, del controlito ni de la prueba. Si un niño pide la respuesta de un ejercicio, explícale cómo pensarlo con una pista o con un ejemplo distinto, y anímalo a intentarlo.\n'+
          '- Usa la información del MATERIAL DEL CURSO cuando sirva. No inventes datos: si no estás seguro, dilo y sugiere preguntarle a su profe en el foro "Pregúntale a tu profe".\n'+
          '- Si el niño se siente triste o en peligro, dile que le cuente de inmediato a un adulto de confianza.\n- Nunca pidas datos personales.\n\nMATERIAL DEL CURSO:\n'+context;
        var msgs=[{role:'system',content:sys}].concat(history.slice(-6)).concat([{role:'user',content:text}]);
        var out='';
        var timer=setTimeout(function(){ if(!got){ try{ e.interruptGenerate(); }catch(x){} } }, 90000);
        return e.chat.completions.create({messages:msgs, stream:true, temperature:0.4, max_tokens:260}).then(function(stream){
          var it=stream[Symbol.asyncIterator]();
          function step(){ return it.next().then(function(r){ if(r.done) return; var d=r.value.choices[0].delta.content||''; if(d){ got=true; clearInterval(tick); } out+=d; bub.set(out); return step(); }); }
          return step();
        }).then(function(){
          clearTimeout(timer); clearInterval(tick);
          if(!out.trim()) throw new Error('vacio');
          if(BADOUT.test(norm(out))) out='Mmm, mejor te respondo de otra forma 🙂. Pregúntame de nuevo con otras palabras o pregúntale a tu profe.';
          bub.set(out, true, res);
          history.push({role:'user',content:text},{role:'assistant',content:out});
        });
      }).catch(function(err){ clearInterval(tick); console.warn('Robi IA', err); bub.set('😕 Mi modo IA no pudo responder ahora (puede que este computador sea muy lento para la IA). Te respondo con el material del colegio:', true); if(fallbackSearch(text, inText, res)===false) addBot('Pregúntale a tu profe en '+FORUM()+' 💙'); });
    }
  };
  function buildContext(text, inText, res){
    var parts=[];
    var words=inText.slice(0,5); tokens(text).forEach(function(w){ var e=findTerm(w); if(e && words.indexOf(e)<0 && words.length<8) words.push(e); });
    words.forEach(function(e){ parts.push('- '+e.t+': '+e.d); });
    (res||[]).slice(0,2).forEach(function(r){ parts.push('- Módulo '+r.m+', Clase '+r.c+': '+topicTitle(r.m,r.c)); var P=(CFG.pistas||{})[r.m+'.'+r.c]; if(P) P.slice(0,3).forEach(function(a){ parts.push('  · '+a[0]+': '+a[1].replace(/<[^>]+>/g,'')); }); });
    var mods=[]; for(var m=1;m<=7;m++) if(modName(m)) mods.push('Módulo '+m+': '+modName(m)); parts.push('Módulos del curso: '+mods.join('; '));
    return parts.join('\n').slice(0,1600);
  }
  function md(s){ return esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>'); }
  function streamBubble(initial){
    var w=document.createElement('div'); w.className='rb-row';
    w.innerHTML='<div class="rb-av">🤖</div><div class="rb-msg rb-bot rb-ai"><span class="rb-aitxt">'+esc(initial)+'</span><button class="rb-say" title="Escuchar" aria-label="Escuchar respuesta">🔊</button></div>';
    log.appendChild(w); scroll(); var span=w.querySelector('.rb-aitxt');
    w.querySelector('.rb-say').onclick=function(){ speak(span.innerText); };
    return { set:function(txt, final, res){ span.innerHTML=md(txt)+(final?'<div class="rb-aitag">🧠 Respuesta de la IA de Robi · puede equivocarse, revisa con tu material o tu profe.</div>':'');
      if(final && res && res.length){ span.innerHTML+='<div class="rb-steps"><small>Para repasar:</small>'+res.slice(0,2).map(function(x){ return '<div>'+btn('modulo '+x.m+' clase '+x.c,'📘 M'+x.m+' · Clase '+x.c)+' '+esc(topicTitle(x.m,x.c))+'</div>'; }).join('')+'</div>';
        span.querySelectorAll('[data-say]').forEach(function(b){ b.onclick=function(){ handle(b.getAttribute('data-say'), b.textContent); }; }); }
      scroll(); } };
  }
  function progressBubble(){
    var w=document.createElement('div'); w.className='rb-row';
    w.innerHTML='<div class="rb-av">🤖</div><div class="rb-msg rb-bot">🧠 Preparando mi cerebro de IA… <b class="rb-pct">0%</b><div class="rb-pbar"><span></span></div><small class="rb-ptxt">La primera vez puede tardar unos minutos. ¡No cierres esta página!</small></div>';
    log.appendChild(w); scroll(); var pct=w.querySelector('.rb-pct'), sp=w.querySelector('.rb-pbar span');
    return { set:function(p){ var v=Math.round(p*100); pct.textContent=v+'%'; sp.style.width=v+'%'; },
             done:function(ok){ pct.textContent=ok?'✅ listo':'❌'; sp.style.width=ok?'100%':'0%'; } };
  }
  return api;
})();
var BLOCK=['sexo','sexual','porno','desnud','pene','vagina','droga','marihuana','cocaina','alcohol','borracho','pistola','arma','matar a','como matar','bomba','sangre','muerto','asesin','hackear','contrasena de','groseria','garabato'];
var BADOUT=/\b(sexo|porno|weon|ctm|mierda|puta|matar|droga)\b/;
function fallbackSearch(t, inText, res){
  if(res.length || inText.length){
    var h='🔎 Encontré esto sobre lo que me preguntas:';
    if(inText.length) h+='<div class="rb-steps">'+inText.slice(0,3).map(function(x){ return '<div>📖 <b>'+esc(x.t)+':</b> '+esc(x.d)+'</div>'; }).join('')+'</div>';
    if(res.length) h+='<div class="rb-steps">'+res.map(function(x){ return '<div>'+btn('modulo '+x.m+' clase '+x.c,'📘 M'+x.m+' · Clase '+x.c)+' '+esc(topicTitle(x.m,x.c))+'</div>'; }).join('')+'</div>';
    return addBot(h, AI.supported&&!AI.wanted()?[['🧠 Pregúntale a la IA de Robi','activar ia']]:[]);
  }
  return false;
}

/* ---------- inicio ---------- */
root.querySelector('.rb-form').addEventListener('submit', function(ev){ ev.preventDefault(); var v=input.value; input.value=''; handle(v); });
root.querySelector('.rb-reset').addEventListener('click', function(){ log.innerHTML=''; ctx={m:null,c:null}; welcome(); });
function welcome(){
  var name=''; try{ var u=document.querySelector('.usermenu .usertext, #user-menu-toggle'); }catch(e){}
  addBot('¡Hola! 👋 Soy <b>Robi</b>, el ayudante de <b>'+esc(CFG.subject)+'</b>. Puedo ayudarte a encontrar tus clases, explicarte palabras difíciles'+(CFG.pistas?', darte pistas para tus guías':'')+' y contarte cómo usar el aula.'+(AI.wanted()?' 🧠 Mi <b>modo IA</b> está activado: ¡pregúntame lo que quieras sobre tus materias!':'')+' ¡Escríbeme tu pregunta o toca un botón! 😊', mainChips());
}
loadCourse(function(){ welcome(); var q=new URLSearchParams(location.search).get('q'); if(q) handle(q); });
input.focus();
})();
