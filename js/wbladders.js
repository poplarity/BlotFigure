/* Prestained protein ladders (kDa, largest -> smallest) as visible on the membrane, with the same sizes and
 * reference bands as GelFigure's list (verified against manufacturer datasheets, 2026-10); unstained ladders
 * are left out (they do not show on a membrane). ref = the coloured / brighter indicator bands.
 * Sizes are the Tris-glycine (Laemmli) values unless the name says otherwise.
 * chemi: true = the ladder shows up in the chemiluminescence image (antibody-detected), not the marker photo.
 * vendor: groups the list.
 */
(function (G) {
  'use strict';
  const BR = [250, 150, 100, 75, 50, 37, 25, 20, 15, 10];
  const L = [
    // Bio-Rad (the ids kept from earlier versions first: equal size lists rank in this order)
    { id: 'br_pp', vendor: 'Bio-Rad', name: 'Bio-Rad Precision Plus Dual Color (1610374)', sizes: BR, ref: [75, 25] },
    { id: 'br_allblue', vendor: 'Bio-Rad', name: 'Bio-Rad Precision Plus All Blue (1610373)', sizes: BR, ref: [75, 50, 25] },
    { id: 'br_kaleido', vendor: 'Bio-Rad', name: 'Bio-Rad Precision Plus Kaleidoscope (1610375)', sizes: BR, ref: [150, 75, 37, 25, 10] },
    { id: 'br_unstained', vendor: 'Bio-Rad', name: 'Bio-Rad Precision Plus Unstained / Stain-Free (1610363)', sizes: BR, ref: [75, 50, 25] },
    { id: 'br_ppx', vendor: 'Bio-Rad', name: 'Bio-Rad Precision Plus Dual Xtra (1610377)', sizes: [250, 150, 100, 75, 50, 37, 25, 20, 15, 10, 5, 2], ref: [75, 25, 2] },
    // Thermo / Invitrogen
    { id: 'pr26616', vendor: 'Thermo / Invitrogen', name: 'Thermo PageRuler Prestained 10–180 kDa (26616)', sizes: [180, 130, 100, 70, 55, 40, 35, 25, 15, 10], ref: [70, 25, 10] },
    { id: 'pr26619', vendor: 'Thermo / Invitrogen', name: 'Thermo PageRuler Plus Prestained 10–250 kDa (26619)', sizes: [250, 130, 100, 70, 55, 35, 25, 15, 10], ref: [70, 25, 10] },
    { id: 'pr26614', vendor: 'Thermo / Invitrogen', name: 'Thermo PageRuler Unstained 10–200 kDa (26614)', sizes: [200, 150, 120, 100, 85, 70, 60, 50, 40, 30, 25, 20, 15, 10], ref: [50] },
    { id: 'pr26610', vendor: 'Thermo / Invitrogen', name: 'Thermo Pierce Unstained Protein MW Marker 14.4–116 kDa (26610)', sizes: [116, 66.2, 45, 35, 25, 18.4, 14.4], ref: [] },
    { id: 'pr26632', vendor: 'Thermo / Invitrogen', name: 'Thermo PageRuler Unstained Low Range 3.4–100 kDa (26632, Tricine)', sizes: [100, 30, 25, 20, 15, 10, 5, 3.4], ref: [25] },
    { id: 'sp26634', vendor: 'Thermo / Invitrogen', name: 'Thermo Spectra Multicolor Broad Range (26634)', sizes: [260, 140, 100, 70, 50, 40, 35, 25, 15, 10], ref: [260, 70, 50, 40, 10] },
    { id: 'sp26625', vendor: 'Thermo / Invitrogen', name: 'Thermo Spectra Multicolor High Range (26625)', sizes: [300, 250, 180, 130, 100, 70, 50, 40], ref: [300, 70, 50] },
    { id: 'sp26628', vendor: 'Thermo / Invitrogen', name: 'Thermo Spectra Multicolor Low Range (26628, Tricine)', sizes: [40, 25, 15, 10, 4.6, 1.7], ref: [40, 10] },
    { id: 'nx_lc5800', vendor: 'Thermo / Invitrogen', name: 'Invitrogen Novex Sharp Pre-stained (LC5800)', sizes: [260, 160, 110, 80, 60, 50, 40, 30, 20, 15, 10, 3.5], ref: [] },
    { id: 'sb_lc5925', vendor: 'Thermo / Invitrogen', name: 'Invitrogen SeeBlue Plus2 (LC5925, Tris-glycine)', sizes: [250, 148, 98, 64, 50, 36, 22, 16, 6, 4], ref: [] },
    { id: 'mmxp', vendor: 'Thermo / Invitrogen', name: 'Thermo MagicMark XP (LC5602, antibody-detected)', zh: 'Thermo MagicMark XP (LC5602，抗体显色)', sizes: [220, 120, 100, 80, 60, 50, 40, 30, 20], ref: [], chemi: true },
    // others
    { id: 'neb7719', vendor: 'NEB / Abcam / GenScript / Cytiva / LI-COR', name: 'NEB Color Prestained Broad Range (P7719)', sizes: [250, 180, 130, 95, 72, 55, 43, 34, 26, 17, 10], ref: [72, 26] },
    { id: 'neb7717', vendor: 'NEB / Abcam / GenScript / Cytiva / LI-COR', name: 'NEB Unstained Broad Range (P7717)', sizes: [200, 150, 100, 85, 70, 60, 50, 40, 30, 25, 20, 15, 10], ref: [] },
    { id: 'ab116028', vendor: 'NEB / Abcam / GenScript / Cytiva / LI-COR', name: 'Abcam Prestained Broad Range (ab116028, Tris-glycine)', sizes: [245, 180, 135, 100, 75, 63, 48, 35, 25, 20, 17, 11], ref: [75, 25] },
    { id: 'gs_m00624', vendor: 'NEB / Abcam / GenScript / Cytiva / LI-COR', name: 'GenScript Broad Multi Color (M00624)', sizes: [270, 175, 130, 95, 65, 50, 35, 30, 15, 10], ref: [270, 50, 30] },
    { id: 'rpn800e', vendor: 'NEB / Abcam / GenScript / Cytiva / LI-COR', name: 'Amersham ECL Rainbow Full-Range (RPN800E)', sizes: [225, 150, 102, 76, 52, 38, 31, 24, 17, 12], ref: [] },
    { id: 'rpn756e', vendor: 'NEB / Abcam / GenScript / Cytiva / LI-COR', name: 'Amersham ECL Rainbow High-Range (RPN756E)', sizes: [225, 76, 52, 38, 31, 24, 17, 12], ref: [] },
    { id: 'odyssey1', vendor: 'NEB / Abcam / GenScript / Cytiva / LI-COR', name: 'LI-COR Odyssey One-Color', sizes: BR, ref: [75, 50, 25] },
    // Chinese vendors
    { id: 'tgmp211', vendor: 'Chinese vendors', name: 'Tiangen Three-color Prestained (MP211)', zh: 'Tiangen 天根三色预染 (MP211)', sizes: [180, 130, 100, 72, 50, 40, 30, 25, 20, 15, 10], ref: [72, 25] },
    { id: 'vazmp102', vendor: 'Chinese vendors', name: 'Vazyme 180 kDa Prestained (MP102)', zh: 'Vazyme 诺唯赞 180 kDa Prestained (MP102)', sizes: [180, 130, 100, 70, 55, 40, 35, 25, 15, 10], ref: [70, 10] },
    { id: 'ys_p180', vendor: 'Chinese vendors', name: 'Yeasen GoldBand Plus 3-color 10–180 kDa (26616ES)', zh: 'Yeasen 翌圣 GoldBand Plus 3-color 10–180 kDa (26616ES)', sizes: [180, 130, 100, 70, 55, 40, 35, 25, 15, 10], ref: [70, 25, 10] },
    { id: 'ep_wj101', vendor: 'Chinese vendors', name: 'Epizyme 15–150 kDa (WJ101)', zh: 'Epizyme 雅酶 15–150 kDa (WJ101)', sizes: [150, 100, 70, 50, 40, 35, 25, 20, 15], ref: [70, 25] },
    { id: 'ep_wj102', vendor: 'Chinese vendors', name: 'Epizyme Two-color 10–250 kDa (WJ102)', zh: 'Epizyme 雅酶 Two-color 10–250 kDa (WJ102)', sizes: [250, 150, 100, 70, 50, 40, 35, 25, 20, 15, 10], ref: [70, 25] },
    { id: 'ep_wj103', vendor: 'Chinese vendors', name: 'Epizyme Three-color 10–250 kDa (WJ103)', zh: 'Epizyme 雅酶 Three-color 10–250 kDa (WJ103)', sizes: [250, 150, 100, 70, 50, 40, 35, 25, 20, 15, 10], ref: [70, 25] },
    { id: 'ep_wj106', vendor: 'Chinese vendors', name: 'Epizyme NIR 10–250 kDa (WJ106)', zh: 'Epizyme 雅酶 NIR 10–250 kDa (WJ106)', sizes: [250, 150, 100, 70, 50, 40, 35, 25, 20, 15, 10], ref: [70, 25] },
    { id: 'ep_wj107', vendor: 'Chinese vendors', name: 'Epizyme Three-color 10–180 kDa (WJ107)', zh: 'Epizyme 雅酶 Three-color 10–180 kDa (WJ107)', sizes: [180, 130, 100, 70, 55, 40, 35, 25, 15, 10], ref: [70, 10] },
    { id: 'by_p0068', vendor: 'Chinese vendors', name: 'Beyotime Prestained 10–180 kDa (P0068/P0069)', zh: 'Beyotime 碧云天 Prestained 10–180 kDa (P0068/P0069)', sizes: [180, 130, 95, 72, 55, 43, 34, 26, 17, 10], ref: [72, 10] },
    { id: 'by_p0071', vendor: 'Chinese vendors', name: 'Beyotime BeyoColor 6.5–270 kDa (P0071/P0072)', zh: 'Beyotime 碧云天 BeyoColor 6.5–270 kDa (P0071/P0072)', sizes: [270, 175, 130, 95, 66, 52, 37, 30, 16, 6.5], ref: [270, 52, 30] },
    { id: 'by_p0075', vendor: 'Chinese vendors', name: 'Beyotime BeyoColor 10–170 kDa (P0075/P0076/P0077)', zh: 'Beyotime 碧云天 BeyoColor 10–170 kDa (P0075/P0076/P0077)', sizes: [170, 130, 100, 70, 55, 45, 35, 25, 15, 10], ref: [70, 15] },
    { id: 'by_p0776', vendor: 'Chinese vendors', name: 'Beyotime BeyoColor 10–250 kDa (P0776)', zh: 'Beyotime 碧云天 BeyoColor 10–250 kDa (P0776)', sizes: [250, 130, 100, 70, 50, 40, 30, 25, 20, 15, 10], ref: [70, 25] },
    { id: 'by_p0773', vendor: 'Chinese vendors', name: 'Beyotime BeyoColor 8–180 kDa (P0773)', zh: 'Beyotime 碧云天 BeyoColor 8–180 kDa (P0773)', sizes: [180, 130, 100, 70, 55, 43, 33, 25, 17, 8], ref: [70, 8] },
    { id: 'by_p0779', vendor: 'Chinese vendors', name: 'Beyotime BeyoColor 25–300 kDa (P0779)', zh: 'Beyotime 碧云天 BeyoColor 25–300 kDa (P0779)', sizes: [300, 250, 200, 160, 130, 100, 70, 45, 25], ref: [70, 25] },
    { id: 'by_p0771', vendor: 'Chinese vendors', name: 'Beyotime BeyoColor 2.7–40 kDa (P0771, Tricine)', zh: 'Beyotime 碧云天 BeyoColor 2.7–40 kDa (P0771, Tricine)', sizes: [40, 30, 25, 20, 15, 10, 6.5, 4.2, 2.7], ref: [40, 10] },
    { id: 'by_p0060', vendor: 'Chinese vendors', name: 'Beyotime Unstained 10–150 kDa (P0060)', zh: 'Beyotime 碧云天非预染 10–150 kDa (P0060)', sizes: [150, 95, 80, 66, 52, 42, 35, 25, 15, 10], ref: [] },
    { id: 'by_p0063', vendor: 'Chinese vendors', name: 'Beyotime Unstained 10–200 kDa (P0063)', zh: 'Beyotime 碧云天非预染 10–200 kDa (P0063)', sizes: [200, 150, 120, 100, 85, 70, 60, 50, 40, 30, 25, 20, 15, 10], ref: [50] },
    { id: 'tr_dm111', vendor: 'Chinese vendors', name: 'TransGen Blue Plus II (DM111)', zh: 'TransGen 全式金 Blue Plus II (DM111)', sizes: [120, 100, 70, 50, 40, 30, 25, 14], ref: [120, 50, 14] },
    { id: 'tr_dm141', vendor: 'Chinese vendors', name: 'TransGen Blue Plus V (DM141)', zh: 'TransGen 全式金 Blue Plus V (DM141)', sizes: [190, 140, 95, 70, 55, 43, 33, 26, 20, 15, 10], ref: [70, 20] },
    { id: 'tr_dm151', vendor: 'Chinese vendors', name: 'TransGen Blue Plus VI (DM151)', zh: 'TransGen 全式金 Blue Plus VI (DM151)', sizes: [250, 130, 100, 72, 50, 40, 30, 25, 20, 15, 10], ref: [72, 25] },
    { id: 'tr_dr201', vendor: 'Chinese vendors', name: 'TransGen ProteinRuler II Unstained (DR201)', zh: 'TransGen 全式金 ProteinRuler II 非预染 (DR201)', sizes: [120, 100, 80, 60, 50, 40, 30, 20, 12], ref: [50] },
    { id: 'sl_pr1910', vendor: 'Chinese vendors', name: 'Solarbio Rainbow 180 (PR1910)', zh: 'Solarbio 索莱宝 Rainbow 180 (PR1910)', sizes: [180, 135, 100, 75, 63, 48, 35, 25, 17, 11], ref: [75, 25] },
    { id: 'sl_pr1920', vendor: 'Chinese vendors', name: 'Solarbio Rainbow 245 (PR1920)', zh: 'Solarbio 索莱宝 Rainbow 245 (PR1920)', sizes: [245, 180, 135, 100, 75, 63, 48, 35, 25, 20, 17, 11], ref: [75, 25] },
    { id: 'sg_c610110', vendor: 'Chinese vendors', name: 'Sangon RealBand Marker II (C610110)', zh: 'Sangon 生工 RealBand Marker II (C610110)', sizes: [180, 130, 95, 72, 52, 41, 31, 25, 17, 10], ref: [72, 10] },
    { id: 'sg_c610210', vendor: 'Chinese vendors', name: 'Sangon RealBand Two-color 10–250 kDa (C610210)', zh: 'Sangon 生工 RealBand Two-color 10–250 kDa (C610210)', sizes: [250, 150, 100, 70, 50, 40, 35, 25, 20, 15, 10], ref: [70, 25] }
  ];
  const KEY = 'blotfig.customLadders';
  const FAV_KEY = 'blotfig.favLadders';
  function validCustom(list){
    if(!Array.isArray(list))return [];
    return list.flatMap(l=>{try{if(!l||!l.id||!Array.isArray(l.sizes))return [];return [{...l,name:String(l.name||'My marker'),sizes:parseSizes(l.sizes.join(' ')),custom:true,vendor:'Custom'}];}catch{return [];}});
  }
  function readLegacy(){try{return validCustom(JSON.parse(G.PrefStorage?.getItem(KEY)||'[]'));}catch{return [];}}
  function readFavs(){try{const raw=JSON.parse(G.PrefStorage?.getItem(FAV_KEY)||'[]');return Array.isArray(raw)?raw.filter(x=>typeof x==='string'):[];}catch{return [];}}
  let custom=readLegacy(),favIds=readFavs(),dbPromise=null,writeQueue=Promise.resolve(),durable=false;
  const removedIds=new Set();
  // IDs known to be in the last shared localStorage copy. If another tab's copy omits one of
  // these, it was deleted there; a local-only addition not yet persisted is kept.
  let syncedIds=new Set(custom.map(l=>l.id));
  const loadCustom=()=>custom;
  const changed=()=>G.dispatchEvent(new Event('blotfigure-markers-changed'));
  function merge(incoming){const map=new Map(incoming.filter(l=>!removedIds.has(l.id)).map(l=>[l.id,l]));for(const l of custom){if(removedIds.has(l.id))continue;const old=map.get(l.id);if(!old||(l.updatedAt||0)>=(old.updatedAt||0))map.set(l.id,l);}custom=[...map.values()];}
  function database(){
    if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Marker cache timeout')),3000);
      let r;try{r=G.indexedDB.open('blotfigure-markers',1);}catch(e){clearTimeout(timer);reject(e);return;}
      r.onupgradeneeded=()=>r.result.createObjectStore('catalog');
      r.onsuccess=()=>{clearTimeout(timer);r.result.onversionchange=()=>{r.result.close();dbPromise=null;};resolve(r.result);};
      r.onerror=r.onblocked=()=>{clearTimeout(timer);reject(r.error||new Error('Marker cache unavailable'));};
    });
    return dbPromise;
  }
  async function transaction(mode,value,favsValue,deleted){const db=await database();return new Promise((resolve,reject)=>{
    const tx=db.transaction('catalog',mode),st=tx.objectStore('catalog'),r=st.get('ladders'),rf=st.get('favorites');let result={ladders:undefined,favorites:undefined};
    r.onsuccess=()=>{
      if(mode==='readonly'){result.ladders=r.result;return;}
      // Merge inside the write transaction so another tab's imports cannot be lost, while honouring explicit deletes.
      const merged=new Map(validCustom(r.result).map(l=>[l.id,l]));
      for(const id of (deleted||[]))merged.delete(id);
      for(const l of value){if(deleted&&deleted.includes(l.id))continue;const old=merged.get(l.id);if(!old||(l.updatedAt||0)>=(old.updatedAt||0))merged.set(l.id,l);}
      result.ladders=[...merged.values()];st.put(result.ladders,'ladders');
    };
    rf.onsuccess=()=>{
      if(mode==='readonly'){result.favorites=rf.result;return;}
      if(Array.isArray(favsValue)){result.favorites=[...new Set(favsValue)];st.put(result.favorites,'favorites');}
    };
    tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(tx.error||new Error('Marker cache failed'));
  });}
  const ready=(async()=>{
    try{
      const r=await transaction('readonly');
      merge(validCustom(r?.ladders));
      if(Array.isArray(r?.favorites)&&r.favorites.length&&!favIds.length)favIds=[...new Set(r.favorites.filter(x=>typeof x==='string'))];
      if(custom.length||favIds.length)await transaction('readwrite',JSON.parse(JSON.stringify(custom)),favIds.slice());
      durable=true;
    }
    catch{durable=false;}
    if(custom.length)G.PrefStorage?.setItem(KEY,JSON.stringify(custom));
    if(favIds.length)G.PrefStorage?.setItem(FAV_KEY,JSON.stringify(favIds));
    syncedIds=new Set(custom.map(l=>l.id));
    changed();
  })();
  function persist(){
    G.PrefStorage?.setItem(KEY,JSON.stringify(custom));
    G.PrefStorage?.setItem(FAV_KEY,JSON.stringify(favIds));
    syncedIds=new Set(custom.map(l=>l.id));
    const delSnap=[...removedIds];
    writeQueue=writeQueue.catch(()=>{}).then(async()=>{
      await ready;
      try{const r=await transaction('readwrite',JSON.parse(JSON.stringify(custom)),favIds.slice(),delSnap);merge(r?.ladders||[]);durable=true;}catch{durable=false;}
      return durable||!!G.PrefStorage?.persistent;
    });return writeQueue;
  }
  G.addEventListener('storage',e=>{
    if(e.key===KEY){
      try{
        const remote=validCustom(JSON.parse(e.newValue||'[]')),remoteMap=new Map(remote.map(l=>[l.id,l]));
        const next=[];
        for(const l of custom){
          const r=remoteMap.get(l.id);
          if(r){next.push((l.updatedAt||0)>(r.updatedAt||0)?l:r);remoteMap.delete(l.id);}
          else if(!syncedIds.has(l.id))next.push(l); // added here concurrently; keep our local one
          else removedIds.add(l.id); // deleted in the other tab; do not resurrect it in our next save
        }
        for(const [id,l] of remoteMap){next.push(l);removedIds.delete(id);}
        custom=next;
        favIds=favIds.filter(id=>!removedIds.has(id));
        syncedIds=new Set(remote.map(l=>l.id));
        changed();
      }catch{}
    }
    if(e.key===FAV_KEY){try{const v=JSON.parse(e.newValue||'[]');if(Array.isArray(v)){favIds=[...new Set(v.filter(x=>typeof x==='string'))];changed();}}catch{}}
  });
  function parseSizes(raw) {
    const text=String(raw==null?'':raw).trim();
    const err=msg=>{throw new Error((G.L||(zh=>zh))(...msg));};
    if(!text)err(['请输入 0–2000 之间的分子量数字（kDa），以空格、逗号或换行分隔。','Enter molecular weights between 0 and 2000 kDa, separated by spaces, commas or new lines.']);
    const chunks=text.split(/[,，;；、+\n\/／|]+/).map(t=>t.trim()).filter(Boolean),tokens=[];
    for(const ch of chunks){
      const words=ch.split(/\s+/).filter(Boolean);
      for(let i=0;i<words.length;i++){
        if(/^\d+(?:\.\d+)?$/.test(words[i])&&/^(kbp|kb|bp|kda|kd|da)$/i.test(words[i+1]||''))tokens.push(words[i]+words[++i]);
        else tokens.push(words[i]);
      }
    }
    const vals=[];
    for(const tok of tokens){
      const m=tok.match(/^(\d+(?:\.\d+)?)\s*(kbp|kb|bp|kda|kd|da)?$/i);
      if(!m)err(['请输入 0–2000 之间的分子量数字，可带 kDa 或 Da 单位（如 250kDa, 15000 Da）。','Enter numbers between 0 and 2000 kDa; optional kDa or Da units are accepted (e.g. 250kDa, 15000 Da).']);
      const u=(m[2]||'').toLowerCase();
      if(u==='bp'||u==='kb'||u==='kbp')err(['BlotFigure 为蛋白印迹工具，请使用 kDa 或 Da（不支持 bp/kb）。','BlotFigure is for Western blots; use kDa or Da (bp/kb is not supported).']);
      const v=u==='da'?+m[1]/1000:+m[1];
      if(!(v>0&&v<=2000))err(['分子量必须在 0–2000 kDa 之间。','Molecular weights must be between 0 and 2000 kDa.']);
      vals.push(Math.round(v*1000)/1000);
    }
    const sizes=[...new Set(vals)].sort((a,b)=>b-a);
    if(!sizes.length)err(['请输入至少 1 个分子量数字。','Enter at least 1 molecular weight.']);
    if(sizes.length>100)err(['最多支持 100 条刻度','Up to 100 bands are supported']);
    return sizes;
  }
  function saveCustom(name, sizes, options={}) {
    sizes=parseSizes(sizes.join(' ')); name=String(name||'').trim() || (G.L|| (zh=>zh))('我的 Marker','My marker');
    const list=loadCustom(), old=list.find(l=>l.name===name && l.sizes.join(',')===sizes.join(',') && (l.ref||[]).join(',')===(options.ref||[]).join(',')), lad={id:options.id||old?.id||'c_'+Date.now()+'_'+Math.random().toString(36).slice(2,6),name,sizes,ref:(options.ref||[]).filter(k=>sizes.includes(k)),custom:true,vendor:'Custom',updatedAt:Date.now()};
    removedIds.delete(lad.id);
    custom=[...list.filter(l=>l.id!==lad.id),lad];persist();changed();return lad;
  }
  function deleteCustom(id) {
    if(!id||!custom.some(l=>l.id===id))return false;
    removedIds.add(id);
    custom=custom.filter(l=>l.id!==id);
    favIds=favIds.filter(x=>x!==id);
    persist();changed();return true;
  }
  function importDefinitions(definitions) {
    // Validate the entire import before mutating the catalogue. A project may have an older
    // definition under an ID already used locally: preserve both and remap only the import.
    if(!Array.isArray(definitions))throw new Error('Invalid marker definitions');
    const checked=definitions.map(l=>{
      if(!l?.custom||typeof l.id!=='string'||!Array.isArray(l.sizes))throw new Error('Invalid marker definition');
      const sizes=parseSizes(l.sizes.join(' '));
      return {...l,name:String(l.name||'My marker'),sizes,ref:[...new Set((l.ref||[]).map(Number).filter(k=>sizes.includes(k)))].sort((a,b)=>b-a)};
    });
    const remap=new Map(), staged=custom.slice(), signature=l=>JSON.stringify([l.name,l.sizes,(l.ref||[]).slice().sort((a,b)=>b-a)]);
    for(const l of checked){
      const previous=staged.find(x=>x.id===l.id)||L.find(x=>x.id===l.id), same=staged.find(x=>signature(x)===signature(l));
      if(remap.has(l.id)&&signature(staged.find(x=>x.id===remap.get(l.id)))!==signature(l))throw new Error('Conflicting definitions in one marker file');
      const id=same?.id||(previous?'c_'+Date.now()+'_'+Math.random().toString(36).slice(2,9):l.id);
      removedIds.delete(id);
      if(!same)staged.push({...l,id,custom:true,vendor:'Custom',updatedAt:Date.now()});
      remap.set(l.id,id);
    }
    if(checked.length){custom=staged;persist();changed();}
    return remap;
  }
  function parseImport(raw, filename='') {
    const txt=String(raw).trim();
    const lz=(zh,en)=>(G.L||(zh=>zh))(zh,en);
    if(txt.startsWith('{')||txt.startsWith('[')) {
      let data;
      try{data=JSON.parse(txt);}catch(e){throw new Error(lz('这个文件不是有效的 JSON，请检查内容后再导入。','This file is not valid JSON. Check it and try again.'));}
      const items=Array.isArray(data)?data:(data&&Array.isArray(data.ladders)?data.ladders:[data]);
      if(!items.length||items.some(l=>!l||typeof l!=='object'||!Array.isArray(l.sizes)))throw new Error(lz('文件里没有找到带分子量列表的自定义 Marker。','No custom Marker with a band-size list was found in this file.'));
      return items.map(l=>({name:l.name||filename.replace(/\.[^.]+$/,''),sizes:parseSizes((l.sizes||[]).join(' ')),ref:l.ref||[]}));
    }
    const lines=txt.split(/\r?\n/), header=lines[0].split(/[,;\t]/), sizeCol=header.findIndex(x=>/^(kda|size|sizes|分子量)$/i.test(x.trim()));
    const numbers=sizeCol>=0 ? lines.slice(1).filter(x=>x.trim()).map(x=>x.split(/[,;\t]/)[sizeCol]||'').join(' ') : txt;
    return [{name:filename.replace(/\.[^.]+$/,''),sizes:parseSizes(numbers),ref:[]}];
  }
  const all = () => loadCustom().concat(L);
  const get = id => all().find(l => l.id === id);
  const favorites = () => favIds.filter(id => get(id));
  const isFavorite = id => favorites().includes(id);
  function setFavorites(ids){favIds=[...new Set((ids||[]).filter(id=>get(id)))];persist();changed();}
  function toggleFavorite(id){if(!get(id))return false;if(isFavorite(id))favIds=favIds.filter(x=>x!==id);else favIds=[...favorites(),id];persist();changed();return isFavorite(id);}
  function ordered(){const favs=favorites().map(get).filter(Boolean);return favs.concat(all().filter(l=>!favs.some(x=>x.id===l.id)));}
  // the vendors in list order, each with its ladders (for grouped menus), in the interface language (custom
  // ladders saved by earlier versions say 自定义)
  const VENDOR_ZH = { 'Chinese vendors': '国内厂家', Custom: '我的 Marker', '自定义': '自定义', Other: '其他' };
  const vendorLabel = v => { const L = G.L || (zh => zh), en = v === '自定义' ? 'Custom' : v; return VENDOR_ZH[v] ? L(VENDOR_ZH[v], en) : v; };
  const groups = () => {
    const L = G.L || (zh => zh), out = [], favs = favorites().map(get).filter(Boolean);
    if (favs.length) out.push({ vendor: L('★ 常用 Marker', '★ Starred'), ladders: favs });
    all().forEach(l => { const v = vendorLabel(l.vendor || 'Other'); let g = out.find(x => x.vendor === v); if (!g) out.push(g = { vendor: v, ladders: [] }); g.ladders.push(l); });
    return out;
  };
  // a ladder's name on screen: Chinese vendors' with their Chinese brand in the Chinese interface; figures,
  // legends and logs always use the English .name
  const label = l => (l ? ((G.L || (zh => zh))(l.zh || l.name, l.name)) : '');

  // common loading controls / reference proteins (apparent kDa) for name suggestions
  const REF_PROTEINS = [
    ['GAPDH', 37], ['β-actin', 42], ['α-tubulin', 50], ['β-tubulin', 55], ['Vinculin', 124], ['HSP90', 90],
    ['Lamin B1', 68], ['Histone H3', 15], ['Total ERK1/2', 43], ['β-catenin', 92], ['PCNA', 36], ['Cofilin', 19]
  ];
  function suggest(kda) {
    if (!kda) return [];
    return REF_PROTEINS.map(([n, k]) => ({ n, d: Math.abs(Math.log(kda / k)) })).filter(o => o.d < 0.16).sort((a, b) => a.d - b.d).slice(0, 3).map(o => o.n);
  }
  const LOADING_RE = /gapdh|actin|tubulin|vinculin|lamin|histone|h3\b|hsp90|pcna|cofilin|total protein|ponceau|内参/i;

  G.ProteinLadders = { ready, flush:()=>writeQueue, custom:()=>JSON.parse(JSON.stringify(custom)), get persistent(){return durable||!!G.PrefStorage?.persistent;}, all, get, groups, ordered, favorites, setFavorites, isFavorite, toggleFavorite, label, saveCustom, deleteCustom, parseSizes, parseImport, importDefinitions, suggest, LOADING_RE };
})(window);
