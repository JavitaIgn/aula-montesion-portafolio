(function(){
"use strict";
var D = window.__MZ;
var root = document.getElementById('mz');
var view = root.querySelector('.mz-view');
var origin = location.origin;

/* ================= utilidades ================= */
function $(s,c){ return (c||root).querySelector(s); }
function $$(s,c){ return Array.prototype.slice.call((c||root).querySelectorAll(s)); }
function esc(s){ return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function shuffle(a){ a=a.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function pick(a){ return a[Math.floor(Math.random()*a.length)]; }
function rnd(a,b){ return a+Math.floor(Math.random()*(b-a+1)); }
function norm(s){ return String(s).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/Ñ/g,'Ñ'); }
function fmt(n){ return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'.'); }
var timers=[]; function later(f,ms){ var t=setTimeout(f,ms); timers.push(t); return t; }
function every(f,ms){ var t=setInterval(f,ms); timers.push(t); return t; }
function clearAll(){ timers.forEach(function(t){ clearTimeout(t); clearInterval(t); }); timers=[]; }

/* ================= guardado ================= */
var uid='x'; try{ var a=document.querySelector('.usermenu a[href*="/user/profile.php?id="], a[href*="/user/profile.php?id="]'); if(a) uid=(a.href.match(/id=(\d+)/)||[])[1]||'x'; var b=document.querySelector('[data-userid]'); if(uid==='x'&&b) uid=b.getAttribute('data-userid'); }catch(e){}
var KEY='mzjuegos_'+D.course+'_'+uid;
var S={best:{},stars:{},points:0,ach:{},plays:0,used:{}};
try{ var raw=localStorage.getItem(KEY); if(raw) S=Object.assign(S,JSON.parse(raw)); }catch(e){}
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} }

/* ================= sonido ================= */
var AC=null, muted=false; try{ muted=localStorage.getItem('mz_mute')==='1'; }catch(e){}
function tone(f,d,type,vol,delay){ if(muted) return; try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)(); var t=AC.currentTime+(delay||0); var o=AC.createOscillator(), g=AC.createGain(); o.type=type||'sine'; o.frequency.setValueAtTime(f,t); g.gain.setValueAtTime(vol||0.12,t); g.gain.exponentialRampToValueAtTime(0.0001,t+d); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t+d); }catch(e){} }
var SFX={ ok:function(){ tone(660,0.12,'triangle'); tone(990,0.18,'triangle',0.12,0.1); },
  bad:function(){ tone(200,0.25,'sawtooth',0.06); },
  click:function(){ tone(520,0.05,'square',0.04); },
  flip:function(){ tone(380,0.06,'triangle',0.06); },
  win:function(){ [523,659,784,1047].forEach(function(f,i){ tone(f,0.25,'triangle',0.13,i*0.12); }); },
  star:function(i){ tone(700+i*200,0.2,'sine',0.12); },
  tick:function(){ tone(900,0.03,'square',0.03); } };

/* ================= confeti ================= */
function confetti(){
  var c=document.createElement('canvas'); c.className='mz-confetti'; document.body.appendChild(c);
  var W=c.width=window.innerWidth, H=c.height=window.innerHeight, ctx=c.getContext('2d');
  var cols=['#ff6b6b','#ffd43b','#69db7c','#4dabf7','#9775fa','#f783ac','#ffa94d'];
  var P=[]; for(var i=0;i<160;i++) P.push({x:W/2+(Math.random()-0.5)*200,y:H/3,vx:(Math.random()-0.5)*14,vy:-Math.random()*14-4,r:Math.random()*6+4,c:pick(cols),a:Math.random()*6,va:(Math.random()-0.5)*0.4});
  var t0=performance.now();
  (function fr(t){ ctx.clearRect(0,0,W,H); P.forEach(function(p){ p.vy+=0.35; p.x+=p.vx; p.y+=p.vy; p.a+=p.va; ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.a); ctx.fillStyle=p.c; ctx.fillRect(-p.r/2,-p.r/4,p.r,p.r/2); ctx.restore(); });
    if(t-t0<2800) requestAnimationFrame(fr); else c.remove(); })(t0);
}

