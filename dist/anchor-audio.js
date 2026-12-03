// Short metallic transients are triggered by spindle travel, rather than a looping recording.
export function anchorAudio(){
  let ctx,noise;
  function arm(){
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Audio)return;
    if(!ctx){
      ctx=new Audio();
      noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.45),ctx.sampleRate);
      const samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1;
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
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
  function tooth(dropping){
    if(ctx?.state!=='running')return;
    const pitch=.93+Math.random()*.14;
    if(dropping){
      grain(3500,1800,.20,.049,'bandpass');
      tone(1590*pitch,880*pitch,.042,.065,'triangle');
    }else{
      grain(2000,630,.34,.056,'bandpass');
      tone(510*pitch,210*pitch,.11,.085,'triangle');
    }
  }
  function splash(){
    if(ctx?.state!=='running')return;
    grain(3600,400,.48,.36,'lowpass');
    tone(160,63,.17,.18,'sine');
  }
  return {arm,tooth,splash};
}
