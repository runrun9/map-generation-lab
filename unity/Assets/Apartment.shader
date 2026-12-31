Shader "Lab01/Apartment" {
 Properties { _MainTex("Noise",2D)="white"{} }
 SubShader { Tags { "RenderType"="Opaque" }
 Pass {
 Cull Off
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #pragma target 3.0
 #include "UnityCG.cginc"
 sampler2D _MainTex;
 struct In {float4 p:POSITION; float3 n:NORMAL; float4 col:COLOR; float3 uv:TEXCOORD0;};
 struct Out {float4 pos:SV_POSITION; float3 p:TEXCOORD0; float3 n:TEXCOORD1; float4 col:COLOR; float3 uv:TEXCOORD2;};
 Out vert(In v){
   Out o; o.pos=UnityObjectToClipPos(v.p);o.p=v.p.xyz; o.n=v.n; o.col=v.col; o.uv=v.uv; return o;
 }
 float lamp(float3 d,float3 n,float r) {
    float q=dot(d,d);
    return (.18+.82*saturate(dot(n,d)*rsqrt(q+.001)))/(1+q*r);
 }
 float grainNoise(float2 uv){return tex2D(_MainTex,uv).r-.5;}
 float contact(float2 d,float2 size,float width){
   float2 edge=max(abs(d)-size,0);
   return 1-smoothstep(0,width,length(edge));
 }
 float4 frag(Out i):SV_Target {
   float3 p=i.p, n=normalize(i.n), v=normalize(_WorldSpaceCameraPos-p);
   float3 c=i.col.rgb;
   float m=i.uv.z; float2 u=i.uv.xy;
   float3 a=float3(.292,.257,.246)+n.y*.058;
   float room=smoothstep(3.4,3.9,p.z);
   float hall=lamp(float3(.22,2.28,2.4)-p,n,.57)*1.83 +lamp(float3(.25,2.3,.54)-p,n,1.55)*1.12;
   float wash=lamp(float3(-1.06,2.26,p.z<1.49?.74:2.58)-p,n,.62)*2.4;
   float ceilingLight=lamp(float3(-.06,2.23,5.62)-p,n,.48)*1.88;
   float3 warm=float3(1,.826,.635);
   a+=warm*lerp(lerp(wash,hall,smoothstep(-.53,-.27,p.x)),ceilingLight,room);
   a+=float3(1,.63,.32)*lamp(float3(.985,1.365,2.84)-p,n,7)*2;
   a+=float3(1,.43,.14)*lamp(float3(1.30,.97,5.19)-p,n,6.8)*3.37;
   a+=float3(.32,.62,.92)*lamp(float3(-1.19,1.095,6.88)-p,n,7)*1.13;
   a+=float3(1,.545,.27)*lamp(float3(-1.25,1.23,6.25)-p,n,12)*2.25;
   a+=float3(.20,.37,.83)*lamp(float3(.1,1.62,7.91)-p,n,.86)*.88;
   float exterior=smoothstep(7.51,7.85,p.z);
   a=lerp(a,float3(.15,.23,.46)+.6*warm*lamp(float3(0,1.6,7.38)-p,n,.8),exterior);
   float f=grainNoise(u*2.2);
   float spec=0;
   if(m>.5 && m<2.5) {
     if(m>1.5)u=u.yx;
     u.x+=.004*sin(u.y*8+u.x*12)+.009*grainNoise(u*float2(.45,.14));
     float k=grainNoise(u*float2(2.1,.046));
     c*=1+ k*.23+grainNoise(u*float2(5,.35))*.12+ .032*sin(345*u.x+k*13)+.05*f;
     if(abs(p.y)<.0001 && n.y>.99){
        float joint=.15*abs(frac(p.x/.15+.5)-.5);
        float span=.0016+fwidth(p.x);
        c*=1-.00057/span*(1-smoothstep(0,span,joint));
     }
     spec=.049;
   } else if(m>2.5 && m<3.5){
     c*=1+.165*f+.065*grainNoise(u*9)+.085*grainNoise(u*.20);
   } else if(m>3.5 && m<4.5){
     spec=.17;
   } else c*=1+.049*f;
   float3 l=normalize(float3(0,2.25,room>.5?5.62:2.15)-p);
   float sh=pow(saturate(dot(n,normalize(l+v))),23);
   float3 color=c*sqrt(max(a,0))*(i.col.a*.92+.08)+spec*(sh*warm+.44*pow(1-saturate(dot(n,v)),4));
   if(p.y<.032 && p.z>3.7 && p.z<7.64){
     float shadow=.36*contact(p.xz-float2(-1.40,6.92),float2(.20,.54),.37)
                 +.30*contact(p.xz-float2(-.80,6.95),float2(.10,.12),.35)
                 +.33*contact(p.xz-float2(-.60,5.31),float2(.03,.03),.50)
                 +.46*contact(p.xz-float2(1.15,6.55),float2(.427,.946),.27)
                 +.40*contact(p.xz-float2(-1.45,4.89),float2(.167,.64),.26);
     color*=1-min(.66,shadow);
   }
   if(abs(p.y-.3845)<.001 && p.x<0 && p.z>4.9 && p.z<5.76){
     color*=1-.37*contact(p.xz-float2(-.406,5.23),float2(.031,.035),.108)
             -.29*contact(p.xz-float2(-.625,5.44),float2(.107,.075),.046)
             -.29*contact(p.xz-float2(-.76,5.254),float2(.02,.077),.026);
   }
   // Roll highlights toward ivory while preserving the warmer midtones.
   float peak=max(color.r,max(color.g,color.b));
   float over=max(0,peak-.79);
   color*=(min(peak,.79)+.21*(1-exp(-4.76*over)))/max(.00001,peak);
   if(m>4.5) {
     color=i.col.rgb;
     if(m>5.5 && m<6.5) {
       float2 t=u;
       float h=.30+.13*sin(t.x*8)+.045*sin(t.x*21)+.022*sin(t.x*65);
       color=lerp(float3(.95,.46,.25),float3(.07,.14,.33),smoothstep(.23,1,t.y));
       float d=length((t-float2(.69,.52))*float2(1.78,1));
       color+=float3(.18,.13,.05)*exp(-d*5);
       if(d<.123)color=float3(1,.89,.62);
       if(t.y<h)color=float3(.18,.19,.34);
       if(t.y<.22+.095*sin(9*t.x+3)+.013*sin(t.x*111))color=float3(.057,.103,.19);
       if(t.y<.035)color=float3(.075,.08,.11);
     }
     if(m>6.5 && m<7.5) color=lerp(float3(.28,.238,.39),float3(.024,.058,.157),smoothstep(-6,15,p.y));
     if(m>7.5 && m<8.5) color+=float3(.026,.05,.099)*(n.z<-.5?1:.5)*sin(v.x*4+1.6);
     if(m>8.5){
       float variation=frac(29.37*sin(floor(p.z*3)+floor(p.x*.47)));
       color*=(.58+.42*variation)*(.63+.37*u.y);
       color*=1-.32*step(.66,variation)*step(.68,u.y);
       color+=.047*float3(.4,.5,1);
     }
     if(m<5.5 && p.z>4.99 && p.z<5.37 && p.y>.81 && p.y<1.08 && p.x>1.15 && p.x<1.54){
       float band=cos((p.y-.948)*14);
       color=lerp(float3(1,.67,.31),float3(1,.92,.68),.42+.56*band);
       color+=.034*f;
     }
   }
   #ifndef UNITY_COLORSPACE_GAMMA
   color=GammaToLinearSpace(saturate(color));
   #endif
   return float4(color,1);
 }
 ENDCG
 }
 }
}