/* ================= niveles y logros ================= */
var LEVELS=[[0,'🐣 Explorador'],[500,'🧭 Aventurero'],[1500,'🚀 Experto'],[3500,'🏅 Maestro'],[7000,'👑 Leyenda']];
function level(){ var l=LEVELS[0]; LEVELS.forEach(function(x){ if(S.points>=x[0]) l=x; }); var i=LEVELS.indexOf(l), nx=LEVELS[i+1]; return {name:l[1], next:nx?nx[0]:null, from:l[0]}; }
var GAMES=[
 {id:'memo',name:'Memorice',icon:'🧠',color:'#ff8787',desc:'Da vuelta las cartas y encuentra las parejas'},
 {id:'trivia',name:'Trivia contrarreloj',icon:'⏱️',color:'#4dabf7',desc:'Responde rápido antes de que se acabe el tiempo'},
 {id:'globo',name:'Adivina la palabra',icon:'🎈',color:'#f783ac',desc:'Descubre la palabra antes de que se desinfle el globo'},
 {id:'carrera',name:D.course==8?'Carrera matemática':'Carrera relámpago',icon:'🚀',color:'#ffa94d',desc:D.course==8?'Calcula rápido y haz volar el cohete':'¿Verdadero o falso? ¡60 segundos!'},
 {id:'clasifica',name:'Clasifica',icon:'🗂️',color:'#69db7c',desc:'Pon cada tarjeta en la caja correcta'},
 {id:'ordena',name:'Ordena la secuencia',icon:'🔢',color:'#9775fa',desc:'Toca las tarjetas en el orden correcto'},
 {id:'especial',name:D.course==2?'Explora el mapa':(D.course==8?'Recta numérica':'Capas de la Tierra'),icon:D.course==2?'🗺️':(D.course==8?'📏':'🌍'),color:'#38d9a9',desc:D.course==2?'Encuentra países, civilizaciones y líneas en el mapa':(D.course==8?'Ubica los números en la recta':'Pon cada capa en su lugar')}
];
var ACH=[
 {id:'first',icon:'🎉',name:'¡Primera partida!',desc:'Juega tu primer juego',test:function(){ return S.plays>=1; }},
 {id:'three',icon:'⭐',name:'Tres estrellas',desc:'Consigue 3 estrellas en un juego',test:function(){ return Object.keys(S.stars).some(function(k){ return S.stars[k]>=3; }); }},
 {id:'allgames',icon:'🎮',name:'Probador de juegos',desc:'Juega los 7 tipos de juegos',test:function(){ return GAMES.every(function(g){ return S.used[g.id]; }); }},
 {id:'streak5',icon:'🔥',name:'¡En racha!',desc:'5 respuestas correctas seguidas en la Trivia',test:function(){ return S.ach.streak5; }},
 {id:'perfectmemo',icon:'🧠',name:'Memoria de elefante',desc:'Termina un Memorice en el nivel difícil',test:function(){ return S.ach.perfectmemo; }},
 {id:'rocket',icon:'🚀',name:'Cohete espacial',desc:'Logra 15 aciertos en la Carrera',test:function(){ return S.ach.rocket; }},
 {id:'pts1000',icon:'💎',name:'Mil puntos',desc:'Junta 1.000 puntos',test:function(){ return S.points>=1000; }},
 {id:'pts5000',icon:'👑',name:'Cinco mil puntos',desc:'Junta 5.000 puntos',test:function(){ return S.points>=5000; }},
 {id:'module',icon:'🏆',name:'Campeón de módulo',desc:'Gana estrellas en los 7 juegos de un mismo módulo',test:function(){ for(var m=1;m<=7;m++){ if(GAMES.every(function(g){ return S.stars[m+':'+g.id]>0; })) return true; } return false; }},
 {id:'allmods',icon:'🌈',name:'Viajero de módulos',desc:'Juega en los 7 módulos',test:function(){ for(var m=1;m<=7;m++){ if(!GAMES.some(function(g){ return S.stars[m+':'+g.id]!==undefined; })) return false; } return true; }},
 {id:'stars30',icon:'🌟',name:'Coleccionista de estrellas',desc:'Junta 30 estrellas en total',test:function(){ return totalStars()>=30; }},
 {id:'stars100',icon:'🌌',name:'Galaxia de estrellas',desc:'Junta 100 estrellas en total',test:function(){ return totalStars()>=100; }}
];
function totalStars(){ var t=0; Object.keys(S.stars).forEach(function(k){ t+=S.stars[k]||0; }); return t; }
function checkAch(){ var nw=[]; ACH.forEach(function(a){ if(!S.ach['got_'+a.id] && a.test()){ S.ach['got_'+a.id]=Date.now(); nw.push(a); } }); save(); return nw; }
function toast(html){ var t=document.createElement('div'); t.className='mz-toast'; t.innerHTML=html; document.body.appendChild(t); setTimeout(function(){ t.classList.add('show'); },20); setTimeout(function(){ t.classList.remove('show'); setTimeout(function(){ t.remove(); },500); },3200); }

/* ================= estado ================= */
var M = +(new URLSearchParams(location.search).get('m')) || +(sessionStorage.getItem('mz_m_'+D.course)||0) || 1;
if(!D.mods[M]) M=1;
function mod(){ return D.mods[M]; }

/* ================= pantalla principal ================= */
function hub(){
  clearAll(); var lv=level();
  var pct = lv.next? Math.round(100*(S.points-lv.from)/(lv.next-lv.from)) : 100;
  var h='<div class="mz-top"><div class="mz-lvl"><div class="mz-lvname">'+lv.name+'</div><div class="mz-bar"><span style="width:'+pct+'%"></span></div><small>'+fmt(S.points)+' puntos'+(lv.next?' · faltan '+fmt(lv.next-S.points)+' para subir de nivel':' · ¡nivel máximo!')+'</small></div>'+
    '<div class="mz-stats"><div>⭐ <b>'+totalStars()+'</b><small>estrellas</small></div><div>🏆 <b>'+ACH.filter(function(a){return S.ach['got_'+a.id];}).length+'/'+ACH.length+'</b><small>logros</small></div></div></div>';
  h+='<div class="mz-mods"><span>Elige tu módulo:</span>'+Object.keys(D.mods).map(function(m){ return '<button class="mz-mod'+(+m===M?' on':'')+'" data-m="'+m+'">'+m+'</button>'; }).join('')+'</div>';
  h+='<div class="mz-modname">📚 Módulo '+M+': '+esc(mod().name)+'</div>';
  h+='<div class="mz-grid">'+GAMES.map(function(g,i){ var st=S.stars[M+':'+g.id]||0, best=S.best[M+':'+g.id];
    return '<button class="mz-card" data-g="'+g.id+'" style="--c:'+g.color+';animation-delay:'+(i*0.06)+'s"><div class="mz-ic">'+g.icon+'</div><div class="mz-gn">'+esc(g.name)+'</div><div class="mz-gd">'+esc(g.desc)+'</div><div class="mz-st">'+'★★★'.split('').map(function(s,j){ return '<span class="'+(j<st?'on':'')+'">★</span>'; }).join('')+(best?'<small>Récord: '+fmt(best)+'</small>':'<small>¡Nuevo!</small>')+'</div></button>'; }).join('')+'</div>';
  h+='<button class="mz-trophybtn">🏆 Ver mis logros</button>';
  view.innerHTML=h;
  $$('.mz-mod').forEach(function(b){ b.onclick=function(){ SFX.click(); M=+b.dataset.m; try{ sessionStorage.setItem('mz_m_'+D.course,M); }catch(e){} hub(); }; });
  $$('.mz-card').forEach(function(b){ b.onclick=function(){ SFX.click(); start(b.dataset.g); }; });
  $('.mz-trophybtn').onclick=trophies;
  root.scrollIntoView({block:'start',behavior:'smooth'});
}
function trophies(){
  clearAll();
  view.innerHTML='<div class="mz-head"><button class="mz-back">⬅ Volver</button><h3>🏆 Mis logros</h3></div><div class="mz-ach">'+ACH.map(function(a){ var got=S.ach['got_'+a.id]; return '<div class="mz-a'+(got?' got':'')+'"><div class="mz-ai">'+(got?a.icon:'🔒')+'</div><b>'+esc(a.name)+'</b><small>'+esc(a.desc)+'</small></div>'; }).join('')+'</div>';
  $('.mz-back').onclick=hub;
}
function header(g, extra){
  return '<div class="mz-head" style="--c:'+g.color+'"><button class="mz-back">⬅ Salir</button><h3>'+g.icon+' '+esc(g.name)+' <small>· Módulo '+M+'</small></h3><div class="mz-hud">'+(extra||'')+'</div></div>';
}
function bindBack(){ $('.mz-back').onclick=function(){ SFX.click(); hub(); }; }

