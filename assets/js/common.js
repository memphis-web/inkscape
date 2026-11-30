/* 共用功能：進度、步驟檢視器、範本、小測驗、翻牌、大字模式 */
(function(){
  'use strict';
  var KEY='inkscape-course-v1';
  function load(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){return {}}}
  function save(o){try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}}
  var P=load();
  window.InkProg={get:function(k){return !!P[k]},set:function(k,v){if(v)P[k]=1;else delete P[k];save(P);refreshNav()},all:function(){return P}};

  function $(s,r){return (r||document).querySelector(s)}
  function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
  window.$$=$$;

  function toast(msg){var t=$('.toast');if(!t){t=document.createElement('div');t.className='toast';document.body.appendChild(t)}t.textContent=msg;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(function(){t.classList.remove('on')},1600)}
  window.inkToast=toast;

  /* 大字（投影）模式 */
  try{if(localStorage.getItem('ink-big')==='1')document.body.classList.add('big')}catch(e){}
  document.addEventListener('click',function(e){
    var b=e.target.closest('.btn-big');if(b){document.body.classList.toggle('big');try{localStorage.setItem('ink-big',document.body.classList.contains('big')?'1':'0')}catch(err){}}
    var c=e.target.closest('code.k');if(c&&navigator.clipboard){navigator.clipboard.writeText(c.textContent.trim()).then(function(){toast('已複製：'+c.textContent.trim())},function(){})}
  });

  /* 週次導覽列：完成狀態 */
  function refreshNav(){
    $$('.wk-nav a[data-w]').forEach(function(a){
      var w=a.getAttribute('data-w');var tot=+a.getAttribute('data-n')||0;var n=0;
      for(var k in P){if(k.indexOf('w'+w+':')===0)n++}
      a.classList.toggle('done',tot>0&&n>=Math.min(tot,3));
    });
    $$('.wk[data-w]').forEach(function(el){
      var w=el.getAttribute('data-w');var tot=+el.getAttribute('data-n')||1;var n=0;
      for(var k in P){if(k.indexOf('w'+w+':')===0)n++}
      var i=el.querySelector('.bar2 i');if(i)i.style.width=Math.min(100,Math.round(n/tot*100))+'%';
      var s=el.querySelector('.cntx');if(s)s.textContent=n+' / '+tot;
      el.classList.toggle('got',n>=Math.min(tot,3));
    });
  }

  /* ===== 步驟檢視器（stepper / 範本）===== */
  function initStepper(box){
    if(box._init)return;box._init=true;
    var svg=box.querySelector('.stage svg');
    var lis=$$('.steps-ol > li',box);
    var n=lis.length,cur=0;
    var prev=box.querySelector('[data-act=prev]'),next=box.querySelector('[data-act=next]'),cnt=box.querySelector('.cnt'),all=box.querySelector('[data-act=all]');
    function show(i,anim){
      cur=Math.max(0,Math.min(n-1,i));
      lis.forEach(function(li,k){li.classList.toggle('now',k===cur);li.classList.toggle('done',k<cur)});
      if(svg){
        var s=cur+1;
        $$('.st',svg).forEach(function(g){
          var a=+g.getAttribute('data-s'),u=g.hasAttribute('data-u')?+g.getAttribute('data-u'):1e9;
          var vis=a<=s&&s<=u;
          g.classList.toggle('hide',!vis);
          g.classList.remove('now');
          if(vis&&a===s&&anim!==false){void g.getBBox&&g.getBoundingClientRect();g.classList.add('now')}
        });
      }
      if(prev)prev.disabled=cur===0;
      if(next){next.disabled=cur===n-1;}
      if(cnt)cnt.textContent='第 '+(cur+1)+' / '+n+' 步';
    }
    lis.forEach(function(li,k){li.addEventListener('click',function(){if(k!==cur)show(k)})});
    if(prev)prev.addEventListener('click',function(){show(cur-1)});
    if(next)next.addEventListener('click',function(){show(cur+1)});
    if(all)all.addEventListener('click',function(){show(n-1,false)});
    box.addEventListener('keydown',function(e){if(e.target.closest('input,textarea'))return;if(e.key==='ArrowRight'){show(cur+1);e.preventDefault()}if(e.key==='ArrowLeft'){show(cur-1);e.preventDefault()}});
    show(0,false);
  }
  window.initStepper=initStepper;

  /* 範本卡片 */
  function initTemplates(sec){
    var cards=$$('.tcard',sec);
    var holder=sec.querySelector('.tpl-holder');
    cards.forEach(function(c){
      var id=c.getAttribute('data-id');
      if(InkProg.get(id))c.classList.add('fin');
      c.addEventListener('click',function(){
        var tpl=document.getElementById('T-'+c.getAttribute('data-tid'));
        holder.innerHTML='';
        var node=tpl.content.cloneNode(true);holder.appendChild(node);
        var box=holder.querySelector('.tpl-open');
        initStepper(box.querySelector('.stepper'));
        var cb=box.querySelector('.donebox input');
        cb.checked=InkProg.get(id);
        cb.addEventListener('change',function(){InkProg.set(id,cb.checked);c.classList.toggle('fin',cb.checked);if(cb.checked)toast('太棒了！已記錄完成 ✓')});
        var x=box.querySelector('[data-act=close]');if(x)x.addEventListener('click',function(){holder.innerHTML='';c.scrollIntoView({block:'center'})});
        box.scrollIntoView({behavior:'smooth',block:'start'});
      });
      c.setAttribute('tabindex','0');
      c.addEventListener('keydown',function(e){if(e.key==='Enter')c.click()});
    });
    $$('.tpl-filter button',sec).forEach(function(b){
      b.addEventListener('click',function(){
        $$('.tpl-filter button',sec).forEach(function(x){x.classList.remove('on')});b.classList.add('on');
        var lv=b.getAttribute('data-lv');
        cards.forEach(function(c){c.style.display=(lv==='all'||c.getAttribute('data-lv')===lv)?'':'none'});
      });
    });
  }

  /* 小測驗 */
  function initQuiz(q){
    var btn=q.querySelector('[data-act=check]'),redo=q.querySelector('[data-act=redo]'),sc=q.querySelector('.score');
    btn.addEventListener('click',function(){
      var qs=$$('.q',q),ok=0;
      qs.forEach(function(d){
        var a=d.getAttribute('data-a');var ch=d.querySelector('input:checked');
        d.classList.remove('right','wrong');
        if(!ch){d.classList.add('wrong');return}
        if(ch.value===a){d.classList.add('right');ok++}else d.classList.add('wrong');
      });
      sc.textContent='答對 '+ok+' / '+qs.length+' 題'+(ok===qs.length?'　🎉 全對！':'　再看看解說～');
      var id=q.getAttribute('data-id');if(ok===qs.length&&id){InkProg.set(id,true)}
    });
    redo.addEventListener('click',function(){$$('.q',q).forEach(function(d){d.classList.remove('right','wrong')});$$('input',q).forEach(function(i){i.checked=false});sc.textContent=''});
  }

  /* 勾選清單（存進度）*/
  function initChecks(){
    $$('input[data-pid]').forEach(function(i){
      var id=i.getAttribute('data-pid');i.checked=InkProg.get(id);
      i.addEventListener('change',function(){InkProg.set(id,i.checked)});
    });
  }

  document.addEventListener('DOMContentLoaded',function(){
    $$('.stepper[data-auto]').forEach(initStepper);
    $$('.tpl-sec').forEach(initTemplates);
    $$('.quiz').forEach(initQuiz);
    $$('.flip').forEach(function(f){f.addEventListener('click',function(){f.classList.toggle('on')})});
    initChecks();refreshNav();
    var reset=$('[data-act=reset-progress]');
    if(reset)reset.addEventListener('click',function(){if(confirm('確定要清除這台電腦上的學習紀錄嗎？')){P={};save(P);location.reload()}});
  });
})();
