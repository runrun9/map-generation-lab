using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build.Reporting;
using UnityEngine;
using System.IO;

public static class LabBuild {
    const string path = "Assets/Calibration.unity";
    [MenuItem("Lab/Prepare Scene")]
    public static void Prepare() {
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        var lab = new GameObject("Calibration").AddComponent<Lab>();
        lab.shader = Shader.Find("Standard");
        if (!lab.shader) throw new System.Exception("Missing Standard shader");
        EditorSceneManager.SaveScene(scene, path);
        EditorBuildSettings.scenes = new[] {new EditorBuildSettingsScene(path,true)};
        PlayerSettings.companyName = "MapLab";
        PlayerSettings.productName = "MapLab";
        AssetDatabase.SaveAssets();
    }

    [MenuItem("Lab/Build Web")]
    public static void Build() {
        Prepare();
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
        PlayerSettings.WebGL.template = "APPLICATION:Minimal";
        var result = BuildPipeline.BuildPlayer(new[] {path}, Path.GetFullPath("../site/unity"), BuildTarget.WebGL, BuildOptions.None);
        if (result.summary.result != BuildResult.Succeeded) throw new System.Exception("Web build failed");
    }
}