/* ================= final de partida ================= */
function finish(gid, score, stars, msg){
  clearAll(); var g=GAMES.filter(function(x){return x.id===gid;})[0]; var k=M+':'+gid;
  S.plays++; S.used[gid]=true; S.points+=score;
  var rec=false; if(!S.best[k] || score>S.best[k]){ S.best[k]=score; rec=S.best[k]>0; }
  if(!(S.stars[k]>=stars)) S.stars[k]=stars; if(S.stars[k]===undefined) S.stars[k]=0;
  save(); var nw=checkAch();
  var cheers = stars>=3?['¡INCREÍBLE! 🤩','¡ERES UN CRACK! 🏆','¡PERFECTO! 🌟']:stars==2?['¡Muy bien! 😄','¡Excelente trabajo! 💪']:stars==1?['¡Bien hecho! 🙂','¡Vas por buen camino! 👍']:['¡Sigue intentando! 💪','¡La próxima te sale! 🌱'];
  view.innerHTML='<div class="mz-end" style="--c:'+g.color+'"><div class="mz-bigic">'+g.icon+'</div><h2>'+pick(cheers)+'</h2>'+
    '<div class="mz-stars">'+[0,1,2].map(function(i){ return '<span class="s'+i+(i<stars?' on':'')+'">★</span>'; }).join('')+'</div>'+
    '<div class="mz-score">+'+fmt(score)+' puntos</div>'+(rec&&score>0?'<div class="mz-rec">🎖️ ¡Nuevo récord!</div>':'')+(msg?'<p>'+msg+'</p>':'')+
    (nw.length?'<div class="mz-newach">'+nw.map(function(a){ return '<div>'+a.icon+' <b>¡Logro desbloqueado!</b> '+esc(a.name)+'</div>'; }).join('')+'</div>':'')+
    '<div class="mz-btns"><button class="mz-again">🔄 Jugar otra vez</button><button class="mz-menu">🏠 Otros juegos</button></div></div>';
  if(stars>0){ SFX.win(); confetti(); } else SFX.bad();
  [0,1,2].forEach(function(i){ if(i<stars) later(function(){ SFX.star(i); },400+i*300); });
  $('.mz-again').onclick=function(){ start(gid); }; $('.mz-menu').onclick=hub;
}
function start(gid){ clearAll(); ({memo:memo,trivia:trivia,globo:globo,carrera:carrera,clasifica:clasifica,ordena:ordena,especial:especial})[gid](); }

/* ================= 1. MEMORICE ================= */
function memo(){
  var g=GAMES[0];
  view.innerHTML=header(g)+'<div class="mz-center"><p class="mz-q">Elige la dificultad:</p><div class="mz-btns"><button data-n="4">🟢 Fácil<br><small>4 parejas</small></button><button data-n="6">🟡 Medio<br><small>6 parejas</small></button><button data-n="8">🔴 Difícil<br><small>8 parejas</small></button></div></div>';
  bindBack();
  $$('.mz-center .mz-btns button').forEach(function(b){ b.onclick=function(){ SFX.click(); play(+b.dataset.n); }; });
  function play(n){
    var pairs=shuffle(mod().pairs).slice(0,n); var cards=[];
    pairs.forEach(function(p,i){ cards.push({id:i,t:p[0],k:'a'}); cards.push({id:i,t:p[1],k:'b'}); });
    cards=shuffle(cards); var moves=0, found=0, open=[], lock=false, t0=Date.now();
    view.innerHTML=header(g,'<span>🔁 <b class="mv">0</b></span><span>✅ <b class="fd">0</b>/'+n+'</span><span>⏱️ <b class="tm">0</b>s</span>')+'<div class="mz-memo n'+n+'">'+cards.map(function(c,i){ return '<button class="mz-mc" data-i="'+i+'"><div class="mz-in"><div class="mz-front">?</div><div class="mz-backf '+c.k+'">'+esc(c.t)+'</div></div></button>'; }).join('')+'</div>';
    bindBack(); every(function(){ var t=$('.tm'); if(t) t.textContent=Math.round((Date.now()-t0)/1000); },1000);
    $$('.mz-mc').forEach(function(b){ b.onclick=function(){
      if(lock||b.classList.contains('flip')) return; SFX.flip(); b.classList.add('flip'); open.push(b);
      if(open.length===2){ moves++; $('.mv').textContent=moves; lock=true;
        var A=cards[+open[0].dataset.i], B=cards[+open[1].dataset.i];
        if(A.id===B.id && A.k!==B.k){ later(function(){ open.forEach(function(x){ x.classList.add('ok'); }); SFX.ok(); open=[]; lock=false; found++; $('.fd').textContent=found;
            if(found===n){ var extra=moves-n, stars=extra<=Math.ceil(n*0.5)?3:extra<=n?2:1; if(n===8) S.ach.perfectmemo=true;
              later(function(){ finish('memo', n*50+Math.max(0,300-extra*20)+(n===8?200:n===6?100:0), stars, 'Lo lograste en '+moves+' intentos.'); },700); } },400); }
        else { later(function(){ open.forEach(function(x){ x.classList.add('no'); }); SFX.bad(); },350); later(function(){ open.forEach(function(x){ x.classList.remove('flip','no'); }); open=[]; lock=false; },1100); }
      } }; });
  }
}

