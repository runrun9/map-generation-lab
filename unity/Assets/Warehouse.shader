Shader "Lab02/Warehouse"
{
 Properties
 {
  _Noise ("Concrete",2D)="gray"{}
  _AO ("Contact",2D)="white"{}
  _Dst ("Blend",Float)=0
  _Write ("Depth",Float)=1
  _Cull ("Cull",Float)=2
 }
 SubShader
 {
  Pass
  {
   Blend One [_Dst]
   ZWrite [_Write]
   Cull [_Cull]
   CGPROGRAM
   #pragma target 3.0
   #pragma vertex vert
   #pragma fragment frag
   #include "UnityCG.cginc"

   sampler2D _Noise, _AO;
   float _NextGate;
   float4 _Target;
   struct inputV {
    float4 pos : POSITION;
    float4 color : COLOR;
    float3 n : NORMAL;
    float4 data : TEXCOORD0;
   };
   struct vary {
    float4 pos : SV_POSITION;
    float3 world : TEXCOORD0;
    half3 n : TEXCOORD1;
    float4 data : TEXCOORD2;
    half3 color : COLOR;
   };
   vary vert(inputV v) {
    vary o;
    o.world=v.pos.xyz;
    if (v.data.z==8) {
     o.world+= (UNITY_MATRIX_V[0].xyz*v.data.x+UNITY_MATRIX_V[1].xyz*v.data.y)*v.data.w;
    }
    o.pos=UnityWorldToClipPos(o.world);
    o.n=v.n;
    o.data=v.data;
    o.color=v.color.rgb;
    return o;
   }
   float3 displayColor(float3 c) {
    #if defined(UNITY_COLORSPACE_GAMMA)
     return saturate(c);
    #else
     return GammaToLinearSpace(saturate(c));
    #endif
   }
   float3 lamp(float3 p) {
    return float3(1+7*clamp(floor((p.x-1)/7+.5),-2.,1.),8.95,6+10*clamp(floor((p.z-6)/10+.5),0.,4.));
   }
   float4 frag(vary i) : SV_Target {
    float3 p=i.world, n=i.n, c=i.color;
    float3 eye=_WorldSpaceCameraPos-p;
    float dist=length(eye);
    float3 v=eye/max(.001,dist);
    float2 uv=i.data.xy;
    float kind=floor(i.data.z+.5);
    float gate=floor(i.data.w+.5);
    float fog=1-exp2(-dist*.014);
    float3 air=float3(.067,.118,.182);
    if(kind==8) {
     float r=dot(uv,uv);
     float glow=(exp2(-6*r)*.33+exp2(-35*r)*.45)*saturate(1-r);
     return float4(displayColor(c*glow*saturate(dist*.6)*(1-fog)),0);
    }
    if(kind==6 || kind==7) {
     float on=abs(gate-_NextGate)<.5 ? 1 : 0;
     float future=gate>_NextGate ? 1 : 0;
     if(kind==7) {
      float r=abs(length(uv)-1.05);
      float intensity=(exp2(-r*10)*.41+exp2(-r*37)*.53)*saturate(2-r*4);
      return float4(displayColor(float3(.012,.95,1)*intensity*(on+future*.085)*(1-fog)),0);
     }
     c=on*float3(.48,1,1)+future*float3(.15,.49,.56)+(1-on-future)*float3(.055,.085,.1);
     return float4(displayColor(lerp(c,air,fog*.5)),1);
    }
    if(kind==4) return float4(displayColor(lerp(c,air,fog*.65)),1);
    if(kind==5) c*=lerp(float3(.31,.53,.78),float3(.44,.77,1),saturate(.5+.5*sin(p.z*1.3)));
    else {
     float4 tex=tex2D(_Noise,uv*.24);
     float4 grain=tex2D(_Noise,uv*1.7);
     float rough=tex.x-.5;
     float wear=tex.y-.5;
     if(kind==1) {
      // Saw cuts, scrubbed concrete, patched tire tracks and fine aggregate.
      float2 seam=abs(frac((p.xz+float2(2.5,0))*.2+.5)-.5)*5;
      float cut=min(seam.x,seam.y);
      c*=.96+rough*.37+wear*.23+(grain.y-.5)*.17-(1-tex.a)*.23;
      c*=.53+.47*smoothstep(.002,.018+abs(rough)*.023,cut);
      float track=abs(abs(frac((p.x+.018*sin(p.z)+1.4)*.2)-.5)*5-.58);
      c*=1-saturate((.14-track)*12)*saturate((.58-tex.z)*1.8)*.42;
      float2 bend=p.xz-float2(.61,10.94);
      float curved=abs(abs(length(bend)-5.86)-.61);
      c*=1-saturate((.165-curved)*9)*saturate(1-.25*bend.y)*saturate(.33+rough+wear)*.52;
      c*=1-saturate((.36-tex2D(_Noise,p.xz*.096).r)*3.8)*.29;
     }
     else if(kind==2) c*=1+wear*.26+(tex2D(_Noise,uv*float2(.42,6)).x-.5)*.42;
     else if(kind==3) c*=.98+wear*.23+rough*.16;
     else if(kind==9) {
      c=lerp(c,float3(.31,.34,.37),saturate((.29-tex.z)*5));
      c*=.97+wear*.3;
     }
     else if(kind==10) {
      float k=frac((uv.x+uv.y)*2.8);
      c*=k<.5 ? .09 : 1;
     }
     else c*=1+wear*.1+rough*.1;
     float3 d=lamp(p)-p;
     float dd=dot(d,d);
     float3 l=d*rsqrt(.001+dd);
     float beam=exp2(-dot(d.xz,d.xz)*(.086+.42/(1+abs(d.y))));
     float diffuse=max(0,dot(n,l));
     // Fade the directionality at the midpoint between luminaire rows.
     float margin=min(3.5-abs(d.x),5-abs(d.z));
     diffuse=lerp(max(.18,n.y*.8),diffuse,smoothstep(0,.89,margin));
     float down=saturate(d.y*3);
     float3 light=float3(.299,.367,.465)*(.86+.32*n.y+.09*n.x);
     light+=float3(.8,.917,1.03)*(.24+diffuse*.79)*(.18+beam)*down;
     light+=float3(.085,.18,.34)*saturate((p.y-5)*.23)*(.65+.4*n.y);
     float3 w=float3(p.x>0 ? 14.45 : -14.45,3.7,6+12*floor((p.z+0.)/12))-p;
     float3 amber=float3(1,.51,.175);
     light+=amber*exp2(-.061*dot(w,w))*(.46+max(0,dot(n,normalize(w))));
     // Picking lights sit on the two short ends of each rack.
     float2 rackEnds=p.x<-6.4 ? float2(-10.4,p.z<22 ? 10.13 : 34.89)
                    : p.x<.815 ? float2(-2.4,p.z<24 ? 17.12 : 31.74)
                    : p.x<7.765 ? float2(4.03,p.z<21 ? 10.13 : 31.51)
                    : float2(11.5,p.z<19 ? 10.13 : 28.13);
     float3 pick=float3(rackEnds.x,2.25,rackEnds.y)-p;
     float energy=exp2(-dot(pick,pick)*.41)*saturate(.98+pick.y*.65);
     light+=amber*energy*(.81+max(0,dot(n,normalize(pick)))*1.25);
     // Light from the two parked trucks in the service aisles.
     float3 forklift=p.z<26 ? float3(1.97,1.94,14.4) : float3(-5.38,1.88,36.5);
     float3 reach=forklift-p;
     light+=float3(.93,.68,.39)*exp2(-dot(reach,reach)*.24)*(.45+max(0,dot(n,normalize(reach))));
     float3 office=p-float3(-10.5,3.26,42.68);
     light+=amber*.85*exp2(-dot(office,office)*.097);
     float3 loft=p-float3(12.2,3.72,38.88);
     light+=amber*.67*exp2(-dot(loft,loft)*.11);
     float3 spot=float3(1.1,5.6,17.5)-p;
     light+=amber*.79*exp2(-.091*dot(spot,spot))*(.36+max(0,dot(n,normalize(spot))));
     float3 target=_Target.xyz-p;
     float dr=length(float2(length(target.xy)-1.05,target.z));
     light+=_Target.w*float3(0,1.21,1.52)*exp2(-dr*1.85);
     float ao=1;
     if(p.y<3) ao=lerp(tex2D(_AO,float2(p.x/30+.5,p.z*.02)).r,1,saturate(p.y*.5));
     float2 aisle=float2(p.x+10.4,p.z-10.68);
     float bay=min(max(abs(aisle.x)-1.1,abs(aisle.y-11.83)-11.83),
                   max(abs(p.x+2.4)-1.1,abs(p.z-24.43)-6.76));
     bay=min(bay,min(max(abs(p.x-4.03)-1.1,abs(p.z-20.82)-10.14),
                     max(abs(p.x-11.5)-1.1,abs(p.z-19.13)-8.45)));
     ao*=1-saturate(-bay*1.4)*saturate(6.7-p.y)*(.23+.38*pow(frac((p.y-.18)/2.16),3));
     ao*=.67+.33*saturate(min(15-abs(p.x),25-abs(p.z-25))+.8*(1-abs(n.y)));
     float spec=pow(saturate(dot(n,normalize(l+v))),32)*.16*down;
     if(kind==1 || kind==9) {
      float3 refl=reflect(-v,n);
      float3 h=p+refl*(8.95/max(.08,refl.y));
      float2 q=(lamp(h)-h).xz;
      q+=float2(rough,wear)*1.6;
      float2 across=normalize(v.xz+float2(.0001,.0002));
      float u=dot(across,q), b=dot(float2(across.y,-across.x),q);
      spec=(.05+.32*pow(1-saturate(v.y),2))*exp2(-b*b*.41-u*u*.065)*(.88+wear*.68);
      spec*=saturate(1-max(abs(h.x)-13,abs(h.z-25)-21)*.3);
      spec*=kind==9 ? .45 : 1;
      float2 delta=p.xz-_Target.xz;
      light+=float3(0,.74,1)*_Target.w*exp2(-dot(delta,delta)*.59-_Target.y*.45);
     }
     float2 streak=p.xz-rackEnds;
     float warmSpec=exp2(-streak.x*streak.x*2.1-streak.y*streak.y*.36)*saturate(1-p.y)*.146;
     c=(c*light+float3(.7,.87,1)*spec+amber*warmSpec)*ao;
    }
    return float4(displayColor(lerp(c,air,fog)),1);
   }
   ENDCG
  }
 }
}
