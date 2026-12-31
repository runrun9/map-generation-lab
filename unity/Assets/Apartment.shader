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
 float4 frag(Out i):SV_Target {
   float3 p=i.p, n=normalize(i.n), v=normalize(_WorldSpaceCameraPos-p);
   float3 c=i.col.rgb;
   float m=i.uv.z; float2 u=i.uv.xy;
   float3 a=float3(.365,.303,.265)+n.y*.058;
   float room=smoothstep(3.4,3.9,p.z);
   float hall=lamp(float3(.22,2.28,2.4)-p,n,.57)*2.15 +lamp(float3(.25,2.3,.54)-p,n,1.55)*1.22;
   float wash=lamp(float3(-1.06,2.26,p.z<1.49?.74:2.58)-p,n,.62)*2.4;
   float ceilingLight=lamp(float3(-.06,2.23,5.62)-p,n,.48)*2.23;
   float3 warm=float3(1,.826,.635);
   a+=warm*lerp(lerp(wash,hall,smoothstep(-.53,-.27,p.x)),ceilingLight,room);
   a+=float3(1,.63,.32)*lamp(float3(.985,1.365,2.84)-p,n,7)*2;
   a+=float3(1,.49,.175)*lamp(float3(1.30,.97,5.19)-p,n,5.8)*3.65;
   a+=float3(.32,.62,.92)*lamp(float3(-1.19,1.095,6.88)-p,n,7)*1.13;
   a+=float3(1,.545,.27)*lamp(float3(-1.25,1.23,6.25)-p,n,12)*2.65;
   a+=float3(.20,.37,.83)*lamp(float3(.1,1.62,7.91)-p,n,.86)*.88;
   float exterior=smoothstep(7.51,7.85,p.z);
   a=lerp(a,float3(.15,.23,.46)+.6*warm*lamp(float3(0,1.6,7.38)-p,n,.8),exterior);
   float f=grainNoise(u*2.2);
   float spec=0;
   if(m>.5 && m<2.5) {
     if(m>1.5)u=u.yx;
     u.x+=.006*sin(u.y*8+u.x*12)+.012*grainNoise(u*.51);
     float k=grainNoise(u*float2(2.1,.046));
     c*=1+ k*.26+grainNoise(u*float2(5,.35))*.14+ .042*sin(345*u.x+k*13)+.07*f;
     spec=.049;
   } else if(m>2.5 && m<3.5){
     c*=1+.165*f+.065*grainNoise(u*9)+.085*grainNoise(u*.20);
   } else if(m>3.5 && m<4.5){
     spec=.17;
   } else c*=1+.049*f;
   float3 l=normalize(float3(0,2.25,room>.5?5.62:2.15)-p);
   float sh=pow(saturate(dot(n,normalize(l+v))),23);
   float3 color=c*sqrt(max(a,0))*(i.col.a*.92+.08)+spec*(sh*warm+.44*pow(1-saturate(dot(n,v)),4));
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
     if(m>6.5 && m<7.5) color=lerp(float3(.26,.235,.36),float3(.026,.06,.165),smoothstep(-9,20,p.y));
     if(m>7.5) color+=float3(.026,.05,.099)*(n.z<-.5?1:.5)*sin(v.x*4+1.6);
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