/* ================= 2. TRIVIA ================= */
function trivia(){
  var g=GAMES[1]; var Q=shuffle(mod().trivia).slice(0,10); var i=0, lives=3, score=0, streak=0, best=0, right=0, t=15, tk=null;
  function draw(){
    if(i>=Q.length||lives<=0){ var stars=right>=9?3:right>=7?2:right>=5?1:0; return finish('trivia',score,stars,'Acertaste '+right+' de '+Math.min(i,Q.length)+' preguntas.'); }
    var q=Q[i], opts=shuffle([q[1],q[2],q[3]]); t=15;
    view.innerHTML=header(g,'<span><b>'+'💖'.repeat(lives)+'🤍'.repeat(3-lives)+'</b></span><span>🔥 <b>'+streak+'</b></span><span>⭐ <b>'+fmt(score)+'</b></span>')+
      '<div class="mz-trivia"><div class="mz-prog">Pregunta '+(i+1)+' de '+Q.length+'</div><div class="mz-timer"><span></span></div><div class="mz-q">'+esc(q[0])+'</div><div class="mz-opts">'+opts.map(function(o,j){ return '<button data-o="'+esc(o)+'" style="animation-delay:'+(j*0.08)+'s"><b>'+'ABC'[j]+'</b> '+esc(o)+'</button>'; }).join('')+'</div></div>';
    bindBack(); var bar=$('.mz-timer span'); bar.style.width='100%';
    tk=every(function(){ t-=0.1; bar.style.width=Math.max(0,t/15*100)+'%'; bar.style.background=t<5?'#fa5252':t<9?'#fab005':'#40c057'; if(t<=0){ clearInterval(tk); answer(null); } },100);
    $$('.mz-opts button').forEach(function(b){ b.onclick=function(){ clearInterval(tk); answer(b); }; });
    function answer(b){
      $$('.mz-opts button').forEach(function(x){ x.disabled=true; if(x.dataset.o===q[1]) x.classList.add('ok'); });
      if(b && b.dataset.o===q[1]){ right++; streak++; best=Math.max(best,streak); if(streak>=5) S.ach.streak5=true; var pts=100+Math.round(t*10)+(streak>=3?50:0); score+=pts; SFX.ok(); fx(b,'+'+pts); }
      else { if(b) b.classList.add('no'); streak=0; lives--; SFX.bad(); if(!b) fx($('.mz-timer'),'⏰ ¡Se acabó el tiempo!'); }
      i++; later(draw,1400);
    }
  }
  draw();
}
function fx(el,txt){ if(!el) return; var r=el.getBoundingClientRect(); var d=document.createElement('div'); d.className='mz-pop'; d.textContent=txt; d.style.left=(r.left+r.width/2)+'px'; d.style.top=(r.top+window.scrollY)+'px'; document.body.appendChild(d); setTimeout(function(){ d.remove(); },1100); }

/* ================= 3. GLOBO (ahorcado amable) ================= */
function wordsFor(m){
  var src=D.mods[m].pairs.concat(D.mods[m].extraWords||[]);
  return src.filter(function(p){ return /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]{3,14}$/.test(p[0]) && p[0].split(' ').length<=2; });
}
function globo(){
  var g=GAMES[2]; var W=wordsFor(M); if(W.length<5){ Object.keys(D.mods).forEach(function(m){ if(+m!==M) W=W.concat(wordsFor(m)); }); }
  W=shuffle(W).slice(0,5); var wi=0, total=0, solved=0;
  function round(){
    if(wi>=W.length){ var stars=solved>=5?3:solved>=4?2:solved>=2?1:0; return finish('globo',total,stars,'Adivinaste '+solved+' de '+W.length+' palabras.'); }
    var word=W[wi][0], hint=W[wi][1], N=norm(word), guessed={}, lives=6, errors=0;
    function masked(){ return word.split('').map(function(ch){ var n=norm(ch); if(ch===' ') return '<span class="sp"></span>'; return '<span class="lt'+(guessed[n]?' on':'')+'">'+(guessed[n]?esc(ch.toUpperCase()):'')+'</span>'; }).join(''); }
    function done(){ return N.split('').every(function(ch){ return ch===' '||guessed[ch]; }); }
    function draw(){
      var size=1-errors*0.11;
      view.innerHTML=header(g,'<span>📝 '+(wi+1)+'/'+W.length+'</span><span>⭐ <b>'+fmt(total)+'</b></span>')+
        '<div class="mz-globo"><div class="mz-balloon'+(errors>=6?' pop':'')+'" style="--s:'+size+'"><div class="b">'+(errors>=6?'💥':'🎈')+'</div><div class="str"></div><div class="lives">'+'💨'.repeat(errors)+'</div></div>'+
        '<div class="mz-hint">💡 <b>Pista:</b> '+esc(hint)+'</div><div class="mz-word">'+masked()+'</div>'+
        '<div class="mz-kb">'+'QWERTYUIOPASDFGHJKLÑZXCVBNM'.split('').map(function(l){ return '<button data-l="'+l+'"'+(guessed[l]?' disabled class="'+(N.indexOf(l)>=0?'ok':'no')+'"':'')+'>'+l+'</button>'; }).join('')+'</div></div>';
      bindBack();
      $$('.mz-kb button').forEach(function(b){ b.onclick=function(){ press(b.dataset.l); }; });
    }
    function press(l){
      if(guessed[l]||errors>=6) return; guessed[l]=true;
      if(N.indexOf(l)>=0){ SFX.ok(); } else { errors++; SFX.bad(); }
      draw();
      if(done()){ var pts=150+(6-errors)*30; total+=pts; solved++; SFX.win(); later(function(){ $('.mz-word').classList.add('win'); fx($('.mz-word'),'+'+pts); },50); wi++; later(round,1700); }
      else if(errors>=6){ later(function(){ $('.mz-word').innerHTML=word.split('').map(function(ch){ return ch===' '?'<span class="sp"></span>':'<span class="lt on reveal">'+esc(ch.toUpperCase())+'</span>'; }).join(''); },300); wi++; later(round,2300); }
    }
    document.onkeydown=function(e){ if(!$('.mz-kb')) { document.onkeydown=null; return; } var k=norm(e.key||''); if(/^[A-ZÑ]$/.test(k)) press(k); };
    draw();
  }
  round();
}

