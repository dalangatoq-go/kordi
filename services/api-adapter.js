/* Adapter REST untuk integrasi backend mendatang. Tidak aktif secara default. */
export function createApiAdapter({baseUrl='',getToken=()=>null}={}){
  const request=async(path,{method='GET',body,params}={})=>{
    if(!baseUrl)throw new Error('API_BASE_URL belum dikonfigurasi.');
    const headers={'Content-Type':'application/json'};const token=await getToken();if(token)headers.Authorization=`Bearer ${token}`;
    const query=params?`?${new URLSearchParams(Object.entries(params).filter(([,v])=>v!==undefined&&v!==null&&v!==''))}`:'';
    const response=await fetch(baseUrl+path+query,{method,headers,credentials:'include',body:body?JSON.stringify(body):undefined});
    const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.message||data.error?.message||`Permintaan gagal (${response.status}).`);return data.data??data;
  };
  const auth={login:credentials=>request('/auth/coordinator/login',{method:'POST',body:credentials}),activate:payload=>request('/auth/coordinator/activate',{method:'POST',body:payload}),logout:()=>request('/auth/logout',{method:'POST'})};
  const coordinator={dashboard:()=>request('/coordinator/dashboard'),profile:()=>request('/coordinator/profile'),updateProfile:data=>request('/coordinator/profile',{method:'PATCH',body:data})};
  const cadres={list:params=>request('/coordinator/cadres',{params}),detail:id=>request(`/coordinator/cadres/${encodeURIComponent(id)}`),register:payload=>request('/coordinator/cadres',{method:'POST',body:payload})};
  const activities={list:params=>request('/coordinator/activities',{params})};
  return {
    auth,coordinator,cadres,activities,
    login:auth.login,activateInvitation:auth.activate,logout:auth.logout,
    getDashboard:coordinator.dashboard,listCadres:cadres.list,getCadre:cadres.detail,registerCadre:cadres.register,
    getActivities:activities.list,getProfile:coordinator.profile,updateProfile:coordinator.updateProfile
  };
}
