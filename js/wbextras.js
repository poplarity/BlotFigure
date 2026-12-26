/* Optional local library, parameter presets and a small paste/import form for custom markers. */
(function(G){
  'use strict';
  const App=G.BApp, $=id=>document.getElementById(id), L=G.L||(zh=>zh), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dlg=document.createElement('div');dlg.id='libraryDlg';dlg.className='dlg extra-dialog hidden';document.body.appendChild(dlg);
  let activeView=null,cancelRename=null;
  function captureFocus(){
    const a=document.activeElement;
    if(!a||!dlg.contains(a)||a===document.body)return null;
    let sel=null;
    if(a.id)sel='#'+CSS.escape(a.id);
    else if(a.dataset.loadCustom!=null)sel=`[data-load-custom="${CSS.escape(a.dataset.loadCustom)}"]`;
    else if(a.dataset.delCustom!=null)sel=`[data-del-custom="${CSS.escape(a.dataset.delCustom)}"]`;
    else{
      const card=a.closest('[data-project]');
      if(card){const cls=[...a.classList].find(c=>c&&!c.startsWith('is-'));if(cls)sel=`[data-project="${CSS.escape(card.dataset.project)}"] .${CSS.escape(cls)}`;}
    }
    if(!sel)return null;
    const out={sel};
    if('selectionStart' in a&&typeof a.selectionStart==='number'){out.start=a.selectionStart;out.end=a.selectionEnd;}
    return out;
  }
  function focusSpec(spec){
    if(!spec)return null;
    const el=dlg.querySelector(spec.sel);
    if(!el||!G.Modal?.visible(el))return null;
    el.focus({preventScroll:true});
    if(spec.start!=null&&typeof el.setSelectionRange==='function')try{el.setSelectionRange(spec.start,spec.end);}catch(e){}
    return el;
  }
  function close(restore=true){
    cancelRename=null;
    if(dlg.classList.contains('hidden'))return;
    dlg.classList.add('hidden');activeView=null;
    G.Modal?.closed(dlg,{restore});
  }
  function show(title,body,opts={}){
    $('fileMenu')?.classList.add('hidden'); $('btnFile')?.setAttribute('aria-expanded','false');
    const wasOpen=!dlg.classList.contains('hidden');
    const prev=wasOpen?captureFocus():null;
    dlg.innerHTML=`<div class="dlg-body" role="dialog" aria-modal="true" aria-label="${esc(title)}"><button type="button" class="dlg-x" aria-label="${L('关闭','Close')}">×</button><h3>${esc(title)}</h3>${body}</div>`;
    dlg.classList.remove('hidden');
    dlg.querySelector('.dlg-x').onclick=()=>close();
    activeView=opts.rerender||null;
    if(typeof opts.keep==='function')opts.keep();
    G.Modal?.opened(dlg,{opener:opts.opener,initial:prev?()=>focusSpec(prev):undefined});
  }
  G.Modal?.register(dlg,{close:()=>close(),onEscape:()=>{if(cancelRename){cancelRename();return;}close();},fallback:()=>{const cand=[$('btnPresets'),$('btnCustomMarker'),$('btnHistory'),$('btnHistoryStart'),$('cacheStatus')].filter(el=>G.Modal?.visible(el));return cand[0]||null;}});
  const say=message=>G.UI.toast(message,4000);
  function updateStatus(){const b=$('cacheStatus');b.classList.toggle('error',App.cacheStatus==='error');b.textContent=!App.S||App.noDraft?L('历史项目','Recent'):App.cacheStatus==='error'?L('缓存失败','Cache error'):App.cacheStatus==='pending'?L('缓存中…','Saving…'):L('历史项目','Recent');b.title=App.cacheStatus==='error'?L('浏览器存储不可用或空间不足；请用文件菜单保存项目。','Storage unavailable or full; save a project file from the File menu.'):!App.S||App.noDraft?L('打开本浏览器保存的历史项目','Open projects saved in this browser'):L('已自动缓存到本机 · 点击查看历史项目','Saved locally · click to open recent projects');}
  App.on(what=>{if(['storage','loaded','empty'].includes(what))updateStatus();});updateStatus();
  async function archiveCurrent(){
    if(!App.S)return true;await G.UI.flushPending();
    if(await App.saveDraft())return true;
    return confirm(L('本浏览器暂时不能缓存当前项目。请先用「文件 → 保存项目」留一份。仍要切换并放弃未保存的更改吗？','This browser cannot cache the current project. Save a project file first. Switch anyway and discard unsaved changes?'));
  }
  async function newProject(){if(!(await archiveCurrent()))return false;App.resetSession();close();return true;}
  async function importFiles(files,append=false){
    if(!files.length)return;
    if(!App.S||append){await G.UI.addFiles(files);return;}
    show(L('导入这批图片','Import these pictures'),`<p>${L('同一次实验可继续添加；新实验另建项目，当前进度会保留在历史项目中。','Append pictures from the same experiment, or start another project. Your current work stays in Recent projects.')}</p><div class="actions"><button class="btn primary" id="importNew">${L('另建项目并导入','Start a new project')}</button><button class="btn" id="importAppend">${L('添加到当前项目','Append to current project')}</button></div>`);
    $('importNew').onclick=async()=>{if(await newProject())await G.UI.addFiles(files);};$('importAppend').onclick=async()=>{close();await G.UI.addFiles(files);};
  }
  async function history(focusProjectId){
    show(L('历史项目','Recent projects'),`<p class="hint">${L('图片和调整自动保存在当前浏览器。换电脑请使用「保存项目」文件；清理浏览器数据也会清理这里。','Pictures and adjustments are saved in this browser. Use a saved project file on another computer; clearing browser data also clears this library.')}</p><div id="projectLibrary">${L('读取中…','Loading…')}</div>`,{rerender:()=>history()});
    try{
      if(App.S){await G.UI.flushPending();await App.saveDraft();}
      const list=await App.listHistory(), host=$('projectLibrary');if(!host)return;
      const prevFocus=captureFocus();
      host.innerHTML=list.length?list.map(p=>`<div class="library-card" data-project="${esc(p.projectId)}"><div class="project-info"><button class="link open-project">${esc(p.projectName||p.summary?.names?.join(', ')||L('未命名项目','Untitled project'))}</button><small>${esc(new Date(p.savedAt).toLocaleString())} · ${p.summary?.images||0} ${L('张图','pictures')} · ${p.summary?.rows||0} ${L('个区域','regions')}${p.projectId===App.projectId?' · '+L('当前','current'):''}</small></div><button class="btn sm rename-project">${L('改名','Rename')}</button><button class="x delete-project" aria-label="${L('删除缓存项目','Delete cached project')}">×</button></div>`).join(''):`<p>${L('还没有历史项目。导入图片后会自动缓存。','No projects yet. Imported pictures are cached automatically.')}</p>`;
      host.querySelectorAll('[data-project]').forEach(card=>{
        const id=card.dataset.project;
        if(id===App.projectId){const del=card.querySelector('.delete-project');del.disabled=true;del.title=L('当前项目正在自动缓存；切换项目后可删除','This project is being autosaved; switch projects before deleting it');}
        card.querySelector('.open-project').onclick=async()=>{if(id===App.projectId){close();return;}if(!(await archiveCurrent()))return;try{await App.restoreHistory(id);close();say(L('已恢复全部图片和调整','Restored all pictures and adjustments'));}catch(e){say(e.message);}};
        card.querySelector('.rename-project').onclick=async()=>{const input=document.createElement('input'),name=card.querySelector('.open-project');input.value=name.textContent;name.replaceWith(input);input.focus();input.select();let saved=false;const cleanup=()=>{if(cancelRename===cancel)cancelRename=null;};const done=async()=>{cleanup();if(saved||dlg.classList.contains('hidden'))return;saved=true;await App.renameHistory(id,input.value);if(!dlg.classList.contains('hidden'))await history(id);};const cancel=()=>{cleanup();if(saved)return;saved=true;input.replaceWith(name);name.focus({preventScroll:true});};cancelRename=cancel;input.onblur=done;input.onkeydown=e=>{if(e.isComposing)return;if(e.key==='Enter'){e.preventDefault();done();}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();}};};
        card.querySelector('.delete-project').onclick=async()=>{if(!confirm(L('删除这个本地缓存项目？已下载的项目文件不会删除。','Delete this locally cached project? Downloaded project files are kept.')))return;try{await App.deleteHistory(id);if(id===App.projectId)updateStatus();await history();}catch(e){say(e.message);}};
      });
      // The list replaces the dialog's content after the async read; put keyboard focus back
      // inside the dialog so Tab/Escape keep working and rename/delete do not drop to <body>.
      if(focusProjectId&&focusSpec({sel:`[data-project="${CSS.escape(focusProjectId)}"] .open-project`}))return;
      if(focusSpec(prevFocus))return;
      if(!dlg.contains(document.activeElement)||document.activeElement===document.body){
        (host.querySelector('.open-project')||dlg.querySelector('.dlg-x'))?.focus({preventScroll:true});
      }
    }catch(e){if($('projectLibrary'))$('projectLibrary').textContent=L('浏览器缓存不可用。仍可用「保存项目 / 打开项目」接着编辑。','Browser storage is unavailable. Save/open project files to continue later.');}
  }
  const COMMON_WB_KDA=[250,180,150,130,120,100,75,70,55,50,45,40,37,35,25,20,15,10];
  const shortLadderName=id=>{const l=id&&G.ProteinLadders.get(id);return l?G.ProteinLadders.label(l).replace(/\s*\([^)]*\)$/,'').trim():'';};
  function collectPresetDraft(){
    return {
      name:$('presetName')?.value, makeDefault:$('presetMakeDefault')?.checked, open:!!dlg.querySelector('.preset-quick-form')?.open,
      ladder:$('presetLadderSelect')?.value, font:$('presetFontFamily')?.value, pt:$('presetFontPt')?.value, mm:$('presetMmPerLane')?.value,
      dpi:$('presetDpi')?.value, mw:$('presetMwUnit')?.value, ln:$('presetLaneNum')?.value
    };
  }
  function presets(preselectedLadderId,draft){
    const list=App.presets(),defId=App.defaultPresetId?.()||null,defPreset=App.defaultPreset?.()||null;
    const baseStyle=App.S?App.S.style:(defPreset?.style||App.defaultStyle());
    const curLadder=preselectedLadderId||(App.S?.blots.find(b=>b.ladderId)?.ladderId)||(defPreset?.ladderId)||G.ProteinLadders.favorites()[0]||'';
    const curLaneNum=baseStyle.laneNumbers?(['all','sample','col'].includes(baseStyle.laneNumberMode)?baseStyle.laneNumberMode:'all'):'off';
    const curMwUnit=['kDa','kDa-inline','none'].includes(baseStyle.mwUnit)?baseStyle.mwUnit:(baseStyle.unitHeader===false?'none':'kDa');
    const fonts=Object.keys(G.FigureText?.fonts||{Arial:1,Helvetica:1,'Times New Roman':1,Calibri:1,Cambria:1});
    const ladderOpts=`<option value="">${L('— 不指定默认 Marker —','— No default Marker —')}</option>`+G.ProteinLadders.ordered().map(l=>`<option value="${esc(l.id)}"${l.id===curLadder?' selected':''}>${G.ProteinLadders.isFavorite(l.id)?'★ ':''}${esc(G.ProteinLadders.label(l))} (${l.sizes.length})</option>`).join('');
    const defBanner=defPreset
      ?`<div class="preset-default-banner is-on"><span>★ ${L('新实验默认自动套用：','Auto-applied to new experiments: ')}<b>${esc(defPreset.name)}</b></span><button type="button" class="btn sm ghost" id="clearDefaultPreset">${L('取消默认','Clear default')}</button></div>`
      :`<div class="preset-default-banner">${L('提示：勾选「设为新实验默认」或点已有预设的「☆ 设为默认」，以后每次导入新实验都会自动套用你的常用 Marker、字体与分辨率。','Tip: tick "Use as default for new experiments" or star any saved preset below so future imports adopt your lab Marker, font and DPI automatically.')}</div>`;
    show(L('常用排版预设','Typography & layout presets'),`<p class="hint">${L('保存字体字号、每道宽度、导出分辨率和实验室常用 Marker 型号（不含具体泳道名与条件名）。应用到当前图后可 Ctrl+Z 撤销。','Save font sizes, lane width, export DPI and preferred Marker model (without lane/condition labels). Applying a preset can be undone.')}</p>${defBanner}<div class="preset-builder-box"><div class="field inline"><input id="presetName" placeholder="${L('预设名称，例如：实验室默认 / 单栏 85 mm','Preset name, e.g. Lab default / Single column')}" value="${!App.S&&defPreset?esc(defPreset.name):''}"><label class="switch"><input type="checkbox" id="presetMakeDefault"${!defId||(!App.S&&defPreset)?' checked':''}><span>${L('设为新实验默认','Default for new experiments')}</span></label><button id="savePreset" class="btn primary">${App.S?L('保存当前参数','Save settings'):L('保存默认预设','Save preset')}</button></div><details class="preset-quick-form"${!App.S||preselectedLadderId?' open':''}><summary>${App.S?L('展开核对或修改要保存的 Marker / 字体 / 分辨率明细','Review or customise Marker, font & DPI details before saving'):L('选择常用 Marker、字体字号与导出分辨率','Choose preferred Marker, typography & export DPI')}</summary><div class="preset-form-grid"><label class="preset-field preset-field-wide"><span>${L('常用蛋白 Marker','Preferred Marker')}</span><div class="field inline" style="margin:0"><select id="presetLadderSelect" style="flex:1;min-width:0">${ladderOpts}</select><button type="button" class="btn sm" id="presetNewCustomMarker">${L('+ 自定义型号…','+ Custom Marker…')}</button></div></label><label class="preset-field"><span>${L('字体','Font')}</span><select id="presetFontFamily">${fonts.map(f=>`<option value="${esc(f)}"${(baseStyle.fontFamily||'Arial')===f?' selected':''}>${esc(f)}</option>`).join('')}</select></label><label class="preset-field"><span>${L('全局字号 (pt)','Font size (pt)')}</span><input type="number" id="presetFontPt" class="num" min="4" max="14" step="0.5" value="${baseStyle.fontPt||7}"></label><label class="preset-field"><span>${L('每泳道宽 (mm)','Lane width (mm)')}</span><input type="number" id="presetMmPerLane" class="num" min="2" max="15" step="0.5" value="${baseStyle.mmPerLane||5}"></label><label class="preset-field"><span>${L('导出分辨率','Export DPI')}</span><select id="presetDpi">${[300,600,1200].map(d=>`<option value="${d}"${(+baseStyle.dpi||600)===d?' selected':''}>${d} dpi</option>`).join('')}</select></label><label class="preset-field"><span>${L('分子量单位','MW unit')}</span><select id="presetMwUnit"><option value="kDa"${curMwUnit==='kDa'?' selected':''}>${L('kDa（顶部标题）','kDa (header)')}</option><option value="kDa-inline"${curMwUnit==='kDa-inline'?' selected':''}>${L('每条带带 kDa','kDa on each band')}</option><option value="none"${curMwUnit==='none'?' selected':''}>${L('不显示单位','None')}</option></select></label><label class="preset-field"><span>${L('泳道编号','Lane numbers')}</span><select id="presetLaneNum"><option value="off"${curLaneNum==='off'?' selected':''}>${L('默认不编号','Off')}</option><option value="sample"${curLaneNum==='sample'?' selected':''}>${L('跳过 Marker 从 1 编号','Skip Marker, from 1')}</option><option value="all"${curLaneNum==='all'?' selected':''}>${L('全部连续（1, 2…）','All lanes (1, 2…)')}</option><option value="col"${curLaneNum==='col'?' selected':''}>${L('保留原泳道号','Original lane #')}</option></select></label></div></details></div><div id="presetList">${list.map(p=>{
      const isDef=p.id===defId,mk=shortLadderName(p.ladderId);
      return `<div class="library-card${isDef?' is-default-preset':''}" data-preset="${esc(p.id)}"><div class="project-info"><b>${isDef?'★ ':''}${esc(p.name)}</b><small>${esc(p.style?.fontFamily||'Arial')} · ${p.style?.fontPt||7} pt · ${p.style?.mmPerLane||5} mm/${L('道','lane')} · ${p.style?.dpi||600} dpi${mk?' · '+esc(mk):''}</small></div><button type="button" class="btn sm default-preset${isDef?' on':''}" aria-pressed="${isDef}" title="${isDef?L('取消新实验默认自动套用','Stop auto-applying to new experiments'):L('设为新实验默认自动套用','Auto-apply to every new experiment')}">${isDef?L('★ 默认','★ Default'):L('☆ 设为默认','☆ Set default')}</button><button type="button" class="btn sm apply-preset" ${!App.S?'disabled':''}>${L('应用','Apply')}</button><button type="button" class="btn sm export-preset">${L('导出','Export')}</button><button type="button" class="x delete-preset" aria-label="${L('删除预设','Delete preset')}">×</button></div>`;
    }).join('')}</div><div class="actions" style="justify-content:flex-start;margin-top:8px"><label class="btn sm">${L('导入预设文件','Import preset file')}<input id="presetImport" type="file" accept=".json" hidden></label></div>`,{rerender:()=>presets(preselectedLadderId,collectPresetDraft())});
    if(draft){
      const qf=dlg.querySelector('.preset-quick-form');if(qf&&draft.open)qf.open=true;
      const set=(id,v)=>{const el=$(id);if(el&&v!=null)el.value=v;};
      if($('presetName')&&draft.name!=null)$('presetName').value=draft.name;
      if($('presetMakeDefault')&&draft.makeDefault!=null)$('presetMakeDefault').checked=!!draft.makeDefault;
      set('presetLadderSelect',draft.ladder);set('presetFontFamily',draft.font);set('presetFontPt',draft.pt);set('presetMmPerLane',draft.mm);set('presetDpi',draft.dpi);set('presetMwUnit',draft.mw);set('presetLaneNum',draft.ln);
    }
    if($('clearDefaultPreset'))$('clearDefaultPreset').onclick=()=>{try{App.setDefaultPreset(null);}catch(e){}presets();};
    $('presetNewCustomMarker').onclick=()=>customMarker(null,lad=>presets(lad.id));
    $('savePreset').onclick=()=>{
      const formOpen=$('presetLadderSelect')&&dlg.querySelector('.preset-quick-form')?.open;
      const makeDefault=!!$('presetMakeDefault')?.checked;
      let saved;
      if(!App.S||formOpen){
        const lnVal=$('presetLaneNum').value,mwU=$('presetMwUnit').value,ladId=$('presetLadderSelect').value||null;
        const stylePatch={
          fontFamily:$('presetFontFamily').value||'Arial',
          fontPt:Math.max(4,Math.min(14,+$('presetFontPt').value||7)),
          mmPerLane:Math.max(2,Math.min(15,+$('presetMmPerLane').value||5)),
          dpi:+($('presetDpi').value)||600,
          mwUnit:mwU,
          unitHeader:mwU==='kDa',
          laneNumbers:lnVal!=='off',
          laneNumberMode:lnVal==='off'?'all':lnVal
        };
        const editId=!App.S&&defPreset&&$('presetName').value.trim()===defPreset.name?defPreset.id:undefined;
        saved=App.savePreset($('presetName').value||L('实验室默认预设','Lab default preset'),{id:editId,style:stylePatch,ladderId:ladId,makeDefault});
        if(ladId&&makeDefault&&!G.ProteinLadders.isFavorite(ladId))G.ProteinLadders.toggleFavorite(ladId);
      }else{
        saved=App.savePreset($('presetName').value);
        if(saved&&makeDefault)App.setDefaultPreset(saved.id);
      }
      presets();
      say(makeDefault?L('已保存预设并设为新实验默认自动套用','Preset saved as default for new experiments'):L('预设已保存','Preset saved'));
    };
    dlg.querySelectorAll('[data-preset]').forEach(card=>{
      const p=list.find(p=>p.id===card.dataset.preset);
      card.querySelector('.default-preset').onclick=()=>{
        const next=p.id===defId?null:p.id;
        try{App.setDefaultPreset(next);}catch(err){say(err.message);return;}
        presets();
        say(next?L(`已将「${p.name}」设为新实验默认预设`,`"${p.name}" will auto-apply to new experiments`):L('已取消新实验默认预设','Cleared default preset'));
      };
      card.querySelector('.apply-preset').onclick=()=>{try{App.applyPreset(p);close();say(L('已应用预设（Ctrl+Z 撤销）','Preset applied (Ctrl+Z to undo)'));}catch(err){say(err.message);}};
      card.querySelector('.delete-preset').onclick=()=>{App.deletePreset(p.id);presets();};
      card.querySelector('.export-preset').onclick=()=>G.Export.download(new Blob([JSON.stringify({...p,blotfigPreset:1},null,2)],{type:'application/json'}),'blot_parameter_preset.json');
    });
    $('presetImport').onchange=async e=>{
      try{
        let p;
        try{p=JSON.parse(await e.target.files[0].text());}catch(err){throw new Error(L('这个文件不是有效的 JSON，请选择由 BlotFigure 导出的参数预设文件。','This file is not valid JSON. Choose a parameter preset exported by BlotFigure.'));}
        if(!p||p.blotfigPreset!==1)throw new Error(L('请选择 BlotFigure 参数预设文件','Choose a BlotFigure parameter preset file'));
        const err=App.validatePreset(p);if(err)throw new Error(err);
        const all=App.presets();p.id='preset_'+Date.now();all.push(p);G.PrefStorage.setItem('blotfig.parameterPresets',JSON.stringify(all));App.emit('preset');presets();
      }catch(err){say(err.message);}
    };
  }
  function customMarker(targetBlot,onSaved,initialEditId,draft){
    const hasProject=!!App.S;
    const b=hasProject?(targetBlot||App.blot(App.viewBlot)||App.S.blots[0]):null;
    let definitions=null,currentBands=[],refSet=new Set(),editingId=null;
    const collectCustomDraft=()=>({
      name:$('customMarkerName')?.value, sizesText:$('customMarkerSizes')?.value,
      bands:currentBands.slice(), ref:[...refSet], editingId,
      definitions:definitions?JSON.parse(JSON.stringify(definitions)):null
    });
    const buildBaseOpts=()=>`<option value="">${L('— 选择内置型号作为模板（可选）—','— Copy from built-in model (optional) —')}</option>`+G.ProteinLadders.ordered().map(l=>`<option value="${esc(l.id)}">${esc(G.ProteinLadders.label(l))} (${l.sizes.length})</option>`).join('');
    show(L('自定义蛋白 Marker','Custom Protein Marker'),`<div id="customSavedSection" class="cm-saved-sec hidden"></div><div class="custom-marker-grid"><div class="custom-marker-main"><div class="cm-top-grid"><label class="cm-field"><span>${L('型号名称','Model name')}</span><input id="customMarkerName" type="text" placeholder="${L('如：实验室三色预染 10–180 kDa','e.g. Lab 3-color 10–180 kDa')}"></label><label class="cm-field"><span>${L('拷贝相近型号微调','Copy from existing model')}</span><select id="customCopyBase">${buildBaseOpts()}</select></label></div><div class="cm-editor-card"><div class="cm-card-head"><label for="customMarkerSizes">${L('分子量列表（kDa / Da，直接输入或粘贴说明书数值）','Band sizes (kDa / Da — type or paste from datasheet)')}</label><button type="button" class="cm-clear-btn" id="btnCustomClearBands">${L('清空','Clear')}</button></div><input id="customMarkerSizes" type="text" placeholder="250, 180, 130, 100, 70, 55, 40, 35, 25, 15, 10"><div class="cm-palette-sub">${L('快捷点选常用分子量（点一下增删）','Quick-toggle common kDa bands')}</div><div class="preset-band-palette" id="customBandPalette"></div></div><div class="cm-chips-block"><div class="cm-card-head"><span>${L('已选条带','Selected bands')}</span><span class="cm-chips-hint">${L('点 ★ 标为彩色参考带，点 × 移除','★ = coloured reference band · × = remove')}</span></div><div class="marker-import-preview" id="customMarkerPreview"></div></div><p class="cm-status" id="customMarkerError"></p></div><div class="custom-marker-side"><div class="cm-side-head"><span class="custom-diagram-title">${L('条带示意图','Band preview')}</span><span class="cm-count-badge" id="customBandCountBadge">0</span></div><div class="custom-mini-diagram" id="customMiniDiagram"></div><div class="cm-side-foot">${L('对数间距示意 · 橙色为参考带','Log-scale · orange = ref')}</div></div></div><div class="actions cm-footer"><label class="btn sm ghost">${L('导入 CSV / JSON','Import CSV / JSON')}<input id="customMarkerFile" type="file" accept=".txt,.csv,.json" hidden></label><button type="button" class="btn sm ghost" id="exportCustomMarkers">${L('导出备份','Export backup')}</button><span class="flex"></span>${typeof onSaved==='function'?`<button type="button" class="btn sm" id="backToPresets">${L('← 返回预设','← Back to presets')}</button>`:''}<button type="button" class="btn primary" id="saveCustomMarker" disabled>${b&&!onSaved?L('保存并使用','Save and use'):L('保存到本机库','Save to library')}</button></div>`,{rerender:()=>customMarker(targetBlot,onSaved,initialEditId,collectCustomDraft())});
    const syncSaveBtnLabel=()=>{
      const btn=$('saveCustomMarker');if(!btn)return;
      btn.textContent=editingId
        ?(b&&!onSaved?L('更新并使用','Update & use'):L('保存修改','Save changes'))
        :(b&&!onSaved?L('保存并使用','Save and use'):L('保存到本机库','Save to library'));
    };
    const renderSavedSection=()=>{
      const sec=$('customSavedSection'),saved=G.ProteinLadders.custom();
      if($('exportCustomMarkers'))$('exportCustomMarkers').classList.toggle('hidden',!saved.length);
      if(!sec)return;
      if(!saved.length){sec.classList.add('hidden');sec.innerHTML='';return;}
      sec.classList.remove('hidden');
      sec.innerHTML=`<div class="cm-saved-head"><span>${L(`我的自定义型号（${saved.length}）`,`My custom models (${saved.length})`)}</span>${editingId?`<button type="button" class="cm-new-btn" id="btnCustomNewBlank">${L('＋ 新建另一个','+ New model')}</button>`:`<span class="cm-chips-hint">${L('点型号可载入修改，点删除可移除','Click a model to edit, or Delete to remove')}</span>`}</div><div class="cm-saved-list">${saved.map(l=>{
        const on=l.id===editingId,hi=l.sizes[0],lo=l.sizes[l.sizes.length-1];
        const spanTxt=l.sizes.length>1?`${hi}–${lo} kDa`:`${hi} kDa`;
        return `<div class="cm-saved-item${on?' is-editing':''}"><button type="button" class="cm-saved-load" data-load-custom="${esc(l.id)}"><b>${esc(l.name)}</b><small>${L(`${l.sizes.length} 条带 · ${spanTxt}`,`${l.sizes.length} bands · ${spanTxt}`)}${on?' · '+L('编辑中','Editing'):''}</small></button><button type="button" class="cm-saved-del" data-del-custom="${esc(l.id)}" title="${esc(L('删除此自定义型号','Delete this custom model'))}">${L('删除','Delete')}</button></div>`;
      }).join('')}</div>`;
      if($('btnCustomNewBlank'))$('btnCustomNewBlank').onclick=()=>{
        editingId=null;refSet.clear();$('customMarkerName').value='';$('customCopyBase').value='';
        setBands([],true);syncSaveBtnLabel();renderSavedSection();
      };
      sec.querySelectorAll('[data-load-custom]').forEach(btn=>btn.onclick=()=>{
        const lad=G.ProteinLadders.get(btn.dataset.loadCustom);if(!lad)return;
        editingId=lad.id;$('customMarkerName').value=lad.name||'';$('customCopyBase').value='';
        refSet=new Set((lad.ref||[]).map(Number));
        setBands(lad.sizes,true);syncSaveBtnLabel();renderSavedSection();
      });
      sec.querySelectorAll('[data-del-custom]').forEach(btn=>btn.onclick=()=>{
        const id=btn.dataset.delCustom,lad=G.ProteinLadders.get(id);if(!lad)return;
        const nm=lad.name;
        G.ProteinLadders.deleteCustom(id);
        App.purgeDeletedLadder?.(id);
        if(editingId===id){editingId=null;refSet.clear();$('customMarkerName').value='';setBands([],true);syncSaveBtnLabel();}
        const curSel=$('customCopyBase').value;
        $('customCopyBase').innerHTML=buildBaseOpts();
        if(curSel&&curSel!==id)$('customCopyBase').value=curSel;
        renderSavedSection();
        say(L(`已删除自定义 Marker「${nm}」`,`Deleted custom Marker "${nm}"`));
      });
    };
    const renderDiagram=()=>{
      const box=$('customMiniDiagram'),badge=$('customBandCountBadge');
      if(badge)badge.textContent=currentBands.length?L(`${currentBands.length} 条`,`${currentBands.length}`):'0';
      if(!box)return;
      if(!currentBands.length){box.innerHTML=`<div class="cm-diagram-empty">${L('点选分子量按钮<br>或输入数值后<br>在此预览条带','Select or type<br>kDa values to<br>preview bands')}</div>`;return;}
      const lo=Math.min(...currentBands),hi=Math.max(...currentBands);
      const logLo=Math.log(Math.max(0.5,lo)),logHi=Math.log(Math.max(lo+0.5,hi)),span=Math.max(0.25,logHi-logLo);
      let lastLblY=-99;
      const lines=currentBands.map((v,i)=>{
        const t=currentBands.length===1?0.5:(logHi-Math.log(Math.max(0.5,v)))/span;
        const y=18+t*186,isRef=refSet.has(v);
        const mustShow=isRef||i===0||i===currentBands.length-1;
        const showLbl=mustShow||(y-lastLblY>=10.5);
        if(showLbl)lastLblY=y;
        return `<rect x="12" y="${(y-(isRef?2.2:1.5)).toFixed(1)}" width="38" height="${isRef?4.4:3}" rx="1.5" fill="${isRef?'#ea580c':'#3b82f6'}" opacity="${isRef?'1':'0.88'}"/>`
          +(showLbl?`<text x="56" y="${(y+3.2).toFixed(1)}" font-size="9.5" font-weight="${isRef?'700':'500'}" fill="${isRef?'#c2410c':'#334155'}">${v}</text>`:'');
      }).join('');
      box.innerHTML=`<svg viewBox="0 0 104 220" role="img" aria-label="kDa"><rect x="7" y="6" width="48" height="208" rx="6" fill="#fff" stroke="#cbd5e1"/><path d="M18 6v4h26V6" fill="none" stroke="#cbd5e1" stroke-width="1"/>${lines}</svg>`;
    };
    const renderPalette=()=>{
      const pal=$('customBandPalette');if(!pal)return;
      const active=new Set(currentBands);
      pal.innerHTML=COMMON_WB_KDA.map(v=>`<button type="button" class="preset-band-pill${active.has(v)?' on':''}" data-cband="${v}" aria-pressed="${active.has(v)}">${v}</button>`).join('');
      pal.querySelectorAll('[data-cband]').forEach(btn=>btn.onclick=()=>{
        const v=+btn.dataset.cband;
        const next=active.has(v)?currentBands.filter(x=>x!==v):currentBands.concat([v]);
        if(!next.includes(v))refSet.delete(v);
        setBands(next,true);
      });
    };
    const renderChips=()=>{
      const host=$('customMarkerPreview');if(!host)return;
      if(!currentBands.length){host.innerHTML=`<div class="cm-empty-chips">${L('尚未添加条带','No bands selected yet')}</div>`;return;}
      // Keep exactly one <span> per band (buttons inside, no nested spans) for clean DOM & test compatibility.
      host.innerHTML=currentBands.map(k=>{
        const isRef=refSet.has(k);
        return `<span class="custom-band-chip${isRef?' is-ref':''}">${k} kDa<button type="button" class="chip-ref-btn${isRef?' on':''}" data-cref="${k}" title="${L('标为彩色/加亮参考带','Toggle coloured/bright reference band')}" aria-label="${L('参考带','Reference')} ${k}">★</button><button type="button" class="chip-del-btn" data-cdel="${k}" aria-label="${L('移除','Remove')} ${k}">×</button></span>`;
      }).join('');
      host.querySelectorAll('[data-cref]').forEach(btn=>btn.onclick=()=>{const k=+btn.dataset.cref;if(refSet.has(k))refSet.delete(k);else refSet.add(k);renderChips();renderDiagram();updateStatusText();});
      host.querySelectorAll('[data-cdel]').forEach(btn=>btn.onclick=()=>{const k=+btn.dataset.cdel;refSet.delete(k);setBands(currentBands.filter(x=>x!==k),true);});
    };
    const updateStatusText=()=>{
      const el=$('customMarkerError');if(!el)return;
      el.classList.remove('is-err');
      if(currentBands.length){
        el.textContent=b&&!onSaved
          ?L(`共 ${currentBands.length} 条带${refSet.size?`（${refSet.size} 条参考带 ★）`:''}，保存后自动应用到${App.blotName(b)}。`,`${currentBands.length} bands${refSet.size?` (${refSet.size} ref ★)`:''} — will apply to ${App.blotName(b)}.`)
          :L(`共 ${currentBands.length} 条带${refSet.size?`（${refSet.size} 条参考带 ★）`:''}，按从大到小保存到本机库。`,`${currentBands.length} bands${refSet.size?` (${refSet.size} ref ★)`:''} — saved locally in descending order.`);
        $('saveCustomMarker').disabled=false;
      }else{
        el.textContent='';
        $('saveCustomMarker').disabled=true;
      }
    };
    function setBands(arr,syncText){
      definitions=null;
      currentBands=[...new Set((arr||[]).map(Number).filter(v=>Number.isFinite(v)&&v>0&&v<=2000))].sort((a,c)=>c-a);
      for(const r of [...refSet])if(!currentBands.includes(r))refSet.delete(r);
      if(syncText)$('customMarkerSizes').value=currentBands.join(', ');
      renderPalette();renderChips();renderDiagram();updateStatusText();
    }
    const preview=()=>{
      definitions=null;
      const raw=$('customMarkerSizes').value;
      if(!raw.trim()){currentBands=[];renderPalette();renderChips();renderDiagram();$('customMarkerError').textContent='';$('saveCustomMarker').disabled=true;return;}
      try{
        const sizes=G.ProteinLadders.parseSizes(raw);
        currentBands=sizes;
        for(const r of [...refSet])if(!currentBands.includes(r))refSet.delete(r);
        renderPalette();renderChips();renderDiagram();updateStatusText();
      }catch(e){
        currentBands=[];renderPalette();renderChips();renderDiagram();
        const errEl=$('customMarkerError');
        if(errEl){errEl.classList.add('is-err');errEl.textContent=raw.trim()?e.message:'';}
        $('saveCustomMarker').disabled=true;
      }
    };
    if(initialEditId){
      const initLad=G.ProteinLadders.get(initialEditId);
      if(initLad&&initLad.custom){
        editingId=initLad.id;
        $('customMarkerName').value=initLad.name||'';
        refSet=new Set((initLad.ref||[]).map(Number));
        currentBands=initLad.sizes.slice();
        $('customMarkerSizes').value=currentBands.join(', ');
      }
    }
    if(draft){
      editingId=draft.editingId??editingId;
      refSet=new Set((draft.ref||[]).map(Number));
      currentBands=(draft.bands||[]).map(Number).filter(v=>Number.isFinite(v)&&v>0);
      for(const r of [...refSet])if(!currentBands.includes(r))refSet.delete(r);
      if($('customMarkerName')&&draft.name!=null)$('customMarkerName').value=draft.name;
      if($('customMarkerSizes')&&draft.sizesText!=null)$('customMarkerSizes').value=draft.sizesText;
      if(draft.definitions)definitions=JSON.parse(JSON.stringify(draft.definitions));
    }
    renderSavedSection();renderPalette();renderChips();renderDiagram();updateStatusText();syncSaveBtnLabel();
    if(draft&&draft.sizesText&&draft.sizesText.trim()&&!currentBands.length)preview();
    $('customCopyBase').onchange=e=>{
      const lad=e.target.value&&G.ProteinLadders.get(e.target.value);
      if(!lad){if(!editingId){refSet.clear();setBands([],true);}return;}
      refSet=new Set((lad.ref||[]).map(Number));
      if(!$('customMarkerName').value.trim())$('customMarkerName').value=G.ProteinLadders.label(lad).replace(/\s*\([^)]*\)$/,'').trim()+L(' 自定义',' custom');
      setBands(lad.sizes,true);
    };
    $('btnCustomClearBands').onclick=()=>{refSet.clear();$('customCopyBase').value='';setBands([],true);};
    $('customMarkerSizes').oninput=preview;
    $('customMarkerFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const ds=G.ProteinLadders.parseImport(await f.text(),f.name);editingId=null;syncSaveBtnLabel();$('customMarkerName').value=ds[0].name||'';refSet=new Set((ds[0].ref||[]).map(Number));$('customMarkerSizes').value=ds[0].sizes.join(', ');preview();definitions=ds;if(ds.length>1)$('customMarkerError').textContent=L(`将导入 ${ds.length} 个型号，先使用第一个。`,`Import ${ds.length} models and use the first.`);}catch(err){$('customMarkerError').classList.add('is-err');$('customMarkerError').textContent=err&&err.message?err.message:L('这个文件无法读取，请检查后重试。','This file could not be read. Check it and try again.');}};
    $('exportCustomMarkers').onclick=()=>G.Export.download(new Blob([JSON.stringify({ladders:G.ProteinLadders.custom()},null,2)],{type:'application/json'}),'my_protein_markers.json');
    if($('backToPresets'))$('backToPresets').onclick=()=>presets();
    $('saveCustomMarker').onclick=async()=>{
      const saveButton=$('saveCustomMarker');saveButton.disabled=true;
      try{
        const ds=definitions||[{name:$('customMarkerName').value,sizes:currentBands.length?currentBands:G.ProteinLadders.parseSizes($('customMarkerSizes').value),ref:[...refSet]}];
        ds[0].name=$('customMarkerName').value;
        if(!definitions)ds[0].ref=[...refSet];
        const ladders=ds.map((d,idx)=>G.ProteinLadders.saveCustom(d.name,d.sizes,{id:idx===0&&editingId?editingId:undefined,ref:d.ref}));
        if(b&&!onSaved){App.setLadder(b,ladders[0].id);App.commit();}
        const persisted=await G.ProteinLadders.flush();
        if(typeof onSaved==='function'){onSaved(ladders[0]);say(L(`已保存自定义型号「${ladders[0].name}」`,`Saved custom Marker "${ladders[0].name}"`));return;}
        if(saveButton.isConnected)close();
        say(persisted?L('已保存到本机 Marker 库，可在「我的 Marker」随时选用或删除。','Saved locally to Custom Markers.'):L('浏览器存储受限：本次会话可用，建议点「导出备份」留存文件。','Storage unavailable: usable in this session; export a backup file to keep it.'));
      }catch(e){if(saveButton.isConnected){$('customMarkerError').classList.add('is-err');$('customMarkerError').textContent=e.message;saveButton.disabled=false;}}
    };
  }
  const startPresetRow=document.createElement('div');startPresetRow.id='startPresetEntry';startPresetRow.className='start-preset-entry';
  $('btnHistoryStart')?.after(startPresetRow);
  function renderStartPresetEntry(){
    const def=App.defaultPreset?.()||null;
    startPresetRow.classList.toggle('is-saved',!!def);
    if(def){
      const mk=shortLadderName(def.ladderId);
      startPresetRow.innerHTML=`<div class="start-preset-saved"><div class="start-preset-info"><span class="start-preset-kicker">★ ${L('新实验默认预设','Default preset')}</span><b>${esc(def.name)}</b><small>${esc(def.style?.fontFamily||'Arial')} · ${def.style?.fontPt||7} pt · ${def.style?.dpi||600} dpi${mk?' · '+esc(mk):''}</small></div><button type="button" class="start-preset-edit" id="btnStartPreset">${L('修改','Edit')}</button></div>`;
    }else{
      startPresetRow.innerHTML=`<button type="button" class="btn big start-preset-btn" id="btnStartPreset" title="${esc(L('预设实验室常用 Marker、字体字号与导出分辨率，导入新实验时自动套用','Set preferred Marker, font & export DPI — auto-applied to new experiments'))}">${L('常用排版预设','Default layout preset')}</button>`;
    }
    const btn=$('btnStartPreset');if(btn)btn.onclick=()=>presets();
  }
  renderStartPresetEntry();
  App.on(what=>{if(['preset','loaded','empty'].includes(what))renderStartPresetEntry();});
  G.addEventListener('blotfigure-markers-changed',renderStartPresetEntry);
  // The existing thumbnail/group controls live in the central workspace in step 1.
  const gallery=document.createElement('div');gallery.id='imageGallery';gallery.className='image-gallery';
  gallery.innerHTML=`<div class="gallery-top"><b>${L('整理这一批图片','Organise these pictures')}</b><button class="btn primary sm" id="galleryDone">${L('确认分组，继续 →','Confirm groups and continue →')}</button></div><p class="hint">${L('点图片在右侧放大查看；拖到另一组即可移动。勾选后可批量整理。','Click a picture to inspect it on the right. Drag between groups, or select several to organise together.')}</p>`;
  $('rawCol').appendChild(gallery);gallery.appendChild($('blotList'));
  const inspect=document.createElement('div');inspect.id='galleryInspect';inspect.className='gallery-inspect';$('figCol').appendChild(inspect);
  const groupGuide=document.createElement('div'); groupGuide.className='group-guide';
  const renderGroupGuide=()=>{groupGuide.innerHTML=`<b>${L('同一拍摄布局归入一组，点 ★ 指定参考图','Group by capture layout, then mark ★ reference')}</b><p>${L('同一次摆放拍摄的短/长曝光与白光或复合图放同一组（含多条剪膜也只需一组），用于组内曝光比较与膜条定位；换盘或无法对应时另建图片组，不按蛋白名或成图顺序分组。','Keep short/long exposures and their white-light or merged reference in one group (even with several strips). Exposure comparison and strip alignment happen per group; create another group only for a separate capture layout.')}</p>`;
  };renderGroupGuide();
  gallery.querySelector('.gallery-top').after(groupGuide);
  $('galleryDone').onclick=()=>G.UI.finishImages();
  let shownCanvas=null, zoom=1;
  function updateGallery(){
    const active=!!App.S&&App.curStep===1;document.body.classList.toggle('gallery-mode',active);if(!active){inspect.innerHTML='';shownCanvas=null;return;}
    const b=App.blot(App.viewBlot)||App.S.blots[0];if(!b){inspect.innerHTML='';return;}
    const rec=App.images.get(App.viewImg)||App.images.get(b.marker)||App.images.get(b.images[0]);if(!rec)return;
    const host=App.S.blots.find(b=>b.images.includes(rec.id))||b;App.viewImg=rec.id;App.viewBlot=host.id;
    const src=G.View.dispCanvas(rec,true);if(shownCanvas!==src){zoom=1;shownCanvas=src;}
    inspect.innerHTML=`<div class="gallery-caption"><b title="${esc(rec.name)}">${esc(rec.name)}</b><span>${esc(App.blotName(host))} · ${rec.kind==='marker'?L('白光 / 复合图','White light / merged'):L('曝光图','Exposure')}${host.marker===rec.id?' · ★ Marker':''}</span></div><div class="gallery-actions"><button class="btn sm ${host.marker===rec.id?'primary':''}" id="galleryUseMarker">${host.marker===rec.id?L('★ 当前 Marker 图','★ Current marker picture'):L('设为 Marker 图','Use as marker picture')}</button><button class="btn sm" id="galleryUseExposure" ${rec.kind==='chemi'?'disabled':''}>${L('设为曝光图','Use as exposure')}</button><span class="flex"></span><button class="btn sm" id="galleryZoomOut">−</button><button class="btn sm" id="galleryZoomReset">${L('适合窗口','Fit')}</button><button class="btn sm" id="galleryZoomIn">+</button></div><div class="gallery-image-scroll" tabindex="0"><canvas id="galleryCanvas"></canvas></div>`;
    const canvas=$('galleryCanvas');canvas.width=src.width;canvas.height=src.height;canvas.getContext('2d').drawImage(src,0,0);
    const size=()=>{canvas.style.width=(zoom*100)+'%';};size();
    $('galleryZoomIn').onclick=()=>{zoom=Math.min(4,zoom+.5);size();};$('galleryZoomOut').onclick=()=>{zoom=Math.max(1,zoom-.5);size();};$('galleryZoomReset').onclick=()=>{zoom=1;size();};
    $('galleryUseMarker').onclick=()=>{if(host.marker===rec.id)return;App.setMarkerImage(host,rec.id);App.viewImg=rec.id;App.viewBlot=host.id;App.commit();};
    $('galleryUseExposure').onclick=()=>{App.setKind(rec.id,'chemi');App.viewImg=rec.id;App.commit();};
    $('galleryDone').textContent=App.reviewReturnStep>=3&&App.S.blots.every(b=>b.boxesReady)?L('完成整理，返回编辑 →','Done, return to editing →'):L('确认分组，继续 →','Confirm groups and continue →');
  }
  App.on(what=>{if(['loaded','change','select','empty'].includes(what))updateGallery();});updateGallery();
  ['btnHistory','btnHistoryStart','cacheStatus'].forEach(id=>$(id).onclick=history);
  $('btnPresets').onclick=presets;$('btnCustomMarker').onclick=()=>customMarker();
  G.I18N?.onChange(()=>{if(!dlg.classList.contains('hidden')&&activeView){try{activeView();}catch(e){}}renderGroupGuide();updateStatus();updateGallery();renderStartPresetEntry();gallery.querySelector('.gallery-top b').textContent=L('整理这一批图片','Organise these pictures');gallery.querySelector(':scope > .hint').textContent=L('点图片在右侧放大查看；拖到另一组即可移动。勾选后可批量整理。','Click a picture to inspect it on the right. Drag between groups, or select several to organise together.');});
  G.Extras={newProject,importFiles,archiveCurrent,history,presets,customMarker};
})(window);
