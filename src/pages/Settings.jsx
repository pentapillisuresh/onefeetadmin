import React,{useState} from 'react';
import {Server,ShieldCheck,Map,ExternalLink,RefreshCcw,CheckCircle2,AlertCircle} from 'lucide-react';
import api,{BASE,message} from '../api.js';
import {Header,Button} from '../components/ui.jsx';
export default function Settings(){
 const [result,setResult]=useState(null),[loading,setLoading]=useState(false);
 async function test(){setLoading(true);try{const {data}=await api.get('/health');setResult({ok:true,text:data?.ok?'1Feet API is reachable':'API responded; check server status'})}catch(e){setResult({ok:false,text:message(e)})}finally{setLoading(false)}}
 return <><Header eyebrow="CONFIGURATION" title="Platform settings" subtitle="Read-only environment and integration diagnostics. Credentials remain on the server."/>
  <div className="grid lg:grid-cols-2 gap-5">
   <section className="panel p-6"><Server className="text-emerald-700"/><h2 className="font-bold text-lg mt-4">Express API</h2><p className="text-sm text-slate-500 mt-1">{BASE}</p><Button variant="outline" loading={loading} onClick={test}><RefreshCcw size={15}/> Test health endpoint</Button>{result&&<p className={`mt-4 text-sm ${result.ok?'text-emerald-700':'text-rose-700'}`}>{result.text}</p>}</section>
   <section className="panel p-6"><Map className="text-emerald-700"/><h2 className="font-bold text-lg mt-4">Google Maps</h2><p className="text-sm text-slate-500 mt-1">{import.meta.env.VITE_GOOGLE_MAPS_API_KEY?'Browser key configured':'Browser key not configured'}</p><p className="text-xs text-slate-400 mt-4">Add VITE_GOOGLE_MAPS_API_KEY to your frontend .env to activate Map Studio. Never paste MySQL passwords or backend JWT secrets here.</p></section>
   <section className="panel p-6 lg:col-span-2"><ShieldCheck className="text-emerald-700"/><h2 className="font-bold text-lg mt-4">Admin access</h2><p className="text-sm text-slate-500 mt-1">Only users with role super_admin are allowed into this dashboard. API permissions are additionally enforced in Express.</p><p className="text-xs text-slate-400 mt-4">Your current backend has no admin password-reset, staff assignment, or settings-update endpoint. These controls are intentionally not displayed as fake actions.</p></section>
  </div></>;
}
