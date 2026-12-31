using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build.Reporting;
using UnityEngine;
using System.IO;

public static class WarehouseBuild
{
    const string ScenePath = "Assets/Warehouse02.unity";

    [MenuItem("Lab/Build 02 - Warehouse")]
    public static void Build()
    {
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        var warehouse = new GameObject("Warehouse 02").AddComponent<Warehouse>();
        warehouse.shader = Shader.Find("Lab02/Warehouse");
        if (!warehouse.shader) throw new System.Exception("Warehouse shader missing");
        if (!EditorSceneManager.SaveScene(scene, ScenePath)) throw new System.Exception("Scene save failed");
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
        PlayerSettings.WebGL.template = "APPLICATION:Minimal";
        var output = Path.GetFullPath("../site/02/unity");
        var result = BuildPipeline.BuildPlayer(new[] {ScenePath}, output, BuildTarget.WebGL, BuildOptions.None);
        if (result.summary.result != BuildResult.Succeeded) throw new System.Exception("Web build failed");
    }
}
