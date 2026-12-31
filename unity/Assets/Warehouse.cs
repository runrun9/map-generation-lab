using UnityEngine;
using System.Collections.Generic;
using static UnityEngine.Mathf;

public class Warehouse : MonoBehaviour
{
    public Shader shader;
#if UNITY_WEBGL && !UNITY_EDITOR
    [System.Runtime.InteropServices.DllImport("__Internal")]
    private static extern int WarehouseLocked();
    float lockDeadline;
    [System.Runtime.InteropServices.DllImport("__Internal")]
    private static extern void WarehouseHUD(float x,float height,float depth,float speed,float passed,float seconds,float view,float locked,float relativeYaw,float relativePitch,float collisions);
#endif
    static Vector3 V(float x,float y,float z) => new Vector3(x,y,z);
    static readonly Vector3 X=Vector3.right, Y=Vector3.up, Z=Vector3.forward;
    static readonly Vector3[] route={V(0,2,3),V(0,2,10),V(-6,3.8f,18),V(-6,8.1f,29),V(0,4.5f,40),V(8,1.2f,31),V(8,3,12)};
    static readonly Quaternion I=Quaternion.identity;
    const int steel=0x566b7c, navy=0x21364a, black=0x161f28, orange=0xf66b1b, gold=0xffba21,
        ivory=0xe9eef3, gray=0x9fadb6, teal=0x147c89, red=0xc73528, blue=0x1c5484, white=0xf0fbff, warm=0xffc274;
    const int plain=0, floor=1, wood=2, paper=3, lit=4, sky=5, ring=6, bloom=7, halo=8, paint=9, stripe=10;
    Camera cam;
    Material solid, add;
    Vector3 position,velocity;
    float yaw,pitch,seconds,hitDelay;
    int passed,view,collisions;
    bool running,wasLocked;
    readonly System.Random rand=new System.Random(547);
    float R(float a,float b) => a+(b-a)*(float)rand.NextDouble();
    static Color32 Tint(int c) => new Color32((byte)(c>>16),(byte)(c>>8),(byte)c,255);
    static int Shade(int c,float k) => (Clamp(RoundToInt((c>>16)*k),0,255)<<16) | (Clamp(RoundToInt(((c>>8)&255)*k),0,255)<<8) | Clamp(RoundToInt((c&255)*k),0,255);

    class Batch
    {
        readonly List<Vector3> pts=new List<Vector3>(),norms=new List<Vector3>();
        readonly List<Color32> colors=new List<Color32>();
        readonly List<Vector4> data=new List<Vector4>();
        readonly List<int> idx=new List<int>();
        public int count=>pts.Count;
        public void Quad(Vector3 a,Vector3 b,Vector3 c,Vector3 d,Vector3 n,Color32 color,float u,float v,float kind,float gate)
        {
            int j=pts.Count;
            pts.Add(a); pts.Add(b); pts.Add(c); pts.Add(d);
            for(int k=0;k<4;k++){norms.Add(n); colors.Add(color);}
            data.Add(new Vector4(-u,-v,kind,gate)); data.Add(new Vector4(u,-v,kind,gate));
            data.Add(new Vector4(u,v,kind,gate)); data.Add(new Vector4(-u,v,kind,gate));
            idx.Add(j); idx.Add(j+1); idx.Add(j+2); idx.Add(j); idx.Add(j+2); idx.Add(j+3);
        }
        public void Flush(Transform root, Material mat,bool transparent)
        {
            if(count==0)return;
            var mesh=new Mesh{name="Distribution centre"};
            mesh.SetVertices(pts); mesh.SetNormals(norms); mesh.SetColors(colors); mesh.SetUVs(0,data);
            mesh.SetTriangles(idx,0);
            if(transparent){var bounds=mesh.bounds; bounds.Expand(5); mesh.bounds=bounds;}
            mesh.UploadMeshData(true);
            var go=new GameObject(transparent?"Bloom":"Warehouse section");
            go.transform.SetParent(root,false);
            go.AddComponent<MeshFilter>().sharedMesh=mesh;
            var renderer=go.AddComponent<MeshRenderer>(); renderer.sharedMaterial=mat;
            renderer.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows=false;
            pts.Clear(); norms.Clear(); colors.Clear(); data.Clear(); idx.Clear();
        }
    }
    Batch batch=new Batch(), glow=new Batch();
    void Flush()=>batch.Flush(transform,solid,false);
    void Quad(Vector3 a,Vector3 b,Vector3 c,Vector3 d,Vector3 n,int color,float u,float v,int kind=0,float gate=0)
    {
        bool transparent=kind==halo||kind==bloom;
        var bch=transparent?glow:batch;
        if(bch.count>=64000)bch.Flush(transform,transparent?add:solid,transparent);
        bch.Quad(a,b,c,d,n,Tint(color),u,v,kind,gate);
    }
    // Full width and height vectors, wound for a normal along their cross product.
    void Face(Vector3 p,Vector3 u,Vector3 v,int color,int kind=0,float gate=0)
    {
        u*=.5f; v*=.5f;
        Quad(p-u-v,p+u-v,p+u+v,p-u+v,Vector3.Cross(u,v).normalized,color,u.magnitude,v.magnitude,kind,gate);
    }
    void Glow(Vector3 p,int color,float size)
    {
        Quad(p,p,p,p,Y,color,1,1,halo,size);
    }
    Quaternion frame=Quaternion.identity;
    Vector3 origin;
    void Set(Vector3 centre,float angle=0){origin=centre; frame=Quaternion.Euler(0,angle,0);}
    void ResetFrame(){origin=Vector3.zero;frame=I;}
    Vector3 P(Vector3 local)=>origin+frame*local;
    void Box(Vector3 centre,Vector3 size,int color,bool hard=true,int kind=0,Quaternion? rot=null,float gate=0)
    {
        var q=frame*(rot??I);
        var p=P(centre);
        var x=q*X*size.x;var y=q*Y*size.y;var z=q*Z*size.z;
        Face(p+x*.5f,-z,y,color,kind,gate);Face(p-x*.5f,z,y,color,kind,gate);
        Face(p+y*.5f,x,-z,color,kind,gate);Face(p-y*.5f,x,z,Shade(color,.78f),kind,gate);
        Face(p+z*.5f,x,y,color,kind,gate);Face(p-z*.5f,-x,y,color,kind,gate);
        if(hard)ColliderBox(p,size,q);
    }
    void B(float x,float y,float z,float sx,float sy,float sz,int color,bool hard=true,int kind=0)
        =>Box(V(x,y,z),V(sx,sy,sz),color,hard,kind);
    void Beam(Vector3 a,Vector3 b,float w,float h,int color,bool hard=true,int kind=0)
    {
        var d=b-a;
        Box((a+b)*.5f,V(w,h,d.magnitude),color,hard,kind,Quaternion.LookRotation(d,Abs(d.normalized.y)>.99f?Z:Y));
    }
    void Tube(Vector3 a,Vector3 b,float r,int color,bool hard=true,int sides=10,int kind=0)
    {
        Vector3 dir=(b-a).normalized;
        var q=Quaternion.LookRotation(dir,Abs(dir.y)>.99f?Z:Y);
        if(hard)ColliderBox(P((a+b)*.5f),V(2*r,2*r,(b-a).magnitude),frame*q,true);
        a=P(a); b=P(b); q=frame*q;
        var f=q*Z;
        var h=q*X*r;
        for(int j=1;j<=sides;j++)
        {
            float t=j*(2*PI/sides);
            var k=q*V(Cos(t)*r,Sin(t)*r,0);
            Quad(a+h,a+k,b+k,b+h,(k+h).normalized,color,r*PI/sides,(a-b).magnitude*.5f,kind);
            Quad(a,a+k,a+h,a,-f,color,r,r,kind);
            Quad(b,b+h,b+k,b,f,color,r,r,kind);
            h=k;
        }
    }

