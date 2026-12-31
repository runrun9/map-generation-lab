using UnityEngine;
using System.Collections.Generic;
using static UnityEngine.Mathf;
using V = UnityEngine.Vector3;
using Rng = UnityEngine.Random;

public class Apartment : MonoBehaviour
{
    public Shader shader;
    const int oak=0xb07d55, ash=0xd1a677, nut=0x764b34, dark=0x27282c, iron=0x48484a, chrome=0xb9bec1, ivory=0xefe9da, white=0xf6f3ea, tile=0xd8d6cc, sea=0x326065, clay=0xc4633f, gold=0xc69952, glow=0xffebbb;
    static readonly V X=V.right,Y=V.up,Z=V.forward;
    readonly List<V> points=new List<V>(), normals=new List<V>(), uv=new List<V>();
    readonly List<Color32> colors=new List<Color32>();
    readonly List<int> indices=new List<int>();
    readonly List<Bounds> solids=new List<Bounds>(), shadows=new List<Bounds>();
    Camera cam;
    V pos;
    const float MouseSensitivity = 1.64f;
    float yaw,pitch;
    static V P(float x,float y,float z)=>new V(x,y,z);
    static Color32 Col(int c)=>new Color32((byte)(c>>16),(byte)(c>>8),(byte)c,255);
    static float Rand(float a,float b)=>Rng.Range(a,b);
    void Vertex(V p,V n,int c,int m,float u,float v){
        points.Add(p);normals.Add(n);colors.Add(Col(c));uv.Add(P(u,v,m));
    }
    void Quad(int i,int j,int k,int l){
        indices.Add(i);indices.Add(j);indices.Add(k);indices.Add(k);indices.Add(j);indices.Add(l);
    }
    void Face(V p,V u,V v,int c,int m=0){
        float w=u.magnitude,h=v.magnitude;
        V n=V.Cross(u,v).normalized;
        int a=m>=5?1:CeilToInt(w/.073f),b=m>=5?1:CeilToInt(h/.073f);
        float ox=Rand(0,5),oy=Rand(0,5);
        for(int y=0;y<=b;y++) for(int x=0;x<=a;x++){
            float s=x/(float)a,t=y/(float)b;
            int i=points.Count;
            Vertex(p+u*(s-.5f)+v*(t-.5f),n,c,m,m>=5?s:s*w+ox,m>=5?t:t*h+oy);
            if(x*y!=0) Quad(i-a-2,i-a-1,i-1,i);
        }
    }
    void B(float x,float y,float z,float w,float h,float d,int c,int m=0,int flags=0){
        V p=P(x,y,z),u=X*w,v=Y*h,t=Z*d;
        Face(p-u/2,t,v,c,m);Face(p+u/2,-t,v,c,m);
        Face(p-t/2,-u,v,c,m);Face(p+t/2,u,v,c,m);
        Face(p-v/2,u,t,c,m);Face(p+v/2,-u,t,c,m);
        if(flags>0) Block(x,y,z,w,h,d,flags==2);
    }
    void Block(float x,float y,float z,float w,float h,float d,bool solid=true){
        Bounds b=new Bounds(P(x,y,z),P(w,h,d));
        if(solid)solids.Add(b);
        shadows.Add(b);
    }
    // Radial surfaces, including tapered furniture legs and rounded cushions.
    void Tube(V a,V b,float r,float s,int c,int m=0,int count=12){
        V n=(b-a).normalized,u=V.Cross(n,Abs(n.x)<.8f?X:Y).normalized,v=V.Cross(n,u);
        for(int j=0;j<=count;j++){
            float f=j*2*PI/count;
            V q=u*Cos(f)+v*Sin(f);
            int i=points.Count;
            Vertex(a,-n,c,m,0,0); Vertex(a+q*r,-n,c,m,r*Cos(f),r*Sin(f));
            Vertex(a+q*r,q,c,m,r*f,0);Vertex(b+q*s,q,c,m,r*f,(b-a).magnitude);
            Vertex(b+q*s,n,c,m,s*Cos(f),s*Sin(f));Vertex(b,n,c,m,0,0);
            if(j>0)for(int k=0;k<=4;k+=2)Quad(i+k-6,i+k-5,i+k,i+k+1);
        }
    }
    void Rod(V a,V b,float r,int c,int m=0)=>Tube(a,b,r,r,c,m);
    void C(float x,float y,float z,float r,float h,int c,int m=0)=>Tube(P(x,y-h/2,z),P(x,y+h/2,z),r,r,c,m,28);
    static float Sp(float f,float e)=>Sign(f)*Pow(Abs(f),e);
    void Soft(float x,float y,float z,float w,float h,float d,int c,int m=3,float e=.42f,float tilt=0,float wav=0){
        V p=P(x,y,z);
        Quaternion rot=Quaternion.Euler(tilt,0,0);
        for(int j=0;j<=14;j++)for(int k=0;k<=32;k++){
            float a=(j/14f-.5f)*PI,b=2*PI*k/32;
            float u=Cos(a)*Cos(b),v=Sin(a),t=Cos(a)*Sin(b);
            V q=P(Sp(u,e)*w,Sp(v,e)*h,Sp(t,e)*d)*.5f;
            V n=P(Sp(u,2-e)/w,Sp(v,2-e)/h,Sp(t,2-e)/d);
            float f=q.x*24+q.z*9;
            q.y+=wav*(Sin(f)+.52f*Sin(q.z*23-q.x*11)+.38f*Sin(q.z*16+q.x*43));
            n.x-=wav*18*Cos(f)*n.magnitude;
            int i=points.Count;
            Vertex(p+rot*q,rot*n.normalized,c,m,q.x+q.y*.42f,q.z+q.y*.6f);
            if(j*k!=0) Quad(i-34,i-33,i-1,i);
        }
    }
    void Shade(){
        var bins=new List<Bounds>[10*7*21];
        foreach(var b in shadows){
            V a=b.min-V.one*.35f,h=b.max+V.one*.35f;
            for(int i=Max(0,FloorToInt(2*a.x+5));i<=Min(9,FloorToInt(2*h.x+5));i++)
            for(int j=Max(0,FloorToInt(2*a.y+1));j<=Min(6,FloorToInt(2*h.y+1));j++)
            for(int k=Max(0,FloorToInt(2*a.z+1));k<=Min(20,FloorToInt(2*h.z+1));k++){
                int t=i+10*j+70*k;
                if(bins[t]==null)bins[t]=new List<Bounds>();
                bins[t].Add(b);
            }
        }
        for(int i=0;i<points.Count;i++){
            if(uv[i].z>=5)continue;
            V p=points[i],n=normals[i];
            int t=Clamp(FloorToInt(2*p.x+5),0,9)+10*Clamp(FloorToInt(2*p.y+1),0,6)+70*Clamp(FloorToInt(2*p.z+1),0,20);
            if(bins[t]==null)continue;
            float ao=1;
            foreach(var box in bins[t]){
                V q=box.center-p,h=box.extents;
                float front=V.Dot(q,n)+Abs(n.x)*h.x+Abs(n.y)*h.y+Abs(n.z)*h.z;
                if(front<.004f) continue;
                float a=Max(0,Abs(q.x)-h.x),b=Max(0,Abs(q.y)-h.y),d=Max(0,Abs(q.z)-h.z);
                float dist=Sqrt(a*a+b*b+d*d);
                float size=Min(.33f,(h.x+h.y+h.z-Max(h.x,Max(h.y,h.z)))*.88f);
                float strength=Clamp01(1-dist/(size+.012f));
                ao*=1-.48f*strength*strength*Clamp01(front/.085f);
            }
            var c=colors[i]; c.a=(byte)(255*Max(.29f,ao));colors[i]=c;
        }
    }
    void Start(){
        Rng.InitState(439);
        cam=Camera.main;
        if(!cam)cam=new GameObject("View").AddComponent<Camera>();
        cam.allowMSAA=true;
        cam.fieldOfView=65;cam.nearClipPlane=.025f;cam.farClipPlane=110;
        cam.clearFlags=CameraClearFlags.SolidColor;cam.backgroundColor=Col(0x091332);
        ResetView(1);
        Shell();Hall();Wash();Bedroom();Study();Outside();
        Shade();
        var mesh=new Mesh { indexFormat=UnityEngine.Rendering.IndexFormat.UInt32 };
        mesh.SetVertices(points);mesh.SetNormals(normals);mesh.SetColors(colors);mesh.SetUVs(0,uv);mesh.SetTriangles(indices,0);
        var model=new GameObject("Night, 1K");
        model.AddComponent<MeshFilter>().sharedMesh=mesh;
        var mat=new Material(shader);
        Texture2D grain=new Texture2D(256,256,TextureFormat.RGBA32,true,true);
        var data=new Color32[65536];
        for(int i=0;i<data.Length;i++)data[i]=new Color32((byte)Rng.Range(0,256),0,0,255);
        grain.SetPixels32(data);grain.filterMode=FilterMode.Trilinear;grain.anisoLevel=16;grain.Apply(true,true);mat.mainTexture=grain;
        model.AddComponent<MeshRenderer>().sharedMaterial=mat;
        mesh.UploadMeshData(true);
        points.Clear();normals.Clear();colors.Clear();uv.Clear();indices.Clear();
        Debug.Log("Apartment ready");
    }
    void ResetView(int k){
        pos=P(0,1.6f,k==1?3.95f:k==2?.48f:6.65f);yaw=k==3?180:0;pitch=12;
        cam.transform.SetPositionAndRotation(pos,Quaternion.Euler(pitch,yaw,0));
    }
    bool Can(V p){
        foreach(var b in solids) if(Abs(b.center.x-p.x)<b.extents.x+.22f&&Abs(b.center.z-p.z)<b.extents.z+.22f)return false;
        return true;
    }
    void Update(){
        if(Input.GetKeyDown(KeyCode.Escape))Cursor.lockState=CursorLockMode.None;
        if(Input.GetMouseButtonDown(0))Cursor.lockState=CursorLockMode.Locked;
        if(Cursor.lockState==CursorLockMode.Locked){
            yaw+=Input.GetAxisRaw("Mouse X")*MouseSensitivity;
            pitch=Clamp(pitch-Input.GetAxisRaw("Mouse Y")*MouseSensitivity,-86,86);
        }
        if(Input.GetKeyDown(KeyCode.Alpha1)||Input.GetKeyDown(KeyCode.R))ResetView(1);
        if(Input.GetKeyDown(KeyCode.Alpha2))ResetView(2);
        if(Input.GetKeyDown(KeyCode.Alpha3))ResetView(3);
        V delta=Quaternion.Euler(0,yaw,0)*P((Input.GetKey(KeyCode.D)?1:0)-(Input.GetKey(KeyCode.A)?1:0),0,(Input.GetKey(KeyCode.W)?1:0)-(Input.GetKey(KeyCode.S)?1:0)).normalized*3*Time.deltaTime;
        int steps=Max(1,CeilToInt(delta.magnitude/.045f));
        for(int i=0;i<steps;i++){
            V x=pos+X*(delta.x/steps),z=pos+Z*(delta.z/steps);
            if(Can(x))pos=x;
            z.x=pos.x;if(Can(z))pos=z;
        }
        pos.y=1.6f-.062f*(1-SmoothStep(0,1,InverseLerp(.56f,.89f,pos.z)))*SmoothStep(0,1,InverseLerp(-.5f,-.29f,pos.x))-.045f*SmoothStep(0,1,InverseLerp(7.54f,7.83f,pos.z));
        cam.transform.SetPositionAndRotation(pos,Quaternion.Euler(pitch,yaw,0));
    }
    void Lamp(float x,float z,float r){
        C(x,2.373f,z,r,.055f,ivory);
        C(x,2.34f,z,r*.96f,.022f,chrome,4);
        C(x,2.31f,z,r*.94f,.048f,0xfff6df,5);
        C(x,2.285f,z,r*.85f,.012f,0xfffaea,5);
    }
    void Switch(float x,float y,float z){
        B(x,y,z,.077f,.13f,.012f,white,4);
        for(int k=-1;k<=1;k+=2)B(x,y+k*.025f,z-.009f,.058f,.044f,.011f,tile);
        B(x-.016f,y+.025f,z-.016f,.009f,.004f,.002f,0x9bcf66,5);
    }
    void Shell(){
        B(0,2.44f,3.82f,3.48f,.08f,7.8f,ivory,0,1);
        B(0,1.18f,-.045f,3.46f,2.56f,.09f,ivory,0,2);
        B(-1.695f,1.2f,3.82f,.09f,2.4f,7.65f,0xe6dfd2,0,2);
        B(1.695f,1.2f,1.825f,.09f,2.4f,3.65f,ivory,0,2);
        B(1.695f,1.2f,5.65f,.09f,2.4f,4,0x547173,0,2);
        B(0,-.06f,4.19f,3.3f,.094f,6.92f,0x936945,0,1);
        B(-1.01f,-.05f,.36f,1.28f,.1f,.73f,tile);
        B(.64f,-.103f,.365f,2.02f,.08f,.73f,0x615e5b);
        for(int j=0;j<2;j++)for(int k=0;k<6;k++)B(-.208f+k*.336f,-.066f,.18f+.36f*j,.332f,.009f,.356f,0x918e87,4);
        B(.64f,-.031f,.739f,2.02f,.062f,.036f,oak,2);
        int[] boards={0xc69466,0xd2a274,0xc79b6e,0xc89867,0xcca172,0xbd9066,0xcf9b6a,0xc59666};
        for(int k=0;k<22;k++){
            float start=.748f;
            for(int i=0;start<7.649f;i++){
                float d=Min(7.65f-start,i==0?.43f+.45f*(k%3):1.47f);
                B(-1.575f+.15f*k,-.0065f,start+d/2,.15f,.013f,d-.0001f,boards[Rng.Range(0,8)],1);
                start+=d;
            }
        }
        for(int s=-1;s<=1;s+=2){
            B(1.642f*s,.038f,5.65f,.017f,.076f,4,oak,2);
            B(1.638f*s,2.387f,5.65f,.024f,.026f,4,ivory);
            B(1.05f*s,1.2f,3.65f,1.2f,2.4f,.094f,ivory,0,2);
            B(1.05f*s,.038f,3.706f,1.2f,.076f,.02f,oak,2);
            B(.45f*s,1.02f,3.65f,.061f,2.04f,.146f,oak,1);
            B(1.4975f*s,1.2f,7.708f,.305f,2.4f,.116f,ivory,0,2);
        }
        B(0,2.21f,3.65f,.93f,.38f,.095f,ivory,0,1);
        B(0,2.02f,3.65f,.96f,.063f,.15f,oak,2);
        B(0,.006f,3.65f,.9f,.012f,.132f,ash,2);
        B(-.89f,1.005f,3.735f,.92f,1.985f,.038f,nut,1,1);
        for(int j=0;j<4;j++)B(-.89f,.253f+j*.491f,3.759f,.899f,.482f,.014f,oak,2);
        B(-.51f,.96f,3.769f,.043f,.157f,.01f,dark);
        B(-.51f,.96f,3.775f,.028f,.141f,.006f,0x73685c,4);
        B(-.88f,2.034f,3.738f,.96f,.047f,.066f,oak,2);
        Switch(.59f,1.2f,3.6f);
        B(.576f,1.27f,3.71f,.082f,.13f,.019f,white);
        B(.576f,1.27f,3.725f,.06f,.09f,.014f,tile);
        B(.82f,1.47f,3.725f,.224f,.202f,.055f,white);
        B(.786f,1.49f,3.756f,.13f,.098f,.011f,dark,4);
        for(int i=0;i<3;i++)B(.75f+i*.064f,1.4f,3.757f,.047f,.018f,.01f,chrome);
        Lamp(0,5.68f,.284f);Lamp(.34f,2.52f,.158f);Lamp(.24f,.57f,.09f);
        Lamp(-1,.74f,.107f);Lamp(-1,2.67f,.132f);
    }
    void Bottle(float x,float y,float z,float r,float h,int c){
        C(x,y+h*.365f,z,r,h*.73f,c,4);
        Tube(P(x,y+h*.73f,z),P(x,y+h*.84f,z),r,r*.48f,c,4);
        C(x,y+h*.92f,z,r*.48f,h*.16f,ivory,4);
        C(x,y+h*.42f,z,r+.001f,h*.32f,ivory);
        C(x,y+h*.43f,z,r+.002f,.009f,c);
    }
    void Hall(){
        // Entrance, metal door and closer
        B(.163f,1,.023f,.94f,2.105f,.046f,iron,4);
        B(.163f,.99f,.052f,.875f,2.036f,.028f,0x607074,4);
        B(.35f,1.94f,.099f,.267f,.07f,.071f,chrome,4);
        Rod(P(.32f,1.99f,.11f),P(.52f,2.04f,.16f),.009f,iron);
        Rod(P(.16f,1.43f,.066f),P(.16f,1.43f,.09f),.016f,dark);
        B(-.169f,1.018f,.083f,.07f,.32f,.032f,chrome,4);
        for(int j=0;j<2;j++)Rod(P(-.17f,.98f+.137f*j,.088f),P(-.17f,.98f+.137f*j,.131f),.022f,iron);
        Rod(P(-.17f,.98f,.132f),P(-.018f,.98f,.132f),.014f,chrome,4);
        B(.18f,.46f,.132f,.334f,.32f,.15f,tile,0,1);
        B(.18f,.566f,.21f,.3f,.041f,.009f,iron);
        B(1.01f,.464f,.208f,.932f,1.02f,.416f,nut,1,2);
        for(int i=0;i<2;i++){
            B(.78f+.462f*i,.472f,.426f,.454f,1,.023f,oak,1);
            B(.97f+.082f*i,.8f,.448f,.019f,.16f,.032f,chrome,4);
        }
        B(1.01f,.995f,.223f,.966f,.034f,.446f,ash,2);
        Plant(1.26f,1.012f,.244f,.29f);
        C(.77f,1.024f,.28f,.107f,.02f,sea);
        B(.79f,1.042f,.28f,.09f,.012f,.025f,chrome,4);
        C(.75f,1.046f,.28f,.022f,.021f,dark);
        for(int j=0;j<2;j++){
            float x=.54f+j*.148f,z=.55f+j*.033f;
            Soft(x,-.04f,z,.114f,.042f,.265f,ivory,0,.62f);
            Soft(x,.007f,z,.109f,.093f,.251f,dark,3,.65f);
            Soft(x,.05f,z+.067f,.075f,.023f,.101f,0x140e10);
            for(int k=0;k<4;k++) B(x,.053f,z-.043f+k*.018f,.07f,.009f,.008f,tile);
        }
        B(1.302f,.038f,.79f,.683f,.076f,.693f,white,0,2);
        B(1.302f,.51f,.8f,.578f,.876f,.572f,0xe7e6df,4,2);
        B(1.302f,.94f,.8f,.59f,.089f,.585f,white,4);
        B(1.327f,.987f,.8f,.447f,.019f,.523f,chrome,4);
        B(1.338f,1.002f,.8f,.418f,.016f,.497f,0x667883,4);
        B(1.157f,1.012f,.8f,.025f,.012f,.225f,white);
        B(1.06f,.989f,.8f,.062f,.014f,.164f,dark);
        for(int i=0;i<5;i++)C(1.058f,.993f,.59f+.04f*i,.015f,.018f,i==0?sea:chrome);
        Rod(P(1.64f,1.31f,.69f),P(1.51f,1.31f,.69f),.021f,chrome,4);
        Rod(P(1.51f,1.31f,.69f),P(1.565f,.98f,.67f),.016f,tile);
        B(1.49f,1.55f,.8f,.319f,.024f,.646f,ash,2,1);
        for(int i=0;i<3;i++) Bottle(1.49f,1.563f,.61f+.15f*i,.052f,.244f-i*.04f,i==1?sea:white);
        // Small fridge, magnets, microwave
        B(1.321f,.637f,1.48f,.574f,1.246f,.585f,0xaaa9a4,4,2);
        B(1.018f,.267f,1.48f,.071f,.471f,.586f,ivory,4);
        B(1.018f,.896f,1.48f,.071f,.719f,.586f,white,4);
        B(.977f,.57f,1.48f,.012f,.018f,.48f,chrome,4);
        B(.98f,.948f,1.43f,.008f,.155f,.12f,0xf6dd97);
        Rod(P(.965f,1.009f,1.427f),P(.98f,1.009f,1.427f),.014f,clay);
        for(int i=0;i<4;i++)B(.974f,.977f-.022f*i,1.43f,.005f,.003f,.061f+.011f*(i%2),iron);
        B(1.28f,1.409f,1.48f,.406f,.28f,.478f,white,0,1);
        B(1.071f,1.409f,1.524f,.016f,.242f,.369f,dark,4);
        B(1.061f,1.412f,1.546f,.007f,.162f,.262f,iron,4);
        for(int i=0;i<2;i++)Rod(P(1.04f,1.35f+i*.103f,1.303f),P(1.078f,1.35f+i*.103f,1.303f),.032f,chrome,4);
        B(1.347f,.334f,2.732f,.567f,.668f,1.67f,nut,2,2);
        B(1.593f,.757f,2.732f,.074f,.179f,1.67f,nut,2);
        for(int i=0;i<4;i++){
            float z=2.109f+i*.415f;
            B(1.044f,.441f,z,.038f,.731f,.408f,oak,1);
            B(1.014f,.745f,z,.036f,.019f,.18f,chrome,4);
        }
        B(1.327f,.848f,1.956f,.634f,.046f,.148f,chrome,4);
        B(1.327f,.848f,3.095f,.634f,.046f,.974f,chrome,4);
        B(1.049f,.848f,2.319f,.078f,.046f,.578f,chrome,4);
        B(1.568f,.848f,2.319f,.152f,.046f,.578f,chrome,4);
        B(1.629f,1.274f,2.732f,.033f,.84f,1.7f,0xadaba6);
        for(int i=0;i<11;i++)for(int j=0;j<5;j++)
            B(1.607f,.962f+j*.164f,1.962f+i*.154f,.017f,.161f,.151f,tile,4);
        B(1.416f,2.042f,2.461f,.455f,.694f,1.156f,nut,2,1);
        for(int i=0;i<3;i++){
            B(1.176f,2.04f,2.073f+i*.386f,.03f,.686f,.379f,ash,1);
            B(1.149f,1.74f,2.073f+i*.386f,.029f,.019f,.158f,chrome,4);
        }
        B(1.322f,1.671f,2.52f,.097f,.044f,.821f,glow,5);
        B(1.348f,2.07f,3.318f,.588f,.64f,.535f,iron,4);
        B(1.311f,1.751f,3.318f,.662f,.118f,.558f,dark,4);
        B(1.29f,.691f,2.319f,.414f,.016f,.581f,0x929d9e,4);
        for(int s=-1;s<=1;s+=2){
            B(1.29f+s*.201f,.785f,2.319f,.018f,.18f,.578f,chrome,4,1);
            B(1.29f,.785f,2.319f+s*.282f,.418f,.18f,.018f,chrome,4,1);
        }
        C(1.3f,.704f,2.31f,.062f,.009f,dark);
        C(1.3f,.711f,2.31f,.047f,.006f,chrome,4);
        for(int j=0;j<7;j++)C(1.3f+.034f*Cos(j*.898f),.715f,2.31f+.034f*Sin(j*.898f),.0045f,.002f,dark);
        Rod(P(1.553f,.87f,2.33f),P(1.553f,1.155f,2.33f),.022f,chrome,4);
        Rod(P(1.553f,1.14f,2.33f),P(1.322f,1.14f,2.33f),.016f,chrome,4);
        C(1.322f,1.112f,2.33f,.024f,.066f,chrome,4);
        Bottle(1.494f,.873f,2.023f,.043f,.185f,sea);
        B(1.302f,.888f,3.293f,.523f,.036f,.514f,dark,4);
        C(1.302f,.908f,3.293f,.175f,.009f,iron,4);
        C(1.302f,.956f,3.293f,.112f,.101f,clay,4);
        C(1.302f,1.013f,3.293f,.118f,.017f,white,4);
        C(1.302f,1.032f,3.293f,.027f,.038f,dark);
        Rod(P(1.305f,.983f,3.293f),P(1.204f,1.013f,3.018f),.019f,dark);
        B(1.512f,1.074f,2.777f,.036f,.398f,.279f,ash,1);
        C(1.294f,.948f,2.856f,.056f,.151f,ivory,4);
        for(int i=0;i<5;i++)Rod(P(1.294f,.91f,2.855f),P(1.255f+i*.024f,1.15f+.023f*(i%2),2.827f+i*.013f),.008f,nut);
        B(.694f,.006f,2.68f,.521f,.012f,1.51f,sea,3);
        for(int i=0;i<5;i++)B(.694f,.013f,2.008f+i*.322f,.516f,.003f,.014f,ivory,3);
    }
    void Wash(){
        B(-1.007f,1.2f,1.48f,1.282f,2.4f,.082f,ivory,0,2);
        B(-.407f,1.2f,.239f,.085f,2.4f,.478f,ivory,0,2);
        B(-.407f,1.2f,1.75f,.085f,2.4f,.95f,ivory,0,2);
        B(-.407f,1.2f,3.337f,.085f,2.4f,.525f,ivory,0,2);
        B(-.407f,2.21f,1.79f,.085f,.38f,3.58f,ivory,0,1);
        for(int i=0;i<2;i++){
            float z=i==0?.879f:2.65f;
            int trim=i==0?oak:chrome;
            for(int s=-1;s<=1;s+=2)
                B(-.407f,1.01f,z+s*(i==0?.4f:.426f),.124f,2.02f,.049f,trim,1);
            B(-.407f,2.014f,z,.12f,.048f,.883f,trim,2);
            B(-.407f,.013f,z,.12f,.026f,.855f,trim,2);
            float switchZ=i==0?.323f:3.176f;
            B(-.356f,1.22f,switchZ,.02f,.139f,.074f,white);
            B(-.341f,1.22f,switchZ,.014f,.086f,.056f,tile);
        }
        B(-.351f,1,1.747f,.026f,1.98f,.856f,oak,1,1);
        B(-.336f,.997f,1.399f,.01f,.132f,.051f,iron);
        for(int i=0;i<2;i++){
            float start=i==0?0:1.52f,depth=i==0?.29f:.346f;
            for(int j=0;j<(i==0?5:6);j++)for(int k=0;k<4;k++)
                B(-1.5f+k*.3f,.007f,start+depth*(j+.5f),.296f,.014f,depth-.004f,i==0?0xb6aaa0:0xc9cfcb,4);
        }
        // WC, ceramic cistern and bidet
        B(-1.513f,.612f,.762f,.215f,.653f,.462f,white,4,2);
        Soft(-1.513f,.943f,.762f,.245f,.053f,.473f,white,4);
        Soft(-1.51f,.968f,.762f,.163f,.014f,.32f,0x9eaeac,4,.7f);
        C(-1.576f,1.026f,.765f,.015f,.124f,chrome,4);
        Rod(P(-1.576f,1.08f,.765f),P(-1.489f,1.08f,.765f),.012f,chrome,4);
        Soft(-1.228f,.202f,.758f,.462f,.38f,.279f,ivory,4,.58f);
        Soft(-1.162f,.321f,.758f,.553f,.195f,.397f,white,4,.8f);
        Soft(-1.151f,.426f,.758f,.558f,.059f,.427f,tile,4,.72f);
        Soft(-1.143f,.462f,.758f,.523f,.037f,.416f,white,4,.71f);
        Block(-1.165f,.225f,.758f,.55f,.45f,.414f);
        B(-1.23f,.412f,1.015f,.254f,.056f,.091f,white,4);
        for(int j=0;j<4;j++)B(-1.312f+j*.049f,.445f,1.014f,.033f,.01f,.045f,j==0?clay:chrome);
        B(-1.429f,1.71f,.72f,.442f,.038f,1.425f,ash,2,1);
        for(int i=0;i<3;i++){
            C(-1.396f,1.795f,.788f+.149f*i,.065f,.13f,white,3);
            C(-1.396f,1.862f,.788f+.149f*i,.019f,.005f,nut);
        }
        Plant(-1.372f,1.73f,.403f,.25f);
        Rod(P(-.983f,.69f,1.356f),P(-.861f,.69f,1.356f),.062f,white);
        B(-.924f,.755f,1.369f,.172f,.021f,.135f,chrome,4);
        B(-.924f,.651f,1.292f,.115f,.14f,.003f,white);
        // Unit bath
        B(-1.051f,.066f,1.876f,1.193f,.128f,.685f,0xd4dfdf,4,2);
        for(int s=-1;s<=1;s+=2){
            B(-1.051f,.31f,1.876f+s*.306f,1.192f,.485f,.072f,white,4,1);
            B(-1.051f+s*.552f,.31f,1.876f,.089f,.485f,.546f,white,4,1);
            B(-1.051f,.55f,1.876f+s*.306f,1.199f,.021f,.089f,tile,4);
            B(-1.051f+s*.552f,.55f,1.876f,.097f,.021f,.524f,tile,4);
        }
        C(-1.425f,.134f,1.892f,.043f,.008f,chrome,4);
        C(-1.425f,.139f,1.892f,.032f,.004f,iron);
        B(-1.631f,1.27f,2.561f,.026f,2.25f,2.071f,0x94aca8,4);
        for(int i=0;i<5;i++)B(-1.615f,1.27f,1.653f+i*.445f,.006f,2.25f,.006f,0x768e88);
        B(-1.593f,1.408f,2.721f,.041f,.917f,.535f,chrome,4);
        B(-1.569f,1.408f,2.721f,.009f,.894f,.512f,0x829393,4);
        B(-1.563f,1.928f,2.721f,.083f,.071f,.551f,glow,5);
        Soft(-1.403f,.726f,2.718f,.461f,.207f,.617f,white,4,.52f);
        Soft(-1.391f,.827f,2.718f,.339f,.021f,.459f,0xaab9b7,4,.77f);
        Block(-1.389f,.489f,2.718f,.46f,.71f,.6f);
        C(-1.439f,.346f,2.718f,.046f,.69f,chrome,4);
        Rod(P(-1.61f,.934f,2.72f),P(-1.391f,.934f,2.72f),.023f,chrome,4);
        Rod(P(-1.536f,.828f,2.231f),P(-1.536f,1.958f,2.231f),.014f,chrome,4);
        Rod(P(-1.536f,1.759f,2.231f),P(-1.382f,1.956f,2.231f),.023f,chrome,4);
        Rod(P(-1.382f,1.956f,2.231f),P(-1.342f,1.925f,2.231f),.063f,chrome,4);
        V prev=P(-1.533f,1.764f,2.231f);
        for(int k=1;k<=24;k++){
            float t=k/24f;
            V next=P(-1.533f+.168f*Sin(t*PI),1.764f-.85f*t-.72f*Sin(t*PI),2.231f+.342f*t);
            Rod(prev,next,.009f,ivory);prev=next;
        }
        B(-1.521f,1.031f,3.31f,.203f,.022f,.49f,white,0,1);
        for(int i=0;i<3;i++)Bottle(-1.513f,1.043f,3.167f+i*.14f,.05f,.227f-i*.033f,i==0?sea:i==1?ivory:0xae6838);
        Rod(P(-1.218f,1.458f,3.527f),P(-.653f,1.458f,3.527f),.014f,chrome,4);
        Soft(-.927f,1.21f,3.493f,.385f,.524f,.063f,sea,3,.24f,0,.006f);
        B(-.927f,.993f,3.46f,.372f,.027f,.009f,ivory,3);
        for(int j=0;j<3;j++)B(-.48f-j*.046f,1,3.227f,.032f,1.98f,.248f,tile,4);
    }
    void Plant(float x,float y,float z,float h){
        float r=h*.214f;
        Tube(P(x,y,z),P(x,y+r*1.66f,z),r*.72f,r,0xbe724c,0,26);
        C(x,y+r*1.61f,z,r*1.072f,r*.233f,0xd78a58);
        C(x,y+r*1.74f,z,r*.899f,.003f,nut);
        for(int k=0;k<15;k++){
            float t=k*2.4f;
            V d=P(Cos(t),0,Sin(t)),s=P(-d.z,0,d.x);
            V baseP=P(x,y+1.74f*r,z);
            V top=baseP+d*r*Rand(.31f,1.41f)+Y*h*Rand(.06f,.4f);
            Rod(baseP,top,h*.007f,0x617340);
            V end=top+d*r*Rand(.69f,1.44f)+Y*r*Rand(-.65f,.68f);
            int color=k%3==0?0x729850:k%3==1?0x3b7149:0x628044;
            for(int j=0;j<=6;j++){
                float f=j/6f;
                V p=V.Lerp(top,end,f)+Y*r*.41f*Sin(f*PI);
                int n=points.Count;
                for(int a=-1;a<=1;a++)
                    Vertex(p+(s*a-Y*Abs(a)*.19f)*r*.448f*Sin(f*PI),(Y+s*a*.44f+d*(f-.4f)).normalized,color,0,f,a);
                if(j>0){Quad(n-3,n-2,n,n+1);Quad(n-2,n-1,n+1,n+2);}
            }
        }
    }
    void Print(float x,float y,float z,float w,float h,int variant){
        B(x,y,z,.035f,h,w,nut,1,1);
        B(x-.02f,y,z,.008f,h-.034f,w-.034f,ivory);
        float r=w*.417f;
        B(x-.026f,y,z,.006f,h*.8f,w*.84f,variant==0?0xe0ab76:0x356c78);
        Rod(P(x-.03f,y+h*.137f,z-.24f*r),P(x-.034f,y+h*.137f,z-.24f*r),r*.34f,variant==0?clay:glow);
        for(int j=0;j<3;j++)for(int k=0;k<=32;k++){
            float f=k/32f;
            float a=.1f*Sin(f*7+j*2+variant)+.025f*Sin(f*17+j)+.01f*Sin(f*50);
            int c=j==0?0x819086:j==1?0x355963:0x1b3741;
            int i=points.Count;
            Vertex(P(x-.035f-.001f*j,y-h*.397f,z+r*(2*f-1)),-X,c,0,0,0);
            Vertex(P(x-.035f-.001f*j,y+h*(a-.071f*j-.03f),z+r*(2*f-1)),-X,c,0,0,0);
            if(k>0)Quad(i-2,i-1,i,i+1);
        }
    }
    void Bedroom(){
        // Closet
        B(1.358f,1.2f,4.297f,.576f,2.4f,1.199f,ivory,0,2);
        B(1.054f,1.047f,4.3f,.051f,2.094f,1.19f,nut,1);
        for(int j=0;j<4;j++){
            float z=3.864f+.292f*j;
            B(1.019f,1.037f,z,.032f,2.023f,.285f,ash,1);
            if(j==1||j==2){
                float a=z+(j==1?.108f:-.108f);
                B(.981f,.967f,a,.018f,.181f,.018f,iron,4);
                for(int k=-1;k<=1;k+=2)B(.991f,.967f+k*.078f,a,.032f,.015f,.017f,iron,4);
            }
        }
        B(1.018f,2.079f,4.3f,.064f,.056f,1.19f,oak,2);
        // Bed, quilt and reading lamp
        B(1.121f,.238f,6.504f,1.012f,.163f,2.044f,nut,2,2);
        for(int i=-1;i<=1;i+=2)for(int j=-1;j<=1;j+=2)C(1.121f+i*.444f,.084f,6.504f+j*.938f,.041f,.168f,nut,1);
        B(1.121f,.492f,7.512f,1.019f,.689f,.075f,oak,2,1);
        Soft(1.121f,.399f,6.489f,.989f,.211f,1.977f,ivory,3,.195f);
        Block(1.121f,.36f,6.489f,.951f,.151f,1.959f,false);
        Soft(1.126f,.593f,7.193f,.772f,.196f,.47f,white,3,.51f,-13,.008f);
        Soft(1.397f,.675f,7.084f,.376f,.39f,.189f,clay,3,.38f,17,.007f);
        Soft(1.086f,.526f,6.245f,1.049f,.211f,1.554f,0xeee5ce,3,.31f,0,.009f);
        Soft(1.096f,.644f,6.862f,1.037f,.118f,.277f,0xd2c7af,3,.41f,-6,.013f);
        // Rippling folded throw with a pair of woven stripes
        for(int j=0;j<=30;j++)for(int k=0;k<=52;k++){
            float u=k/52f,v=j/30f,t=u*1.276f;
            float x=.54f+Max(t-.23f,0)+.007f*Sin(24*v+u*14);
            float y=.676f-Max(.23f-t,0)*1.22f+.011f*Sin(t*22+v*4)+.009f*Sin(t*9-v*6);
            float z=5.609f+v*.487f+.024f*Sin(u*8);
            V n=P(-Clamp01((.279f-t)*17),Clamp01((t-.167f)*16),.205f*Cos(v*6-u*9)).normalized;
            int i=points.Count;
            Vertex(P(x,y,z),n,j==3||j==6||j==26?0x99af9e:0x346366,3,t,z);
            if(j*k!=0)Quad(i-54,i-53,i-1,i);
        }
        Print(1.627f,1.536f,6.28f,.54f,.73f,0);
        Print(1.627f,1.536f,6.965f,.54f,.73f,1);
        B(1.325f,.29f,5.186f,.513f,.537f,.462f,oak,1,2);
        B(1.325f,.559f,5.186f,.554f,.027f,.488f,ash,2);
        for(int j=0;j<2;j++){
            B(1.056f,.181f+j*.235f,5.186f,.024f,.225f,.435f,ash,2);
            Rod(P(1.026f,.206f+j*.235f,5.186f),P(1.052f,.206f+j*.235f,5.186f),.022f,gold,4);
        }
        C(1.344f,.599f,5.184f,.097f,.053f,gold,4);
        C(1.344f,.759f,5.184f,.015f,.313f,gold,4);
        Tube(P(1.344f,.822f,5.184f),P(1.344f,1.064f,5.184f),.171f,.112f,0xffda90,5,42);
        C(1.344f,1.063f,5.184f,.115f,.009f,0xfff0c8,5);
        C(1.344f,.824f,5.184f,.172f,.007f,0xfff4c7,5);
        B(1.115f,.584f,5.168f,.092f,.019f,.169f,dark,4);
        B(1.115f,.596f,5.168f,.082f,.006f,.141f,0x263745,8);
        // Handwoven rug and low table
        B(-.223f,.009f,5.321f,1.343f,.018f,1.769f,0xb55e3c,3,1);
        for(int s=-1;s<=1;s+=2){
            for(int j=0;j<3;j++){
                int c=j==1?nut:0xe3bc8b;
                B(-.223f,.019f,5.321f+s*(.817f-.034f*j),1.337f,.003f,.014f,c,3);
                B(-.223f+s*(.644f-.035f*j),.019f,5.321f,.012f,.003f,1.75f,c,3);
            }
            for(int j=0;j<48;j++)B(-.869f+.0274f*j,.011f,5.321f+s*.898f,.012f,.009f,Rand(.034f,.064f),0xe8d1ae,3);
        }
        for(int j=0;j<4;j++)for(int k=0;k<3;k++){
            V p=P(-.596f+k*.372f,.021f,4.814f+j*.338f);
            Face(p,(X+Z)*.145f,(X-Z)*.145f,0xdba978,3);
            Face(p+Y*.001f,(X+Z)*.111f,(X-Z)*.111f,j%2==0?0x914736:0x4a6460,3);
            Face(p+Y*.002f,(X+Z)*.038f,(X-Z)*.038f,0xdb9460,3);
        }
        float tx=-.575f,tz=5.329f;
        C(tx,.358f,tz,.348f,.045f,oak,1);
        C(tx,.379f,tz,.339f,.011f,ash,1);
        Block(tx,.329f,tz,.69f,.104f,.69f);
        for(int j=0;j<3;j++){
            V d=P(Cos(j*2*PI/3),0,Sin(j*2*PI/3));
            Tube(P(tx,.016f,tz)+d*.279f,P(tx,.337f,tz)+d*.187f,.019f,.029f,nut,1);
        }
        B(tx-.045f,.398f,5.442f,.226f,.026f,.163f,sea,0,1);
        B(tx-.045f,.4f,5.44f,.223f,.015f,.16f,ivory);
        B(tx-.045f,.414f,5.431f,.11f,.006f,.07f,0xc49957);
        B(tx-.18f,.4f,5.253f,.041f,.029f,.154f,dark);
        for(int j=0;j<5;j++)B(tx-.18f,.416f,5.212f+.017f*j,.029f,.005f,.008f,j==0?clay:iron);
        C(tx+.145f,.389f,5.254f,.082f,.01f,nut);
        C(tx+.145f,.445f,5.254f,.046f,.102f,ivory,4);
        C(tx+.145f,.497f,5.254f,.04f,.003f,0x492f22);
        Rod(P(tx+.193f,.467f,5.254f),P(tx+.22f,.467f,5.254f),.008f,white);
        Rod(P(tx+.22f,.467f,5.254f),P(tx+.22f,.419f,5.254f),.008f,white);
        Rod(P(tx+.194f,.419f,5.254f),P(tx+.22f,.419f,5.254f),.008f,white);
        Television();
    }
    int Spine(int k){
        int[] tones={ivory,sea,0x344357,clay,0xd2ac69,0xbaab87,0x7a352d};
        return tones[k%tones.Length];
    }
    void Books(float x,float y,float z,int count){
        for(int k=0;k<count;k++){
            float h=Rand(.15f,.227f),u=z+k*.031f;
            B(x,y+h/2,u,.134f,h,.028f,Spine(k));
            B(x+.068f,y+h*.794f,u,.004f,.012f,.023f,k==0?dark:ivory);
            B(x+.068f,y+h*.303f,u,.004f,.007f,.022f,nut);
        }
    }
    void Television(){
        // Open media unit
        B(-1.397f,.398f,4.898f,.396f,.036f,1.441f,oak,2,1);
        B(-1.397f,.121f,4.898f,.39f,.041f,1.435f,nut,2);
        B(-1.575f,.25f,4.898f,.028f,.274f,1.432f,nut);
        Block(-1.397f,.209f,4.898f,.396f,.415f,1.44f);
        for(int j=0;j<4;j++){
            B(-1.397f,.248f,4.202f+j*.464f,.38f,.269f,.028f,oak,1);
            C(-1.397f+(j%2==0?-.142f:.142f),.054f,j<2?4.29f:5.51f,.029f,.108f,dark);
        }
        Books(-1.307f,.145f,4.26f,11);
        B(-1.392f,.203f,4.892f,.338f,.11f,.391f,iron,4);
        B(-1.219f,.203f,4.871f,.011f,.014f,.276f,dark);
        B(-1.214f,.207f,5.056f,.015f,.009f,.013f,0x80edb7,5);
        B(-1.402f,.241f,5.36f,.341f,.21f,.395f,0xb49b75,3);
        B(-1.226f,.292f,5.36f,.012f,.043f,.123f,nut);
        B(-1.43f,.808f,4.915f,.054f,.643f,1.09f,dark,4,1);
        B(-1.398f,.815f,4.915f,.011f,.593f,1.045f,0x18202b,8);
        B(-1.384f,.505f,4.915f,.008f,.012f,.059f,chrome);
        for(int j=-1;j<=1;j+=2){
            Rod(P(-1.428f,.524f,4.915f+j*.369f),P(-1.264f,.42f,4.915f+j*.411f),.016f,dark);
            Rod(P(-1.428f,.524f,4.915f+j*.369f),P(-1.534f,.42f,4.915f+j*.411f),.016f,dark);
        }
        Plant(-1.349f,.418f,5.483f,.36f);
        B(-1.525f,1.527f,4.86f,.249f,.038f,1.12f,oak,2,1);
        Books(-1.494f,1.548f,4.416f,7);
        Plant(-1.495f,1.548f,5.218f,.411f);
        B(-1.53f,1.675f,4.872f,.033f,.267f,.292f,nut);
        B(-1.509f,1.676f,4.873f,.014f,.238f,.256f,ivory);
        B(-1.501f,1.676f,4.873f,.01f,.192f,.214f,sea);
        Rod(P(-1.494f,1.687f,4.875f),P(-1.488f,1.687f,4.875f),.063f,0xe1a861);
        // Analog wall clock
        Rod(P(-1.645f,1.814f,5.777f),P(-1.586f,1.814f,5.777f),.168f,nut);
        Rod(P(-1.587f,1.814f,5.777f),P(-1.578f,1.814f,5.777f),.153f,ivory);
        V center=P(-1.571f,1.814f,5.777f);
        for(int j=0;j<12;j++){
            V q=P(0,Cos(j*PI/6),Sin(j*PI/6));
            Rod(center+q*.121f,center+q*.139f,.005f,iron);
        }
        Rod(center,center+P(0,.039f,.078f),.007f,dark);
        Rod(center,center+P(0,-.097f,-.06f),.004f,dark);
        Plant(-1.384f,0,5.866f,.655f);
    }
    void Study(){
        B(-1.332f,.72f,6.823f,.611f,.049f,1.298f,ash,2,2);
        for(int i=-1;i<=1;i+=2)for(int j=-1;j<=1;j+=2){
            B(-1.335f+.244f*i,.351f,6.824f+.591f*j,.036f,.702f,.043f,iron,4,1);
        }
        B(-1.332f,.101f,7.415f,.515f,.034f,.039f,iron);
        B(-1.332f,.101f,6.233f,.515f,.034f,.039f,iron);
        B(-1.438f,.263f,7.253f,.411f,.491f,.218f,dark,4,1);
        B(-1.225f,.291f,7.253f,.018f,.378f,.181f,iron);
        C(-1.387f,.758f,6.892f,.123f,.024f,iron,4);
        B(-1.421f,.896f,6.892f,.056f,.26f,.051f,dark);
        B(-1.393f,1.076f,6.892f,.046f,.359f,.617f,dark,4,1);
        Face(P(-1.368f,1.08f,6.892f),-Z*.593f,Y*.33f,white,6);
        B(-1.364f,.905f,6.89f,.005f,.005f,.03f,chrome);
        B(-1.185f,.75f,6.848f,.295f,.009f,.764f,0x384548,3);
        B(-1.181f,.767f,6.926f,.142f,.024f,.398f,iron,4);
        for(int j=0;j<5;j++) for(int i=0;i<15;i++){
            if(j==0&&i>=4&&i<=9)continue;
            B(-1.128f-.0265f*j,.786f,6.743f+.026f*i,.022f,.015f,.023f,i==14?clay:j==4?chrome:tile);
        }
        B(-1.128f,.786f,6.912f,.022f,.015f,.151f,tile);
        Soft(-1.166f,.779f,6.589f,.114f,.049f,.068f,ivory,4,.75f);
        B(-1.188f,.803f,6.589f,.028f,.008f,.008f,iron);
        for(int j=-1;j<=1;j+=2){
            float z=6.891f+j*.4f;
            B(-1.409f,.848f,z,.162f,.205f,.121f,nut,1,1);
            B(-1.323f,.848f,z,.016f,.199f,.115f,dark);
            Rod(P(-1.322f,.82f,z),P(-1.307f,.82f,z),.043f,iron,4);
            Rod(P(-1.314f,.82f,z),P(-1.305f,.82f,z),.021f,dark,4);
            Rod(P(-1.322f,.909f,z),P(-1.308f,.909f,z),.019f,gold,4);
        }
        C(-1.489f,.768f,6.293f,.089f,.044f,iron);
        Rod(P(-1.489f,.769f,6.293f),P(-1.555f,1.143f,6.293f),.014f,iron);
        Rod(P(-1.555f,1.143f,6.293f),P(-1.242f,1.359f,6.293f),.014f,iron);
        Tube(P(-1.246f,1.363f,6.293f),P(-1.209f,1.228f,6.293f),.039f,.106f,sea,4,28);
        Rod(P(-1.209f,1.228f,6.293f),P(-1.207f,1.22f,6.293f),.099f,glow,5);
        for(int k=0;k<3;k++){
            B(-1.206f,.759f+.027f*k,6.313f,.176f,.026f,.204f,Spine(k+1));
            B(-1.202f,.761f+.027f*k,6.313f,.177f,.016f,.2f,ivory);
        }
        Rod(P(-1.26f,.834f,6.263f),P(-1.177f,.834f,6.376f),.006f,iron);
        // Task chair
        float x=-.765f,z0=6.898f;
        C(x,.258f,z0,.044f,.39f,iron,4);
        for(int j=0;j<5;j++){
            V d=P(Cos(j*PI*.4f),0,Sin(j*PI*.4f));
            V foot=P(x,.083f,z0)+d*.267f;
            Rod(P(x,.147f,z0),foot,.024f,iron);
            Rod(foot-Y*.045f,foot+X*.036f-Y*.045f,.037f,dark);
        }
        Soft(x,.457f,z0,.474f,.117f,.485f,0x374746,3,.44f);
        Soft(x+.22f,.749f,z0,.094f,.562f,.465f,0x334344,3,.391f);
        Block(x,.516f,z0,.471f,.493f,.485f);
        for(int j=-1;j<=1;j+=2){
            Rod(P(x,.449f,z0+j*.218f),P(x,.657f,z0+j*.269f),.019f,iron);
            B(x,.669f,z0+j*.269f,.247f,.038f,.061f,dark);
        }
        // Wall mounted AC
        B(-1.517f,2.078f,6.764f,.248f,.294f,.817f,ivory,4,1);
        B(-1.389f,2.096f,6.764f,.026f,.224f,.791f,white,4);
        B(-1.381f,1.965f,6.764f,.024f,.041f,.741f,iron);
        B(-1.362f,1.958f,6.764f,.05f,.009f,.751f,tile);
        B(-1.373f,2.01f,6.488f,.012f,.008f,.017f,0x7fe57c,5);
        B(-1.608f,2.133f,7.364f,.065f,.067f,.405f,ivory);
    }
    void Curtain(int s){
        int c=s==1?0xd7c4a7:0xc8b598;
        for(int j=0;j<=32;j++)for(int k=0;k<=84;k++){
            float t=k/84f,f=j/32f,a=t*15*PI;
            float r=a+.58f*Sin(4*f+t*5)+.11f*Sin(f*11+t*17);
            float w=(s==1?.701f:.548f)+.105f*(1-f)-.08f*Sin(f*PI);
            float x=s*(1.584f-w*t),z=7.522f+.059f*Cos(r)+.011f*Cos(2*r)+.008f*Sin(f*6);
            float y=.039f+f*2.064f+.018f*Cos(r)*(1-f);
            int i=points.Count;
            V n=P(s*3.6f*Sin(r),.045f,-1).normalized;
            Vertex(P(x,y,z),n,j==1||j==31?0xb7a484:c,3,t,f*2);
            if(j*k!=0)Quad(i-86,i-85,i-1,i);
        }
        for(int k=0;k<9;k++)C(s*(1.568f-k*.067f),2.12f,7.519f,.009f,.088f,chrome,4);
    }
    void Outside(){
        B(0,2.222f,7.699f,2.703f,.356f,.109f,ivory,0,1);
        B(0,2.16f,7.517f,3.126f,.031f,.066f,ivory,4);
        Curtain(-1);Curtain(1);
        for(int s=-1;s<=1;s+=2){
            B(s*1.342f,1.023f,7.653f,.049f,2.047f,.147f,oak,1);
            B(0,1.023f+s*1.005f,7.66f,2.68f,.04f,.145f,oak,2);
            B(s*1.694f,1.165f,8.241f,.088f,2.47f,1.194f,0x898992,0,2);
        }
        // Three sliding panes stacked to the right. Clear central passage.
        for(int j=0;j<3;j++){
            float x=j==0?-.869f:j==1?.87f:.801f,z=j==2?7.617f:7.693f;
            Block(x,1,z,.875f,2,.058f);
            for(int s=-1;s<=1;s+=2){
                B(x+.422f*s,1.016f,z,.041f,1.988f,.044f,iron,4);
                B(x,1.016f+.964f*s,z,.864f,.059f,.044f,iron,4);
            }
            B(x,.82f,z,.851f,.032f,.044f,iron,4);
        }
        B(.373f,.974f,7.579f,.023f,.165f,.049f,chrome,4);
        B(0,-.104f,8.241f,3.3f,.118f,1.19f,0x737379,0,1);
        B(0,2.439f,8.241f,3.3f,.109f,1.19f,0x95979c,0,1);
        B(0,.131f,8.807f,3.3f,.384f,.115f,0xa4a2a0,0,2);
        B(0,1.096f,8.806f,3.3f,.052f,.083f,0x575859,4);
        B(0,.376f,8.806f,3.3f,.038f,.039f,iron,4);
        for(int j=0;j<=26;j++)B(-1.608f+j*.1237f,.714f,8.807f,.019f,.753f,.024f,iron,4);
        B(-1.328f,.301f,8.19f,.374f,.624f,.796f,tile,4,2);
        Rod(P(-1.129f,.29f,8.195f),P(-1.141f,.29f,8.195f),.263f,iron);
        for(int j=0;j<15;j++){
            float dy=(j-7)*.033f;
            B(-1.126f,.29f+dy,8.195f,.011f,.013f,2*Sqrt(.068f-dy*dy),ivory);
        }
        Rod(P(-1.11f,.29f,8.195f),P(-1.13f,.29f,8.195f),.071f,tile);
        Plant(1.326f,-.045f,8.394f,.872f);
        Block(1.326f,.14f,8.394f,.363f,.366f,.363f);
        for(int j=0;j<2;j++){
            Soft(.619f+.18f*j,-.014f,7.954f,.128f,.043f,.268f,iron,0,.47f);
            Soft(.619f+.18f*j,.012f,7.998f,.136f,.061f,.12f,sea,0,.53f);
        }
        // Skyline and distant illuminated windows
        Face(P(0,8,61),X*135,Y*107,white,7);
        Face(P(55,8,29),Z*76,Y*107,white,7);
        Face(P(-55,8,29),Z*76,Y*107,white,7);
        Face(P(0,-13,32),X*108,Z*56,0x101627,5);
        for(int row=0;row<3;row++){
            for(float x=-51;x<52;){
                float w=Rand(3.9f,8.3f),z=Rand(18,23)+row*12f,y=Rand(-4,3.2f)+row*2.8f;
                if(row==0 && x<4 && x+w>-3)y=Min(y,.65f);
                if(row==1 && x<3 && x+w>-3)y=Min(y,3.4f);
                int baseColor=row==0?0x111728:row==1?0x192341:0x283254;
                int c=baseColor+Rng.Range(0,8)*0x010101;
                Face(P(x+w/2,(y-13)/2,z),X*w,Y*(y+13),c,5);
                Face(P(x>0?x:x+w,(y-13)/2,z+2),Z*4,Y*(y+13),baseColor,5);
                Face(P(x+w/2,y,z+2),X*w,Z*4,c+0x090909,5);
                if(Rng.value>.5f){
                    Face(P(x+w*.4f,y+.41f,z+.2f),X*w*.42f,Y*.84f,c,5);
                    Face(P(x+w*.4f,y+1.03f,z+.2f),X*.041f,Y*.78f,c,5);
                    Face(P(x+w*.4f,y+1.43f,z+.2f),X*.088f,Y*.071f,0xf04f41,5);
                }
                for(float yy=y-1.46f;yy>-12;yy-=2.59f){
                    for(float xx=x+.706f;xx<x+w-.52f;xx+=1.403f){
                        int tone=Rng.value<.23f?0xf0b66e:Rng.value<.4f?0x92b7e4:0xffde99;
                        bool lit=Rng.value<.46f;
                        if(!lit)tone=c+0x080b16;
                        Face(P(xx,yy,z-.024f),X*.843f,Y*1.05f,tone,lit?9:5);
                        Face(P(xx,yy,z-.029f),X*.059f,Y*1.066f,c,5);
                    }
                    if(row==0)Face(P(x+w/2,yy-.831f,z-.101f),X*w,Y*.156f,c+0x111521,5);
                }
                x+=w+Rand(.31f,1.687f);
            }
        }
    }
}
