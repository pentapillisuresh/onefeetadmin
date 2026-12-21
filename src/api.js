import axios from 'axios';
export const BASE=(import.meta.env.VITE_API_URL||'http://localhost:4000/api').replace(/\/$/,'');
const api=axios.create({baseURL:BASE,timeout:30000});
api.interceptors.request.use(config=>{const token=sessionStorage.getItem('onefeet_token');if(token)config.headers.Authorization=`Bearer ${token}`;return config});
api.interceptors.response.use(r=>r,err=>{if(err.response?.status===401&&sessionStorage.getItem('onefeet_token')){sessionStorage.removeItem('onefeet_token');sessionStorage.removeItem('onefeet_user');window.dispatchEvent(new Event('onefeet:expired'))}return Promise.reject(err)});
export const message=e=>e.response?.data?.message||e.response?.data?.error||e.message||'Request failed';
export const downloadFile=async(id,name)=>{const r=await api.get(`/manage/documents/${id}/download`,{responseType:'blob'});const u=URL.createObjectURL(r.data);const a=document.createElement('a');a.href=u;a.download=name||'document';a.click();URL.revokeObjectURL(u)};
export default api;
