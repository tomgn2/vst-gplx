'use client';
import {createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';

const Session=createContext(null);
export const useSession=()=>useContext(Session);

export function SessionProvider({children}){
  // undefined: chưa xác định phiên, null: đã xác nhận khách.
  const [user,setUser]=useState(undefined);
  const sequence=useRef(0);
  const refresh=useCallback(async()=>{
    const request=++sequence.current;
    try{
      const res=await fetch('/api/v1/session',{cache:'no-store'});
      if(!res.ok)throw Error();
      const next=await res.json();
      if(request===sequence.current)setUser(next);
    }catch{
      if(request===sequence.current)setUser(current=>current===undefined?null:current);
    }
  },[]);
  useEffect(()=>{
    refresh();
    const resume=e=>{if(e.persisted)refresh();};
    const timer=window.setInterval(()=>{if(!document.hidden)refresh();},300000);
    window.addEventListener('pageshow',resume);
    window.addEventListener('focus',refresh);
    return ()=>{
      window.clearInterval(timer);
      window.removeEventListener('pageshow',resume);
      window.removeEventListener('focus',refresh);
    };
  },[refresh]);
  function updatePhoto(avatar){
    sequence.current++;
    setUser(current=>current&&{...current,avatar});
  }
  return <Session.Provider value={{user,refresh,updatePhoto}}>{children}</Session.Provider>;
}