    // Broad phase stores every object in cells intersected by its padded world bounds.
    struct Block {public Vector3 p,s; public Quaternion q,inv; public bool cylinder;}
    readonly List<Block>[] cells=new List<Block>[16*6*26];
    const int aw=480,ah=800;
    Color32[] shadows=new Color32[aw*ah];
    static int Cell(Vector3 p) => Clamp(FloorToInt((p.x+15)*.5f),0,15)+16*(Clamp(FloorToInt(p.y*.5f),0,5)+6*Clamp(FloorToInt(p.z*.5f),0,25));
    static Vector3 Positive(Vector3 a)=>V(Abs(a.x),Abs(a.y),Abs(a.z));
    void ColliderBox(Vector3 p,Vector3 size,Quaternion q,bool cylinder=false)
    {
        var obj=new Block{p=p,s=size*.5f,q=q,inv=Quaternion.Inverse(q),cylinder=cylinder};
        var ext=Positive(q*X)*obj.s.x+Positive(q*Y)*obj.s.y+Positive(q*Z)*obj.s.z;
        if(p.y-ext.y<1.25f)Shadow(p,ext.x,ext.z,Clamp01(1-(p.y-ext.y)*.76f));
        ext+=Vector3.one*.93f;
        int lo=Cell(p-ext),hi=Cell(p+ext);
        for(int k=lo/96;k<=hi/96;k++)for(int j=lo/16%6;j<=hi/16%6;j++)for(int i=lo%16;i<=hi%16;i++)
        {
            int at=i+16*j+96*k;
            if(cells[at]==null)cells[at]=new List<Block>();
            cells[at].Add(obj);
        }
    }
    void Shadow(Vector3 p,float sx,float sz,float strength)
    {
        int l=Max(0,FloorToInt((p.x+14-sx)*16)),r=Min(aw,CeilToInt((p.x+16+sx)*16));
        int a=Max(0,FloorToInt((p.z-1-sz)*16)),b=Min(ah,CeilToInt((p.z+1+sz)*16));
        for(int z=a;z<b;z++)for(int x=l;x<r;x++)
        {
            float dx=Max(0,Abs((x+.5f)/16-15-p.x)-sx),dz=Max(0,Abs((z+.5f)/16-p.z)-sz);
            float s=1-strength*(.51f*Exp(-48*(dx*dx+dz*dz))+.32f*Exp(-3*(dx*dx+dz*dz)));
            int at=z*aw+x;
            byte value=(byte)Min(shadows[at].r,s*255);
            shadows[at]=new Color32(value,value,value,255);
        }
    }
    bool Overlap(Vector3 p,float radius,out Vector3 push)
    {
        push=V(Clamp(p.x,-15+radius,15-radius),Clamp(p.y,radius,10-radius),Clamp(p.z,radius,50-radius))-p;
        float deepest=push.magnitude;
        var near=cells[Cell(p)];
        if(near!=null)foreach(var box in near)
        {
            Vector3 d=box.inv*(p-box.p),s=box.s;
            if(Abs(d.x)>=s.x+radius||Abs(d.y)>=s.y+radius||Abs(d.z)>=s.z+radius)continue;
            var diff=d-V(Clamp(d.x,-s.x,s.x),Clamp(d.y,-s.y,s.y),Clamp(d.z,-s.z,s.z));
            if(box.cylinder){
                float r=Sqrt(d.x*d.x+d.y*d.y);
                float scale=r>s.x?1-s.x/r:0;
                diff.x=d.x*scale;diff.y=d.y*scale;
                if(diff.sqrMagnitude<1e-11f){
                    bool cap=s.z-Abs(d.z)<s.x-r;
                    var radial=r>1e-6f?V(d.x/r,d.y/r,0):X;
                    float depth=radius+(cap?s.z-Abs(d.z):s.x-r);
                    if(depth>deepest){deepest=depth;push=box.q*(cap?Z*Sign(d.z):radial)*depth;}
                    continue;
                }
            }
            float len=diff.magnitude;
            if(radius-len<=deepest)continue;
            if(len>.00001f){deepest=radius-len;push=box.q*(diff*(deepest/len));}
            else {
                Vector3 v=s-Positive(d);
                var axis=v.x<=v.y&&v.x<=v.z?X:(v.y<=v.z?Y:Z);
                deepest=radius+Vector3.Dot(v,axis);push=box.q*axis*Sign(Vector3.Dot(d,axis))*deepest;
            }
        }
        return deepest>0;
    }
    void Verify()
    {
        bool clear=true;
        for(int i=1;i<route.Length;i++)
        {
            var a=route[i-1];var b=route[i];
            int steps=CeilToInt(Vector3.Distance(a,b)*10);
            bool warned=false;
            for(int k=0;k<=steps;k++){
                var p=Vector3.MoveTowards(a,b,k*.1f);
                if(Overlap(p,.9f,out var push)&&!warned){Debug.LogWarning("Route clearance at "+p+" push "+push);warned=true;clear=false;}
            }
        }
        if(clear)Debug.Log("Route clear");
    }
    Texture2D Map(Color32[] pixels,int width,int height,bool repeat)
    {
        var t=new Texture2D(width,height,TextureFormat.RGBA32,true,true);
        t.SetPixels32(pixels); t.Apply(true,true); t.wrapMode=repeat?TextureWrapMode.Repeat:TextureWrapMode.Clamp;
        t.filterMode=FilterMode.Trilinear;t.anisoLevel=4;
        return t;
    }
    Texture2D Noise()
    {
        const int side=512;
        var px=new Color32[side*side];
        for(int y=0;y<side;y++)for(int x=0;x<side;x++)
        {
            float a=PerlinNoise(x*.012f,y*.012f)*.67f+PerlinNoise(x*.058f,y*.058f)*.33f;
            float b=PerlinNoise(x*.22f,y*.22f)*.64f+R(0,.36f);
            float c=PerlinNoise(x*.087f,y*.087f)*.64f+R(0,.36f);
            px[x+y*side]=new Color32((byte)(Clamp01(a)*255),(byte)(Clamp01(b)*255),(byte)(Clamp01(c)*255),255);
        }
        for(int j=0;j<750;j++){
            float x=R(0,side),y=R(0,side),a=R(0,PI),length=R(4,80);
            for(int i=0;i<length;i++){
                px[((int)x&511)+(((int)y&511)*side)].a=(byte)R(25,225);
                x+=Cos(a); y+=Sin(a);
            }
        }
        return Map(px,side,side,true);
    }
    // Compact 5 x 7 industrial lettering. Rows are hexadecimal bit masks.
    const string glyphs="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-";
    static readonly string[] font={
        "0E11131519110E","040C040404040E","0E11010204081F","1E01010E01011E","02060A121F0202",
        "1F10101E01011E","0E10101E11110E","1F010204080808","0E11110E11110E","0E11110F01010E",
        "0E11111F111111","1E11111E11111E","0F10101010100F","1E11111111111E","1F10101E10101F",
        "1F10101E101010","0F10101711110F","1111111F111111","0E04040404040E","0702020212120C",
        "11121418141211","1010101010101F","111B1515111111","11191513111111","0E11111111110E",
        "1E11111E101010","0E11111115120D","1E11111E141211","0F10100E01011E","1F040404040404",
        "1111111111110E","11111111110A04","1111111515150A","11110A040A1111","11110A04040404","1F01020408101F",
        "0000001F000000"};
    void Text(string message,Vector3 centre,float h,int col,int kind=lit)
    {
        float unit=h/7;
        for(int i=0;i<message.Length;i++){
            int id=glyphs.IndexOf(message[i]);if(id<0)continue;
            for(int row=0;row<7;row++){
                int value=System.Convert.ToInt32(font[id].Substring(row*2,2),16);
                for(int j=0;j<5;j++){
                    if((value&(16>>j))==0) continue;
                    int end=j;while(end<4&&(value&(16>>(end+1)))!=0)end++;
                    Vector3 p=centre+V((i-(message.Length-1)*.5f)*6+(j+end)*.5f-2,3-row,0)*unit;
                    Face(P(p),frame*X*(end-j+1.013f)*unit,-(frame*Y)*(unit*1.013f),col,kind);
                    j=end;
                }
            }
        }
    }
    void Placard(string msg,Vector3 world,float angle,float width,float h,int baseCol,int ink)
    {
        Set(world,angle);
        B(0,0,0,width,h,.06f,baseCol,true);
        B(0,-h*.45f,-.033f,width,.06f*h,.009f,gold,false);
        Text(msg,V(0,.02f*h,-.037f),Min(h*.62f,width/(msg.Length*.98f)),ink);
        ResetFrame();
    }
    void Line(float x,float z,float w,float d,int color,float angle=0,float y=.004f)
    {
        var q=Quaternion.Euler(0,angle,0);
        Face(V(x,y,z),q*X*w,-(q*Z)*d,color,paint);
    }
    void Arrow(float x,float z,int s)
    {
        Line(x,z,.20f,1.49f,ivory);
        Line(x-.27f,z+.5f*s,.19f,.89f,ivory,45*s,.006f);
        Line(x+.27f,z+.5f*s,.19f,.89f,ivory,-45*s,.006f);
    }
    void Shell()
    {
        Face(V(0,0,25),X*30,-Z*50,0x687077,floor);
        Face(V(0,10,25),X*30,Z*50,0x3b5266);
        for(int s=-1;s<=1;s+=2){
            float z=s==-1?50:0;
            Face(V(0,5,z),X*30*s,Y*10,0x88949f);
            Face(V(-15*s,5,25),-Z*50*s,Y*10,0x939da7);
            B(0,1,z+.06f*s,30,2,.12f,steel);
            B(0,2,z+.09f*s,30,.13f,.08f,gold,false);
            B(-14.94f*s,1,25,.12f,2,50,steel);
            B(-14.91f*s,2,25,.08f,.13f,50,gold,false);
            for(float x=-14.8f;x<15;x+=.43f)B(x,6,z+.015f*s,.045f,8,.05f,steel,false);
            for(float at=.3f;at<50;at+=.43f)B(-14.985f*s,6,at,.05f,8,.045f,steel,false);
            for(float at=2;at<50;at+=6){
                B(-14.74f*s,5,at,.52f,10,.33f,navy);
                B(-14.74f*s,.7f,at,.55f,1.4f,.36f,gold,false,stripe);
                B(-14.48f*s,5,at,.07f,10,.53f,steel);
            }
            for(float at=6;at<50;at+=12){
                float x=14.6f*s;
                B(x,3.7f,at,.44f,.34f,1.28f,navy);
                B(x-.235f*s,3.68f,at,.055f,.17f,1.15f,warm,false,lit);
                Glow(V(x-.37f*s,3.68f,at),0xff8730,1.25f);
            }
        }
        for(int x=-14;x<=14;x+=7){
            for(float z=2;z<49;z+=2.45f){
                if((x==-7&&Abs(z-13.8f)<1.4f)||(x==7&&Abs(z-33.16f)<1.4f)
                   ||(x==0&&Abs(z-28.2f)<1.4f))continue;
                Line(x,z,.09f,1.24f,ivory);
            }
        }
        foreach(float x in new float[]{-12.05f,-8.72f,-4.03f,-.8f,2.48f,5.58f,9.88f,13.18f})
            Line(x,23.7f,.115f,27.4f,gold);
        foreach(float x in new float[]{-10.4f,-2.4f,4.03f,11.5f}){
            Line(x,10,3.29f,.12f,gold);
            for(float t=-1.05f;t<=1.05f;t+=.36f)Line(x+t,9.51f,.16f,.87f,gold,-34);
            for(float z=13;z<38;z+=3)Line(x,z,3.1f,.07f,ivory);
        }
        for(int j=0;j<5;j++){
            Arrow(-6,11+j*7,1); Arrow(7.74f,10+j*7,-1);
        }
        Arrow(0,7.4f,1);
        for(int side=-1;side<=1;side+=2){
            Line(2.1f*side,5.2f,.13f,7.9f,gold);Line(2.33f*side,5.2f,.05f,7.9f,ivory);
            for(int j=0;j<8;j++)Line(2.64f*side,1.4f+j*.99f,.14f,.7f,gold,42*side);
        }
        for(float x=-13;x<=14;x+=.81f){Line(x,42,.36f,1.54f,ivory);Line(x,4.2f,.37f,.94f,ivory);}
        Line(0,43,28,.12f,gold);Line(0,41,28,.12f,gold);
        Flush();
    }
    void Door(float x,float z,float angle,string id)
    {
        Set(V(x,0,z),angle);
        B(0,2.64f,-.18f,5.36f,5.28f,.15f,0x667e94);
        for(float y=.21f;y<5.22f;y+=.21f)
            B(0,y,-.264f,5.2f,.032f,.03f,navy,false);
        for(int i=-1;i<=1;i++){
            B(i*1.45f,2.78f,-.30f,1.31f,.65f,.11f,black,false);
            B(i*1.45f,2.78f,-.36f,1.17f,.52f,.02f,0x204571,false,lit);
            B(i*1.45f,2.92f,-.374f,1.16f,.046f,.01f,0x5285a1,false,lit);
        }
        for(int s=-1;s<=1;s+=2){
            B(s*2.8f,2.6f,-.32f,.32f,5.2f,.4f,navy);
            B(s*2.8f,1.08f,-.54f,.29f,2.16f,.05f,gold,false,stripe);
            B(s*2.8f,3.71f,-.56f,.18f,.41f,.1f,black,false);
            B(s*2.8f,3.82f,-.63f,.12f,.13f,.06f,0xff4025,false,lit);
            Glow(P(V(s*2.8f,3.82f,-.72f)),0xfe2708,.58f);
            Bollard(s*2.48f,-1);
        }
        B(0,5.42f,-.39f,6.2f,.53f,.66f,steel);
        B(0,5.17f,-.74f,4.57f,.075f,.09f,white,false,lit);
        Glow(P(V(0,5.04f,-.86f)),0x6a9cc7,2.61f);
        B(0,6.86f,-.16f,5.65f,1.93f,.23f,navy);
        Text("DOCK",V(-1.12f,6.86f,-.285f),.7f,ivory);
        Text(id,V(1.52f,6.86f,-.285f),1.14f,gold);
        ResetFrame();
    }
    void Bollard(float x,float z)
    {
        B(x,.055f,z,.38f,.11f,.38f,black);
        Tube(V(x,.09f,z),V(x,1.18f,z),.129f,gold);
        for(float y=.36f;y<1;y+=.38f) Tube(V(x,y,z),V(x,y+.17f,z),.133f,black,false);
    }
    void Roof()
    {
        foreach(float x in new float[]{-6,8}){
            for(float z=1;z<49;z+=4){
                B(x,9.969f,z+2,3.65f,.048f,3.74f,0x599dea,false,sky);
                for(int j=-2;j<=2;j++)
                    B(x+j*.915f,9.89f,z+2,.065f,.12f,4,navy);
                B(x,9.89f,z,3.79f,.13f,.18f,steel);
            }
        }
        foreach(float z in new float[]{1.8f,10.4f,19.8f,24,34,41,48}){
            B(0,9.7f,z,30,.23f,.17f,steel);
            B(0,8.69f,z,30,.20f,.17f,steel);
            B(0,8.59f,z,30,.056f,.34f,navy);
            for(int j=0;j<30;j++){
                float y=j%2==0?8.74f:9.62f;
                Beam(V(j-15,y,z),V(j-14,18.36f-y,z),.112f,.104f,steel);
            }
        }
        for(float x=-14.5f;x<15;x+=1.5f)
            if(Abs(x+6)>2&&Abs(x-8)>2)B(x,9.83f,25,.11f,.23f,50,steel);
        foreach(float x in new float[]{-10.5f,4.07f,12.7f}){
            B(x,8.1f,25,1.04f,.64f,49.36f,0x8a9aaa);
            for(float z=1;z<50;z+=2.44f){
                B(x,8.1f,z,1.11f,.72f,.094f,steel);
                B(x,8.97f,z,.037f,1.71f,.037f,steel);
                B(x,7.76f,z+.46f,.8f,.08f,.68f,navy,false);
                for(int k=0;k<6;k++)B(x,7.71f,z+.18f+k*.101f,.76f,.033f,.038f,gray,false);
            }
        }
        foreach(float x in new float[]{-12.25f,-3.81f,2.89f,10.94f}){
            Tube(V(x,8.2f,0),V(x,8.2f,50),.106f,red);
            Tube(V(x+.34f,8.26f,0),V(x+.34f,8.26f,50),.075f,gray);
            for(float z=2;z<50;z+=3.8f){
                Tube(V(x,8.2f,z),V(x,8.2f,z+.15f),.13f,navy,false);
                B(x,8.77f,z,.043f,1.19f,.043f,steel);
            }
        }
        for(int j=-2;j<=1;j++)for(int k=0;k<5;k++){
            float x=1+7*j,z=6+k*10;
            for(int s=-1;s<=1;s+=2)B(x+.87f*s,9.44f,z,.028f,.92f,.028f,gray);
            B(x,9.01f,z,2.26f,.23f,.56f,navy);
            for(int s=-1;s<=1;s+=2)
                B(x,8.87f,z+.12f*s,2.13f,.072f,.157f,white,false,lit);
            for(int m=-1;m<=1;m++)Glow(V(x+.68f*m,8.73f,z),0x779fca,1.47f);
        }
        Flush();
    }
    void Pallet(float x,float y,float z,float w,float d,bool detailed=true)
    {
        const int ply=0xa16b3d;
        if(detailed){
            for(int n=-1;n<=1;n++)B(x+n*(w*.5f-.081f),y+.071f,z,.138f,.125f,d,ply,false,wood);
            for(int j=0;j<6;j++)B(x,y+.145f,z+d*((j+.5f)/6-.5f),w,.047f,d*.147f,Shade(0xc7975d,R(.89f,1.08f)),false,wood);
            for(int n=-1;n<=1;n++)B(x+n*(w*.5f-.078f),y+.016f,z,.15f,.031f,d,0x81552f,false,wood);
        }else{
            B(x,y+.071f,z,w-.078f,.128f,d-.105f,0x805331,false,wood);
            B(x,y+.146f,z,w,.046f,d,0xc7945f,false,wood);
        }
        ColliderBox(P(V(x,y+.085f,z)),V(w,.17f,d),frame);
    }
    static readonly int[] cardboard={0xce965b,0xe5bd85,0xad7844,0xd8aa6b,0xbb8a53,0xa7794e,0xc59c70};
    void Carton(float x,float y,float z,float w,float h,float d,bool detail,bool hard=true)
    {
        int col=cardboard[rand.Next(cardboard.Length)];
        B(x,y+h*.5f,z,w,h,d,col,hard,paper);
        float tape=Min(.118f,w*.154f);
        Face(P(V(x,y+h+.003f,z)),frame*X*tape,-(frame*Z)*d,Shade(col,.75f),paper);
        for(int s=-1;s<=1;s+=2){
            Face(P(V(x,y+h*.825f,z+s*(d*.5f+.003f))),frame*X*tape*s,Y*h*.35f,Shade(col,.75f),paper);
            if(!detail && s==1)continue;
            var p=V(x+w*.239f*s,y+h*.57f,z+s*(d*.5f+.004f));
            Face(P(p),frame*X*s*w*.27f,Y*Min(.24f,h*.37f),0xe5dfcb,paper);
            Face(P(p+V(0,-.033f,s*.002f)),frame*X*s*w*.196f,Y*.044f,black);
            if(detail)for(int j=0;j<5;j++)
                Face(P(p+V((j-2)*w*.032f,.029f,s*.002f)),frame*X*s*w*R(.008f,.026f),Y*.048f,navy);
        }
        if(detail){
            for(int s=-1;s<=1;s+=2){
                Face(P(V(x+s*(w*.5f+.003f),y+h*.4f,z-d*.13f)),frame*Z*(-s*d*.25f),Y*.138f,ivory,paper);
                Face(P(V(x+s*(w*.5f+.007f),y+h*.4f,z-d*.13f)),frame*Z*(-s*d*.17f),Y*.067f,navy);
                // Printed orientation symbols on the cardboard.
                var mark=V(x-w*.31f*s,y+h*.39f,z+s*(d*.5f+.003f));
                Face(P(mark-Y*.075f),frame*X*s*.162f,Y*.017f,0x4d3624,paper);
                for(int t=-1;t<=1;t+=2){
                    var arrow=mark+X*t*.04f;
                    Face(P(arrow),frame*X*s*.019f,Y*.103f,0x4d3624,paper);
                    for(int v=-1;v<=1;v+=2)
                        Face(P(arrow+V(v*.014f,.042f,0)),frame*V(.019f,.019f*v,0)*s,frame*V(-v*.044f,.044f,0),0x4d3624,paper);
                }
            }
        }
    }
    void Load(float x,float y,float z,bool close)
    {
        Pallet(x,y,z,1.81f,1.47f,close);
        int count=rand.Next(3)==0?1:2;
        int tiers=rand.Next(3)==0?1:2;
        float h=R(1.02f,1.75f)/tiers;
        for(int j=0;j<count;j++)for(int k=0;k<tiers;k++){
            float cx=x+1.72f*((j+.5f)/count-.5f);
            Carton(cx,y+.17f+k*h,z,1.72f/count-.027f,h-.009f,1.36f,close);
        }
        if(count==1||rand.Next(4)==0){
            for(int s=-1;s<=1;s+=2)
                B(x+.52f*s,y+.17f+h*tiers*.5f,z,.033f,h*tiers+.015f,1.39f,0x323739,false);
        }
    }
    void Rack(float x,float start,int bays,string id)
    {
        const float span=3.38f;
        float end=start+bays*span;
        Shadow(V(x,0,(start+end)*.5f),1.14f,(end-start)/2,.82f);
        for(int j=0;j<=bays;j++){
            float z=start+j*span;
            for(int s=-1;s<=1;s+=2){
                float a=x+s*1.04f;
                B(a,3.54f,z,.142f,7.08f,.129f,blue);
                B(a,.098f,z,.32f,.19f,.31f,navy);
                B(a,.51f,z,.229f,.88f,.238f,gold,false,stripe);
                B(a+s*.067f,3.97f,z,.018f,6.1f,.042f,0x0b3757,false);
                for(int k=0;k<3;k++)
                    B(a,1.09f+2.16f*k,z,.169f,.13f,.167f,steel,false);
                B(a,7.053f,z,.166f,.068f,.161f,navy,false);
            }
            for(int k=0;k<6;k++){
                int s=k%2==0?1:-1;
                Beam(V(x-s,1.1f*k+.24f,z),V(x+s,1.1f*k+1.34f,z),.066f,.077f,steel);
            }
            if(j==bays)break;
            for(int k=0;k<4;k++){
                float y=.18f+2.16f*k;
                B(x,y,z+span*.5f,2,.103f,span,0x685e51);
                for(int s=-1;s<=1;s+=2){
                    float a=x+1.017f*s;
                    B(a,y,z+span*.5f,.146f,.215f,span-.129f,orange);
                    B(a+s*.078f,y,z+.51f,.016f,.127f,.44f,ivory,false);
                    B(a+s*.089f,y,z+.45f,.009f,.079f,.217f,black,false);
                }
                bool open=(j+2*k+id[1])%5==0 || (k==1 && (j==2||j==bays-2));
                if(k==3){
                    for(int m=1;m<7;m++)
                        B(x,y+.064f,z+span*m/7,1.99f,.027f,.067f,steel,false);
                    continue;
                }
                if(open)continue;
                for(int a=0;a<2;a++){
                    if(rand.NextDouble()<.13 && j>0)continue;
                    Load(x,y+.056f,z+span*(.27f+.46f*a),j==0||j==bays-1);
                }
            }
        }
        for(int s=-1;s<=1;s+=2){
            float z=s<0?start:end;
            Placard(id,V(x,5.29f,z+s*.16f),s<0?0:180,2.05f,1.28f,navy,white);
            for(int t=-1;t<=1;t+=2){
                B(x+t*.63f,5.95f,z+s*.197f,.058f,.215f,.19f,steel,false);
                B(x+t*.71f,2.46f,z+s*.152f,.064f,.35f,.242f,navy,false);
            }
            B(x,6.075f,z+s*.248f,1.72f,.126f,.168f,navy,false);
            B(x,2.333f,z+s*.198f,1.73f,.166f,.231f,navy);
            B(x,2.292f,z+s*.321f,1.52f,.065f,.103f,0xffbc65,false,lit);
            Glow(V(x,2.256f,z+s*.443f),0xe87e28,1.18f);
            B(x+.921f,4.107f,z+s*.141f,.22f,.42f,.171f,navy,false);
            B(x+.921f,4.194f,z+s*.243f,.131f,.127f,.066f,0xff3525,false,lit);
            Glow(V(x+.921f,4.194f,z+s*.335f),0xff250e,.49f);
            B(x,6.08f,z+s*.337f,1.54f,.064f,.034f,0x9fd5ff,false,lit);
            Glow(V(x,6.08f,z+s*.46f),0x456a92,.73f);
            B(x,.47f,z+s*.21f,2.24f,.79f,.12f,gold,true,stripe);
            for(int t=-1;t<=1;t+=2)Bollard(x+.92f*t,z+s*.48f);
        }
        Flush();
    }
    void Forklift(float x,float z,float angle,int col)
    {
        Set(V(x,0,z),angle);
        Shadow(P(V(0,0,0)),.87f,1.41f,.92f);
        B(0,.434f,0,1.28f,.458f,2.52f,black);
        B(0,.84f,.37f,1.39f,.606f,1.83f,col);
        B(0,1.1f,.95f,1.31f,.452f,.74f,col);
        B(0,.85f,1.346f,1.21f,.64f,.197f,col);
        B(0,1.34f,.96f,1.22f,.092f,.67f,navy);
        B(0,.67f,1.439f,1.19f,.16f,.12f,black);
        for(int k=0;k<4;k++)B(0,.89f+.062f*k,1.449f,.78f,.031f,.03f,navy,false);
        for(int s=-1;s<=1;s+=2){
            B(s*.52f,1.21f,1.338f,.19f,.087f,.045f,0xff3314,false,lit);
            B(s*.665f,.64f,-.6f,.19f,.28f,1.04f,col);
            B(s*.768f,.526f,-.456f,.088f,.1f,.64f,gray);
            B(s*.606f,1.64f,.63f,.096f,1.6f,.121f,black);
            Beam(V(s*.609f,1.11f,-.9f),V(s*.609f,2.42f,-.71f),.089f,.101f,black);
            B(s*.661f,2.31f,-.797f,.313f,.204f,.189f,steel);
            B(s*.672f,2.31f,-.899f,.231f,.144f,.025f,warm,false,lit);
            Glow(P(V(s*.716f,2.31f,-1.05f)),0xffa74d,.692f);
            for(int axle=-1;axle<=1;axle+=2){
                float at=axle<0?-.955f:.908f;
                float r=axle<0?.414f:.335f;
                Tube(V(s*.488f,r,at),V(s*.845f,r,at),r,black,true,18);
                Tube(V(s*.846f,r,at),V(s*.868f,r,at),r*.676f,steel,false,16);
                Tube(V(s*.87f,r,at),V(s*.89f,r,at),r*.43f,col,false,12);
                for(int bolt=0;bolt<6;bolt++){
                    float a=PI*bolt/3;
                    B(s*.895f,r+Cos(a)*r*.29f,at+Sin(a)*r*.29f,.028f,.037f,.037f,black,false);
                }
                for(int tread=0;tread<18;tread++){
                    float a=PI*tread/9;
                    Box(V(s*.672f,r+Cos(a)*r,at+Sin(a)*r),V(.33f,.025f,.065f),0x293036,false,0,Quaternion.Euler(tread*20,0,0));
                }
            }
            B(s*.477f,1.49f,-1.352f,.148f,2.84f,.203f,navy);
            B(s*.37f,1.61f,-1.36f,.058f,2.56f,.16f,gray);
            B(s*.477f,1.51f,-1.46f,.115f,.69f,.045f,gold,false,stripe);
            B(s*.375f,.62f,-1.62f,.142f,.838f,.094f,black);
            B(s*.375f,.223f,-2.226f,.142f,.09f,1.30f,steel);
            B(s*.375f,.229f,-2.787f,.147f,.10f,.19f,gold,false);
        }
        B(0,2.435f,-.04f,1.398f,.129f,1.563f,black);
        B(0,2.506f,-.06f,1.41f,.039f,1.58f,col,false);
        B(0,1.23f,.094f,.663f,.188f,.548f,black);
        B(0,1.532f,.35f,.678f,.65f,.135f,black);
        B(0,1.127f,-.88f,1.096f,.34f,.362f,navy);
        Beam(V(-.17f,1.13f,-.78f),V(-.17f,1.57f,-.488f),.058f,.063f,black);
        Tube(V(-.17f,1.558f,-.5f),V(-.17f,1.592f,-.477f),.22f,black,false,14);
        B(0,2.839f,-1.36f,1.042f,.139f,.216f,navy);
        B(0,.536f,-1.516f,1.177f,.635f,.129f,steel);
        B(0,.664f,-1.589f,1.14f,.219f,.052f,gold,false,stripe);
        Tube(V(0,.39f,-1.35f),V(0,2.74f,-1.35f),.084f,steel);
        Tube(V(.45f,2.515f,.501f),V(.45f,2.69f,.501f),.091f,0xff8d14,false,12,lit);
        Glow(P(V(.45f,2.75f,.5f)),0xff760b,.75f);
        ResetFrame();
        Flush();
    }
    void Rail(Vector3 a,Vector3 b,int posts)
    {
        for(int i=0;i<=posts;i++){
            Vector3 p=Vector3.Lerp(a,b,(float)i/posts);
            Beam(p,p+Y*1.14f,.065f,.065f,gold);
        }
        Beam(a+Y*.61f,b+Y*.61f,.052f,.052f,gold);
        Beam(a+Y*1.14f,b+Y*1.14f,.072f,.074f,gold);
        Beam(a+Y*.07f,b+Y*.07f,.066f,.14f,steel);
    }
    void Loft()
    {
        const float h=4.32f;
        B(12.23f,h-.173f,38.91f,5.48f,.346f,9.82f,steel);
        for(float z=34.26f;z<44;z+=4.62f){
            for(int s=0;s<=1;s++){
                float x=9.68f+s*4.81f;
                B(x,2,z,.266f,4,.272f,navy);
                B(x,.62f,z,.34f,1.24f,.34f,gold,true,stripe);
                Beam(V(x,3,z),V(x+(s==0?1:-1),3.93f,z),.12f,.148f,steel);
            }
            B(12.2f,3.916f,z,5.49f,.24f,.256f,navy);
            B(12.2f,3.73f,z,2.46f,.083f,.182f,warm,false,lit);
            Glow(V(12.2f,3.63f,z),0xe89049,1.02f);
        }
        B(9.48f,h-.177f,38.91f,.074f,.285f,9.82f,gold,false,stripe);
        Rail(V(9.54f,h,34),V(9.54f,h,43.76f),7);
        Rail(V(9.54f,h,43.76f),V(14.78f,h,43.76f),4);
        Rail(V(9.54f,h,34),V(12.18f,h,34),2);
        for(int step=0;step<24;step++){
            float y=h*(step+1)/24;
            B(13.205f,y-.045f,28.125f+step*.25f,1.995f,.09f,.251f,gray);
            B(13.205f,y-.023f,28+step*.25f,1.995f,.049f,.035f,gold,false);
        }
        for(int s=-1;s<=1;s+=2){
            float x=13.205f+s;
            Rail(V(x,.099f,28),V(x,h+.053f,34),6);
            Beam(V(x,.0f,28),V(x,h-.193f,34),.12f,.231f,navy);
        }
        for(int j=0;j<2;j++)Load(13.44f,h,39.51f+j*1.68f,true);
        Placard("SORT",V(9.436f,h-.39f,38.6f),90,3.25f,.78f,navy,warm);
    }
    void Office()
    {
        // A walkable maintenance roof over the illuminated dispatch office.
        B(-10.48f,3.78f,44.92f,8.92f,.305f,9.92f,gray);
        B(-10.48f,.59f,40.15f,8.86f,1.18f,.18f,steel);
        B(-6.18f,.59f,44.84f,.18f,1.18f,9.47f,steel);
        B(-10.48f,3.32f,40.15f,8.86f,.661f,.18f,steel);
        B(-6.18f,3.32f,44.84f,.18f,.661f,9.47f,steel);
        Rail(V(-14.77f,3.93f,40.12f),V(-6.19f,3.93f,40.12f),6);
        Rail(V(-6.19f,3.93f,40.12f),V(-6.19f,3.93f,49.65f),7);
        for(int j=0;j<=6;j++){
            B(-14.7f+1.42f*j,2.08f,40.15f,.095f,1.89f,.176f,navy);
            B(-6.18f,2.08f,40.15f+1.56f*j,.176f,1.89f,.095f,navy);
        }
        // Clear glass. The frame and fine horizontal blinds make the glazing visible.
        ColliderBox(V(-10.48f,2.1f,40.15f),V(8.86f,1.8f,.08f),I);
        ColliderBox(V(-6.18f,2.1f,44.84f),V(.08f,1.8f,9.47f),I);
        for(int j=0;j<5;j++){
            B(-10.48f,2.965f-j*.1f,40.25f,8.86f,.044f,.092f,0xc5b89c,false);
            B(-6.26f,2.965f-j*.1f,44.84f,.092f,.044f,9.47f,0xc5b89c,false);
        }
        for(int j=0;j<3;j++){
            float x=-8-j*2.34f;
            B(x,3.56f,42.68f,1.72f,.095f,.597f,warm,false,lit);
            Glow(V(x,3.317f,42.68f),0xffbc61,1.41f);
            B(x,.48f,42.54f,1.89f,.96f,.94f,woodColor);
            B(x,1,42.54f,2,.084f,.97f,ivory);
            B(x,1.327f,42.43f,.085f,.633f,.09f,navy);
            B(x,1.55f,42.43f,.89f,.51f,.098f,black);
            B(x,1.554f,42.379f,.823f,.44f,.014f,0x579bb2,false,lit);
            for(int k=0;k<3;k++)B(x-.15f,1.685f-.088f*k,42.369f,.48f-.083f*k,.02f,.009f,white,false,lit);
            B(x,.87f,43.42f,.715f,1.34f,.23f,navy);
            B(x,1.5f,47.71f,1.62f,3,.86f,steel);
            for(int k=0;k<5;k++){
                B(x,.32f+.571f*k,47.257f,1.51f,.512f,.07f,gray);
                B(x,.41f+.571f*k,47.21f,.45f,.047f,.051f,black);
            }
        }
        Placard("CONTROL",V(-10.48f,3.34f,40),0,4.37f,.61f,teal,ivory);
        Placard("OFFICE",V(-6.07f,3.34f,44.72f),90,3.8f,.61f,teal,ivory);
        B(-13.34f,4.613f,46,1.89f,1.36f,2.73f,gray);
        for(int k=0;k<9;k++) B(-12.376f,4.135f+k*.116f,46,.062f,.051f,2.27f,navy,false);
        Tube(V(-13.32f,5.28f,46),V(-13.32f,5.43f,46),.72f,navy,true,16);
        Flush();
    }
    const int woodColor=0xb48958;
    void Fence(float x,float z,float width,float angle)
    {
        Set(V(x,0,z),angle);
        int bays=RoundToInt(width/2);
        for(int j=0;j<=bays;j++)B(width*((float)j/bays-.5f),1.352f,0,.09f,2.704f,.105f,gold);
        for(int j=0;j<2;j++)B(0,.13f+j*2.49f,0,width,.09f,.1f,gold);
        ColliderBox(P(V(0,1.35f,0)),V(width,2.5f,.046f),frame);
        for(float v=-width*.5f-2.5f;v<width*.5f;v+=.221f){
            float l=Max(-width*.5f,v),r=Min(width*.5f,v+2.5f);
            if(r-l<.011f)continue;
            for(int s=-1;s<=1;s+=2){
                var a=V(l,1.379f+s*(l-v-1.25f),.012f*s);
                var b=V(r,1.379f+s*(r-v-1.25f),.012f*s);
                Beam(a,b,.012f,.012f,steel,false);
            }
        }
        ResetFrame();
    }
    void Conveyor()
    {
        // A roller bridge over the return leg. Keep the lowest visible lip above 3.2 m.
        const float z=22.32f;
        B(8,3.48f,z,5.46f,.173f,1.39f,black);
        for(int s=-1;s<=1;s+=2){
            B(8,3.495f,z+s*.743f,5.49f,.41f,.12f,steel);
            B(8,3.455f,z+s*.812f,5.38f,.199f,.023f,gold,false,stripe);
            for(int t=-1;t<=1;t+=2){
                float x=8+t*2.104f;
                B(x,1.682f,z+s*.656f,.168f,3.364f,.183f,navy);
                B(x,.54f,z+s*.656f,.241f,1.08f,.221f,gold);
                Beam(V(x,2.4f,z+s*.656f),V(x-t*.53f,3.323f,z+s*.656f),.089f,.123f,steel);
            }
        }
        for(float x=5.41f;x<10.71f;x+=.158f)
            Tube(V(x,3.612f,z-.642f),V(x,3.612f,z+.642f),.074f,gray,false,8);
        B(8,3.366f,z,2.43f,.087f,.196f,white,false,lit);
        Glow(V(8,3.245f,z),0x6484ac,.72f);
        Carton(6.43f,3.688f,z,.87f,.63f,.92f,true);
        Carton(7.65f,3.688f,z,.97f,.91f,1.12f,true);
        Carton(9.54f,3.688f,z,.72f,.77f,1.05f,true);
        B(5.904f,1.65f,z-.82f,.42f,.53f,.251f,gray);
        B(5.904f,1.75f,z-.964f,.231f,.081f,.045f,0x83ffd0,false,lit);
        Tube(V(5.904f,1.53f,z-.91f),V(5.904f,1.53f,z-1),.086f,red,false);
    }
    void Details()
    {
        // Suspended lane markers and painted stencils are readable from opposite approaches.
        for(int lane=0;lane<3;lane++){
            float x=lane==0?-6:lane==1?1:8;
            float z=lane==2?34:19.8f;
            string nameplate=lane==0?"01":lane==1?"02":"03";
            for(int s=-1;s<=1;s+=2){
                B(x+1.08f*s,8.174f,z,.031f,1.052f,.031f,gray);
                B(x+1.579f*s,7.063f,z,.12f,1.42f,.15f,gold);
            }
            B(x,7.063f,z,3.1f,1.42f,.126f,navy);
            B(x,7.794f,z,3.2f,.065f,.19f,0xc0d7e8,false,lit);
            for(int s=-1;s<=1;s+=2){
                Set(V(x,7.063f,z),s==1?0:180);
                Text(nameplate,V(.664f,0,-.071f),.872f,ivory);
                Text("ZONE",V(-.818f,.18f,-.071f),.296f,gold);
                B(-.818f,-.218f,-.074f,.958f,.096f,.012f,gold,false,lit);
                ResetFrame();
            }
            frame=Quaternion.Euler(0,lane==2?180:0,0)*Quaternion.Euler(90,0,0);
            origin=V(lane==2?7.88f:x,.011f,lane==2?33.16f:lane==0?13.8f:28.2f);
            Text(nameplate,Vector3.zero,1.19f,0xf6d183,paint);
            ResetFrame();
        }
        // Cargo receiving and outbound staging lanes.
        for(int j=0;j<3;j++){
            float x=-12.65f+j*2.11f;
            Load(x,0,2.68f,true);
            Load(x,0,4.36f,true);
        }
        Fence(-10.89f,6.47f,7.33f,0);
        Fence(-7.231f,3.57f,5.81f,90);
        Placard("CAGE 1",V(-10.21f,1.75f,6.57f),180,2.37f,.56f,navy,warm);
        for(int j=0;j<6;j++)Pallet(-5.06f,.17f*j,8.06f,1.98f,1.39f);
        Load(-6.44f,0,9.41f,true);
        Load(4.91f,0,7.49f,true);
        for(int j=0;j<3;j++)Pallet(3.39f,.17f*j,8.27f,1.33f,1.21f);
        Load(12,0,7.72f,true);
        Load(-3.94f,0,45.45f,true);
        Load(-3.92f,0,47.17f,true);
        Load(-3.99f,0,43.73f,true);
        for(int i=0;i<7;i++)Pallet(3.44f,i*.17f,46.83f,1.72f,1.32f);
        for(int j=0;j<3;j++)Load(2.34f+j*1.89f,0,37.17f,true);
        for(int j=0;j<3;j++)Load(-12.78f,0,36.01f+j*1.55f,true);
        for(int j=0;j<2;j++)Load(12.14f+j*1.94f,0,46.58f,true);
        Fence(12.43f,45.09f,4.95f,0);
        Placard("HOLD",V(12.43f,1.79f,45),0,1.69f,.62f,navy,ivory);
        for(int s=-1;s<=1;s+=2){
            float x=s==1?-4.91f:4.68f,z=s==1?.36f:49.64f;
            B(x,1.219f,z,1.556f,2.438f,.18f,black);
            B(x,1.197f,z+s*.11f,1.391f,2.394f,.059f,teal);
            B(x,1.24f,z+s*.16f,1.214f,.094f,.073f,gray);
            B(x,1.82f,z+s*.16f,.47f,.55f,.057f,0x254768,false,lit);
            Placard("EXIT",V(x,2.79f,z+s*.136f),s<0?0:180,1.47f,.55f,0x087334,0x91ffb5);
            Glow(V(x,2.79f,z+s*.31f),0x19d466,.96f);
        }
        B(1.13f,5.71f,17.51f,1.24f,.184f,.39f,black);
        B(1.13f,5.596f,17.51f,1.16f,.059f,.296f,warm,false,lit);
        B(1.13f,7.745f,17.51f,.043f,4.069f,.044f,navy);
        Glow(V(1.13f,5.47f,17.51f),0xff9c37,1.58f);
        Flush();
    }
    void Gates()
    {
        for(int i=1;i<route.Length;i++){
            var p=route[i];
            const int segments=96;
            for(int j=0;j<segments;j++){
                float a=360f*j/segments;
                var q=Quaternion.AngleAxis(a,Z);
                Vector3 n=q*Y;
                // The inner tangent of each light segment lies exactly 1 m from the axis.
                Box(p+n*1.051f,V(.0706f,.102f,.092f),white,false,ring,q,i);
                Box(p+n*1.121f,V(.075f,.051f,.12f),navy,false,0,q);
                if(j%12==0&&!(i==5&&j==segments/2)){
                    Box(p+n*1.155f,V(.166f,.095f,.138f),steel,false,0,q);
                    Box(p+n*1.222f,V(.089f,.059f,.08f),white,false,ring,q,i);
                }
            }
            Face(p,X*3.14f,Y*3.14f,white,bloom,i);
        }
        Flush();
        glow.Flush(transform,add,true);
    }
    void Start()
    {
        cam=Camera.main;
        if(!cam)cam=new GameObject("FPV").AddComponent<Camera>();
        cam.fieldOfView=70;cam.nearClipPlane=.037f;cam.farClipPlane=80;
        cam.clearFlags=CameraClearFlags.SolidColor;cam.backgroundColor=new Color(.035f,.079f,.139f);
        cam.allowMSAA=true;cam.allowHDR=false;
        if(QualitySettings.antiAliasing==0)QualitySettings.antiAliasing=2;
        solid=new Material(shader);
        solid.SetTexture("_Noise",Noise());
        for(int i=0;i<shadows.Length;i++)shadows[i]=Tint(0xffffff);
        add=new Material(solid);add.renderQueue=3000;add.SetFloat("_Write",0);add.SetFloat("_Dst",1);add.SetFloat("_Cull",0);
        Shell();Roof();
        Door(0,50,0,"01");Door(9.1f,50,0,"02");
        Door(0,0,180,"03");Door(9.1f,0,180,"04");
        Flush();
        Rack(-10.4f,10.68f,7,"A1");
        Rack(-2.4f,17.67f,4,"A2");
        Rack(4.03f,10.68f,6,"B1");
        Rack(11.5f,10.68f,5,"B2");
        Forklift(1.36f,16.61f,-17,0xff9c13);
        Forklift(-7.33f,36.84f,-79,0xde3924);
        Forklift(10.86f,4.19f,118,0xeca60f);
        Conveyor();Loft();Office();Details();Gates();
        solid.SetTexture("_AO",Map(shadows,aw,ah,false));shadows=null;
        Verify();
        ResetView(1);Sync(false);
        Debug.Log("Warehouse ready");
    }
    void ResetView(int id)
    {
        view=id;passed=0;seconds=0;running=false;collisions=0;hitDelay=0;
        velocity=Vector3.zero;
        position=id==1?route[0]:(id==2?V(-8,8.1f,6):V(8,3,46));
        yaw=id==1?0:(id==2?18:200);
        pitch=id==1?0:(id==2?17:5);
        Lights();
    }
    void Lights()
    {
        int next=passed+1;
        solid.SetFloat("_NextGate",next);add.SetFloat("_NextGate",next);
        Vector3 p=route[Min(next,6)];
        solid.SetVector("_Target",new Vector4(p.x,p.y,p.z,next>6?0:1));
    }
    void Step(Vector3 wish,float dt)
    {
        float lambda=wish.sqrMagnitude>.001f?5.9f:5.08f;
        var initial=velocity;
        velocity=wish+(initial-wish)*Exp(-lambda*dt);
        if(velocity.sqrMagnitude<.000001f)velocity=Vector3.zero;
        Vector3 prev=position;
        position+=wish*dt+(initial-velocity)/lambda;
        hitDelay=Max(0,hitDelay-dt);
        for(int iteration=0;iteration<6;iteration++){
            if(!Overlap(position,.2f,out var push))break;
            float length=push.magnitude;
            if(length<=.000001f)break;
            var n=push/length;
            position+=push+n*.00008f;
            float vn=Vector3.Dot(velocity,n);
            if(vn<0){
                if(hitDelay<=0){collisions++;hitDelay=.27f;}
                velocity-=(vn<-.4f?1.21f:1)*vn*n;
            }
        }
        if(view!=1||!running||passed==6)return;
        Vector3 target=route[passed+1];
        float before=prev.z-target.z,after=position.z-target.z;
        if((before<0&&after>=0)||(before>0&&after<=0)){
            float t=before/(before-after);
            Vector3 intersection=Vector3.Lerp(prev,position,t);
            if((intersection-target).sqrMagnitude<=1){
                passed++;Lights();
                if(passed==6){seconds+=dt*t;running=false;return;}
            }
        }
        seconds+=dt;
    }
    static int Key(KeyCode key)=>Input.GetKey(key)?1:0;
    void Update()
    {
        if(Input.GetKeyDown(KeyCode.R)||Input.GetKeyDown(KeyCode.Alpha1))ResetView(1);
        else if(Input.GetKeyDown(KeyCode.Alpha2))ResetView(2);
        else if(Input.GetKeyDown(KeyCode.Alpha3))ResetView(3);
        bool escape=Input.GetKeyDown(KeyCode.Escape);
        if(escape)Cursor.lockState=CursorLockMode.None;
        else if(Input.GetMouseButtonDown(0)){
            Cursor.lockState=CursorLockMode.Locked;
#if UNITY_WEBGL && !UNITY_EDITOR
            lockDeadline=Time.realtimeSinceStartup+3;
#endif
        }
#if UNITY_WEBGL && !UNITY_EDITOR
        bool browserLocked=WarehouseLocked()!=0;
        bool locked=browserLocked&&!escape&&Application.isFocused;
        // Pointer lock is granted after mouse-up. Never cancel a pending request
        // just because the browser hasn't delivered pointerlockchange yet.
        if(!browserLocked&&(wasLocked||Time.realtimeSinceStartup>=lockDeadline)
            &&Cursor.lockState!=CursorLockMode.None)Cursor.lockState=CursorLockMode.None;
#else
        bool locked=Cursor.lockState==CursorLockMode.Locked && Application.isFocused;
#endif
        Cursor.visible=!locked&&Cursor.lockState!=CursorLockMode.Locked;
        if(locked&&wasLocked){
            yaw=Repeat(yaw+Input.GetAxisRaw("Mouse X")*1.2f,360);
            pitch=Clamp(pitch-Input.GetAxisRaw("Mouse Y")*1.2f,-89,89);
            Vector3 input=V(Key(KeyCode.D)-Key(KeyCode.A),Key(KeyCode.Space)-Max(Key(KeyCode.LeftControl),Key(KeyCode.RightControl)),Key(KeyCode.W)-Key(KeyCode.S));
            if(input.sqrMagnitude>0&&view==1&&passed<6)running=true;
            Vector3 wish=(Quaternion.Euler(0,yaw,0)*input.normalized)*(Input.GetKey(KeyCode.E)?10:6);
            float duration=Min(Time.unscaledDeltaTime,.333333f);
            int steps=Max(1,CeilToInt(duration*150));
            for(int j=0;j<steps;j++)Step(wish,duration/steps);
        }
        wasLocked=locked;
        Sync(locked);
    }
    void Sync(bool locked)
    {
        cam.transform.SetPositionAndRotation(position,Quaternion.Euler(pitch,yaw,0));
#if UNITY_WEBGL && !UNITY_EDITOR
        Vector3 to=route[Min(passed+1,6)]-position;
        float relativeYaw=passed==6?0:DeltaAngle(yaw,Atan2(to.x,to.z)*Rad2Deg);
        float relativePitch=passed==6?0:Atan2(to.y,Sqrt(to.x*to.x+to.z*to.z))*Rad2Deg+pitch;
        WarehouseHUD(position.x,position.y,position.z,velocity.magnitude,passed,seconds,view,locked?1:0,relativeYaw,relativePitch,collisions);
#endif
    }
}
