/* 不需要 paper.js 的體驗器：放大比較、介面熱點、對齊與分布 */
(function(){
  'use strict';
  function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}

  /* ---------- 向量 vs 點陣 放大 ---------- */
  function simZoom(root){
    var src=root.querySelector('svg.src');
    var cv=root.querySelector('canvas.rast');
    var vec=root.querySelector('.vec');
    var rng=root.querySelector('input[type=range]');
    var out=root.querySelector('.zv');
    var vb=src.getAttribute('viewBox').split(/[ ,]+/).map(Number);
    var X0=vb[0],Y0=vb[1],W=vb[2],H=vb[3];
    cv.width=300;cv.height=Math.round(300*H/W);vec.style.aspectRatio=W+'/'+H;
    var small=document.createElement('canvas');small.width=Math.round(W*1.5);small.height=Math.round(H*1.5);
    var img=new Image();
    var xml=new XMLSerializer().serializeToString(src);
    img.onload=function(){small.getContext('2d').drawImage(img,0,0,small.width,small.height);draw()};
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
    var clone=src.cloneNode(true);clone.classList.remove('src');clone.style.display='block';clone.setAttribute('width','100%');clone.removeAttribute('height');vec.appendChild(clone);
    function draw(){
      var z=+rng.value;out.textContent=z+' 倍';
      var cw=W/z,ch=H/z,cx=W*0.5,cy=H*0.55;
      var x=Math.max(0,Math.min(W-cw,cx-cw/2)),y=Math.max(0,Math.min(H-ch,cy-ch/2));
      clone.setAttribute('viewBox',(X0+x)+' '+(Y0+y)+' '+cw+' '+ch);
      var c=cv.getContext('2d');c.imageSmoothingEnabled=false;c.clearRect(0,0,cv.width,cv.height);
      var s=small.width/W;
      if(img.complete)c.drawImage(small,x*s,y*s,cw*s,ch*s,0,0,cv.width,cv.height);
    }
    rng.addEventListener('input',draw);draw();
  }

  /* ---------- 介面熱點 ---------- */
  function simHot(root){
    var info=root.querySelector('.hot-info');
    $$('.hot',root).forEach(function(g){
      g.addEventListener('click',function(){
        $$('.hot',root).forEach(function(x){x.classList.remove('on')});g.classList.add('on');
        info.innerHTML='<b>'+g.getAttribute('data-t')+'</b><br>'+g.getAttribute('data-d');
      });
    });
  }

  /* ---------- 對齊與分布 ---------- */
  function simAlign(root){
    var svg=root.querySelector('svg');var NS='http://www.w3.org/2000/svg';
    var items=[
      {w:70,h:70,el:'<circle cx="35" cy="35" r="33" fill="#ffd166" stroke="#1f2a44" stroke-width="3"/><circle cx="24" cy="30" r="5" fill="#1f2a44"/><circle cx="46" cy="30" r="5" fill="#1f2a44"/><path d="M22 46 Q35 58 48 46" fill="none" stroke="#1f2a44" stroke-width="3" stroke-linecap="round"/>'},
      {w:90,h:50,el:'<rect x="2" y="2" width="86" height="46" rx="12" fill="#14b8a6" stroke="#1f2a44" stroke-width="3"/>'},
      {w:60,h:96,el:'<rect x="2" y="2" width="56" height="92" rx="10" fill="#ff6b9a" stroke="#1f2a44" stroke-width="3"/>'},
      {w:64,h:64,el:'<polygon points="32,2 40,23 62,24 45,38 51,61 32,48 13,61 19,38 2,24 24,23" fill="#3b82f6" stroke="#1f2a44" stroke-width="3" stroke-linejoin="round"/>'}
    ];
    var start=[[40,30],[170,120],[300,20],[420,110]];
    items.forEach(function(it,i){
      var g=document.createElementNS(NS,'g');g.innerHTML=it.el;g.style.transition='transform .6s cubic-bezier(.3,1.4,.5,1)';svg.appendChild(g);it.g=g;it.x=start[i][0];it.y=start[i][1];
    });
    function paint(){items.forEach(function(it){it.g.style.transform='translate('+it.x+'px,'+it.y+'px)'})}
    function box(){var x1=1e9,y1=1e9,x2=-1e9,y2=-1e9;items.forEach(function(it){x1=Math.min(x1,it.x);y1=Math.min(y1,it.y);x2=Math.max(x2,it.x+it.w);y2=Math.max(y2,it.y+it.h)});return{x1:x1,y1:y1,x2:x2,y2:y2}}
    var acts={
      left:function(b){items.forEach(function(it){it.x=b.x1})},
      hc:function(b){var c=(b.x1+b.x2)/2;items.forEach(function(it){it.x=c-it.w/2})},
      right:function(b){items.forEach(function(it){it.x=b.x2-it.w})},
      top:function(b){items.forEach(function(it){it.y=b.y1})},
      vc:function(b){var c=(b.y1+b.y2)/2;items.forEach(function(it){it.y=c-it.h/2})},
      bottom:function(b){items.forEach(function(it){it.y=b.y2-it.h})},
      hdist:function(b){var s=items.slice().sort(function(a,c){return a.x-c.x});var tot=0;s.forEach(function(it){tot+=it.w});var gap=(b.x2-b.x1-tot)/(s.length-1);var x=b.x1;s.forEach(function(it){it.x=x;x+=it.w+gap})},
      vdist:function(b){var s=items.slice().sort(function(a,c){return a.y-c.y});var tot=0;s.forEach(function(it){tot+=it.h});var gap=(b.y2-b.y1-tot)/(s.length-1);var y=b.y1;s.forEach(function(it){it.y=y;y+=it.h+gap})},
      mess:function(){items.forEach(function(it){it.x=Math.round(Math.random()*400)+10;it.y=Math.round(Math.random()*110)+10})}
    };
    var msg=root.querySelector('.msg');
    var tips={left:'左邊緣對齊：大家的左邊排成一直線。',hc:'水平置中：大家的中心線對齊（例如眼睛置中在臉上）。',right:'右邊緣對齊：大家的右邊排成一直線。',top:'上邊緣對齊：頂端排齊（例如燈籠掛成一排）。',vc:'垂直置中：大家的中心在同一條水平線上。',bottom:'下邊緣對齊：底部站在同一條地平線上（例如樹、攤位）。',hdist:'水平等距分布：左右間距變得一樣寬！',vdist:'垂直等距分布：上下間距變得一樣寬！',mess:'打亂了！再試試其他按鈕～'};
    $$('[data-a]',root).forEach(function(b){b.addEventListener('click',function(){var a=b.getAttribute('data-a');acts[a](box());paint();msg.textContent=tips[a]})});
    paint();
  }

  document.addEventListener('DOMContentLoaded',function(){
    $$('[data-sim=zoom]').forEach(simZoom);
    $$('[data-sim=hot]').forEach(simHot);
    $$('[data-sim=align]').forEach(simAlign);
  });
})();
