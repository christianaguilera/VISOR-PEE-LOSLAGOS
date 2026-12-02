(() => {
  const $ = id => document.getElementById(id);
  const state = { records: [], features: [], filtered: [], visibleFeatures: [], layer: null, map: null, selected: null, selectedLayer: null };
  const fmt = (n, d=2) => Number(n || 0).toLocaleString('es-CL',{minimumFractionDigits:d,maximumFractionDigits:d});
  const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const techniqueClass = t => /corta combustible/i.test(t) ? 'fcc' : /cortafuegos/i.test(t) ? 'fc' : /libre de vegetación/i.test(t) ? 'flv' : 'other';
  const color = t => ({fcc:'#e39a31',fc:'#c74e45',flv:'#278b70',other:'#52758e'}[techniqueClass(t)]);
  function initMap(){
    state.map = L.map('map',{scrollWheelZoom:true}).setView([-41.65,-73.15],7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(state.map);
  }
  async function loadFeatures(){ const r=await fetch(PEE_CONFIG.GEOJSON_PATH); if(!r.ok)throw Error('No se pudo cargar el GeoJSON'); return (await r.json()).features || []; }
  async function loadRecords(){
    if(PEE_CONFIG.DATA_ENDPOINT){
      try { const data=await jsonp(PEE_CONFIG.DATA_ENDPOINT); if(data && Array.isArray(data.records)) return {records:data.records,updatedAt:data.updatedAt,source:'Google Sheets'}; throw Error('Respuesta no válida del endpoint'); }
      catch(e){ console.warn('No se pudo consultar Google Sheets:',e); if(!PEE_CONFIG.USE_DEMO_WHEN_OFFLINE)throw e; }
    }
    const r=await fetch(PEE_CONFIG.DEMO_JSON_PATH); if(!r.ok)throw Error('No se pudo cargar el conjunto de demostración'); const d=await r.json(); return {...d,source:'Datos de demostración'};
  }
  function jsonp(url){ return new Promise((resolve,reject)=>{const cb='peeCallback_'+Date.now()+'_'+Math.floor(Math.random()*10000);const script=document.createElement('script');const timer=setTimeout(()=>{cleanup();reject(Error('Tiempo de espera agotado al consultar Google Sheets'));},15000);function cleanup(){clearTimeout(timer);delete window[cb];script.remove();}window[cb]=data=>{cleanup();resolve(data)};script.onerror=()=>{cleanup();reject(Error('No fue posible acceder al endpoint'))};script.src=url+(url.includes('?')?'&':'?')+'callback='+cb;document.head.appendChild(script);});}
  function matchRecord(code){ return state.records.find(r=>String(r.codigo).trim()===String(code).trim()); }
  function featureStyle(feature){const r=matchRecord(feature.properties.codigo);return {color:color(r?.tecnica),weight:2,opacity:.9,fillColor:color(r?.tecnica),fillOpacity:.36};}
  function renderMap(){
    if(state.selected)clearSelection();
    if(state.layer)state.map.removeLayer(state.layer);
    const selectedCodes=new Set(state.filtered.map(r=>String(r.codigo)));
    state.visibleFeatures=state.features.filter(f=>selectedCodes.has(String(f.properties.codigo)) || !matchRecord(f.properties.codigo));
    state.layer=L.geoJSON({type:'FeatureCollection',features:state.visibleFeatures},{style:featureStyle,onEachFeature:(f,l)=>{
      const code=f.properties.codigo, rec=matchRecord(code), name=f.properties.nombre || code;
      l.bindPopup(`<b>${esc(name)}</b><br>${rec?esc(rec.comuna+' · '+rec.provincia):'Geometría sin registro asociado'}<br>${rec?esc(rec.tecnica):''}`);
      l.on('click',()=>selectFeature(f,l));
    }}).addTo(state.map);
    if(state.layer.getLayers().length){const b=state.layer.getBounds();if(b.isValid())state.map.fitBounds(b.pad(.08),{maxZoom:13});}
    $('kpi-geoms').textContent=state.layer.getLayers().length.toLocaleString('es-CL');
    $('map-summary').textContent=`${state.layer.getLayers().length} geometrías mostradas · ${state.filtered.length} proyectos filtrados`;
    if(state.selected && !state.visibleFeatures.includes(state.selected)) clearSelection();
  }
  function selectFeature(feature,layer){
    if(state.selectedLayer && state.layer)state.layer.resetStyle(state.selectedLayer);
    state.selected=feature;state.selectedLayer=layer;
    if(layer.setStyle)layer.setStyle({color:'#162f49',weight:4,fillColor:'#f5cf52',fillOpacity:.58});
    $('selection-label').textContent=`Seleccionada: ${feature.properties.nombre || feature.properties.codigo}`;
    $('download-selected-kmz').disabled=false;$('download-selected-shp').disabled=false;
    showDetail(matchRecord(feature.properties.codigo),feature);
  }
  function clearSelection(){
    if(state.selectedLayer && state.layer)state.layer.resetStyle(state.selectedLayer);
    state.selected=null;state.selectedLayer=null;
    $('selection-label').textContent='Ninguna geometría seleccionada';
    $('download-selected-kmz').disabled=true;$('download-selected-shp').disabled=true;
  }
  function renderFilters(){
    const fill=(id,values,placeholder)=>{const el=$(id),old=el.value;el.innerHTML=`<option value="">${placeholder}</option>`+[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')).map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');el.value=old;};
    fill('province-filter',state.records.map(r=>r.provincia),'Todas las provincias');
    fill('commune-filter',state.records.map(r=>r.comuna),'Todas las comunas');
    fill('tech-filter',state.records.map(r=>r.tecnica),'Todas las técnicas');
  }
  function applyFilters(){
    const p=$('province-filter').value,c=$('commune-filter').value,t=$('tech-filter').value,q=$('search-input').value.trim().toLowerCase();
    state.filtered=state.records.filter(r=>(!p||r.provincia===p)&&(!c||r.comuna===c)&&(!t||r.tecnica===t)&&(!q||`${r.codigo} ${r.comuna} ${r.provincia}`.toLowerCase().includes(q)));
    const ha=state.filtered.reduce((s,r)=>s+Number(r.superficieHa||0),0),m2=state.filtered.reduce((s,r)=>s+Number(r.superficieM2||0),0);
    $('kpi-projects').textContent=state.filtered.length.toLocaleString('es-CL');$('kpi-ha').textContent=fmt(ha,4);$('kpi-m2').textContent=fmt(m2,0);
    $('table-count').textContent=`${state.filtered.length} registros encontrados`;
    $('projects-body').innerHTML=state.filtered.length?state.filtered.map(r=>`<tr data-code="${esc(r.codigo)}"><td><strong>${esc(r.codigo)}</strong></td><td>${esc(r.provincia)}</td><td>${esc(r.comuna)}</td><td><span class="tag">${esc(r.tecnica)}</span></td><td class="numeric">${fmt(r.superficieHa,4)}</td><td>${esc(r.fechaTermino||'—')}</td></tr>`).join(''):'<tr><td colspan="6">No hay proyectos para los filtros seleccionados.</td></tr>';
    $('projects-body').querySelectorAll('tr[data-code]').forEach(tr=>tr.addEventListener('click',()=>{const rec=state.records.find(r=>String(r.codigo)===tr.dataset.code);const feat=state.features.find(f=>String(f.properties.codigo)===tr.dataset.code);showDetail(rec,feat);if(feat){const l=state.layer.getLayers().find(x=>x.feature===feat);if(l){state.map.fitBounds(l.getBounds?l.getBounds():state.map.getBounds());l.openPopup();}}}));
    renderMap();
  }
  function showDetail(rec,feature){
    const code=rec?.codigo || feature?.properties?.codigo || 'Geometría';$('detail-title').textContent=`Proyecto ${code}`;
    const rows=rec?[['Provincia',rec.provincia],['Comuna',rec.comuna],['Técnica',rec.tecnica],['Superficie',`${fmt(rec.superficieM2,0)} m²`],['Superficie',`${fmt(rec.superficieHa,4)} ha`],['Fecha inicio',rec.fechaInicio||'—'],['Fecha término',rec.fechaTermino||'—'],['Duración',rec.duracionDias?`${rec.duracionDias} días`:'—'],['Apoyo municipal',rec.apoyoMunicipal||'Sin dato'],['Apoyo DEPRIF',rec.apoyoDeprif||'Sin dato']]:[['Estado','Geometría sin proyecto asociado'],['Identificador',feature?.properties?.nombre||code]];
    $('detail-content').innerHTML=`<div class="detail-grid">${rows.map(([k,v])=>`<div class="detail-item"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('')}</div>`;$('detail-panel').classList.add('open');state.selected=code;
  }
  async function refresh(){ $('data-status').textContent='Actualizando…';$('refresh-btn').disabled=true;try{const [data,features]=await Promise.all([loadRecords(),loadFeatures()]);state.records=data.records||[];state.features=features;renderFilters();applyFilters();$('data-status').textContent=data.source==='Google Sheets'?'Datos conectados · Google Sheets':'Modo demostración · conectar Sheets';$('last-updated').textContent=`Fuente: ${data.source} · Actualizado: ${data.updatedAt||'sin fecha'}`;}catch(e){$('data-status').textContent='Error de carga';$('map-summary').textContent=e.message;console.error(e);}finally{$('refresh-btn').disabled=false;}}
  function exportName(prefix,ext){const d=new Date(),s=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('');return `${prefix}_PEE_${s}.${ext}`;}
  function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
  function xmlEscape(v){return String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));}
  const kmlCoords=cs=>cs.map(c=>`${c[0]},${c[1]}${c.length>2?','+c[2]:''}`).join(' ');
  function kmlGeometry(g){if(!g)return '';if(g.type==='Point')return `<Point><coordinates>${kmlCoords([g.coordinates])}</coordinates></Point>`;if(g.type==='LineString')return `<LineString><tessellate>1</tessellate><coordinates>${kmlCoords(g.coordinates)}</coordinates></LineString>`;if(g.type==='MultiLineString')return `<MultiGeometry>${g.coordinates.map(c=>kmlGeometry({type:'LineString',coordinates:c})).join('')}</MultiGeometry>`;if(g.type==='Polygon'){const r=g.coordinates||[];if(!r.length)return '';return `<Polygon><outerBoundaryIs><LinearRing><coordinates>${kmlCoords(r[0])}</coordinates></LinearRing></outerBoundaryIs>${r.slice(1).map(x=>`<innerBoundaryIs><LinearRing><coordinates>${kmlCoords(x)}</coordinates></LinearRing></innerBoundaryIs>`).join('')}</Polygon>`;}if(g.type==='MultiPolygon')return `<MultiGeometry>${g.coordinates.map(c=>kmlGeometry({type:'Polygon',coordinates:c})).join('')}</MultiGeometry>`;if(g.type==='GeometryCollection')return `<MultiGeometry>${g.geometries.map(kmlGeometry).join('')}</MultiGeometry>`;return '';}
  async function downloadKmz(features,prefix){if(!features.length)throw Error('No hay geometrías para exportar.');if(typeof JSZip==='undefined')throw Error('No se pudo cargar JSZip. Revisa tu conexión.');const placemarks=features.map(f=>{const p=f.properties||{},desc=Object.entries(p).map(([k,v])=>`${k}: ${v}`).join(' | ');return `<Placemark><name>${xmlEscape(p.nombre||p.codigo||'Intervención')}</name><description>${xmlEscape(desc)}</description>${kmlGeometry(f.geometry)}</Placemark>`;}).join('');const kml=`<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xmlEscape(prefix)} · Visor PEE</name>${placemarks}</Document></kml>`;const zip=new JSZip();zip.file('doc.kml',kml);const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE'});downloadBlob(blob,exportName(prefix,'kmz'));}
  function flattenFeatures(features){const out=[];features.forEach(f=>{if(f.geometry?.type==='GeometryCollection')f.geometry.geometries.forEach(g=>out.push({type:'Feature',properties:{...f.properties},geometry:g}));else out.push(f);});return out;}
  async function downloadShp(features,prefix){if(!features.length)throw Error('No hay geometrías para exportar.');if(typeof shpwrite==='undefined'||typeof shpwrite.zip!=='function')throw Error('No se pudo cargar el exportador SHP. Revisa tu conexión.');const compatible=flattenFeatures(features).filter(f=>['Polygon','MultiPolygon','LineString','MultiLineString','Point'].includes(f.geometry?.type));if(!compatible.length)throw Error('No hay geometrías compatibles con Shapefile.');const geojson={type:'FeatureCollection',features:compatible};const result=shpwrite.zip(geojson,{folder:'PEE_intervenciones',outputType:'arraybuffer',types:{point:'puntos',polygon:'poligonos',line:'lineas'}});const blob=result instanceof Blob?result:new Blob([result],{type:'application/zip'});downloadBlob(blob,exportName(prefix,'zip'));}
  async function runExport(kind,scope){const features=scope==='selected'?(state.selected?[state.selected]:[]):state.visibleFeatures;const prefix=scope==='selected'?'seleccion':'geometrias_visibles';const ids=['download-selected-kmz','download-selected-shp','download-visible-kmz','download-visible-shp'];ids.forEach(id=>$(id).disabled=true);$('data-status').textContent='Preparando descarga…';try{if(kind==='kmz')await downloadKmz(features,prefix);else await downloadShp(features,prefix);$('data-status').textContent=`Descarga ${kind.toUpperCase()} preparada`;}catch(e){console.error(e);$('data-status').textContent='Error de exportación';alert(e.message||'No se pudo exportar.');}finally{$('download-selected-kmz').disabled=!state.selected;$('download-selected-shp').disabled=!state.selected;$('download-visible-kmz').disabled=false;$('download-visible-shp').disabled=false;}}
  function bind(){['province-filter','commune-filter','tech-filter','search-input'].forEach(id=>$(id).addEventListener('input',applyFilters));$('refresh-btn').addEventListener('click',refresh);$('reset-map').addEventListener('click',()=>{state.map.setView([-41.65,-73.15],7);});$('close-detail').addEventListener('click',()=>$('detail-panel').classList.remove('open'));$('download-selected-kmz').addEventListener('click',()=>runExport('kmz','selected'));$('download-selected-shp').addEventListener('click',()=>runExport('shp','selected'));$('download-visible-kmz').addEventListener('click',()=>runExport('kmz','visible'));$('download-visible-shp').addEventListener('click',()=>runExport('shp','visible'));}
  initMap();bind();refresh();
})();