/* ================= 4. CARRERA ================= */
function mathQ(m){
  var a,b,c,q,ans;
  switch(+m){
    case 1: if(Math.random()<0.5){ a=rnd(1000,9999); b=rnd(1000,9999); if(a===b) b++; return {q:fmt(a)+'  ?  '+fmt(b), opts:['>','<'], ans:a>b?'>':'<'}; }
            a=rnd(1,9); var pos=pick([[1000,'unidades de mil'],[100,'centenas'],[10,'decenas']]); return {q:a+' '+pos[1]+' = ?', opts:null, ans:fmt(a*pos[0])};
    case 2: if(Math.random()<0.5){ a=rnd(10,500); b=rnd(10,450); return {q:a+' + '+b, ans:String(a+b)}; } a=rnd(100,999); b=rnd(10,a); return {q:a+' − '+b, ans:String(a-b)};
    case 3: a=rnd(2,10); b=rnd(2,10); return {q:a+' × '+b, ans:String(a*b)};
    case 4: b=rnd(2,10); c=rnd(1,10); return {q:(b*c)+' ÷ '+b, ans:String(c)};
    case 5: var d=pick([4,5,6,8,10]); a=rnd(1,d-1); b=rnd(1,d-1); if(a===b) b=a===1?2:a-1; if(Math.random()<0.4){ c=pick([2,4,6,8,10,12,20]); return {q:'La mitad de '+c, ans:String(c/2)}; } return {q:a+'/'+d+'  ?  '+b+'/'+d, opts:['>','<'], ans:a>b?'>':'<'};
    case 6: a=rnd(2,20); b=rnd(2,20); var t=pick(['+','−','×']); if(t==='+') return {q:'□ + '+a+' = '+(a+b), ans:String(b)}; if(t==='−'){ return {q:(a+b)+' − □ = '+a, ans:String(b)}; } a=rnd(2,9); b=rnd(2,9); return {q:a+' × □ = '+(a*b), ans:String(b)};
    default: if(Math.random()<0.5){ a=rnd(2,12); return {q:'Perímetro de un cuadrado de lado '+a+' cm', ans:String(4*a)}; } a=rnd(1,5); return {q:a+' horas = ? minutos', ans:String(60*a)};
  }
}
function carrera(){
  var g=GAMES[3]; var time=60, hits=0, miss=0, score=0, streak=0, cur=null, isMath=D.course==8;
  var pool=[]; if(!isMath){ var P=mod().pairs; P.forEach(function(p){ pool.push([p[0],p[1],true]); var o=pick(P.filter(function(x){ return x!==p; })); pool.push([p[0],o[1],false]); }); pool=shuffle(pool); }
  view.innerHTML=header(g,'<span>⏱️ <b class="tm">60</b></span><span>✅ <b class="ht">0</b></span><span>⭐ <b class="sc">0</b></span>')+
    '<div class="mz-race"><div class="mz-track"><div class="mz-rocket">🚀</div><div class="mz-goal">🪐</div></div><div class="mz-rq"></div><div class="mz-ra"></div></div>';
  bindBack();
  every(function(){ time--; var e=$('.tm'); if(e){ e.textContent=time; if(time<=10){ e.parentNode.classList.add('hurry'); SFX.tick(); } } if(time<=0){ end(); } },1000);
  function end(){ if(hits>=15) S.ach.rocket=true; var stars=hits>=18?3:hits>=12?2:hits>=6?1:0; finish('carrera',score,stars,'¡Lograste '+hits+' aciertos!'+(miss?' ('+miss+' errores)':'')); }
  function next(){
    var rq=$('.mz-rq'), ra=$('.mz-ra'); if(!rq) return;
    $('.mz-rocket').style.left=Math.min(88,hits*4.6)+'%';
    if(isMath){ cur=mathQ(M);
      rq.innerHTML='<div class="mz-mq">'+esc(cur.q)+'</div>';
      if(cur.opts){ ra.innerHTML=cur.opts.map(function(o){ return '<button class="big" data-a="'+esc(o)+'">'+esc(o)+'</button>'; }).join(''); }
      else { var opts=[cur.ans]; var n=parseInt(String(cur.ans).replace(/\./g,''),10); var tries=0; while(opts.length<4 && tries<50){ tries++; var d=n+pick([-10,-2,-1,1,2,10,100,-100,5,-5]); if(d>=0 && opts.indexOf(fmt(d))<0 && opts.indexOf(String(d))<0) opts.push(cur.ans.indexOf('.')>=0?fmt(d):String(d)); } ra.innerHTML=shuffle(opts).map(function(o){ return '<button class="big" data-a="'+esc(o)+'">'+esc(o)+'</button>'; }).join(''); }
    } else { if(!pool.length) pool=shuffle(cur?[]:[]); var it=pool.length?pool.pop():null; if(!it){ var P=mod().pairs; P.forEach(function(p){ pool.push([p[0],p[1],true]); var o=pick(P.filter(function(x){ return x!==p; })); pool.push([p[0],o[1],false]); }); pool=shuffle(pool); it=pool.pop(); }
      cur={ans:it[2]?'V':'F'}; rq.innerHTML='<div class="mz-tf"><b>'+esc(it[0])+'</b><span>'+esc(it[1])+'</span></div>';
      ra.innerHTML='<button class="big v" data-a="V">✅ Verdadero</button><button class="big f" data-a="F">❌ Falso</button>'; }
    $$('.mz-ra button').forEach(function(b){ b.onclick=function(){ if(time<=0) return;
      if(b.dataset.a===cur.ans){ hits++; streak++; var p=50+(streak>=3?25:0); score+=p; SFX.ok(); b.classList.add('ok'); $('.ht').textContent=hits; $('.sc').textContent=fmt(score); }
      else { miss++; streak=0; SFX.bad(); b.classList.add('no'); root.querySelector('.mz-race').classList.add('shake'); later(function(){ var r=$('.mz-race'); if(r) r.classList.remove('shake'); },400); }
      $$('.mz-ra button').forEach(function(x){ x.disabled=true; });
      later(next,350); }; });
  }
  next();
}

