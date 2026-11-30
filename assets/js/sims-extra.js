/* 第 7～12 週的小工具：抽卡機、配色、剪影、造型輪播、按鈕、檔名產生器、日夜切換 */
(function(){
  'use strict';
  function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
  function pick(a){return a[Math.floor(Math.random()*a.length)]}

  /* 角色抽卡機 */
  function gacha(root){
    var A=['早餐店','夜市小吃','校園文具','水果','臺灣動物','海洋生物','甜點','蔬菜','天氣','交通工具'];
    var B={'早餐店':['蛋餅','飯糰','豆漿','蘿蔔糕','鍋貼'],'夜市小吃':['雞排','珍珠奶茶','地瓜球','烤玉米','棉花糖'],'校園文具':['橡皮擦','鉛筆','膠水','直尺','剪刀'],'水果':['鳳梨','芒果','西瓜','香蕉','荔枝'],'臺灣動物':['石虎','臺灣黑熊','藍鵲','穿山甲','梅花鹿'],'海洋生物':['小丑魚','章魚','海龜','河豚','螃蟹'],'甜點':['布丁','鬆餅','冰淇淋','甜甜圈','馬卡龍'],'蔬菜':['花椰菜','玉米','番茄','南瓜','紅蘿蔔'],'天氣':['雲朵','雨滴','閃電','太陽','雪花'],'交通工具':['公車','腳踏車','捷運','熱氣球','火箭']};
    var P=['愛睡覺','超勇敢','愛吃鬼','害羞','好奇寶寶','運動健將','愛搞笑','小學霸'];
    var C=['戴頭巾','背書包','戴眼鏡','拿武器（木劍）','圍圍巾','戴皇冠','穿披風','揹小水壺'];
    var out=root.querySelector('.gout');
    root.querySelector('[data-act=gacha]').addEventListener('click',function(){
      var a=pick(A),b=pick(B[a]),c=pick(P),d=pick(C);
      out.innerHTML='<div style="font-size:1.6em;font-weight:900">'+c+'的「'+b+'」</div><div>主題：'+a+'　配件：'+d+'</div><div style="margin-top:6px;color:var(--ink2)">想一想：它的形狀可以用哪些基本圖形組合？主色要選什麼？</div>';
      out.animate&&out.animate([{transform:'scale(.9)',opacity:.3},{transform:'scale(1)',opacity:1}],{duration:300});
    });
  }

  /* 配色小幫手 */
  function hsl2hex(h,s,l){s/=100;l/=100;var k=function(n){return(n+h/30)%12},a=s*Math.min(l,1-l),f=function(n){return l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)))};return [f(0),f(8),f(4)].map(function(x){var v=Math.round(x*255).toString(16);return v.length<2?'0'+v:v}).join('')}
  function hex2hsl(hex){var r=parseInt(hex.substr(0,2),16)/255,g=parseInt(hex.substr(2,2),16)/255,b=parseInt(hex.substr(4,2),16)/255;var mx=Math.max(r,g,b),mn=Math.min(r,g,b),h=0,s=0,l=(mx+mn)/2;if(mx!==mn){var d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}return[h,s*100,l*100]}
  function palette(root){
    var inp=root.querySelector('input[type=color]'),out=root.querySelector('.pout');
    function draw(){
      var hex=inp.value.slice(1),h=hex2hsl(hex);
      var sets=[['主色',hex],['主色・淺（肚子、臉頰）',hsl2hex(h[0],Math.min(90,h[1]),Math.min(93,h[2]+28))],['主色・深（邊框、花紋）',hsl2hex(h[0],Math.min(80,h[1]),Math.max(18,h[2]-30))],['輔色（對比色）',hsl2hex((h[0]+180)%360,Math.max(45,h[1]*.8),Math.min(70,Math.max(45,h[2])))],['點綴色（腮紅）','ffb3c7'],['五官','1f2a44']];
      out.innerHTML=sets.map(function(s){return '<div style="display:flex;align-items:center;gap:8px;margin:4px 0"><span style="width:46px;height:30px;border-radius:8px;background:#'+s[1]+';border:1px solid #0002"></span><code class="k">'+s[1]+'ff</code> '+s[0]+'</div>'}).join('');
    }
    inp.addEventListener('input',draw);draw();
  }

  /* 剪影測試 */
  function silhouette(root){
    var stage=root.querySelector('.silstage'),btn=root.querySelector('[data-act=sil]'),sel=root.querySelector('select');
    function show(){stage.innerHTML=document.getElementById('SIL-'+sel.value).innerHTML;stage.classList.remove('on');btn.textContent='🌑 變成剪影'}
    sel.addEventListener('change',show);
    btn.addEventListener('click',function(){stage.classList.toggle('on');btn.textContent=stage.classList.contains('on')?'🌕 看原本的樣子':'🌑 變成剪影'});
    show();
  }

  /* 造型輪播 */
  function flip(root){
    var sel=root.querySelector('select'),rng=root.querySelector('input[type=range]'),val=root.querySelector('.fval'),stage=root.querySelector('.fstage'),al=root.querySelector('.falign'),play=root.querySelector('[data-act=play]'),info=root.querySelector('.finfo');
    var frames=[],i=0,t=null,on=true;
    function load(){var tpl=document.getElementById('FR-'+sel.value);frames=$$('svg',tpl.content);i=0;draw()}
    function draw(){
      if(!frames.length)return;
      var f=frames[i%frames.length].cloneNode(true);
      if(!al.checked){var dx=[0,14,-10,8][i%4],dy=[0,-12,6,-4][i%4];var g=f.querySelector('g.char');if(g)g.setAttribute('transform','translate('+dx+' '+dy+')')}
      stage.innerHTML='';stage.appendChild(f);info.textContent='造型 '+(i%frames.length+1)+' / '+frames.length;
    }
    function tick(){i++;draw()}
    function restart(){clearInterval(t);val.textContent=(+rng.value).toFixed(2)+' 秒';if(on)t=setInterval(tick,+rng.value*1000)}
    rng.addEventListener('input',restart);sel.addEventListener('change',function(){load();restart()});al.addEventListener('change',draw);
    play.addEventListener('click',function(){on=!on;play.textContent=on?'⏸ 暫停':'▶ 播放';restart()});
    load();restart();
  }

  /* 按鈕按下體驗 */
  function button(root){
    var b=root.querySelector('.ubtn'),n=0,cnt=root.querySelector('.ucnt');
    function down(){b.querySelector('.up').style.display='none';b.querySelector('.dn').style.display=''}
    function up(){b.querySelector('.up').style.display='';b.querySelector('.dn').style.display='none';n++;cnt.textContent='按了 '+n+' 次！造型切換：一般 → 按下 → 一般'}
    b.addEventListener('mousedown',down);b.addEventListener('mouseup',up);b.addEventListener('mouseleave',function(){b.querySelector('.up').style.display='';b.querySelector('.dn').style.display='none'});
    b.addEventListener('touchstart',function(e){e.preventDefault();down()},{passive:false});b.addEventListener('touchend',function(e){e.preventDefault();up()});
  }

  /* 檔名產生器 */
  function fname(root){
    var t=root.querySelector('.ft'),n=root.querySelector('.fn'),s=root.querySelector('.fs'),o=root.querySelector('.fo');
    function draw(){var nm=(n.value||'名稱').replace(/[\\\/:*?"<>|\s]/g,'');var st=s.value.replace(/[\\\/:*?"<>|\s]/g,'');o.textContent=t.value+'_'+nm+(st?'_'+st:'')+'.png'}
    [t,n,s].forEach(function(e){e.addEventListener('input',draw)});draw();
  }

  /* 日夜切換 */
  function daynight(root){
    var b=root.querySelector('[data-act=dn]'),d=root.querySelector('.day'),nt=root.querySelector('.night');
    b.addEventListener('click',function(){var isDay=d.style.display!=='none';d.style.display=isDay?'none':'';nt.style.display=isDay?'':'none';b.textContent=isDay?'☀️ 換成白天':'🌙 換成夜晚'});
  }

  /* 漸層天空調色器 */
  function gradsky(root){
    var a=root.querySelector('.ga'),b=root.querySelector('.gb'),s1=root.querySelector('stop.s1'),s2=root.querySelector('stop.s2'),o=root.querySelector('.gcode');
    function draw(){s1.setAttribute('stop-color',a.value);s2.setAttribute('stop-color',b.value);o.innerHTML='上：<code class="k">'+a.value.slice(1)+'ff</code>　下：<code class="k">'+b.value.slice(1)+'ff</code>'}
    [a,b].forEach(function(e){e.addEventListener('input',draw)});
    $$('[data-g]',root).forEach(function(btn){btn.addEventListener('click',function(){var c=btn.getAttribute('data-g').split(',');a.value=c[0];b.value=c[1];draw()})});
    draw();
  }

  document.addEventListener('DOMContentLoaded',function(){
    $$('[data-sim=gradsky]').forEach(gradsky);
    $$('[data-sim=gacha]').forEach(gacha);$$('[data-sim=palette]').forEach(palette);$$('[data-sim=sil]').forEach(silhouette);
    $$('[data-sim=flip]').forEach(flip);$$('[data-sim=button]').forEach(button);$$('[data-sim=fname]').forEach(fname);$$('[data-sim=daynight]').forEach(daynight);
  });
})();
