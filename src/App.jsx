import React,{useState,useEffect} from 'react';
import {Routes,Route,Navigate,useNavigate} from 'react-router-dom';
import api from './api.js';
import Login from './pages/Login.jsx';
import {Shell} from './layouts/AdminShell.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Companies from './pages/Companies.jsx';
import Ventures from './pages/Ventures.jsx';
import VentureDetail from './pages/VentureDetail.jsx';
import Plots from './pages/Plots.jsx';
import Layouts from './pages/Layouts.jsx';
import Documents from './pages/Documents.jsx';
import Workflow from './pages/Workflow.jsx';
import Reports from './pages/Reports.jsx';
import Notifications from './pages/Notifications.jsx';
import Audit from './pages/Audit.jsx';
import MapStudio from './pages/MapStudio.jsx';
import CadStudio from './pages/CadStudio.jsx';
import Settings from './pages/Settings.jsx';

export default function App(){
 const [user,setUser]=useState(()=>{try{return JSON.parse(sessionStorage.getItem('onefeet_user')||'null')}catch{return null}});
 const nav=useNavigate();
 useEffect(()=>{const handler=()=>{sessionStorage.removeItem('onefeet_token');sessionStorage.removeItem('onefeet_user');setUser(null);nav('/login')};window.addEventListener('onefeet:expired',handler);return()=>window.removeEventListener('onefeet:expired',handler)},[nav]);
 useEffect(()=>{if(!user)return;api.get('/auth/me').then(r=>{if(r.data.user?.role!=='super_admin'){logout()}else{setUser(r.data.user);sessionStorage.setItem('onefeet_user',JSON.stringify(r.data.user))}}).catch(()=>logout())},[]);
 function logout(){sessionStorage.removeItem('onefeet_token');sessionStorage.removeItem('onefeet_user');setUser(null);nav('/login')}
 if(!user)return <Routes><Route path="/login" element={<Login onLogin={u=>{setUser(u);nav('/dashboard')}}/>}/><Route path="*" element={<Navigate to="/login" replace/>}/></Routes>;
 return <Shell user={user} onLogout={logout}><Routes>
  <Route path="/dashboard" element={<Dashboard/>}/>
  <Route path="/companies" element={<Companies/>}/>
  <Route path="/ventures" element={<Ventures/>}/>
  <Route path="/ventures/:id" element={<VentureDetail/>}/>
  <Route path="/plots" element={<Plots/>}/>
  <Route path="/layouts" element={<Layouts/>}/>
  <Route path="/cad-import" element={<CadStudio/>}/>
  <Route path="/map-studio" element={<MapStudio/>}/>
  <Route path="/documents" element={<Documents/>}/>
  <Route path="/enquiries" element={<Workflow kind="enquiries"/>}/>
  <Route path="/site-visits" element={<Workflow kind="site-visits"/>}/>
  <Route path="/bookings" element={<Workflow kind="bookings"/>}/>
  <Route path="/reports" element={<Reports/>}/>
  <Route path="/notifications" element={<Notifications/>}/>
  <Route path="/audit-logs" element={<Audit/>}/>
  <Route path="/settings" element={<Settings/>}/>
  <Route path="*" element={<Navigate to="/dashboard" replace/>}/>
 </Routes></Shell>;
}
