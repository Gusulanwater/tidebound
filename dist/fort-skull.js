// A soft density field preserves the face while wind moves through its silhouette.
export function createFortSkull(T,scene,fort){
  const ivory=new T.Color(0xfff7de),charcoal=new T.Color(0x19191f);
  const green=new T.Color(0x64ff8f),red=new T.Color(0xff332d);
  const uniforms={time:{value:0},cloud:{value:ivory.clone()},eye:{value:green.clone()}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`varying vec2 p;
      void main(){
        p=(uv-.5)*vec2(12.,10.);
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=position.xy;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`varying vec2 p;
      uniform float time;
      uniform vec3 cloud,eye;
      float hash(vec2 q){return fract(sin(dot(q,vec2(37.1,127.7)))*43758.5);}
      float noise(vec2 q){
        vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float billow(vec2 q,vec2 center,vec2 radii){return (1.-length((q-center)/radii))*min(radii.x,radii.y);}
      void main(){
        vec2 wind=vec2(time*.22,time*.036);
        float vapor=noise(p*1.7-wind)*.65+noise(p*4.3-wind*1.6)*.25+noise(p*9.-wind*2.)*.10;
        vec2 q=p+vec2(vapor-.5,noise(p*1.4-wind)-.5)*.48;
        vec2 side=vec2(abs(q.x),q.y);
        float body=billow(q,vec2(0,.65),vec2(3.35,2.45));
        body=max(body,billow(q,vec2(-.45,2.12),vec2(1.7,1.32)));
        body=max(body,billow(side,vec2(1.86,1.54),vec2(1.48,1.28)));
        body=max(body,billow(side,vec2(2.86,.50),vec2(1.02,1.08)));
        body=max(body,billow(side,vec2(2.18,-.91),vec2(1.18,.91)));
        body=max(body,billow(q,vec2(0,-1.42),vec2(2.02,.97)));
        body=max(body,billow(side,vec2(1.12,-2.04),vec2(.68,.82)));
        body=max(body,billow(q,vec2(0,-2.24),vec2(.64,.86)));
        float rim=body+(vapor-.5)*.62;
        float mist=smoothstep(-.72,.15,rim);
        float alpha=mist*mix(.55,.99,smoothstep(-.28,.44,rim));
        if(alpha<.009)discard;
        float shade=.67+.26*vapor+.13*smoothstep(-1.,2.8,q.y);
        vec3 color=cloud*shade+vec3(.024,.033,.046)*(1.-smoothstep(-.05,.68,rim));
        vec2 socket=side-vec2(1.42,-.10);socket.y-=socket.x*.18;
        float hollow=length(socket/vec2(.97,.79));
        color=mix(color,vec3(.012,.018,.024),1.-smoothstep(.65,1.22,hollow));
        float nose=length((q-vec2(0,-1.05))/vec2(.32,.45));
        color=mix(color,vec3(.025,.029,.032),.86*(1.-smoothstep(.4,1.,nose)));
        float lamp=length(socket/vec2(.57,.69));
        color+=eye*(.62*exp(-1.7*lamp*lamp)+.90*exp(-8.*lamp*lamp));
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`
  });
  const head=new T.Mesh(new T.PlaneGeometry(12,10),material);
  head.name='Fort sentinel';scene.add(head);
  return (time,x,z)=>{
    const distance=Math.hypot(x-fort.x,z-fort.z);
    const near=1-T.MathUtils.smoothstep(distance,fort.r+12,fort.r+52);
    uniforms.cloud.value.lerpColors(ivory,charcoal,near);
    uniforms.eye.value.lerpColors(green,red,near);
    uniforms.time.value=time;
    head.position.set(fort.x,20.8+.42*Math.sin(time*.86),fort.z-1.3);
  };
}
