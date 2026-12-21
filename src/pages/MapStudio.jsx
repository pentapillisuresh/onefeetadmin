import React,{useEffect,useMemo,useRef,useState} from 'react';
import {MapPinned,Layers,LocateFixed,RefreshCcw,Save,ShieldAlert,ExternalLink,Map,CheckCircle2} from 'lucide-react';
import DemoVectorMap from '../components/DemoVectorMap.jsx';
import api,{message} from '../api.js';
import {toast} from 'sonner';
import {Header,Button,Empty,Loading,ErrorBox,Status,useFetch} from '../components/ui.jsx';
import {readGeometry,statusColors} from '../lib/geo.js';

let googlePromise;
function loadGoogle(key){
 if(window.google?.maps)return Promise.resolve(window.google.maps);
 if(!key)return Promise.reject(new Error('Set VITE_GOOGLE_MAPS_API_KEY in .env to enable Google Satellite.'));
 if(googlePromise)return googlePromise;
 googlePromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src=`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly`;
  script.async=true;script.onload=()=>window.google?.maps?resolve(window.google.maps):reject(new Error('Google Maps did not initialize'));
  script.onerror=()=>reject(new Error('Unable to load Google Maps; check your API key and network.'));
  document.head.appendChild(script);
 }).catch(e=>{googlePromise=null;throw e});
 return googlePromise;
}
function toLngLat(p){return {lat:Number(p[1]),lng:Number(p[0])}}
function geometryPaths(geometry){
 if(geometry?.type==='Polygon')return geometry.coordinates?.map(ring=>ring.map(toLngLat))||[];
 return [];
}
export default function MapStudio(){
 const ventures=useFetch('/manage/ventures?limit=100');
 const [ventureId,setVentureId]=useState('');
 const detail=useFetch(ventureId?`/manage/ventures/${ventureId}`:null);
 const plots=useFetch(ventureId?`/manage/ventures/${ventureId}/plots`:null);
 const layouts=useFetch(ventureId?`/manage/ventures/${ventureId}/layouts`:null);
 const [focusPlot,setFocusPlot]=useState(null);
 const [showPlots,setShowPlots]=useState(true);
 const [center,setCenter]=useState({lat:'17.6868',lng:'83.2185'});
 const [saving,setSaving]=useState(false);
 const [mapError,setMapError]=useState('');
 const [mapReady,setMapReady]=useState(false);
 const mapDiv=useRef(null),mapObj=useRef(null),polyRefs=useRef([]),markerRef=useRef(null);
 const key=import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
 const v=detail.data?.data;
 const records=useMemo(()=>plots.data?.data||[],[plots.data]);
 useEffect(()=>{if(v)setCenter({lat:v.latitude??'17.6868',lng:v.longitude??'83.2185'})},[v?.id,v?.latitude,v?.longitude]);
 useEffect(()=>{if(!mapDiv.current||!key)return;let cancelled=false;
  loadGoogle(key).then(maps=>{if(cancelled)return;const latitude=Number(center.lat)||17.6868,longitude=Number(center.lng)||83.2185;
   mapObj.current=new maps.Map(mapDiv.current,{center:{lat:latitude,lng:longitude},zoom:v?.latitude?17:12,mapTypeId:'hybrid',mapTypeControl:true,streetViewControl:false,fullscreenControl:true,tilt:0});
   markerRef.current=new maps.Marker({map:mapObj.current,position:{lat:latitude,lng:longitude},draggable:true,title:'Venture center (approximate)'});
   markerRef.current.addListener('dragend',()=>{const pos=markerRef.current.getPosition();setCenter({lat:pos.lat().toFixed(7),lng:pos.lng().toFixed(7)})});
   mapObj.current.addListener('click',event=>{setCenter({lat:event.latLng.lat().toFixed(7),lng:event.latLng.lng().toFixed(7)});markerRef.current?.setPosition(event.latLng)});setMapReady(true);
  }).catch(e=>!cancelled&&setMapError(e.message));return()=>{cancelled=true;polyRefs.current.forEach(p=>p.setMap(null));polyRefs.current=[];markerRef.current?.setMap(null);mapObj.current=null;setMapReady(false)};
 },[key]);
 useEffect(()=>{if(!mapObj.current||!v)return;const p={lat:Number(v.latitude)||17.6868,lng:Number(v.longitude)||83.2185};mapObj.current.panTo(p);mapObj.current.setZoom(17);markerRef.current?.setPosition(p)},[v?.id]);
 useEffect(()=>{if(!mapReady||!mapObj.current||!window.google?.maps)return;polyRefs.current.forEach(p=>p.setMap(null));polyRefs.current=[];if(!showPlots)return;
  const bounds=new window.google.maps.LatLngBounds();let count=0;
  records.forEach(plot=>{const geo=readGeometry(plot.geometry_geojson);const paths=geometryPaths(geo);if(!paths.length)return;
   const polygon=new window.google.maps.Polygon({paths,strokeColor:Number(focusPlot)===Number(plot.id)?'#1d4ed8':'#fff',strokeWeight:Number(focusPlot)===Number(plot.id)?4:1,strokeOpacity:1,fillColor:statusColors[plot.status]||'#64748b',fillOpacity:.68,map:mapObj.current});
   polygon.addListener('click',()=>setFocusPlot(plot.id));polyRefs.current.push(polygon);paths.flat().forEach(pt=>bounds.extend(pt));count++;
  });if(count && !focusPlot)mapObj.current.fitBounds(bounds,40);
  return()=>{polyRefs.current.forEach(p=>p.setMap(null));polyRefs.current=[]};
 },[records,showPlots,focusPlot,mapReady]);
 async function saveCenter(){if(!ventureId)return;const lat=Number(center.lat),lng=Number(center.lng);if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180){toast.error('Enter valid latitude and longitude');return}setSaving(true);try{await api.patch(`/manage/ventures/${ventureId}`,{latitude:lat,longitude:lng});toast.success('Venture map center saved');detail.refresh()}catch(e){toast.error(message(e))}finally{setSaving(false)}}
 return <>
  <Header eyebrow="GEOSPATIAL WORKSPACE" title="Map Studio" subtitle="Inspect published/imported plot polygons and set the venture map location. CAD conversion and georeferencing are separate backend stages." action={<Button variant="outline" onClick={()=>{ventures.refresh();detail.refresh();plots.refresh();layouts.refresh()}}><RefreshCcw size={15}/> Refresh</Button>}/>
  <div className="panel p-5 mb-5 flex flex-wrap gap-3 items-center justify-between">
   <div className="flex-1 min-w-[220px]"><label className="label">Select venture</label><select className="input" value={ventureId} onChange={e=>{setVentureId(e.target.value);setFocusPlot(null)}}><option value="">Choose a venture</option>{(ventures.data?.data||[]).map(x=><option key={x.id} value={x.id}>{x.name} · {x.company_name}</option>)}</select></div>
   <div className="flex gap-3 items-center self-end"><label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={showPlots} onChange={e=>setShowPlots(e.target.checked)}/> Show polygons</label>{v&&<Status value={v.publication_status}/>}</div>
  </div>
  {!ventureId?<div className="panel"><Empty title="Choose a venture to open its map" description="Existing ventures are loaded from MySQL; no sample plots or locations will be created."/></div>:<div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5">
   <div className="panel overflow-hidden relative min-h-[490px]">
    {key?<div ref={mapDiv} className="h-[590px] w-full"/>:<div className="relative h-[590px]"><DemoVectorMap tileBackground={import.meta.env.VITE_OSM_DEMO_TILES==='true'} ventures={v?[v]:[]} focusedVenture={v} onVentureSelect={()=>{}} onPlotSelect={setFocusPlot} selectedPlotIds={focusPlot?[Number(focusPlot)]:[]} showLayout={showPlots} canLoadPlots={true} featuresOverride={records.filter(p=>readGeometry(p.geometry_geojson)?.type==='Polygon').map(p=>({id:p.id,properties:{plotId:p.id,plotNumber:p.plot_number,status:p.status,labelLat:p.label_lat,labelLng:p.label_lng},geometry:readGeometry(p.geometry_geojson)}))} linework={(layouts.data?.data||[]).find(l=>l.alignment_metadata?.demo)?.alignment_metadata?.linework||[]}/></div>}
    {mapError&&<div className="absolute bottom-5 left-5 right-5 rounded-xl bg-white/95 border border-rose-200 text-rose-700 p-4 text-sm">{mapError}</div>}
   </div>
   <div className="space-y-5">
    <div className="panel p-5"><h3 className="font-bold text-[#17392e] mb-1">Venture coordinates</h3><p className="text-xs text-slate-500 mb-4">Drag the map marker or click the location. The saved point is the venture center—not surveyed plot geometry.</p><div className="grid grid-cols-2 gap-3"><label className="label">Latitude<input type="number" step="any" className="input mt-1" value={center.lat} onChange={e=>setCenter(p=>({...p,lat:e.target.value}))}/></label><label className="label">Longitude<input type="number" step="any" className="input mt-1" value={center.lng} onChange={e=>setCenter(p=>({...p,lng:e.target.value}))}/></label></div><div className="mt-4"><Button onClick={saveCenter} loading={saving}><Save size={15}/> Save coordinates</Button></div></div>
    <div className="panel p-5"><h3 className="font-bold text-[#17392e]">Plot inventory</h3><p className="text-sm text-slate-500 my-2">{records.length} plots loaded from MySQL · {records.filter(x=>readGeometry(x.geometry_geojson)?.type==='Polygon').length} mapped polygons</p><div className="max-h-56 overflow-auto divide-y">{records.filter(x=>readGeometry(x.geometry_geojson)?.type==='Polygon').slice(0,100).map(p=><button key={p.id} onClick={()=>setFocusPlot(p.id)} className={`w-full flex items-center justify-between gap-2 py-2 text-sm ${Number(focusPlot)===Number(p.id)?'text-emerald-700 font-bold':'text-slate-600'}`}><span>Plot {p.plot_number}</span><Status value={p.status}/></button>)}</div>{!records.length&&<p className="text-sm text-slate-400">No plot records yet.</p>}</div>
    {records.find(p=>Number(p.id)===Number(focusPlot))&&(()=>{const p=records.find(p=>Number(p.id)===Number(focusPlot));return <div className="panel p-5 space-y-2"><h3 className="font-bold">Selected plot {p.plot_number}</h3><Status value={p.status}/><p className="text-sm">Area: {p.area_sq_yards??'Not entered'} sq yd</p><p className="text-sm">Rate: {p.price_per_sq_yard==null?'Not entered':`₹${p.price_per_sq_yard}`}</p><p className="text-sm">Total: {p.total_price==null?'Not entered':`₹${p.total_price}`}</p><a href={`/plots?venture=${ventureId}`} className="text-sm underline text-emerald-700">Manage plot inventory</a></div>})()}
    <div className="panel p-5"><h3 className="font-bold text-[#17392e]">Layout versions</h3><div className="mt-3 space-y-2">{(layouts.data?.data||[]).map(l=><div key={l.id} className="flex justify-between items-center text-sm"><span>Version {l.version_no}</span><Status value={l.status}/></div>)}</div>{!layouts.data?.data?.length&&<p className="text-sm text-slate-400 mt-2">No layout versions available.</p>}</div>
    <div className="rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 p-4 text-xs leading-6"><ShieldAlert size={18} className="mb-2"/> This screen does not generate coordinates from CAD, split/merge polygons, or claim survey accuracy. Those tools require the CAD georeferencing processor and versioned geometry editor.</div>
   </div>
  </div>}
 </>;
}
