/* 以 paper.js 製作的體驗器：節點編輯器（捏捏樂／節點屬性）、貝茲畫筆、形狀幾何實驗室
   所有座標以 760×420 的邏輯畫布計算，再依畫面寬度縮放。 */
(function(){
  'use strict';
  var W=760,H=420;
  function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
  var P=paper;

  function makeScope(root){
    var canvas=root.querySelector('canvas');
    canvas.setAttribute('data-paper-hidpi','off');
    var sc=new P.PaperScope();sc.setup(canvas);
    function fit(){
      sc.activate();
      canvas.style.width='100%';
      var w=Math.max(280,Math.floor(canvas.getBoundingClientRect().width));var h=Math.round(w*H/W);
      sc.view.viewSize=new P.Size(w,h);canvas.style.width=w+'px';canvas.style.height=h+'px';canvas.style.maxWidth='100%';sc.view.zoom=w/W;sc.view.center=new P.Point(W/2,H/2);
    }
    fit();
    var t;window.addEventListener('resize',function(){clearTimeout(t);t=setTimeout(function(){fit();if(root._redraw)root._redraw()},120)});
    root.setAttribute('tabindex','0');
    canvas.addEventListener('mousedown',function(e){e.preventDefault();root.focus({preventScroll:true})});
    canvas.addEventListener('touchstart',function(){root.focus({preventScroll:true})},{passive:true});
    function toProject(ev){var r=canvas.getBoundingClientRect();sc.activate();return sc.view.viewToProject(new P.Point(ev.clientX-r.left,ev.clientY-r.top))}
    return {sc:sc,canvas:canvas,toProject:toProject};
  }
  function say(el,txt,cls){if(!el)return;el.className='msg'+(cls?' '+cls:'');void el.offsetWidth;el.innerHTML=txt;if(cls==='bad'){el.classList.remove('bad');void el.offsetWidth;el.classList.add('bad')}}
  function tol(sc,px){return px/sc.view.zoom}
  function flush(sc){try{sc.view.update()}catch(e){}}

  /* 外框轉路徑：沿路徑取樣並向兩側偏移，再簡化成曲線 */
  function outline(path,width){
    var L=path.length,n=Math.max(40,Math.round(L/5)),left=[],right=[];
    for(var i=0;i<=n;i++){
      var o=Math.min(L,L*i/n);var p=path.getPointAt(o),nm=path.getNormalAt(o);
      if(!p||!nm)continue;
      left.push(p.add(nm.multiply(width/2)));right.push(p.subtract(nm.multiply(width/2)));
    }
    var pts=left.concat(right.reverse());
    var out=new P.Path({segments:pts,closed:true,insert:false});
    out.simplify(1.2);
    return out;
  }

  /* =====================================================================
     節點編輯器
     ===================================================================== */
  var NODE_PRESETS={
    circle:{obj:{k:'circle',c:[380,215],r:120},msg:'這是用橢圓工具畫的「圓形物件」。按 <b>14 物件轉成路徑</b>，節點才會出現喔！'},
    rect:{obj:{k:'rect',x:250,y:110,w:260,h:200},msg:'這是用矩形工具畫的「矩形物件」。先按 <b>14 物件轉成路徑</b>。'},
    house:{obj:{k:'rect',x:280,y:180,w:200,h:170},ghost:'M280,350 L280,180 L380,90 L480,180 L480,350 Z',msg:'目標：把矩形變成房子（虛線）。① 按 14 轉成路徑 ② 在上方的線上<b>快速點兩下</b>新增節點 ③ 把新節點往上拖。'},
    egg:{obj:{k:'circle',c:[380,230],r:105},ghost:'M380,95 C450,95 485,175 485,240 C485,300 440,335 380,335 C320,335 275,300 275,240 C275,175 310,95 380,95 Z',msg:'目標：把圓捏成雞蛋。① 按 14 ② 點最上面的節點 ③ 往上拖一點。'},
    fish:{obj:{k:'ellipse',c:[360,210],rx:150,ry:85},ghost:'M210,210 C210,160 290,125 360,125 C430,125 470,160 500,190 L560,140 L540,210 L560,280 L500,230 C470,260 430,295 360,295 C290,295 210,260 210,210 Z',msg:'目標：做出有尾巴的小魚。① 14 轉路徑 ② 點右邊節點按 <b>04 一點變兩點</b> ③ 把兩個點分別往右上、右下拖 ④ 選這兩個端點按 <b>05 補線</b> ⑤ 在新線段中間快速點兩下新增節點，往左拖成 V 字尾巴。'},
    cloud:{obj:{k:'ellipse',c:[380,230],rx:170,ry:80},ghost:'M215,250 C200,205 240,175 280,185 C290,140 345,125 375,155 C400,120 465,130 470,175 C520,170 555,215 530,250 C520,290 470,300 380,300 C290,300 225,295 215,250 Z',msg:'目標：雲朵。① 14 轉路徑 ② 在上方的線上點兩下新增 2～3 個節點 ③ 把節點之間的<b>線段</b>往上拖，拱出一顆顆圓弧。'},
    types:{path:{segs:[[180,320,0,0,0,0,'cusp'],[380,140,-110,0,110,0,'smooth'],[580,320,0,0,0,0,'cusp']],closed:false,style:'line'},sel:[1],msg:'中間的節點已經選好了。先按 <b>07～10</b> 切換節點屬性，再拖動藍色把手，看看另一邊怎麼動！'},
    drop:{obj:{k:'circle',c:[380,250],r:100},ghost:'M380,60 C380,60 480,190 480,250 C480,305 435,350 380,350 C325,350 280,305 280,250 C280,190 380,60 380,60 Z',msg:'目標：雨滴。① 14 轉路徑 ② 點最上面節點按 <b>07 變銳角</b>（Shift+C）③ 把它往上拖 ④ 把它的兩支把手往下拖短，尖角就出現了！'},
    bolt:{obj:{k:'rect',x:330,y:60,w:110,h:300},ghost:'M410,60 L330,230 L390,230 L350,360 L450,180 L390,180 L440,60 Z',msg:'目標：閃電。① 14 轉路徑 ② 在線上點兩下新增節點 ③ 把節點拖成閃電形狀。全部都要是直線：全選節點（Ctrl+A）按 <b>11 直線</b>。'},
    arc:{path:{segs:[[230,320,0,0,0,-83],[380,170,-83,0,83,0,'smooth'],[530,320,0,-83,0,0]],closed:false,style:'stroke'},msg:'這是一條粗邊框（沒有填色）的弧線。按 <b>15 邊框改為路徑</b>，看看內外層是不是都出現節點了！'},
    wrong:{path:{segs:[[200,300,0,0,0,0,'cusp'],[330,130,0,0,0,0,'cusp'],[470,300,0,0,0,0,'cusp'],[590,140,0,0,0,0,'cusp']],closed:false,style:'line'},sel:[1],msg:'13. X 錯誤示範：現在只選了<b>一個</b>節點。按 11 或 12 試試看會發生什麼事？'}
  };

  function simNodes(root){
    var S=makeScope(root),sc=S.sc;sc.activate();
    var msg=root.querySelector('.msg');
    var Lg=new P.Layer(),Ls=new P.Layer(),Lu=new P.Layer();
    var paths=[],obj=null,sel=[],hist=[],ghost=null,curPreset=null,styleKind='fill';
    var STY={
      fill:{fillColor:'#ffd166',strokeColor:'#1f2a44',strokeWidth:2},
      line:{fillColor:null,strokeColor:'#1f2a44',strokeWidth:3},
      stroke:{fillColor:null,strokeColor:'#ff6b6b',strokeWidth:28},
      outlined:{fillColor:'#ff6b6b',strokeColor:'#1f2a44',strokeWidth:1.5}
    };
    function styleOf(p){return p.data.sk||'fill'}
    function applyStyle(p,k){p.data.sk=k;var s=STY[k];p.fillColor=s.fillColor;p.strokeColor=s.strokeColor;p.strokeWidth=s.strokeWidth;p.strokeCap='round';p.strokeJoin='round'}
    function newPath(segs,closed,k){
      sc.activate();Ls.activate();
      var p=new P.Path();
      segs.forEach(function(a){var sg=new P.Segment(new P.Point(a[0],a[1]),new P.Point(a[2],a[3]),new P.Point(a[4],a[5]));sg.data={type:a[6]||'cusp'};p.add(sg)});
      p.closed=!!closed;applyStyle(p,k||'fill');paths.push(p);return p;
    }
    function typeOf(s){return (s.data&&s.data.type)||'cusp'}
    function setT(s,t){s.data=s.data||{};s.data.type=t}

    /* ---- 快照（復原） ---- */
    function snap(){return{obj:obj?JSON.parse(JSON.stringify(obj.def)):null,paths:paths.map(function(p){return{c:p.closed,k:styleOf(p),s:p.segments.map(function(g){return[g.point.x,g.point.y,g.handleIn.x,g.handleIn.y,g.handleOut.x,g.handleOut.y,typeOf(g)]})}})}}
    function push(){hist.push(snap());if(hist.length>60)hist.shift()}
    function restore(st){
      sc.activate();paths.forEach(function(p){p.remove()});paths=[];if(obj){obj.item.remove();obj=null}
      if(st.obj)makeObj(st.obj);
      st.paths.forEach(function(q){newPath(q.s,q.c,q.k)});sel=[];redraw();
    }
    function undo(){if(!hist.length){say(msg,'沒有可以復原的步驟了。');return}restore(hist.pop());say(msg,'↩ 已復原（Ctrl+Z）')}

    /* ---- 物件（還沒轉成路徑） ---- */
    function makeObj(d){
      sc.activate();Ls.activate();var it;
      if(d.k==='circle')it=new P.Path.Circle(new P.Point(d.c[0],d.c[1]),d.r);
      else if(d.k==='ellipse')it=new P.Path.Ellipse({center:d.c,radius:[d.rx,d.ry]});
      else it=new P.Path.Rectangle(new P.Rectangle(d.x,d.y,d.w,d.h));
      it.fillColor='#ffd166';it.strokeColor='#1f2a44';it.strokeWidth=2;
      obj={def:d,item:it};
    }
    function toPath(){
      if(!obj){say(msg,'已經是路徑了！現在可以用節點工具編輯。');return}
      push();var it=obj.item,k=obj.def.k;
      var segs=it.segments.map(function(g){return[g.point.x,g.point.y,g.handleIn.x,g.handleIn.y,g.handleOut.x,g.handleOut.y,k==='rect'?'cusp':'smooth']});
      it.remove();obj=null;
      var p=newPath(segs,true,'fill');
      sel=[];redraw();say(msg,'✅ <b>14 物件轉成路徑</b>完成！出現 '+p.segments.length+' 個節點，拖拖看。','good');
    }

    /* ---- 預設關卡 ---- */
    function load(name){
      sc.activate();curPreset=name;var d=NODE_PRESETS[name];
      paths.forEach(function(p){p.remove()});paths=[];if(obj){obj.item.remove();obj=null}
      if(ghost){ghost.remove();ghost=null}
      hist=[];sel=[];
      Lg.activate();
      if(d.ghost){ghost=new P.Path(d.ghost);ghost.strokeColor='#94a3b8';ghost.dashArray=[8,6];ghost.strokeWidth=2.5;ghost.fillColor=new P.Color(0.58,0.64,0.72,0.08)}
      if(d.obj)makeObj(d.obj);
      if(d.path){var p=newPath(d.path.segs,d.path.closed,d.path.style);if(d.sel)sel=d.sel.map(function(i){return p.segments[i]})}
      redraw();say(msg,d.msg);
      $$('[data-preset]',root).forEach(function(b){b.classList.toggle('on',b.getAttribute('data-preset')===name)});
    }

    /* ---- 繪製節點與把手 ---- */
    var handleHits=[];
    function nodeShape(pt,type,on){
      var z=sc.view.zoom,r=5.5/z,it;
      if(type==='cusp'){it=new P.Path.Rectangle({center:pt,size:[r*1.8,r*1.8]});it.rotate(45)}
      else if(type==='auto'){it=new P.Path.Circle(pt,r)}
      else{it=new P.Path.Rectangle({center:pt,size:[r*2,r*2]})}
      it.fillColor=on?'#3b82f6':'#ffffff';it.strokeColor=on?'#1d4ed8':'#1f2a44';it.strokeWidth=1.4/z;
      if(type==='symm'&&!on){it.fillColor='#ffe08a'}
      return it;
    }
    function redraw(){
      sc.activate();Lu.removeChildren();Lu.activate();handleHits=[];var z=sc.view.zoom;
      if(obj){
        var b=obj.item.bounds.expand(14/z);var r=new P.Path.Rectangle(b);r.strokeColor='#1f2a44';r.dashArray=[5/z,4/z];r.strokeWidth=1/z;
        var t=new P.PointText({point:[b.left,b.top-8/z],content:'物件（尚未轉成路徑，沒有節點）',fillColor:'#4a5672',fontSize:14/z,fontFamily:'Noto Sans TC, Microsoft JhengHei, sans-serif'});
      }
      var selSet=sel;
      function showH(seg,which){
        var h=which==='in'?seg.handleIn:seg.handleOut;if(h.length<0.5)return;
        var a=seg.point,bpt=a.add(h);
        var ln=new P.Path.Line(a,bpt);ln.strokeColor='#3b82f6';ln.strokeWidth=1.3/z;
        var c=new P.Path.Circle(bpt,4.2/z);c.fillColor='#ffffff';c.strokeColor='#3b82f6';c.strokeWidth=1.5/z;
        handleHits.push({seg:seg,which:which,pt:bpt});
      }
      paths.forEach(function(p){
        p.segments.forEach(function(g){
          if(selSet.indexOf(g)>=0){
            showH(g,'in');showH(g,'out');
            var pv=g.previous||(p.closed?p.lastSegment:null),nx=g.next||(p.closed?p.firstSegment:null);
            if(pv&&selSet.indexOf(pv)<0)showH(pv,'out');
            if(nx&&selSet.indexOf(nx)<0)showH(nx,'in');
          }
        });
      });
      paths.forEach(function(p){p.segments.forEach(function(g){nodeShape(g.point,typeOf(g),selSet.indexOf(g)>=0)})});
      if(rubber){var rr=new P.Path.Rectangle(rubber);rr.strokeColor='#3b82f6';rr.dashArray=[4/z,3/z];rr.strokeWidth=1/z;rr.fillColor=new P.Color(0.23,0.51,0.96,0.08)}
      var info=root.querySelector('.ninfo');
      if(info){
        var n=0;paths.forEach(function(p){n+=p.segments.length});
        var tnames={cusp:'銳角',smooth:'平滑',symm:'對稱',auto:'自動平滑'};
        var ts=sel.map(function(g){return tnames[typeOf(g)]});
        info.textContent=obj?'節點：0（還是物件）':'節點數：'+n+'　已選取：'+sel.length+(sel.length===1?'（'+ts[0]+'）':'')+'　路徑數：'+paths.length;
      }
      flush(sc);
    }
    root._redraw=redraw;
    root._dbg=function(){return JSON.stringify({sel:sel.length,hh:handleHits.length,lu:Lu.children.length,ls:Ls.children.length,layers:sc.project.layers.length,vis:Lu.visible,idx:Lu.index})};

    /* ---- 幾何小工具 ---- */
    function neighbors(g){var p=g.path;return{pv:g.previous||(p.closed?p.lastSegment:null),nx:g.next||(p.closed?p.firstSegment:null)}}
    function autoSmooth(g){
      var nb=neighbors(g),pt=g.point;
      if(nb.pv&&nb.nx){var dir=nb.nx.point.subtract(nb.pv.point).normalize();g.handleIn=dir.multiply(-pt.getDistance(nb.pv.point)/3);g.handleOut=dir.multiply(pt.getDistance(nb.nx.point)/3)}
      else if(nb.nx){g.handleIn=new P.Point(0,0);g.handleOut=nb.nx.point.subtract(pt).divide(3)}
      else if(nb.pv){g.handleOut=new P.Point(0,0);g.handleIn=nb.pv.point.subtract(pt).divide(3)}
    }
    function refreshAutos(){paths.forEach(function(p){p.segments.forEach(function(g){if(typeOf(g)==='auto')autoSmooth(g)})})}
    function constrain(g,side){
      var t=typeOf(g);if(t==='cusp')return;
      if(t==='auto'){setT(g,'smooth');t='smooth'}
      var a=side==='in'?g.handleIn:g.handleOut,b=side==='in'?g.handleOut:g.handleIn;
      if(a.length<0.01)return;
      var len=t==='symm'?a.length:(b.length>0.01?b.length:a.length);
      var nb=a.normalize().multiply(-len);
      if(side==='in')g.handleOut=nb;else g.handleIn=nb;
    }
    function setType(g,t){
      var nb=neighbors(g),pt=g.point;setT(g,t);
      if(t==='cusp')return;
      if(t==='auto'){autoSmooth(g);return}
      var hi=g.handleIn,ho=g.handleOut,dir;
      if(hi.length>0.5&&ho.length>0.5)dir=ho.subtract(hi).normalize();
      else if(ho.length>0.5)dir=ho.normalize();
      else if(hi.length>0.5)dir=hi.normalize().multiply(-1);
      else if(nb.pv&&nb.nx)dir=nb.nx.point.subtract(nb.pv.point).normalize();
      else if(nb.nx)dir=nb.nx.point.subtract(pt).normalize();
      else if(nb.pv)dir=pt.subtract(nb.pv.point).normalize();
      else return;
      var li=hi.length>0.5?hi.length:(nb.pv?pt.getDistance(nb.pv.point)/3:0);
      var lo=ho.length>0.5?ho.length:(nb.nx?pt.getDistance(nb.nx.point)/3:0);
      if(t==='symm'){var m=(li&&lo)?(li+lo)/2:(li||lo);li=lo=m}
      g.handleIn=dir.multiply(-li);g.handleOut=dir.multiply(lo);
    }
    /* 刪除節點並盡量保持形狀（最小平方擬合） */
    function fitRemove(g){
      var nb=neighbors(g);
      if(!nb.pv||!nb.nx){g.remove();return}
      var c1=g.curve&&g.previous?g.previous.curve:null;
      var curvesStraight=(nb.pv.handleOut.length<0.5&&g.handleIn.length<0.5&&g.handleOut.length<0.5&&nb.nx.handleIn.length<0.5);
      var pts=[];var cin=nb.pv.curve,cout=g.curve;
      [cin,cout].forEach(function(c){if(!c)return;for(var i=1;i<12;i++)pts.push(c.getPointAtTime(i/12))});
      if(curvesStraight){g.remove();nb.pv.handleOut=new P.Point(0,0);nb.nx.handleIn=new P.Point(0,0);return}
      var P0=nb.pv.point,P3=nb.nx.point;
      var d1=nb.pv.handleOut.length>0.5?nb.pv.handleOut.normalize():g.point.subtract(P0).normalize();
      var d2=nb.nx.handleIn.length>0.5?nb.nx.handleIn.normalize():g.point.subtract(P3).normalize();
      var lens=[0],tot=0,i;for(i=1;i<pts.length;i++){tot+=pts[i].getDistance(pts[i-1]);lens.push(tot)}
      var A11=0,A12=0,A22=0,B1=0,B2=0;
      for(i=0;i<pts.length;i++){
        var t=(lens[i]+pts[0].getDistance(P0))/(tot+pts[0].getDistance(P0)+pts[pts.length-1].getDistance(P3));
        var u=1-t,b0=u*u*u,b1=3*u*u*t,b2=3*u*t*t,b3=t*t*t;
        var r0=pts[i].subtract(P0.multiply(b0+b1)).subtract(P3.multiply(b2+b3));
        A11+=b1*b1;A12+=b1*b2*d1.dot(d2);A22+=b2*b2;B1+=b1*d1.dot(r0);B2+=b2*d2.dot(r0);
      }
      var det=A11*A22-A12*A12,ch=P0.getDistance(P3),a=ch/3,b=ch/3;
      if(Math.abs(det)>1e-9){a=(B1*A22-B2*A12)/det;b=(A11*B2-A12*B1)/det}
      if(!(a>0)||a>ch*2)a=ch/3;if(!(b>0)||b>ch*2)b=ch/3;
      g.remove();nb.pv.handleOut=d1.multiply(a);nb.nx.handleIn=d2.multiply(b);
    }
    function isEnd(g){return !g.path.closed&&(g.isFirst()||g.isLast())}
    function cleanPaths(){paths=paths.filter(function(p){if(p.segments.length<2){p.remove();return false}return true});sel=sel.filter(function(g){return g.path&&paths.indexOf(g.path)>=0})}
    function needPath(){if(obj){say(msg,'這還是「物件」，看不到節點！請先按 <b>14 物件轉成路徑</b>（Shift+Ctrl+C）。','bad');return false}return true}

    /* ---- 15 個功能 ---- */
    var ops={
      del:function(){
        if(!needPath())return;if(!sel.length){say(msg,'先選取要刪除的節點（可以拖曳框選）。','bad');return}
        push();var n=sel.length;sel.slice().forEach(function(g){if(g.path&&g.path.segments.length>2)fitRemove(g);else if(g.path)g.remove()});
        sel=[];cleanPaths();refreshAutos();redraw();say(msg,'✅ <b>02 減少節點</b>：刪除了 '+n+' 個節點，Inkscape 會盡量保持原本的形狀。','good');
      },
      join:function(){
        if(!needPath())return;
        if(sel.length!==2||!isEnd(sel[0])||!isEnd(sel[1])){say(msg,'<b>03 兩點變一點</b> 要選兩個「端點」（斷開處的頭和尾）。如果路徑是封閉的，先用 04 把它斷開。','bad');return}
        push();var a=sel[0],b=sel[1];
        if(a.path===b.path){
          var p=a.path,f=p.firstSegment,l=p.lastSegment;var mid=f.point.add(l.point).divide(2);
          f.point=mid;f.handleIn=l.handleIn.clone();l.remove();p.closed=true;setT(f,'cusp');sel=[f];
        }else{
          var p1=a.path,p2=b.path;if(a.isFirst()&&p1.segments.length>1)p1.reverse();a=p1.lastSegment;
          if(!b.isFirst())p2.reverse();b=p2.firstSegment;
          var m=a.point.add(b.point).divide(2);a.point=m;a.handleOut=b.handleOut.clone();setT(a,'cusp');
          var rest=p2.segments.slice(1).map(function(g){var c=g.clone();c.data={type:typeOf(g)};return c});
          p1.addSegments(rest);p2.remove();paths.splice(paths.indexOf(p2),1);sel=[a];
        }
        refreshAutos();redraw();say(msg,'✅ <b>03 兩點變一點</b>：兩個端點合併成一個節點了！','good');
      },
      brk:function(){
        if(!needPath())return;if(!sel.length){say(msg,'先點選要斷開的節點。','bad');return}
        push();var newSel=[],did=0;
        sel.slice().forEach(function(g){
          var p=g.path;if(!p)return;
          if(p.closed){
            var idx=g.index,segs=p.removeSegments();var arr=segs.slice(idx).concat(segs.slice(0,idx));
            p.addSegments(arr);p.closed=false;var cp=p.firstSegment.clone();cp.data={type:'cusp'};p.add(cp);
            p.firstSegment.handleIn=new P.Point(0,0);p.lastSegment.handleOut=new P.Point(0,0);setT(p.firstSegment,'cusp');
            newSel.push(p.firstSegment);did++;
          }else if(!isEnd(g)){
            var i=g.index;var tail=p.segments.slice(i).map(function(s){var c=s.clone();c.data={type:typeOf(s)};return c});
            p.removeSegments(i+1);p.lastSegment.handleOut=new P.Point(0,0);setT(p.lastSegment,'cusp');
            Ls.activate();var np=new P.Path(tail);applyStyle(np,styleOf(p));np.firstSegment.handleIn=new P.Point(0,0);setT(np.firstSegment,'cusp');paths.push(np);
            newSel.push(np.firstSegment);did++;
          }
        });
        sel=newSel;redraw();
        if(did)say(msg,'✅ <b>04 一點變兩點</b>：這裡現在有<b>兩個疊在一起的節點</b>，把選到的那個拖開就看得到！','good');
        else say(msg,'端點本來就是斷開的，不用再斷開。','bad');
      },
      seg:function(){
        if(!needPath())return;
        if(sel.length!==2||!isEnd(sel[0])||!isEnd(sel[1])){say(msg,'<b>05 兩點中間補線</b> 要選兩個「端點」（斷開處的頭和尾）。','bad');return}
        push();var a=sel[0],b=sel[1];
        if(a.path===b.path){var p=a.path;p.lastSegment.handleOut=new P.Point(0,0);p.firstSegment.handleIn=new P.Point(0,0);p.closed=true}
        else{
          var p1=a.path,p2=b.path;if(a.isFirst()&&p1.segments.length>1)p1.reverse();a=p1.lastSegment;if(!b.isFirst())p2.reverse();b=p2.firstSegment;
          a.handleOut=new P.Point(0,0);b.handleIn=new P.Point(0,0);
          var all=p2.segments.map(function(g){var c=g.clone();c.data={type:typeOf(g)};return c});p1.addSegments(all);p2.remove();paths.splice(paths.indexOf(p2),1);
        }
        sel=[];redraw();say(msg,'✅ <b>05 兩點中間補線</b>：兩個端點之間多了一條新線段！','good');
      },
      delseg:function(){
        if(!needPath())return;
        var found=null;paths.forEach(function(p){p.curves.forEach(function(c){if(!found&&sel.indexOf(c.segment1)>=0&&sel.indexOf(c.segment2)>=0)found=c})});
        if(!found){say(msg,'<b>06 刪除線段</b> 要選「相鄰的兩個節點」（按住 Shift 點第二個）。','bad');return}
        push();var p=found.path;
        if(p.closed){
          var i2=found.segment2.index,segs=p.removeSegments();p.addSegments(segs.slice(i2).concat(segs.slice(0,i2)));p.closed=false;
          p.firstSegment.handleIn=new P.Point(0,0);p.lastSegment.handleOut=new P.Point(0,0);
        }else{
          var i1=found.segment1.index;var tail=p.segments.slice(i1+1).map(function(s){var c=s.clone();c.data={type:typeOf(s)};return c});
          p.removeSegments(i1+1);p.lastSegment.handleOut=new P.Point(0,0);
          if(tail.length>=2){Ls.activate();var np=new P.Path(tail);applyStyle(np,styleOf(p));np.firstSegment.handleIn=new P.Point(0,0);paths.push(np)}
        }
        sel=[];cleanPaths();redraw();say(msg,'✅ <b>06 兩點中間線段刪除</b>：那一段線不見了，路徑變成開口的！','good');
      },
      type:function(t){
        if(!needPath())return;
        var names={cusp:'07 變銳角',smooth:'08 變平滑',symm:'09 變對稱',auto:'10 自動平滑'};
        var desc={cusp:'兩支把手各自獨立，拖一邊另一邊不動（單邊可動）。',smooth:'兩支把手連成一直線像蹺蹺板；拖一邊，另一邊跟著轉，但長短不變。',symm:'像蹺蹺板，而且兩邊長短永遠一樣。',auto:'電腦自動判斷平滑的曲度；你一拖把手，它就變回「平滑」。'};
        if(!sel.length){say(msg,'先選取節點，再按 '+names[t]+'。','bad');return}
        push();sel.forEach(function(g){setType(g,t)});refreshAutos();redraw();say(msg,'✅ <b>'+names[t]+'</b>：'+desc[t],'good');
      },
      line:function(mode){
        if(!needPath())return;
        var cs=[];paths.forEach(function(p){p.curves.forEach(function(c){if(sel.indexOf(c.segment1)>=0&&sel.indexOf(c.segment2)>=0)cs.push(c)})});
        if(!cs.length){
          if(sel.length===1){say(msg,'❌ <b>13. X 錯誤示範</b>：只選<b>一個</b>節點，按「'+(mode==='line'?'11 直線':'12 曲線')+'」<b>沒有反應</b>！<br>✔ 正確做法：按住 <kbd>Shift</kbd> 再點旁邊的節點，選取「線段兩端的兩個節點」再按。','bad');}
          else say(msg,'先選取線段兩端的節點（Shift+點選，或框選）。','bad');
          return;
        }
        push();
        cs.forEach(function(c){
          if(mode==='line'){c.segment1.handleOut=new P.Point(0,0);c.segment2.handleIn=new P.Point(0,0)}
          else if(c.segment1.handleOut.length<0.5&&c.segment2.handleIn.length<0.5){var v=c.segment2.point.subtract(c.segment1.point);c.segment1.handleOut=v.divide(3);c.segment2.handleIn=v.divide(-3)}
        });
        redraw();
        say(msg,mode==='line'?'✅ <b>11 直線</b>：選到的 '+cs.length+' 段變成直線，曲線棒（把手）不見了。':'✅ <b>12 曲線</b>：線段出現曲線棒，拖動把手或直接拖線段就能調整曲度！','good');
      },
      stroke:function(){
        if(!needPath())return;
        var p=paths.filter(function(q){return styleOf(q)==='stroke'})[0];
        if(!p){say(msg,'<b>15 邊框改為路徑</b> 要用在「有粗邊框」的路徑上。請按上方的「彩虹弧線」關卡試試。','bad');return}
        if(p.closed){say(msg,'這個練習請用開口的弧線。','bad');return}
        push();var o=outline(p,STY.stroke.strokeWidth);
        var segs=o.segments.map(function(g){var hi=g.handleIn,ho=g.handleOut;var sm=hi.length>0.5&&ho.length>0.5&&Math.abs(hi.normalize().dot(ho.normalize())+1)<0.02;return[g.point.x,g.point.y,hi.x,hi.y,ho.x,ho.y,sm?'smooth':'cusp']});
        p.remove();paths.splice(paths.indexOf(p),1);newPath(segs,true,'outlined');sel=[];redraw();
        say(msg,'✅ <b>15 邊框改為路徑</b>：原本的粗邊框變成一個「有填色的形狀」，<b>內層和外層都有節點</b>了！試著拖一個節點，做出一頭粗一頭細的線條。','good');
      }
    };

    /* ---- 滑鼠 ---- */
    var drag=null,rubber=null,moved=false;
    var tool=new P.Tool();tool.activate();
    function hitHandle(pt){var t=tol(sc,9),best=null;handleHits.forEach(function(h){var d=h.pt.getDistance(pt);if(d<t&&(!best||d<best.d))best={h:h,d:d}});return best&&best.h}
    function hitNode(pt){var t=tol(sc,9),best=null;paths.forEach(function(p){p.segments.forEach(function(g){var d=g.point.getDistance(pt);if(d<t&&(!best||d<best.d))best={g:g,d:d}})});return best&&best.g}
    function hitCurve(pt){var t=tol(sc,8),best=null;paths.forEach(function(p){var loc=p.getNearestLocation(pt);if(loc&&loc.distance<t+(styleOf(p)==='stroke'?14:0)&&(!best||loc.distance<best.distance))best=loc});return best}
    tool.onMouseDown=function(e){
      sc.activate();moved=false;
      if(obj){if(obj.item.contains(e.point)||obj.item.hitTest(e.point,{stroke:true,tolerance:6})){say(msg,'這是「物件」，節點工具看不到節點。請先按 <b>14 物件轉成路徑</b>（Shift+Ctrl+C）！','bad')}return}
      var h=hitHandle(e.point);if(h){push();drag={k:'h',h:h};return}
      var g=hitNode(e.point);
      if(g){
        if(e.modifiers.shift){var i=sel.indexOf(g);if(i>=0)sel.splice(i,1);else sel.push(g)}
        else if(sel.indexOf(g)<0)sel=[g];
        push();drag={k:'n',last:e.point};redraw();return;
      }
      var loc=hitCurve(e.point);
      if(loc){
        var c=loc.curve;if(!e.modifiers.shift)sel=[c.segment1,c.segment2];else{[c.segment1,c.segment2].forEach(function(s){if(sel.indexOf(s)<0)sel.push(s)})}
        push();drag={k:'c',c:c,t:Math.max(0.12,Math.min(0.88,loc.time)),last:e.point};redraw();return;
      }
      if(!e.modifiers.shift)sel=[];drag={k:'r',start:e.point};rubber=null;redraw();
    };
    tool.onMouseDrag=function(e){
      if(!drag)return;sc.activate();moved=true;
      if(drag.k==='h'){
        var h=drag.h,v=e.point.subtract(h.seg.point);
        if(h.which==='in')h.seg.handleIn=v;else h.seg.handleOut=v;constrain(h.seg,h.which);redraw();
      }else if(drag.k==='n'){
        var d=e.point.subtract(drag.last);drag.last=e.point;sel.forEach(function(g){g.point=g.point.add(d)});refreshAutos();redraw();
      }else if(drag.k==='c'){
        var c=drag.c,s1=c.segment1,s2=c.segment2,dd=e.point.subtract(drag.last);drag.last=e.point;
        if(s1.handleOut.length<0.5&&s2.handleIn.length<0.5){var v2=s2.point.subtract(s1.point);s1.handleOut=v2.divide(3);s2.handleIn=v2.divide(-3)}
        var t=drag.t,k=1/(3*t*(1-t)*((1-t)*(1-t)+t*t));
        s1.handleOut=s1.handleOut.add(dd.multiply(k*(1-t)));s2.handleIn=s2.handleIn.add(dd.multiply(k*t));
        constrain(s1,'out');constrain(s2,'in');redraw();
      }else if(drag.k==='r'){rubber=new P.Rectangle(drag.start,e.point);redraw()}
    };
    tool.onMouseUp=function(e){
      sc.activate();
      if(drag&&drag.k==='r'&&rubber){var add=[];paths.forEach(function(p){p.segments.forEach(function(g){if(rubber.contains(g.point))add.push(g)})});add.forEach(function(g){if(sel.indexOf(g)<0)sel.push(g)});rubber=null;redraw();if(add.length)say(msg,'框選了 '+add.length+' 個節點。')}
      else if(drag&&drag.k!=='r'&&!moved){hist.pop()}
      else if(drag&&drag.k==='c'&&moved){say(msg,'直接拖動線段，就能把線拉彎！')}
      drag=null;
    };
    S.canvas.addEventListener('dblclick',function(ev){
      if(obj){say(msg,'先按 <b>14 物件轉成路徑</b>，才能新增節點。','bad');return}
      var pt=S.toProject(ev);var loc=hitCurve(pt);
      if(!loc){say(msg,'要在<b>線上</b>快速點兩下才能新增節點喔！');return}
      push();var straight=loc.curve.isStraight();var ng=loc.path.divideAt(loc);
      if(ng){setT(ng,straight?'cusp':'smooth');sel=[ng];redraw();say(msg,'✅ <b>01 新增節點</b>：在線上快速點兩下，多了一個節點！','good')}
    });
    root.addEventListener('keydown',function(e){
      if(e.target.closest('input,select,textarea'))return;
      var k=e.key,sh=e.shiftKey,ct=e.ctrlKey||e.metaKey,hit=true;
      if(ct&&(k==='z'||k==='Z'))undo();
      else if(ct&&sh&&(k==='c'||k==='C'))toPath();
      else if(ct&&e.altKey&&(k==='c'||k==='C'))ops.stroke();
      else if(ct&&(k==='a'||k==='A')){sel=[];paths.forEach(function(p){sel=sel.concat(p.segments)});redraw()}
      else if(k==='Delete'||k==='Backspace')ops.del();
      else if(sh&&!ct&&(k==='J'||k==='j'))ops.join();
      else if(sh&&!ct&&(k==='B'||k==='b'))ops.brk();
      else if(sh&&!ct&&(k==='C'||k==='c'))ops.type('cusp');
      else if(sh&&!ct&&(k==='S'||k==='s'))ops.type('smooth');
      else if(sh&&!ct&&(k==='Y'||k==='y'))ops.type('symm');
      else if(sh&&!ct&&(k==='A'||k==='a'))ops.type('auto');
      else if(sh&&!ct&&(k==='L'||k==='l'))ops.line('line');
      else if(sh&&!ct&&(k==='U'||k==='u'))ops.line('curve');
      else if(k==='Escape'){sel=[];redraw()}
      else hit=false;
      if(hit)e.preventDefault();
    });
    $$('[data-op]',root).forEach(function(b){b.addEventListener('click',function(){
      sc.activate();var o=b.getAttribute('data-op');
      if(o==='path')toPath();else if(o==='undo')undo();else if(o==='reset')load(curPreset);
      else if(o.indexOf('type-')===0)ops.type(o.slice(5));else if(o==='line'||o==='curve')ops.line(o);else ops[o]();
      root.focus({preventScroll:true});
    })});
    $$('[data-preset]',root).forEach(function(b){b.addEventListener('click',function(){load(b.getAttribute('data-preset'));root.focus({preventScroll:true})})});
    load(root.getAttribute('data-start')||'circle');
  }

  /* =====================================================================
     貝茲畫筆：點→按→拉→放
     ===================================================================== */
  function simPen(root){
    var S=makeScope(root),sc=S.sc;sc.activate();
    var msg=root.querySelector('.msg');
    var Lg=new P.Layer(),Ld=new P.Layer(),Lu=new P.Layer();
    var done=[],cur=null,st=null,mouse=null,showFill=false,ghostGroup=null;
    var GREEN='#0a9f6a',RED='#ff2d2d';
    function styleDone(p){p.strokeColor='#1f2a44';p.strokeWidth=3;p.fillColor=showFill?new P.Color(1,0.42,0.6,0.55):null;p.strokeJoin='round'}
    function redraw(){
      sc.activate();Lu.removeChildren();Lu.activate();var z=sc.view.zoom;
      if(cur){
        cur.strokeColor=GREEN;cur.strokeWidth=3;cur.fillColor=null;
        if(mouse&&!st){
          var last=cur.lastSegment;var pv=new P.Path([new P.Segment(last.point,null,last.handleOut),new P.Segment(mouse)]);pv.strokeColor=RED;pv.strokeWidth=2.2;
        }
        if(st&&st.closing){
          var l2=cur.lastSegment,f2=cur.firstSegment;var pc=new P.Path([new P.Segment(l2.point,null,l2.handleOut),new P.Segment(f2.point,f2.handleIn,null)]);pc.strokeColor=RED;pc.strokeWidth=2.2;
        }
        cur.segments.forEach(function(g,i){
          if(g.handleOut.length>0.5&&(i===cur.segments.length-1)){var a=g.point.add(g.handleOut),b=g.point.add(g.handleIn);var l=new P.Path.Line(b,a);l.strokeColor='#3b82f6';l.strokeWidth=1.2/z;[a,b].forEach(function(q){var c=new P.Path.Circle(q,4/z);c.fillColor='#fff';c.strokeColor='#3b82f6';c.strokeWidth=1.4/z})}
          var r=new P.Path.Rectangle({center:g.point,size:[9/z,9/z]});r.fillColor=i===0?'#ffffff':'#1f2a44';r.strokeColor='#1f2a44';r.strokeWidth=1.4/z;
        });
        if(mouse&&cur.segments.length>=2&&mouse.getDistance(cur.firstSegment.point)<tol(sc,12)){var q=new P.Path.Rectangle({center:cur.firstSegment.point,size:[16/z,16/z]});q.strokeColor=RED;q.strokeWidth=2.5/z}
      }
      done.forEach(function(p){if(!p.closed){[p.firstSegment,p.lastSegment].forEach(function(g){var c=new P.Path.Rectangle({center:g.point,size:[8/z,8/z]});c.fillColor='#fff';c.strokeColor='#94a3b8';c.strokeWidth=1.2/z})}});
      var nc=root.querySelector('.ninfo');if(nc){var n=cur?cur.segments.length:0;nc.textContent=cur?'正在畫：'+n+' 個節點（Delete 退回、Enter 結束）':'完成的路徑：'+done.length+' 條'}
      flush(sc);
    }
    root._redraw=redraw;
    function finish(){
      if(!cur)return;
      if(cur.segments.length<2){cur.remove();say(msg,'只有一個點，沒辦法變成線喔。再試一次！')}
      else{styleDone(cur);done.push(cur);say(msg,cur.closed?'🎉 封閉圖形完成！共 '+cur.segments.length+' 個節點。可按「填色看看」檢查形狀。':'✅ 路徑結束（開口的線）。想接續畫：在端點（白色小方塊）上按下去就能繼續。','good')}
      cur=null;st=null;redraw();
    }
    var tool=new P.Tool();tool.activate();
    tool.onMouseDown=function(e){
      sc.activate();Ld.activate();
      if(e.event&&e.event.button===2){finish();return}
      var t=tol(sc,11);
      if(!cur){
        var res=null;done.forEach(function(p){if(res||p.closed)return;if(p.lastSegment.point.getDistance(e.point)<t)res={p:p,rev:false};else if(p.firstSegment.point.getDistance(e.point)<t)res={p:p,rev:true}});
        if(res){cur=res.p;if(res.rev)cur.reverse();done.splice(done.indexOf(cur),1);st=null;say(msg,'🔗 接續畫！從這條線的端點繼續「按→拉→放」。');redraw();return}
        cur=new P.Path();cur.add(e.point);st={seg:cur.firstSegment,first:true,dragged:false};redraw();return;
      }
      if(cur.segments.length>=2&&e.point.getDistance(cur.firstSegment.point)<t){st={seg:cur.firstSegment,closing:true,dragged:false};return}
      cur.add(e.point);st={seg:cur.lastSegment,first:false,dragged:false};redraw();
    };
    tool.onMouseDrag=function(e){
      if(!st)return;sc.activate();mouse=e.point;
      var v=e.point.subtract(st.seg.point);if(v.length>3)st.dragged=true;
      if(st.dragged){if(st.closing){st.seg.handleIn=v.multiply(-1)}else{st.seg.handleOut=v;st.seg.handleIn=v.multiply(-1)}}
      redraw();
    };
    tool.onMouseUp=function(e){
      if(!st)return;sc.activate();
      if(st.closing){cur.closed=true;finish();return}
      if(st.first){
        if(st.dragged)say(msg,'⚠️ 第一個點只要「<b>點左鍵一下就放開</b>」！你拉出了把手。按 Delete 退回再試一次。','bad');
        else say(msg,'👍 第一個點完成！移動滑鼠會看到<b style="color:#ff2d2d">紅線</b>（紅線才對）。接著在下一點「<b>按住→拉方向→放開</b>」。');
      }else{
        if(st.dragged)say(msg,'✅ 曲線完成！把手往哪拉，曲線就往哪彎。繼續下一點，或點回起點封閉。','good');
        else say(msg,'這一點沒有拉，所以是<b>尖角直線</b>。要曲線就「按住→拉→放」喔！');
      }
      st=null;redraw();
    };
    tool.onMouseMove=function(e){mouse=e.point;if(cur)redraw()};
    S.canvas.addEventListener('contextmenu',function(e){e.preventDefault()});
    S.canvas.addEventListener('dblclick',function(){
      sc.activate();if(!cur)return;
      var segs=cur.segments;while(segs.length>=2&&segs[segs.length-1].point.getDistance(segs[segs.length-2].point)<2)cur.lastSegment.remove();
      finish();
    });
    root.addEventListener('keydown',function(e){
      if(e.target.closest('input,select'))return;sc.activate();
      if(e.key==='Delete'||e.key==='Backspace'){
        e.preventDefault();
        if(cur){cur.lastSegment.remove();if(!cur.segments.length){cur.remove();cur=null;say(msg,'全部退回了，重新點第一個點吧！')}else say(msg,'↩ 退回到上一個點的位置。');redraw()}
        else if(done.length){done.pop().remove();say(msg,'刪除了最後一條路徑。');redraw()}
      }else if(e.key==='Enter'){e.preventDefault();finish()}
      else if(e.key==='Escape'){if(cur){cur.remove();cur=null;st=null;redraw();say(msg,'取消這一條。')}}
    });
    function drawGhost(name){
      sc.activate();if(ghostGroup){ghostGroup.remove();ghostGroup=null}
      var T=window.TRACE_SHAPES&&window.TRACE_SHAPES[name];if(!T)return;
      Lg.activate();var g=new P.Group();var s=1.7,ox=W/2-100*s,oy=H/2-100*s+10;
      function tp(x,y){return new P.Point(ox+x*s,oy+y*s)}
      var gp=new P.Path(T.d);gp.scale(s,new P.Point(0,0));gp.translate(new P.Point(ox,oy));gp.fillColor=new P.Color(1,0.42,0.6,0.22);gp.strokeColor=new P.Color(0.6,0.65,0.72,0.7);gp.strokeWidth=1.5;g.addChild(gp);
      T.n.forEach(function(nd,i){
        var p=tp(nd[0],nd[1]);
        if(nd[2]||nd[3]){var v=new P.Point(nd[2],nd[3]).normalize(34);var a=new P.Path.Line(p.add(v.multiply(0.25)),p.add(v));a.strokeColor='#22a06b';a.strokeWidth=2.2;g.addChild(a);var hd=new P.Path([p.add(v).add(v.normalize(-9).rotate(28)),p.add(v),p.add(v).add(v.normalize(-9).rotate(-28))]);hd.strokeColor='#22a06b';hd.strokeWidth=2.2;g.addChild(hd)}
        var c=new P.Path.Circle(p,6);c.fillColor=i===0?'#ff2d2d':'#94a3b8';g.addChild(c);
        var tx=new P.PointText({point:p.add(new P.Point(9,-8)),content:String(i+1),fillColor:'#1f2a44',fontSize:14,fontWeight:'bold'});g.addChild(tx);
      });
      ghostGroup=g;
    }
    $$('[data-op]',root).forEach(function(b){b.addEventListener('click',function(){
      sc.activate();var o=b.getAttribute('data-op');
      if(o==='clear'){done.forEach(function(p){p.remove()});done=[];if(cur){cur.remove();cur=null}st=null;say(msg,'畫布清空了。按一下開始第一個點！');redraw()}
      if(o==='fill'){showFill=!showFill;b.classList.toggle('on',showFill);done.forEach(styleDone);redraw()}
      if(o==='finish')finish();
      if(o==='back'){root.dispatchEvent(new KeyboardEvent('keydown',{key:'Delete'}))}
      root.focus({preventScroll:true});
    })});
    var selG=root.querySelector('select.ghost');
    if(selG){selG.addEventListener('change',function(){drawGhost(selG.value)});drawGhost(selG.value)}
    say(msg,'【口訣】點→按→拉→放。第一個點：<b>點左鍵一下就放開</b>。');
    redraw();
  }

  /* =====================================================================
     形狀幾何實驗室
     ===================================================================== */
  var COLORS=['#ffd166','#ff6b9a','#14b8a6','#3b82f6','#a78bfa','#ff8a3d'];
  var BOOL_PRESETS={
    two:{msg:'兩個圓。拖動圓形改變重疊，再按下方的運算按鈕。',make:function(){return[circ(320,210,105,0),circ(440,210,105,1)]}},
    sq:{msg:'正方形＋圓形：看看「減去」時，上下層順序不同會有什麼差別！',make:function(){return[rect(250,120,190,190,2),circ(440,215,95,1)]}},
    donut:{msg:'大圓在下、小圓在上。按「減去」就變甜甜圈！',make:function(){return[circ(380,210,140,5),circ(380,210,55,1)]}},
    ice:{msg:'三個冰淇淋球：按「相加」合成一朵，或試試「形狀建構器」。',make:function(){return[circ(310,200,80,1),circ(450,200,80,4),circ(380,140,80,0)]}},
    rice:{msg:'飯糰（下）＋海苔長方形（上）：按「交集」只留下重疊部分。',make:function(){var t=new P.Path.RegularPolygon(new P.Point(380,230),3,150);setStyle(t,0);t.data.name='飯糰';var r=rect(270,270,220,110,3);return[t,r]}},
    pizza:{msg:'披薩（下）＋一條切線（上）：按「分割」切成兩塊，或按「剪切」只切斷外框線。',make:function(){var c=circ(380,210,150,0);var l=new P.Path([new P.Point(200,120),new P.Point(560,300)]);l.strokeColor='#1f2a44';l.strokeWidth=4;l.data={name:'切線',open:true};return[c,l]}}
  };
  function setStyle(p,ci){p.fillColor=new P.Color(COLORS[ci%COLORS.length]);p.fillColor.alpha=0.85;p.strokeColor='#1f2a44';p.strokeWidth=2.5;p.data=p.data||{};p.data.ci=ci}
  function circ(x,y,r,ci){var c=new P.Path.Circle(new P.Point(x,y),r);setStyle(c,ci);c.data.name='圓形';return c}
  function rect(x,y,w,h,ci){var c=new P.Path.Rectangle(new P.Rectangle(x,y,w,h));setStyle(c,ci);c.data.name='矩形';return c}

  function simBool(root){
    var S=makeScope(root),sc=S.sc;sc.activate();
    var msg=root.querySelector('.msg');
    var Lm=new P.Layer(),Lu=new P.Layer();
    var shapes=[],hist=[],curPreset=null,drag=null,picked=null,builder=null;
    function area(it){try{return Math.abs(it.area)}catch(e){return 0}}
    function snap(){return shapes.map(function(s){return{j:s.exportJSON(),d:JSON.parse(JSON.stringify(s.data||{}))}})}
    function push(){hist.push(snap());if(hist.length>40)hist.shift()}
    function restore(st){sc.activate();Lm.activate();shapes.forEach(function(s){s.remove()});shapes=st.map(function(o){var it=Lm.importJSON(o.j);it.data=o.d;return it});picked=null;redraw()}
    function load(name){
      sc.activate();exitBuilder(true);curPreset=name;Lm.activate();shapes.forEach(function(s){s.remove()});
      shapes=BOOL_PRESETS[name].make();shapes.forEach(function(s){Lm.addChild(s)});hist=[];picked=null;redraw();say(msg,BOOL_PRESETS[name].msg);
      $$('[data-preset]',root).forEach(function(b){b.classList.toggle('on',b.getAttribute('data-preset')===name)});
    }
    function order(){shapes.forEach(function(s,i){Lm.addChild(s)})}
    function redraw(){
      sc.activate();Lu.removeChildren();Lu.activate();var z=sc.view.zoom;
      if(picked&&shapes.indexOf(picked)>=0){var r=new P.Path.Rectangle(picked.bounds.expand(8/z));r.strokeColor='#3b82f6';r.dashArray=[6/z,4/z];r.strokeWidth=1.5/z}
      var li=root.querySelector('.layers');
      if(li){li.innerHTML='<b>圖層順序（上→下）：</b> '+shapes.slice().reverse().map(function(s,i){var c=s.data&&s.data.open?'#1f2a44':(s.fillColor?s.fillColor.toCSS(true):'#ccc');return '<span class="chip" style="border:2px solid '+c+'">'+(i===0?'⬆ 上層 ':'')+(s.data.name||'形狀')+'</span>'}).join(' ')}
      flush(sc);
    }
    root._redraw=redraw;
    function two(nm){if(shapes.length!==2){say(msg,'「'+nm+'」這個練習一次只用<b>兩個</b>物件。請換一個關卡，或先「相加」其中兩個。','bad');return false}return true}
    function replace(res,keepColor,txt){
      shapes.forEach(function(s){s.remove()});
      var out=[];res.forEach(function(r,i){Lm.addChild(r);if(!r.data)r.data={};if(r.data.ci===undefined)setStyle(r,keepColor+i);r.data.name=r.data.name||'結果';out.push(r)});
      shapes=out;picked=null;redraw();say(msg,txt,'good');
    }
    function closedOnly(nm){if(shapes.some(function(s){return s.data&&s.data.open})){say(msg,'「'+nm+'」要用兩個<b>封閉圖形</b>。切線請用「分割」或「剪切」。','bad');return false}return true}
    var ops={
      union:function(){if(shapes.length<2){say(msg,'至少要兩個物件。','bad');return}if(!closedOnly('相加'))return;push();var r=shapes[0];var ci=shapes[0].data.ci;for(var i=1;i<shapes.length;i++)r=r.unite(shapes[i],{insert:false});setStyle(r,ci);r.data.name='相加結果';replace([r],ci,'✅ <b>相加</b>（Ctrl + +）：全部融合成一個形狀，重疊的線都不見了！')},
      diff:function(){if(!two('減去')||!closedOnly('減去'))return;push();var b=shapes[0],t=shapes[1];var r=b.subtract(t,{insert:false});setStyle(r,b.data.ci);r.data.name='減去結果';replace([r],b.data.ci,'✅ <b>減去</b>（Ctrl + −）：<b>上層</b>把<b>下層</b>咬掉了！（下減上，上層當剪刀）')},
      inter:function(){if(!two('交集')||!closedOnly('交集'))return;push();var b=shapes[0],t=shapes[1];var r=b.intersect(t,{insert:false});if(area(r)<1){hist.pop();say(msg,'兩個形狀沒有重疊，交集是空的！先把它們疊在一起。','bad');return}setStyle(r,b.data.ci);r.data.name='交集結果';replace([r],b.data.ci,'✅ <b>交集</b>（Ctrl + *）：只留下兩個形狀<b>重疊</b>的部分。')},
      excl:function(){if(!two('排除')||!closedOnly('排除'))return;push();var b=shapes[0],t=shapes[1];var r=b.exclude(t,{insert:false});setStyle(r,b.data.ci);r.data.name='排除結果';replace([r],b.data.ci,'✅ <b>排除</b>（Ctrl + ^）：重疊的地方變成洞，其他地方保留。')},
      div:function(){
        if(!two('分割'))return;push();var b=shapes[0],t=shapes[1],res;
        if(t.data&&t.data.open){var th=outline(t,1.2);res=b.subtract(th,{insert:false})}else res=b.divide(t,{insert:false});
        var parts=(res.children&&res.children.length)?res.children.slice():[res];
        var out=parts.filter(function(p){return area(p)>4}).map(function(p,i){var q=p.clone({insert:false});setStyle(q,b.data.ci+i);q.data.name='第'+(i+1)+'塊';return q});
        if(out.length<2){hist.pop();say(msg,'沒有切開！上層的線或形狀要穿過下層。','bad');return}
        var c=b.bounds.center;out.forEach(function(q){var v=q.bounds.center.subtract(c);if(v.length>1)q.translate(v.normalize(10))});
        replace(out,b.data.ci,'✅ <b>分割</b>（Ctrl + /）：下層被切成 '+out.length+' 塊（上層的切線不見了）。拖拖看，每一塊都能分開移動！');
      },
      cut:function(){
        if(!two('剪切'))return;var b=shapes[0],t=shapes[1];
        var xs=b.getIntersections(t);if(xs.length<2){say(msg,'上層要和下層的<b>外框線</b>交叉兩次以上才剪得開。','bad');return}
        push();var L=b.length;var offs=xs.map(function(x){return b.getOffsetOf(x.point)}).sort(function(a,c){return a-c});
        var q=b.clone({insert:false});q.splitAt(offs[0]);var rest=offs.slice(1).map(function(o){return(o-offs[0]+L)%L}).sort(function(a,c){return c-a});
        var pieces=[];rest.forEach(function(o){var np=q.splitAt(o);if(np)pieces.push(np)});pieces.push(q);
        var cols=['#e5484d','#3b82f6','#22a06b','#ff8a3d','#a78bfa'];
        var c=b.bounds.center;
        var out=pieces.map(function(p,i){p.fillColor=null;p.strokeColor=cols[i%cols.length];p.strokeWidth=7;p.strokeCap='round';p.data={name:'線段'+(i+1),open:true,ci:i};var v=p.bounds.center.subtract(c);if(v.length>1)p.translate(v.normalize(12));return p});
        replace(out,0,'✅ <b>剪切</b>（Ctrl + Alt + /）：只有<b>外框線</b>被剪成 '+out.length+' 段（裡面不再填色），上層的切線消失了。');
      }
    };
    /* 形狀建構器 */
    function fragments(list){
      var fr=[];
      list.forEach(function(s){
        if(s.data&&s.data.open)return;
        var nf=[],rest=s.clone({insert:false});
        fr.forEach(function(f){var a=f.intersect(s,{insert:false}),d=f.subtract(s,{insert:false});if(area(a)>2)nf.push(a);if(area(d)>2)nf.push(d);rest=rest.subtract(f,{insert:false})});
        if(area(rest)>2)nf.push(rest);fr=nf;
      });
      return fr;
    }
    function enterBuilder(){
      if(builder)return;if(shapes.length<2){say(msg,'形狀建構器要先有兩個以上互相重疊的物件。','bad');return}
      push();var fr=fragments(shapes);
      shapes.forEach(function(s){s.opacity=0.12});Lm.activate();
      builder={fr:fr.map(function(f){Lm.addChild(f);f.fillColor='#cbd5e1';f.strokeColor='#475569';f.strokeWidth=1.5;f.data={st:0};return f})};
      $$('.bld',root).forEach(function(b){b.style.display=''});
      say(msg,'🧩 <b>形狀建構器（X）</b>：點一塊或拖過好幾塊＝<b style="color:#3b82f6">加入（藍色）</b>；按住 <kbd>Shift</kbd> 點＝<b style="color:#e11d74">刪除（粉紅色）</b>。完成按 ✔。');
    }
    function exitBuilder(cancel){
      if(!builder)return;builder.fr.forEach(function(f){f.remove()});shapes.forEach(function(s){s.opacity=1});builder=null;$$('.bld',root).forEach(function(b){b.style.display='none'});
      if(cancel&&hist.length)hist.pop();redraw();
    }
    function applyBuilder(){
      if(!builder)return;var blue=builder.fr.filter(function(f){return f.data.st===1});
      var delUn=root.querySelector('.delun');delUn=delUn&&delUn.checked;
      if(!blue.length){say(msg,'還沒有選任何藍色區塊喔！','bad');return}
      var r=blue[0].clone({insert:false});for(var i=1;i<blue.length;i++)r=r.unite(blue[i],{insert:false});
      setStyle(r,3);r.data.name='建構結果';
      var keep=delUn?[]:shapes.map(function(s){s.opacity=1;return s});
      builder.fr.forEach(function(f){f.remove()});builder=null;$$('.bld',root).forEach(function(b){b.style.display='none'});
      shapes.forEach(function(s){if(keep.indexOf(s)<0)s.remove()});
      Lm.activate();Lm.addChild(r);shapes=keep.concat([r]);order();picked=r;redraw();
      say(msg,'✅ 形狀建構完成！'+(delUn?'沒選的物件都刪除了。':'原本的物件還在（「刪除未選取物件」沒有勾）。用拖曳把新形狀拉開看看。'),'good');
    }
    var paintMode=0;
    var tool=new P.Tool();tool.activate();
    tool.onMouseDown=function(e){
      sc.activate();
      if(builder){var h=null;for(var i=builder.fr.length-1;i>=0;i--){if(builder.fr[i].contains(e.point)){h=builder.fr[i];break}}paintMode=e.modifiers.shift?2:1;if(h)paint(h);return}
      var hit=null;for(var j=shapes.length-1;j>=0;j--){var s=shapes[j];if((s.fillColor&&s.contains(e.point))||s.hitTest(e.point,{stroke:true,tolerance:8/sc.view.zoom})){hit=s;break}}
      picked=hit;if(hit){push();drag={s:hit,last:e.point,moved:false}}redraw();
    };
    function paint(f){f.data.st=paintMode;f.fillColor=paintMode===1?new P.Color(0.23,0.51,0.96,0.75):new P.Color(0.93,0.29,0.6,0.7)}
    tool.onMouseDrag=function(e){
      sc.activate();
      if(builder){builder.fr.forEach(function(f){if(f.contains(e.point)&&f.data.st!==paintMode)paint(f)});return}
      if(!drag)return;drag.moved=true;drag.s.translate(e.point.subtract(drag.last));drag.last=e.point;redraw();
    };
    tool.onMouseUp=function(){if(drag&&!drag.moved)hist.pop();drag=null};
    $$('[data-op]',root).forEach(function(b){b.addEventListener('click',function(){
      sc.activate();var o=b.getAttribute('data-op');
      if(o==='undo'){if(builder){exitBuilder(true);return}if(hist.length)restore(hist.pop());say(msg,'↩ 已復原');return}
      if(o==='reset'){load(curPreset);return}
      if(o==='up'||o==='down'){if(!picked){say(msg,'先點選一個形狀，再調整上下層。','bad');return}var i=shapes.indexOf(picked),j=o==='up'?i+1:i-1;if(j<0||j>=shapes.length){say(msg,o==='up'?'已經在最上層了。':'已經在最下層了。');return}push();shapes.splice(i,1);shapes.splice(j,0,picked);order();redraw();say(msg,o==='up'?'⬆ 上移一層（Page Up）':'⬇ 下移一層（Page Down）');return}
      if(o==='builder'){enterBuilder();return}
      if(o==='bok'){applyBuilder();return}
      if(o==='bno'){exitBuilder(true);say(msg,'✕ 取消形狀建構器，回到原本的樣子。');return}
      if(builder){say(msg,'請先按 ✔ 套用或 ✕ 取消形狀建構器。','bad');return}
      ops[o]();
    })});
    $$('[data-preset]',root).forEach(function(b){b.addEventListener('click',function(){load(b.getAttribute('data-preset'))})});
    $$('.bld',root).forEach(function(b){b.style.display='none'});
    load(root.getAttribute('data-start')||'two');
  }

  document.addEventListener('DOMContentLoaded',function(){
    $$('[data-sim=nodes]').forEach(simNodes);
    $$('[data-sim=pen]').forEach(simPen);
    $$('[data-sim=bool]').forEach(simBool);
  });
})();
