' Golem TTS Live - criado por Pedrao_PH
' Abre o app em janela propria (sem barra de navegador), com a interface profissional.
' Se o servidor ainda nao estiver rodando, liga ele escondido antes.
Option Explicit
Dim sh, fso, pasta, url, http, ok, i, edge, chrome, navegador
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
pasta = fso.GetParentFolderName(WScript.ScriptFullName)
url = "http://localhost:4322"

Function ServidorNoAr()
  On Error Resume Next
  Set http = CreateObject("MSXML2.XMLHTTP")
  http.Open "GET", url & "/api/status", False
  http.Send
  ServidorNoAr = (Err.Number = 0 And http.Status = 200)
  On Error GoTo 0
End Function

If Not ServidorNoAr() Then
  ' Liga o servidor escondido (Node ja instalado neste PC; caminho padrao
  ' ou, se nao estiver la, o node do PATH)
  sh.CurrentDirectory = pasta
  Dim nodeExe
  nodeExe = "C:\Program Files\nodejs\node.exe"
  If Not fso.FileExists(nodeExe) Then nodeExe = "node.exe"
  sh.Run """" & nodeExe & """ """ & pasta & "\server.js""", 0, False
  For i = 1 To 30
    WScript.Sleep 500
    If ServidorNoAr() Then Exit For
  Next
End If

edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
If Not fso.FileExists(edge) Then edge = "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
If fso.FileExists(edge) Then
  navegador = edge
ElseIf fso.FileExists(chrome) Then
  navegador = chrome
Else
  navegador = ""
End If

If navegador <> "" Then
  sh.Run """" & navegador & """ --app=" & url & " --window-size=1180,860", 1, False
Else
  sh.Run url, 1, False
End If
