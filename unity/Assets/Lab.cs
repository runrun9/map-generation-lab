using UnityEngine;
using UnityEngine.Rendering;
using System.Collections.Generic;

public class Lab : MonoBehaviour {
    public Shader shader;
    Camera cam;
    float yaw, pitch;
    List<Bounds> obstacles = new List<Bounds>();
    void Box(float x,float y,float z,float w,float h,float d,string hex) {
        var obj = GameObject.CreatePrimitive(PrimitiveType.Cube);
        obj.GetComponent<BoxCollider>().enabled = false; // Movement uses expanded bounds.
        obj.transform.position = new Vector3(x,y,z);
        obj.transform.localScale = new Vector3(w,h,d);
        ColorUtility.TryParseHtmlString("#"+hex,out var color);
        var mat = new Material(shader);
        mat.color = color;
        mat.SetFloat("_Glossiness",0);
        obj.GetComponent<Renderer>().sharedMaterial = mat;
        if(y+h/2 > .1f) obstacles.Add(new Bounds(obj.transform.position,new Vector3(w+.5f,10,d+.5f)));
    }
    void Start() {
        cam = new GameObject("Eye").AddComponent<Camera>();
        cam.fieldOfView = 65;
        cam.nearClipPlane = .05f;
        cam.clearFlags = CameraClearFlags.SolidColor;
        cam.backgroundColor = new Color(.74f,.85f,.91f);
        RenderSettings.ambientMode = AmbientMode.Flat;
        RenderSettings.ambientLight = Color.white * .75f;
        var light = new GameObject("Sun").AddComponent<Light>();
        light.type = LightType.Directional;
        light.transform.rotation = Quaternion.LookRotation(new Vector3(3,-6,4));
        Box(0f,-0.1f,0f,12f,0.2f,14f,"DCE1DC");
        Box(0f,1.6f,7f,12f,3.2f,0.2f,"AEC3C5");
        Box(0f,1.6f,-7f,12f,3.2f,0.2f,"AEC3C5");
        Box(-6f,1.6f,0f,0.2f,3.2f,14f,"819DA5");
        Box(6f,1.6f,0f,0.2f,3.2f,14f,"819DA5");
        Box(-2f,1.2f,1f,1.5f,2.4f,1.5f,"EA633B");
        Box(2f,0.6f,2f,1.2f,1.2f,1.2f,"236978");
        Box(0f,1.5f,6.85f,3f,3f,0.1f,"174752");
        Box(0f,2.9f,6.75f,2.6f,0.12f,0.1f,"F4BC60");
        Box(0f,0.006f,-4f,0.08f,0.012f,0.5f,"31656B");
        Box(0f,0.006f,-3f,0.08f,0.012f,0.5f,"31656B");
        Box(0f,0.006f,-2f,0.08f,0.012f,0.5f,"31656B");
        Box(0f,0.006f,-1f,0.08f,0.012f,0.5f,"31656B");
        Box(0f,0.006f,0f,0.08f,0.012f,0.5f,"31656B");
        Box(0f,0.006f,1f,0.08f,0.012f,0.5f,"31656B");
        Box(0f,0.006f,2f,0.08f,0.012f,0.5f,"31656B");
        Box(0f,0.006f,3f,0.08f,0.012f,0.5f,"31656B");
        Box(0f,0.006f,4f,0.08f,0.012f,0.5f,"31656B");
        Box(0f,0.006f,5f,0.08f,0.012f,0.5f,"31656B");
        ResetView();
        Debug.Log("Lab ready");
    }
    void ResetView() {
        cam.transform.position = new Vector3(0,1.6f,-5);
        yaw = pitch = 0;
        cam.transform.rotation = Quaternion.identity;
    }
    void Update() {
        if(Input.GetKeyDown(KeyCode.R)) { ResetView(); return; }
        if(Input.GetMouseButtonDown(0)) Cursor.lockState = CursorLockMode.Locked;
        if(Input.GetKeyDown(KeyCode.Escape)) Cursor.lockState = CursorLockMode.None;
        if(Cursor.lockState == CursorLockMode.Locked) {
            yaw += Input.GetAxisRaw("Mouse X") * 2;
            pitch = Mathf.Clamp(pitch-Input.GetAxisRaw("Mouse Y")*2,-85,85);
        }
        cam.transform.rotation = Quaternion.Euler(pitch,yaw,0);
        float x = (Input.GetKey(KeyCode.D)?1:0)-(Input.GetKey(KeyCode.A)?1:0);
        float z = (Input.GetKey(KeyCode.W)?1:0)-(Input.GetKey(KeyCode.S)?1:0);
        var delta = Quaternion.Euler(0,yaw,0)*new Vector3(x,0,z).normalized*3*Mathf.Min(.05f,Time.deltaTime);
        TryMove(new Vector3(delta.x,0,0));
        TryMove(new Vector3(0,0,delta.z));
    }
    void TryMove(Vector3 delta) {
        var p = cam.transform.position+delta;
        foreach(var b in obstacles) if(b.Contains(p)) return;
        cam.transform.position = p;
    }
}
