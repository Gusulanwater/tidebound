// Local field recording. Source and license are in sounds/CREDITS.txt.
export function anchorAudio(){
  let ctx,noise,decoded,resuming,active,serial=0,beat=0;
  const bytes=typeof window==='undefined'?null:fetch(new URL('./sounds/chain-hoist.wav',import.meta.url))
    .then(response=>response.ok?response.arrayBuffer():null).catch(()=>null);
  function arm(){
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Audio)return;
    if(!ctx){
      ctx=new Audio();
      decoded=bytes.then(data=>data&&ctx.decodeAudioData(data)).catch(()=>null);
      noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.45),ctx.sampleRate);
      const samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1;
    }
    if(ctx.state==='suspended')resuming=ctx.resume().catch(()=>{});
  }
  function pulse(source,volume,duration,filter){
    const env=ctx.createGain(),now=ctx.currentTime;
    env.gain.setValueAtTime(.001,now);
    env.gain.exponentialRampToValueAtTime(volume,now+.004);
    env.gain.exponentialRampToValueAtTime(.001,now+duration);
    if(filter)source.connect(filter).connect(env);else source.connect(env);
    env.connect(ctx.destination);
    source.onended=()=>{source.disconnect();filter?.disconnect();env.disconnect()};
    source.start(now);source.stop(now+duration+.005);
  }
  function grain(freq,end,volume,duration,type){
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    src.buffer=noise;filter.type=type;filter.Q.value=.75;
    filter.frequency.setValueAtTime(freq,ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(end,ctx.currentTime+duration);
    pulse(src,volume,duration,filter);
  }
  function tone(freq,end,volume,duration,type){
    const osc=ctx.createOscillator();osc.type=type;
    osc.frequency.setValueAtTime(freq,ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(end,ctx.currentTime+duration);
    pulse(osc,volume,duration);
  }
  function stop(){
    serial++;
    if(active){active.stop();active=null}
  }
  async function sample(duration,offset,rate,volume){
    stop();
    if(!ctx||duration<=0)return;
    const token=serial,requested=performance.now();
    const [buffer]=await Promise.all([decoded,resuming]);
    if(!buffer||token!==serial||ctx.state!=='running')return;
    const delay=(performance.now()-requested)/1000;
    const remaining=duration-delay;
    if(remaining<.008)return;
    const src=ctx.createBufferSource(),env=ctx.createGain(),now=ctx.currentTime;
    src.buffer=buffer;src.playbackRate.value=rate;
    env.gain.setValueAtTime(.001,now);env.gain.linearRampToValueAtTime(volume,now+.004);
    env.gain.exponentialRampToValueAtTime(.001,now+remaining);
    src.connect(env).connect(ctx.destination);
    src.onended=()=>{if(active===src)active=null;src.disconnect();env.disconnect()};
    active=src;src.start(now,offset+delay*rate);src.stop(now+remaining);
  }
  function drop(seconds){sample(seconds,.37,1.12,.74)}
  function tooth(){
    const offsets=[.11,.74,1.45,2.14];
    sample(.14,offsets[beat++%offsets.length],.88,.58);
  }
  function takeStrain(){
    if(ctx?.state!=='running')return;
    // Chain snubs against the drum, followed by the short wooden creak of the loaded spindle.
    sample(.19,.73,.64,.64);
    grain(720,210,.25,.24,'bandpass');
    tone(113,77,.12,.16,'triangle');
  }
  function splash(){
    if(ctx?.state!=='running')return;
    grain(3100,610,.32,.19,'lowpass');
    tone(160,78,.10,.12,'sine');
  }
  function shoreImpact(hard){
    if(ctx?.state!=='running')return;
    grain(hard?1750:850,230,hard?.46:.17,hard?.29:.18,'bandpass');
    tone(hard?142:108,hard?49:74,hard?.42:.13,hard?.36:.16,'triangle');
    if(hard)tone(340,125,.15,.09,'triangle');
  }
  function explosion(level){
    if(ctx?.state!=='running')return;
    grain(3600,180,.58*level,.37,'lowpass');
    tone(135,38,.65*level,.48,'sine');
  }
  return {arm,tooth,drop,stop,splash,takeStrain,shoreImpact,explosion};
}
