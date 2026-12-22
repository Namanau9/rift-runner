import {create} from 'zustand'
import {get,set} from 'idb-keyval'
export const save={version:1,level:0,best:{} as Record<string,number>,memories:[] as number[],volume:.45,fov:90,sensitivity:1,quality:'Auto',reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,ability:'Lift',tint:'#00f5ff',custom:'L.BRAS.',bind:{} as Record<string,string>}
export const ui=create(()=>({page:'Boot',notice:'',mode:'Campaign',index:0,score:0,time:0}))
export const show=(page:string)=>ui.setState({page})
export const page=()=>ui.getState().page
export function persist(){set('runner1',save).catch(()=>ui.setState({notice:'Storage unavailable • session only'}))}
export async function restore(){try{const data=await get('runner1');if(data?.version===1&&data.best&&Array.isArray(data.memories))Object.assign(save,data)}catch{ui.setState({notice:'Storage unavailable'})}}
let ctx:AudioContext|undefined
export function audio(){if(window.AudioContext){ctx??=new AudioContext();void ctx.resume()}}
export function tone(f=440,d=.12,v=.08,type:OscillatorType='sine',end=f*1.5){
 if(!ctx||!save.volume)return
 const a=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime
 a.type=type;a.frequency.setValueAtTime(f,t);a.frequency.exponentialRampToValueAtTime(end,t+d)
 g.gain.setValueAtTime(v*save.volume,t);g.gain.exponentialRampToValueAtTime(.00001,t+d)
 a.connect(g).connect(ctx.destination);a.start();a.stop(t+d)
}
export function beat(n:number,speed:number,left:number,world:number){
 const bass=[55,55,65,49,55,82,73,49][Math.floor(n/4)%8]*(1+world*.08)
 if(n%2===0)tone(142,.23,.26,'sine',32)
 if(n%4===0)tone(bass,.6,.09,'sawtooth',bass)
 if(speed>7||left<15)tone(bass*[4,6,8,12][n%4],.18,.055,'triangle')
 if(left<6&&n%2===0)tone(880)
}