/* ================= 5. CLASIFICA ================= */
function clasifica(){
  var g=GAMES[4]; var set=pick(mod().classify); var items=shuffle(set.items); var errors=0, placed=0, sel=null;
  view.innerHTML=header(g,'<span>✅ <b class="pl">0</b>/'+items.length+'</span><span>❌ <b class="er">0</b></span>')+
    '<div class="mz-cls"><div class="mz-q">'+esc(set.title)+'</div><p class="mz-help">Arrastra cada tarjeta a su caja (o tócala y luego toca la caja).</p>'+
    '<div class="mz-pile">'+items.map(function(it,i){ return '<div class="mz-chip" data-i="'+i+'" style="animation-delay:'+(i*0.05)+'s">'+esc(it[0])+'</div>'; }).join('')+'</div>'+
    '<div class="mz-bins n'+set.bins.length+'">'+set.bins.map(function(b,j){ return '<div class="mz-bin" data-b="'+j+'"><div class="mz-bt">'+esc(b)+'</div><div class="mz-bc"></div></div>'; }).join('')+'</div></div>';
  bindBack();
  function drop(chip, bin){
    var it=items[+chip.dataset.i];
    if(+bin.dataset.b===it[1]){ SFX.ok(); chip.classList.remove('sel'); chip.classList.add('in'); bin.querySelector('.mz-bc').appendChild(chip); bin.classList.add('flash'); later(function(){ bin.classList.remove('flash'); },400); placed++; $('.pl').textContent=placed;
      if(placed===items.length){ var stars=errors===0?3:errors<=2?2:1; later(function(){ finish('clasifica', items.length*40+Math.max(0,200-errors*40), stars, errors?'Tuviste '+errors+' errores.':'¡Sin errores!'); },700); } }
    else { SFX.bad(); errors++; $('.er').textContent=errors; chip.classList.add('shake'); bin.classList.add('wrong'); later(function(){ chip.classList.remove('shake'); bin.classList.remove('wrong'); },450); }
    sel=null; $$('.mz-chip').forEach(function(c){ c.classList.remove('sel'); });
  }
  $$('.mz-chip').forEach(function(c){
    c.onclick=function(){ if(c._noclick||c.classList.contains('in')) return; SFX.click(); $$('.mz-chip').forEach(function(x){ x.classList.remove('sel'); }); sel=c; c.classList.add('sel'); };
    dragify(c, function(x,y){ var el=document.elementFromPoint(x,y); var bin=el&&el.closest?el.closest('.mz-bin'):null; if(bin) drop(c,bin); });
  });
  $$('.mz-bin').forEach(function(b){ b.onclick=function(){ if(sel) drop(sel,b); }; });
}
function dragify(el, onDrop){
  var sx,sy,moved=false,ghost=null;
  el.addEventListener('pointerdown',function(e){ if(el.classList.contains('in')) return; sx=e.clientX; sy=e.clientY; moved=false;
    function mv(ev){ var dx=ev.clientX-sx, dy=ev.clientY-sy; if(!moved && Math.abs(dx)+Math.abs(dy)>8){ moved=true; ghost=el.cloneNode(true); ghost.className='mz-chip mz-ghost'; document.body.appendChild(ghost); el.style.opacity='0.3'; }
      if(moved){ ghost.style.left=ev.clientX+'px'; ghost.style.top=ev.clientY+'px'; ev.preventDefault(); } }
    function up(ev){ document.removeEventListener('pointermove',mv); document.removeEventListener('pointerup',up); el.style.opacity='';
      if(moved){ ghost.remove(); onDrop(ev.clientX,ev.clientY); el._noclick=true; setTimeout(function(){ el._noclick=false; },50); } }
    document.addEventListener('pointermove',mv,{passive:false}); document.addEventListener('pointerup',up);
  });
  el.style.touchAction='none';
}

