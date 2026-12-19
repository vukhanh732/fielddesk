import { useEffect, useState } from "react";
import { ArrowUpRight, Laptop } from "lucide-react";
type Desk = {
  devices: {tag:string;model:string;state:string}[];
  custody: {tag:string;employee:string;ended:string|null}[];
  people: {id:string;name:string}[];
};
export function Custody({tag}:{tag:string}){
 const [desk,set]=useState<Desk|null>()
 useEffect(()=>{
   const controller=new AbortController()
   fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:controller.signal})
     .then(r=>r.json()).then(data=>set(data.state??null)).catch(()=>{if(!controller.signal.aborted)set(null)})
   return ()=>controller.abort()
 },[])
 const device=desk?.devices.find(d=>d.tag===tag)
 const assignment=desk?.custody.find(c=>c.tag===tag&&!c.ended)
 const person=desk?.people.find(p=>p.id===assignment?.employee)
 if(!device)return <p role="status">{desk===undefined?'Loading device record…':'Service desk record unavailable'}</p>
 return <a className="custody" href={'/devices/'+device.tag}>
   <Laptop/><span>{device.model}</span><span>{device.state}{person?' · '+person.name:''}</span><b>Device custody <ArrowUpRight/></b>
 </a>
}
