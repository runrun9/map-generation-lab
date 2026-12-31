using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build.Reporting;
using UnityEngine;
using System.IO;

public static class ApartmentBuild
{
    const string ScenePath = "Assets/Apartment01.unity";

    [MenuItem("Lab/Build 01 - Apartment")]
    public static void Build()
    {
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        var apartment = new GameObject("Apartment 01").AddComponent<Apartment>();
        apartment.shader = Shader.Find("Lab01/Apartment");
        if (!apartment.shader) throw new System.Exception("Apartment shader missing");
        if (!EditorSceneManager.SaveScene(scene, ScenePath)) throw new System.Exception("Scene save failed");
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
        PlayerSettings.WebGL.template = "APPLICATION:Minimal";
        var output = Path.GetFullPath("../site/01/unity");
        var result = BuildPipeline.BuildPlayer(new[] {ScenePath}, output, BuildTarget.WebGL, BuildOptions.None);
        if (result.summary.result != BuildResult.Succeeded) throw new System.Exception("Web build failed");
    }
}