/* ================= 6. ORDENA ================= */
function ordena(){
  var g=GAMES[5]; var set=pick(mod().order); var items=set.items.map(function(t,i){ return {t:t,i:i}; }); var sh=shuffle(items); var guard=0; while(sh.every(function(x,k){ return x.i===k; }) && guard++<10) sh=shuffle(items);
  var nextI=0, errors=0;
  view.innerHTML=header(g,'<span>❌ <b class="er">0</b></span>')+'<div class="mz-ord"><div class="mz-q">'+esc(set.title)+'</div><p class="mz-help">Toca las tarjetas en el orden correcto, desde la primera.</p>'+
    '<div class="mz-slots">'+items.map(function(x,k){ return '<div class="mz-slot"><span>'+(k+1)+'</span></div>'; }).join('')+'</div>'+
    '<div class="mz-pile">'+sh.map(function(x){ return '<button class="mz-chip" data-i="'+x.i+'">'+esc(x.t)+'</button>'; }).join('')+'</div></div>';
  bindBack();
  $$('.mz-ord .mz-pile .mz-chip').forEach(function(b){ b.onclick=function(){
    if(+b.dataset.i===nextI){ SFX.ok(); var slot=$$('.mz-slot')[nextI]; slot.innerHTML='<span>'+(nextI+1)+'</span>'+esc(b.textContent); slot.classList.add('on'); b.remove(); nextI++;
      if(nextI===items.length){ var stars=errors===0?3:errors<=2?2:1; later(function(){ finish('ordena', items.length*50+Math.max(0,200-errors*40), stars, errors?'Tuviste '+errors+' errores.':'¡Orden perfecto!'); },600); } }
    else { SFX.bad(); errors++; $('.er').textContent=errors; b.classList.add('shake'); later(function(){ b.classList.remove('shake'); },450); }
  }; });
}

/* ================= 7. ESPECIAL ================= */
function especial(){ if(D.course==2) return mapa(); if(D.course==8) return recta(); return capas(); }

function mapa(){
  var g=GAMES[6], MP=D.map; var Q=shuffle(D.mapQ[M]||D.mapQ[1]).slice(0,8); var i=0, score=0, right=0, tries=0;
  var svg='<svg viewBox="0 0 '+MP.W+' '+MP.H+'" class="mz-svg"><rect class="sea" width="'+MP.W+'" height="'+MP.H+'"/>'+
    MP.c.map(function(c){ return '<path class="ct" data-n="'+esc(c.n)+'" d="'+c.d+'"/>'; }).join('')+
    ['ecuador','cancer','capri','artico'].map(function(k){ var y=MP.lines[k]; return '<line class="ln" data-l="'+k+'" x1="0" x2="'+MP.W+'" y1="'+y+'" y2="'+y+'"/><line class="lnhit" data-l="'+k+'" x1="0" x2="'+MP.W+'" y1="'+y+'" y2="'+y+'"/>'; }).join('')+'</svg>';
  view.innerHTML=header(g,'<span>📍 <b class="qn">1</b>/'+Q.length+'</span><span>⭐ <b class="sc">0</b></span>')+'<div class="mz-map"><div class="mz-q mz-mq2"></div><div class="mz-mapbox">'+svg+'<div class="mz-maptip"></div></div></div>';
  bindBack();
  var svgEl=$('.mz-svg');
  function ask(){ if(i>=Q.length){ var stars=right>=7?3:right>=5?2:right>=3?1:0; return finish('especial',score,stars,'Encontraste '+right+' de '+Q.length+'.'); }
    tries=0; $('.mz-mq2').innerHTML='👉 '+esc(Q[i].q); $('.qn').textContent=i+1; $$('.ct,.ln').forEach(function(p){ p.classList.remove('ok','no','hint'); }); }
  function pointOcean(x,y){ var B=[[250,0],[250,60],[225,200],[300,265],[390,300],[440,380],[470,500],[470,652]]; for(var k=0;k<B.length-1;k++){ if(y>=B[k][1]&&y<=B[k+1][1]){ var t=(y-B[k][1])/((B[k+1][1]-B[k][1])||1); var bx=B[k][0]+t*(B[k+1][0]-B[k][0]); return x<bx?'Pacífico':'Atlántico'; } } return 'Atlántico'; }
  svgEl.addEventListener('click',function(e){
    if(i>=Q.length) return; var q=Q[i]; var tgt=e.target, ans=null;
    if(tgt.dataset.l) ans='L:'+tgt.dataset.l; else if(tgt.dataset.n) ans=tgt.dataset.n;
    else { var pt=svgEl.createSVGPoint(); pt.x=e.clientX; pt.y=e.clientY; var p=pt.matrixTransform(svgEl.getScreenCTM().inverse()); ans='O:'+pointOcean(p.x,p.y); }
    var ok=q.a.indexOf(ans)>=0;
    var tip=$('.mz-maptip'); tip.textContent=(ans.indexOf('L:')===0?{ecuador:'Línea del Ecuador',cancer:'Trópico de Cáncer',capri:'Trópico de Capricornio',artico:'Círculo Polar Ártico'}[ans.slice(2)]:ans.indexOf('O:')===0?'Océano '+ans.slice(2):ans); tip.classList.add('show'); later(function(){ tip.classList.remove('show'); },1200);
    if(ok){ right++; var pts=tries===0?120:60; score+=pts; SFX.ok(); $('.sc').textContent=fmt(score); if(tgt.classList) tgt.classList.add('ok'); fx($('.mz-mq2'),'+'+pts); i++; later(ask,900); }
    else { SFX.bad(); tries++; if(tgt.dataset.n) { tgt.classList.add('no'); later(function(){ tgt.classList.remove('no'); },600); }
      if(tries>=2){ q.a.forEach(function(a){ $$('.ct').forEach(function(p){ if(p.dataset.n===a) p.classList.add('hint'); }); if(a.indexOf('L:')===0) $$('.ln').forEach(function(l){ if('L:'+l.dataset.l===a) l.classList.add('hint'); }); });
        $('.mz-mq2').innerHTML='👀 ¡Mira! Era aquí. '+(q.a[0].indexOf('O:')===0?'('+esc(q.a[0].slice(2))+')':''); i++; later(ask,1800); } }
  });
  ask();
}

