' ============================================================
'  Restaurant POS - Create Desktop & Start Menu Shortcuts
'  Usage: cscript create-shortcuts.vbs "C:\RestaurantPOS"
' ============================================================

Dim installDir, nodeExe, launcherJs, iconPath
Dim WshShell, oShortcut, desktopPath, startMenuPath

installDir = WScript.Arguments(0)
If installDir = "" Then
    WScript.Echo "Usage: cscript create-shortcuts.vbs <install_dir>"
    WScript.Quit 1
End If

' Paths
nodeExe    = installDir & "\node\node.exe"
launcherJs = installDir & "\service-launcher.js"
iconPath   = installDir & "\assets\icon.ico"
startBat   = installDir & "\Start Restaurant POS.bat"
stopBat    = installDir & "\Stop Restaurant POS.bat"
backupBat  = installDir & "\Backup Database.bat"

Set WshShell = CreateObject("WScript.Shell")

desktopPath   = WshShell.SpecialFolders("Desktop")
startMenuPath = WshShell.SpecialFolders("Programs") & "\Restaurant POS"

' Create Start Menu folder
Dim fso
Set fso = CreateObject("Scripting.FileSystemObject")
If Not fso.FolderExists(startMenuPath) Then
    fso.CreateFolder(startMenuPath)
End If

' ── Desktop Shortcut: Start Restaurant POS ──────────────────
Set oShortcut = WshShell.CreateShortcut(desktopPath & "\Restaurant POS.lnk")
oShortcut.TargetPath       = startBat
oShortcut.WorkingDirectory = installDir
oShortcut.Description      = "Start Restaurant POS"
If fso.FileExists(iconPath) Then oShortcut.IconLocation = iconPath
oShortcut.Save

' ── Start Menu: Start ───────────────────────────────────────
Set oShortcut = WshShell.CreateShortcut(startMenuPath & "\Restaurant POS.lnk")
oShortcut.TargetPath       = startBat
oShortcut.WorkingDirectory = installDir
oShortcut.Description      = "Start Restaurant POS"
If fso.FileExists(iconPath) Then oShortcut.IconLocation = iconPath
oShortcut.Save

' ── Start Menu: Stop ────────────────────────────────────────
Set oShortcut = WshShell.CreateShortcut(startMenuPath & "\Stop Restaurant POS.lnk")
oShortcut.TargetPath       = stopBat
oShortcut.WorkingDirectory = installDir
oShortcut.Description      = "Stop Restaurant POS Server"
oShortcut.Save

' ── Start Menu: Backup ──────────────────────────────────────
Set oShortcut = WshShell.CreateShortcut(startMenuPath & "\Backup Database.lnk")
oShortcut.TargetPath       = backupBat
oShortcut.WorkingDirectory = installDir
oShortcut.Description      = "Backup Restaurant POS Database"
oShortcut.Save

' ── Start Menu: Uninstall ───────────────────────────────────
Set oShortcut = WshShell.CreateShortcut(startMenuPath & "\Uninstall Restaurant POS.lnk")
oShortcut.TargetPath       = installDir & "\uninstall.exe"
oShortcut.WorkingDirectory = installDir
oShortcut.Description      = "Uninstall Restaurant POS"
oShortcut.Save

WScript.Echo "Shortcuts created successfully."
WScript.Quit 0
