/* Desktop annotations on the composed figure. Protein-box editing remains in wbview/wbui. */
(function(G){
 'use strict';const A=G.BApp,N=G.WBNotes,FT=G.FigureText,NT=G.NameText,L=G.L,$=id=>document.getElementById(id),prev=$('preview');
 const ICONS={
  btnNoteBox:'<svg class="ti-svg" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="2.5" width="8.5" height="8.5" rx="1.5" stroke-dasharray="2.2 1.8"/><path d="M10.5 10.5 13.8 13.8"/></svg>',
  btnNoteText:'<svg class="ti-svg" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M3.5 3.5h9M8 3.5v9M5.8 12.5h4.4"/></svg>',
  btnSideText:'<svg class="ti-svg" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M3.5 2.5v11M6.5 5.5h6M6.5 8.5h4.5M6.5 11.5h5.5"/></svg>'
 };
 const button=(id,zh,en)=>{const b=document.createElement('button');b.id=id;b.type='button';b.className='tool';b.innerHTML=`${ICONS[id]||''}<span class="tool-lbl">${L(zh,en)}</span>`;$('btnAddBracket').parentElement.append(b);return b;};
 const boxButton=button('btnNoteBox','放大 / 区域框','Region / inset'),textButton=button('btnNoteText','自由文本框','Free text box'),labelButton=button('btnSideText','侧边文字','Side text');
 const hint=document.createElement('p');hint.id='noteHint';hint.className='hint hidden';boxButton.parentElement.after(hint);
 const pop=document.createElement('div');pop.id='notePopover';pop.className='popover note-popover hidden';pop.setAttribute('role','dialog');pop.setAttribute('aria-labelledby','notePopoverTitle');pop.tabIndex=-1;document.body.append(pop);
 let tool=null,drag=null,selected=null,ignoreClick=false,popPos=null,popDrag=null,opener=null;
 const popFocusables=()=>Array.from(pop.querySelectorAll('button,input:not([type=hidden]),select,textarea,a[href],[tabindex]')).filter(el=>!el.disabled&&el.tabIndex>=0&&el.offsetParent!==null);
 const note=id=>(A.S?.notes||[]).find(n=>n.id===id),fig=()=>G.UI.lastFig(),cl=(v,a,b)=>Math.max(a,Math.min(b,v));
 const point=e=>{const svg=prev.querySelector('svg');return svg?new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()):null;};
 const hasInsetOffset=a=>!!(a&&((Number.isFinite(+a.insetDx)&&Math.abs(+a.insetDx)>0.01)||(Number.isFinite(+a.insetDy)&&Math.abs(+a.insetDy)>0.01)));
 const fmtInsetOff=v=>{const n=Math.round((+v||0)*10)/10;return(n>0?'+':'')+n;};
 function endPopDrag(){if(!popDrag)return;const d=popDrag;popDrag=null;pop.classList.remove('is-dragging');try{if(pop.hasPointerCapture&&pop.hasPointerCapture(d.id))pop.releasePointerCapture(d.id);}catch(_){}}
 function hintText(){return tool==='text'?L('在右侧成图上点击要放文字的位置，再输入内容。Esc 取消。','Click where the free text box should go on the figure, then type. Esc cancels.'):L('在右侧成图的一条蛋白区域内拖出注释框；它不会修改蛋白裁切。Esc 取消。','Drag an annotation inside one protein region on the figure. It does not change the protein crop. Esc cancels.');}
 function mode(v){tool=v;boxButton.classList.toggle('on',v==='box');textButton.classList.toggle('on',v==='text');hint.textContent=hintText();hint.classList.toggle('hidden',!v);prev.classList.toggle('note-draw',!!v);}
 function close(restore=true){endPopDrag();if(pop.classList.contains('hidden'))return;const ae=document.activeElement,aeInPop=!!(ae&&pop.contains(ae));pop.classList.add('hidden');const op=opener;opener=null;if(restore&&op&&op.isConnected&&typeof op.focus==='function'&&(aeInPop||!ae||ae===document.body||ae===pop))op.focus({preventScroll:true});}
 function movePop(x,y,remember=false){
  const pw=pop.offsetWidth||280,ph=pop.offsetHeight||200;
  const nx=cl(x,8,Math.max(8,innerWidth-pw-8)),ny=cl(y,8,Math.max(8,innerHeight-ph-8));
  pop.style.left=nx+'px';pop.style.top=ny+'px';
  if(remember)popPos={x:nx,y:ny};
 }
 function place(x,y,useSaved=true){
  const h=pop.querySelector(':scope > h4');
  if(h&&!h.classList.contains('pop-grip-head')){
   h.classList.add('pop-grip-head');h.setAttribute('tabindex','0');
   h.title=L('按住标题拖动可移开浮窗；方向键微调位置','Drag header to move panel; arrow keys nudge');
   const xb=document.createElement('button');xb.type='button';xb.className='pop-head-close';xb.setAttribute('aria-label',L('关闭','Close'));xb.textContent='×';
   xb.onclick=ev=>{ev.stopPropagation();A.commit();close(true);};h.appendChild(xb);
  }
  pop.classList.remove('hidden');
  if(useSaved&&popPos)movePop(popPos.x,popPos.y,true);
  else movePop(x,y,false);
 }
 pop.addEventListener('pointerdown',e=>{
  if(e.button!==0||popDrag||e.target.closest('button.pop-head-close'))return;
  const h=e.target.closest('.pop-grip-head');if(!h||!pop.contains(h))return;
  e.preventDefault();e.stopPropagation();h.focus({preventScroll:true});
  const r=pop.getBoundingClientRect();popDrag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top};
  pop.classList.add('is-dragging');try{pop.setPointerCapture&&pop.setPointerCapture(e.pointerId);}catch(_){}
 });
 pop.addEventListener('lostpointercapture',endPopDrag);
 pop.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.key==='Tab'){const list=popFocusables();if(!list.length)return;const first=list[0],last=list[list.length-1],i=list.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();last.focus();}else if(!e.shiftKey&&(i===-1||i===list.length-1)){e.preventDefault();first.focus();}return;}
  if(!e.target.classList?.contains('pop-grip-head'))return;
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d)return;
  e.preventDefault();const r=pop.getBoundingClientRect(),step=e.shiftKey?20:5;
  movePop(r.left+d[0]*step,r.top+d[1]*step,true);
 });
 window.addEventListener('pointermove',e=>{
  if(!popDrag||popDrag.id!==e.pointerId)return;
  if(e.cancelable)e.preventDefault();
  movePop(popDrag.left+e.clientX-popDrag.x,popDrag.top+e.clientY-popDrag.y,true);
 },{passive:false});
 ['pointerup','pointercancel'].forEach(t=>window.addEventListener(t,e=>{if(popDrag?.id===e.pointerId)endPopDrag();}));
 function syncInsetPanel(a){
  if(!a||a.kind!=='box')return;
  const panel=pop.querySelector('#noteInsetPanel'),seg=pop.querySelector('#noteInsetPos'),status=pop.querySelector('#noteInsetStatus'),resetBtn=pop.querySelector('#noteInsetReset');
  if(panel)panel.classList.toggle('hidden',(+a.zoom||0)<2);
  const pos=N.insetPos(a.insetPos);
  if(seg)seg.querySelectorAll('[data-inset-pos]').forEach(b=>{const on=b.dataset.insetPos===pos;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));});
  const moved=hasInsetOffset(a);
  if(status){
   status.textContent=moved?L(`已手动微调（${fmtInsetOff(a.insetDx)}, ${fmtInsetOff(a.insetDy)} pt）`,`Adjusted (${fmtInsetOff(a.insetDx)}, ${fmtInsetOff(a.insetDy)} pt)`):L('可在成图上直接拖动放大图微调位置','Drag the enlarged inset on the figure to fine-tune');
   status.classList.toggle('is-moved',moved);
  }
  if(resetBtn)resetBtn.disabled=!moved;
 }
 function formats(input,obj,key){
  const bar=document.createElement('div');bar.className='note-format-buttons';bar.innerHTML=[['italic','斜体','Italic'],['normal','正体','Upright'],['sup','上标','Sup'],['sub','下标','Sub'],['red','标红','Red'],['clear','清除格式','Clear']].map(([k,zh,en])=>`<button type="button" data-note-format="${k}">${L(zh,en)}</button>`).join('');input.after(bar);
  let composing=false;input.addEventListener('compositionstart',()=>composing=true);input.addEventListener('compositionend',()=>composing=false);
  bar.onmousedown=e=>e.preventDefault();bar.onclick=e=>{const b=e.target.closest('[data-note-format]');if(!b||composing)return;const start=input.selectionStart,end=input.selectionEnd,n={name:obj[key]||'',nameRuns:obj[key+'Runs']};NT.write(n,NT.format(NT.runs(n),start,end,b.dataset.noteFormat));obj[key]=n.name;if(n.nameRuns)obj[key+'Runs']=n.nameRuns;else delete obj[key+'Runs'];input.value=n.name;A.commit();input.focus();input.setSelectionRange(start,end);};
 }
 function columnPoint(p){
  const f=fig(),cols=f?.columnBoxes||[],allRbs=f?.rowBoxes||[];
  const directRb=allRbs.find(r=>p.x>=r.x0&&p.x<=r.x1&&p.y>=r.y&&p.y<=r.y+r.h);
  let col=directRb?cols.find(c=>c.id===directRb.columnId):cols.find(c=>p.x>=c.x0&&p.x<=c.x1);
  if(!col&&cols.length){
   let best=Infinity;
   for(const c of cols){const d=p.x<c.x0?c.x0-p.x:p.x>c.x1?p.x-c.x1:0;if(d<best){best=d;col=c;}}
  }
  if(!col)col=cols.find(c=>c.id===A.activeColumn)||cols[0];
  const cid=directRb?.columnId||col?.id||A.activeColumn||'main';
  const rbs=allRbs.filter(r=>r.columnId===cid);
  const rb=directRb||rbs.find(r=>p.y>=r.y&&p.y<=r.y+r.h);
  const refRb=rb||rbs[0];
  const bandX0=refRb?refRb.x0:(col?col.x0:0);
  const bandW=Math.max(1,refRb?(refRb.x1-refRb.x0):(col?col.x1-col.x0:(f?.figW||100)));
  const fx=cl((p.x-bandX0)/bandW,0,1);
  if(rb)return{row:rb.id,column:cid,fx,fy:cl((p.y-rb.y)/Math.max(1,rb.h),0,1)};
  const minY=rbs.length?Math.min(...rbs.map(r=>r.y)):0,maxY=rbs.length?Math.max(...rbs.map(r=>r.y+r.h)):Math.max(1,f?.h||40);
  return{row:null,column:cid,fx,fy:cl((p.y-minY)/Math.max(1,maxY-minY),0,1)};
 }
 function open(id,x,y){if(document.body.classList.contains('quant-mode'))return;const a=note(id);if(!a)return;if(pop.classList.contains('hidden')){const ae=document.activeElement;opener=(ae&&ae!==document.body&&!pop.contains(ae))?ae:(a.kind==='label'?labelButton:a.kind==='text'?textButton:boxButton);}selected=id;const isBox=a.kind==='box',isText=a.kind==='text';
  let body='';
  if(isBox){
   const curPos=N.insetPos(a.insetPos);
   const posBtns=[['right',L('右侧','Right')],['bottom',L('列底','Column bottom')],['left',L('左侧','Left')]].map(([v,t])=>`<button type="button" data-inset-pos="${v}" class="${curPos===v?'on':''}" aria-pressed="${curPos===v}">${t}</button>`).join('');
   body=`<div class="field"><label>${L('文字','Text')}</label><input id="noteText" type="text" value="${FT.esc(a.text||'')}" placeholder="${L('如 a、Doublet','e.g. a, Doublet')}"></div>
    <div class="field inline"><label><input id="noteDash" type="checkbox" ${a.dash!==false?'checked':''}>${L('虚线','Dashed')}</label><label>${L('放大','Enlarge')} <select id="noteZoom">${[0,2,3,4].map(n=>`<option value="${n}">${n?'×'+n:L('不放大','None')}</option>`).join('')}</select></label></div>
    <div id="noteInsetPanel" class="box-inset-card${(+a.zoom||0)>=2?'':' hidden'}">
      <div class="box-inset-head"><span class="box-inset-title">${L('放大图停靠位置','Inset position')}</span></div>
      <div class="seg full" id="noteInsetPos" role="group" aria-label="${L('放大图停靠位置','Inset position')}">${posBtns}</div>
      <div class="box-inset-foot">
        <span class="box-inset-status" id="noteInsetStatus"></span>
        <button type="button" class="btn sm ghost box-reset-btn" id="noteInsetReset">${L('复位默认位置','Reset position')}</button>
      </div>
    </div>
    <p class="hint">${L('拖框移动选区，拖右下角缩放；开启放大后可切换停靠方位或在成图上直接拖动放大图。','Drag to move selection; drag lower-right handle to resize. Drag the enlarged inset on the figure to reposition.')}</p>`;
  }else if(isText){
   const ang=Number.isFinite(+a.angle)?Math.round(+a.angle):0,aa=Number.isFinite(+a.arrowAngle)?Math.round(+a.arrowAngle):-90,al=Math.round((+a.arrowLen||0.18)*100);
   body=`<div class="field"><label>${L('文字','Text')}</label><textarea id="noteText" rows="2" placeholder="${L('写在膜图上的文字，可换行；如 5% input、IgG HC','Text on the blot; line breaks allowed, e.g. 5% input, IgG HC')}">${FT.esc(a.text||'')}</textarea></div>
    <div class="field inline">
      <label class="inline-label">${L('旋转','Rotate')} <input id="noteAngle" class="num" type="number" min="-180" max="180" step="5" value="${ang}">°</label>
      <label class="inline-label">${L('对齐','Align')} <select id="noteAlign" style="width:auto"><option value="center"${(a.align||'center')==='center'?' selected':''}>${L('居中','Centre')}</option><option value="left"${a.align==='left'?' selected':''}>${L('左','Left')}</option><option value="right"${a.align==='right'?' selected':''}>${L('右','Right')}</option></select></label>
      <label class="inline-label">${L('背景','Background')} <select id="noteBg" style="width:auto"><option value="none"${(a.bg||'none')==='none'?' selected':''}>${L('透明','Transparent')}</option><option value="white"${a.bg==='white'?' selected':''}>${L('白底','White')}</option></select></label>
      <label class="switch"><input id="noteBorder" type="checkbox" ${a.border?'checked':''}><span>${L('边框','Border')}</span></label>
    </div>
    <div class="field inline">
      <label class="switch"><input id="noteArrow" type="checkbox" ${a.arrow?'checked':''}><span>${L('加指向箭头','Add arrow')}</span></label>
      <span id="noteArrowFields" class="${a.arrow?'':'hidden'}">
        <label class="inline-label">${L('箭头角度','Arrow angle')} <input id="noteArrowAngle" class="num" type="number" min="-180" max="180" step="5" value="${aa}">°</label>
        <label class="inline-label">${L('长度','Length')} <input id="noteArrowLen" type="range" min="4" max="70" step="1" value="${al}"><output id="noteArrowLenOut">${al}%</output></label>
      </span>
    </div>
    <p class="hint">${L('文本框可在成图上自由拖动；箭头角度 0° 向右、90° 向下。文字留空时只显示箭头。','Drag the text box freely on the figure; 0° points right, 90° down. Empty text shows only the arrow.')}</p>`;
  }else{
   const av=a.at!=null&&a.at!==''&&Number.isFinite(+a.at)?Math.max(0,Math.min(1,+a.at)):0.5,at=Math.round(av*100);
   const ang=a.angle!=null&&a.angle!==''&&Number.isFinite(+a.angle)?Math.round(+a.angle):(a.pos!=='below'&&a.vertical?-90:0);
   body=`<div class="field"><label>${L('文字','Text')}</label><input id="noteText" type="text" value="${FT.esc(a.text||'')}" placeholder="${L('如 IB: anti-HA、IP: Flag','e.g. IB: anti-HA, IP: Flag')}"></div>
    <div class="field inline"><label>${L('位置','Position')} <select id="notePos"><option value="left">${L('左侧','Left')}</option><option value="right">${L('右侧','Right')}</option><option value="below">${L('成图下方','Below figure')}</option></select></label><label class="inline-label">${L('旋转','Rotate')} <input id="noteAngle" class="num" type="number" min="-180" max="180" step="5" value="${ang}">°</label></div>
    <div class="field inline"><label class="inline-label">${a.pos==='below'?L('左右位置','Across figure'):L('沿边位置','Along edge')}</label><input id="noteAt" type="range" min="0" max="100" step="1" value="${at}"><output id="noteAtOut">${at}%</output></div>
    <p class="hint">${L('拖滑杆或直接在成图上拖动可调整沿边位置；角度可自由旋转。','Drag the slider or text on the figure to move along the edge; any angle is supported.')}</p>`;
  }
  pop.innerHTML=`<h4 id="notePopoverTitle">${L(isBox?'区域注释框':isText?'自由文本框':'侧边文字',isBox?'Region annotation':isText?'Free text box':'Side text')}</h4>${body}<div class="field inline"><label>${L('字号','Size')} <input id="notePt" class="num" type="number" min="4" max="14" step=".5" value="${a.pt||''}" placeholder="${A.S.style.fontPt}"> pt</label>${FT.weightField('noteWeight',a.weight)}<label>${L('颜色','Colour')} <select id="noteColor"><option value="">${L('默认','Default')}</option><option value="red">${L('红色','Red')}</option></select></label></div><div class="actions"><button class="btn sm danger" id="noteDelete">${L('删除','Delete')}</button><button class="btn sm primary" id="noteDone">${L('完成','Done')}</button></div>`;
  const q=id=>pop.querySelector('#'+id);q('noteColor').value=a.color||'';q('noteColor').onchange=e=>{a.color=e.target.value;A.commit();};q('noteWeight').onchange=e=>{const w=+e.target.value;if(w===400)delete a.weight;else a.weight=w;A.commit();};q('notePt').oninput=e=>{if(e.target.value)a.pt=cl(+e.target.value||7,4,14);else delete a.pt;A.refresh();};q('notePt').onchange=()=>A.commit();q('noteText').oninput=e=>{FT.edit(a,'text',e.target.value);A.refresh();};q('noteText').onchange=()=>A.commit();formats(q('noteText'),a,'text');
  if(isBox){
   q('noteZoom').value=a.zoom||0;
   syncInsetPanel(a);
   q('noteZoom').onchange=e=>{a.zoom=+e.target.value;syncInsetPanel(a);place(pop.offsetLeft||x,pop.offsetTop||y,!!popPos);A.commit();};
   q('noteDash').onchange=e=>{a.dash=e.target.checked;A.commit();};
   if(q('noteInsetPos'))q('noteInsetPos').onclick=e=>{const btn=e.target.closest('[data-inset-pos]');if(!btn)return;a.insetPos=N.insetPos(btn.dataset.insetPos);delete a.insetDx;delete a.insetDy;syncInsetPanel(a);A.commit();};
   if(q('noteInsetReset'))q('noteInsetReset').onclick=()=>{if(!hasInsetOffset(a))return;delete a.insetDx;delete a.insetDy;syncInsetPanel(a);A.commit();};
  }
  else if(isText){
   q('noteAngle').oninput=e=>{if(e.target.value.trim()!==''&&Number.isFinite(+e.target.value)){a.angle=cl(Math.round(+e.target.value),-180,180);A.refresh();}};q('noteAngle').onchange=()=>A.commit();
   q('noteAlign').onchange=e=>{a.align=e.target.value;A.commit();};
   q('noteBg').onchange=e=>{a.bg=e.target.value;A.commit();};
   q('noteBorder').onchange=e=>{a.border=e.target.checked;A.commit();};
   q('noteArrow').onchange=e=>{a.arrow=e.target.checked;q('noteArrowFields').classList.toggle('hidden',!a.arrow);place(pop.offsetLeft,pop.offsetTop);A.commit();};
   q('noteArrowAngle').oninput=e=>{if(e.target.value.trim()!==''&&Number.isFinite(+e.target.value)){a.arrowAngle=cl(Math.round(+e.target.value),-180,180);A.refresh();}};q('noteArrowAngle').onchange=()=>A.commit();
   q('noteArrowLen').oninput=e=>{a.arrowLen=+e.target.value/100;q('noteArrowLenOut').textContent=e.target.value+'%';A.refresh();};q('noteArrowLen').onchange=()=>A.commit();
   q('noteText').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){A.commit();close(true);}});
  }else{
   q('notePos').value=a.pos;q('notePos').onchange=e=>{a.pos=e.target.value;a.dx=a.dy=0;delete a.at;delete a.angle;a.vertical=a.pos!=='below';A.commit();open(id,x,y);};
   q('noteAngle').oninput=e=>{if(e.target.value.trim()===''){delete a.angle;A.refresh();return;}if(Number.isFinite(+e.target.value)){a.angle=cl(Math.round(+e.target.value),-180,180);a.vertical=Math.abs(a.angle)>45;A.refresh();}};q('noteAngle').onchange=()=>A.commit();
   q('noteAt').oninput=e=>{a.at=+e.target.value/100;a.dx=a.dy=0;q('noteAtOut').textContent=e.target.value+'%';A.refresh();};q('noteAt').onchange=()=>A.commit();
  }
  q('noteDone').onclick=()=>{A.commit();close(true);};q('noteDelete').onclick=()=>remove();place(x,y);q('noteText').focus();q('noteText').select();
 }
 function remove(){if(!selected||!A.S)return;A.S.notes=N.list().filter(a=>a.id!==selected);selected=null;close(true);A.commit();}
 boxButton.onclick=async()=>{if(!A.S)return;await G.UI.flushPending();A.setMode(null);mode(tool==='box'?'':'box');};
 textButton.onclick=async()=>{if(!A.S)return;await G.UI.flushPending();A.setMode(null);mode(tool==='text'?'':'text');};
 labelButton.onclick=async()=>{if(!A.S)return;await G.UI.flushPending();const row=A.row(A.selRow);if(!A.rowsInColumn(A.activeColumn).some(r=>!r.hidden)){G.UI.toast(L('先添加蛋白框','Add a protein box first'));return;}const a=N.addLabel(row&&A.rowColumn(row)===A.activeColumn?row.id:null,A.activeColumn);a.text='IB: ';A.commit();open(a.id,innerWidth-340,180);};
 const rect=(r,p,q)=>{const x=cl(Math.min(p.x,q.x),r.x,r.x+r.w),y=cl(Math.min(p.y,q.y),r.y,r.y+r.h);return{x,y,w:Math.max(.2,cl(Math.max(p.x,q.x),r.x,r.x+r.w)-x),h:Math.max(.2,cl(Math.max(p.y,q.y),r.y,r.y+r.h)-y)};};
 document.addEventListener('mousedown',e=>{
  if(document.body.classList.contains('quant-mode'))return;
  if(e.button!==0||!A.S||pop.contains(e.target))return;
  if(!tool&&A.mode)return;
  if(!prev.contains(e.target)){close(false);selected=null;return;}
  const p=point(e);if(!p)return;const end=e.target.closest('[data-bracket-end]'),insetEl=e.target.closest('[data-note-inset],[data-note-inset-group]'),ng=e.target.closest('[data-note]');
  if(end){const bk=A.S.brackets[+end.dataset.bracket];if(!bk)return;drag={kind:'bracket',bk,end:+end.dataset.bracketEnd,initial:JSON.stringify(bk),state:A.S,column:A.rowColumn(A.row(bk.r0)),p};}
  else if(tool==='box'){const r=(fig().sourceRegions||[]).find(r=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h);if(!r)return;drag={kind:'draw',region:r,p,state:A.S};}
  else if(tool==='text'){const cp=columnPoint(p);const a=N.addText(cp.row,cp.column,cp.fx,cp.fy);mode(null);A.commit();open(a.id,e.clientX,e.clientY);e.preventDefault();e.stopImmediatePropagation();return;}
  else if(insetEl){const a=note(insetEl.dataset.noteInset||insetEl.dataset.noteInsetGroup||insetEl.dataset.note);if(!a)return;selected=a.id;drag={kind:'inset',a,p,dx0:Number.isFinite(+a.insetDx)?+a.insetDx:0,dy0:Number.isFinite(+a.insetDy)?+a.insetDy:0,initial:JSON.stringify(a),state:A.S};}
  else if(ng){const a=note(ng.dataset.note),hit=(fig().noteHits||[]).find(h=>h.id===a?.id&&h.kind!=='inset');if(!a||!hit)return;selected=a.id;drag={kind:a.kind==='label'?'label':a.kind==='text'?'text':e.target.closest('[data-note-handle]')?'resize':'move',a,hit,p,initial:JSON.stringify(a),state:A.S};}
  else{selected=null;close(false);return;}
  const gsvg=prev.querySelector('svg');try{const inv=gsvg&&gsvg.getScreenCTM&&gsvg.getScreenCTM()?.inverse();if(inv&&Number.isFinite(inv.a)&&Math.abs(inv.a)+Math.abs(inv.d)>1e-9)drag.inv=inv;}catch(_){}
  close(false);e.preventDefault();e.stopImmediatePropagation();
 },true);
 const dragPoint=e=>{if(!drag)return null;if(drag.inv)return new DOMPoint(e.clientX,e.clientY).matrixTransform(drag.inv);return point(e);};
 window.addEventListener('mousemove',e=>{if(!drag||drag.state!==A.S)return;const p=dragPoint(e);if(!p)return;const d=drag,dx=p.x-d.p.x,dy=p.y-d.p.y;if(Math.abs(dx)+Math.abs(dy)>.4)d.moved=true;if(!d.moved)return;A.dragging=true;
  if(d.kind==='draw'){d.rect=rect(d.region,d.p,p);let g=prev.querySelector('#noteGhost');if(!g){g=document.createElementNS('http://www.w3.org/2000/svg','rect');g.id='noteGhost';g.setAttribute('fill','#3478ff15');g.setAttribute('stroke','#3478ff');g.setAttribute('stroke-width','.8');g.style.pointerEvents='none';prev.querySelector('svg').append(g);}Object.entries(d.rect).forEach(([k,v])=>g.setAttribute(k==='w'?'width':k==='h'?'height':k,v));}
  else if(d.kind==='bracket'){let best=null;for(const r of fig().rowBoxes.filter(r=>r.columnId===d.column)){const y=cl(p.y,r.y,r.y+r.h),distance=Math.abs(y-p.y);if(!best||distance<best.distance)best={r,frac:(y-r.y)/r.h,distance};}if(best){let v=best.frac;if(!e.altKey)v=v<.2?0:v>.8?1:v;d.bk['r'+d.end]=best.r.id;d.bk['f'+d.end]=v;}A.refresh();}
  else if(d.kind==='inset'){d.a.insetDx=Math.round((d.dx0+dx)*100)/100;d.a.insetDy=Math.round((d.dy0+dy)*100)/100;A.refresh();}
  else if(d.kind==='label'){const old=JSON.parse(d.initial);const moveAlong=(at,delta,span,along)=>{const usable=span-along;return cl((at??0.5)+delta/(usable>0.5?usable:Math.max(1,span)),0,1);};if(d.a.pos==='below'){d.a.at=moveAlong(old.at,dx,d.hit.span??d.hit.spanW??100,d.hit.along??d.hit.w??0);d.a.dx=0;d.a.dy=(old.dy||0)+dy;}else{d.a.at=moveAlong(old.at,dy,d.hit.span??d.hit.spanH??40,d.hit.along??d.hit.h??0);d.a.dx=(old.dx||0)+dx;d.a.dy=0;}A.refresh();}
  else if(d.kind==='text'){const old=JSON.parse(d.initial),bw=Math.max(1,d.hit.boxW||fig().figW||100),bh=Math.max(1,d.hit.boxH||fig().h||40);d.a.fx=cl((old.fx??0.5)+dx/bw,0,1);d.a.fy=cl((old.fy??0.5)+dy/bh,0,1);A.refresh();}
  else{const h=d.hit,r=h.region;let b;if(d.kind==='resize')b=rect(r,{x:h.x,y:h.y},{x:h.x+h.w+dx,y:h.y+h.h+dy});else{const x=cl(h.x+dx,r.x,r.x+r.w-h.w),y=cl(h.y+dy,r.y,r.y+r.h-h.h);b={x,y,w:h.w,h:h.h};}N.setRect(d.a,r,b);A.refresh();}
 },true);
 window.addEventListener('mouseup',e=>{if(!drag)return;const d=drag;drag=null;A.dragging=false;prev.querySelector('#noteGhost')?.remove();if(d.state!==A.S)return;ignoreClick=true;setTimeout(()=>ignoreClick=false,0);
  if(d.kind==='draw'){mode(null);if(d.moved&&d.rect.w>1&&d.rect.h>1){const a=N.addBox(d.region,d.rect);A.commit();open(a.id,e.clientX,e.clientY);}}
  else if(d.moved)A.commit();else if(d.a)open(d.a.id,e.clientX,e.clientY);
  e.preventDefault();e.stopImmediatePropagation();
 },true);
 prev.addEventListener('click',e=>{if(!tool&&A.mode)return;if(ignoreClick||e.target.closest('[data-note],[data-bracket-end]')){e.preventDefault();e.stopImmediatePropagation();}},true);
 function cancel(){const hadDrag=!!drag;if(drag&&drag.state===A.S&&drag.initial){const target=drag.a||drag.bk;Object.keys(target).forEach(k=>delete target[k]);Object.assign(target,JSON.parse(drag.initial));}drag=null;if(hadDrag)A.dragging=false;prev.querySelector('#noteGhost')?.remove();mode(null);if(hadDrag)A.refresh();}
 document.addEventListener('keydown',e=>{if(e.isComposing||document.body.classList.contains('quant-mode'))return;if(e.key==='Escape'&&(drag||tool||!pop.classList.contains('hidden'))){cancel();close(true);e.stopImmediatePropagation();e.preventDefault();}else if(['Backspace','Delete'].includes(e.key)&&selected&&!e.target.closest('input,textarea,select,[contenteditable=true]')){remove();e.preventDefault();e.stopImmediatePropagation();}},true);
 window.addEventListener('blur',()=>{endPopDrag();if(drag)cancel();});window.addEventListener('resize',()=>{endPopDrag();if(!pop.classList.contains('hidden'))movePop(pop.offsetLeft,pop.offsetTop,!!popPos);});
 const swap=A.onSwap;A.onSwap=()=>{drag=null;selected=null;mode(null);close(false);swap?.();};
 A.on(what=>{if(what==='loaded'||what==='empty'){popPos=null;endPopDrag();}});
 G.I18N.onChange(()=>{close(false);boxButton.querySelector('.tool-lbl').textContent=L('放大 / 区域框','Region / inset');textButton.querySelector('.tool-lbl').textContent=L('自由文本框','Free text box');labelButton.querySelector('.tool-lbl').textContent=L('侧边文字','Side text');hint.textContent=hintText();});
 G.NoteUI={open,formats,cancel,suspend:()=>{cancel();selected=null;close(false);}};
})(window);