function recta(){
  var g=GAMES[6]; var cfg={1:[0,10000,1000],2:[0,1000,100],3:[0,100,10],4:[0,100,10],5:[0,1,0.125],6:[0,50,5],7:[0,100,10]}[M]||[0,100,10];
  var lo=cfg[0], hi=cfg[1], step=cfg[2]; var i=0, N=8, score=0, right=0;
  var fr={0.125:'1/8',0.25:'1/4',0.375:'3/8',0.5:'1/2',0.625:'5/8',0.75:'3/4',0.875:'7/8'};
  function label(v){ return M===5? (fr[v]||String(v)) : fmt(v); }
  view.innerHTML=header(g,'<span>📍 <b class="qn">1</b>/'+N+'</span><span>⭐ <b class="sc">0</b></span>')+'<div class="mz-line"><div class="mz-q mz-lq"></div><div class="mz-lwrap"><div class="mz-lbar"></div><div class="mz-ticks"></div><div class="mz-mark"></div><div class="mz-target"></div></div><p class="mz-help">Toca la recta donde va el número.</p></div>';
  bindBack();
  var ticks=$('.mz-ticks'); var h=''; for(var v=lo; v<=hi+1e-9; v+=step){ var p=(v-lo)/(hi-lo)*100; var big=(Math.round((v-lo)/step)%2===0)||M===5; h+='<div class="tk'+(big?' big':'')+'" style="left:'+p+'%"><span>'+(big?label(v):'')+'</span></div>'; } ticks.innerHTML=h;
  var target;
  function ask(){ if(i>=N){ var stars=right>=7?3:right>=5?2:right>=3?1:0; return finish('especial',score,stars,'Ubicaste bien '+right+' de '+N+' números.'); }
    var k=rnd(1,Math.round((hi-lo)/step)-1); target=lo+k*step; if(M!==5 && Math.random()<0.4 && step>=10){ target=lo+k*step+step/2; }
    $('.mz-lq').innerHTML='¿Dónde va el <b>'+label(target)+'</b>?'; $('.qn').textContent=i+1; $('.mz-mark').style.display='none'; $('.mz-target').style.display='none'; }
  $('.mz-lwrap').addEventListener('click',function(e){ if(i>=N) return; var r=$('.mz-lbar').getBoundingClientRect(); var p=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)); var val=lo+p*(hi-lo);
    var err=Math.abs(val-target)/(hi-lo); var mk=$('.mz-mark'); mk.style.display='block'; mk.style.left=(p*100)+'%';
    var tg=$('.mz-target'); tg.style.display='block'; tg.style.left=((target-lo)/(hi-lo)*100)+'%'; tg.textContent=label(target);
    if(err<=0.04){ right++; var pts=err<=0.015?150:100; score+=pts; SFX.ok(); fx($('.mz-lq'),'+'+pts+(err<=0.015?' ¡Exacto!':'')); }
    else if(err<=0.08){ score+=40; SFX.click(); fx($('.mz-lq'),'¡Cerca! +40'); }
    else { SFX.bad(); fx($('.mz-lq'),'¡Uy! Estaba aquí 👉'); }
    $('.sc').textContent=fmt(score); i++; later(ask,1500); });
  ask();
}

function capas(){
  var g=GAMES[6]; var L=[['Atmósfera','💨','#d0ebff'],['Corteza','🌍','#8ce99a'],['Manto','🔥','#ffa94d'],['Núcleo','☀️','#ffe066']]; var placed=0, errors=0, sel=null;
  view.innerHTML=header(g,'<span>✅ <b class="pl">0</b>/4</span><span>❌ <b class="er">0</b></span>')+'<div class="mz-layers"><div class="mz-q">Arrastra cada nombre a su capa de la Tierra</div>'+
    '<div class="mz-earth"><div class="ly l0" data-k="0"><span>?</span></div><div class="ly l1" data-k="1"><span>?</span></div><div class="ly l2" data-k="2"><span>?</span></div><div class="ly l3" data-k="3"><span>?</span></div></div>'+
    '<div class="mz-pile">'+shuffle(L.map(function(x,k){ return k; })).map(function(k){ return '<div class="mz-chip" data-k="'+k+'">'+L[k][1]+' '+L[k][0]+'</div>'; }).join('')+'</div><p class="mz-help">Tip: toca un nombre y después toca la capa.</p></div>';
  bindBack();
  function drop(chip, ly){ if(!ly) return; if(chip.dataset.k===ly.dataset.k){ SFX.ok(); ly.querySelector('span').textContent=L[+ly.dataset.k][0]; ly.classList.add('on'); chip.remove(); placed++; $('.pl').textContent=placed; sel=null;
      if(placed===4){ var stars=errors===0?3:errors<=2?2:1; later(function(){ finish('especial',300+Math.max(0,200-errors*50),stars,'La Tierra tiene corteza, manto y núcleo, y la rodea la atmósfera.'); },700); } }
    else { SFX.bad(); errors++; $('.er').textContent=errors; chip.classList.add('shake'); later(function(){ chip.classList.remove('shake'); },450); } }
  $$('.mz-layers .mz-chip').forEach(function(c){ c.onclick=function(){ $$('.mz-chip').forEach(function(x){ x.classList.remove('sel'); }); sel=c; c.classList.add('sel'); SFX.click(); };
    dragify(c,function(x,y){ var el=document.elementFromPoint(x,y); drop(c, el&&el.closest?el.closest('.ly'):null); }); });
  $$('.ly').forEach(function(l){ l.onclick=function(e){ e.stopPropagation(); if(sel) drop(sel,l); }; });
}

/* ================= inicio ================= */
$('.mz-mute').onclick=function(){ muted=!muted; try{ localStorage.setItem('mz_mute',muted?'1':'0'); }catch(e){} this.textContent=muted?'🔇':'🔊'; };
$('.mz-mute').textContent=muted?'🔇':'🔊';
var g0=new URLSearchParams(location.search).get('g');
hub(); if(g0 && GAMES.some(function(x){return x.id===g0;})) start(g0);
})();
