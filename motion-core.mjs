export const DURATIONS=[3000,3000,1500,2500];
export function makeStep(point,direction,stops){
 if(direction!==1)return null;
 const index=point;
 if(index<0||index>=DURATIONS.length)return null;
 const from=stops[point],to=stops[point+direction],duration=DURATIONS[index],ticks=Math.round(duration/1000*30);
 return {index,from,to,duration,point:point+direction,elapsed:0,started:false,frames:Array.from({length:ticks+1},(_,i)=>Math.round(from+(to-from)*i/ticks))};
}
export function frameAt(step,elapsed){
 return step.frames[Math.min(step.frames.length-1,Math.floor(Math.max(0,elapsed)/step.duration*(step.frames.length-1)))];
}
