; ============================================================
;  Restaurant POS - Inno Setup Script
;  Generates: RestaurantPOS-Setup-v1.0.0.exe
;
;  Prerequisites before compiling:
;    1. Run build-production.bat to build frontend + backend
;    2. Download Node.js 20 LTS portable zip → installer\tools\node\
;    3. Place icon at installer\assets\icon.ico
;    4. Install Inno Setup 6 from https://jrsoftware.org/isinfo.php
;    5. Compile: iscc installer\setup.iss
; ============================================================

#define AppName      "Restaurant POS"
#define AppVersion   "1.0.0"
#define AppPublisher "Your Company Name"
#define AppURL       "http://localhost:5000"
#define AppExeName   "Start Restaurant POS.bat"
#define AppId        "{{A1B2C3D4-E5F6-7890-ABCD-EF1234567890}"

[Setup]
AppId={#AppId}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} v{#AppVersion}
AppPublisher={#AppPublisher}
AppPublisherURL={#AppURL}
AppSupportURL={#AppURL}
AppUpdatesURL={#AppURL}
DefaultDirName={autopf}\RestaurantPOS
DefaultGroupName={#AppName}
AllowNoIcons=no
LicenseFile=installer\assets\LICENSE.txt
OutputDir=installer\output
OutputBaseFilename=RestaurantPOS-Setup-v{#AppVersion}
SetupIconFile=installer\assets\icon.ico
WizardImageFile=installer\assets\wizard-banner.bmp
WizardSmallImageFile=installer\assets\wizard-small.bmp
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=admin
PrivilegesRequiredOverridesAllowed=dialog
UninstallDisplayIcon={app}\assets\icon.ico
UninstallDisplayName={#AppName} v{#AppVersion}
VersionInfoVersion={#AppVersion}
VersionInfoCompany={#AppPublisher}
VersionInfoDescription={#AppName} Installer
VersionInfoProductName={#AppName}
VersionInfoProductVersion={#AppVersion}
MinVersion=6.1sp1
ArchitecturesInstallIn64BitMode=x64

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon";    Description: "Create a &desktop shortcut";          GroupDescription: "Additional icons:"; Flags: checked
Name: "startmenuicon";  Description: "Create &Start Menu shortcuts";         GroupDescription: "Additional icons:"; Flags: checked
Name: "autostart";      Description: "Start Restaurant POS when &Windows starts"; GroupDescription: "Startup:"; Flags: checked

[Dirs]
Name: "{app}\backend\uploads\menu";  Flags: uninsneveruninstall
Name: "{app}\backend\uploads\logos"; Flags: uninsneveruninstall
Name: "{app}\backend\logs";          Flags: uninsneveruninstall
Name: "{app}\logs";                  Flags: uninsneveruninstall
Name: "{app}\backups";               Flags: uninsneveruninstall

[Files]
; ── Node.js portable (bundled) ──────────────────────────────
Source: "installer\tools\node\*"; DestDir: "{app}\node"; Flags: ignoreversion recursesubdirs createallsubdirs

; ── Backend compiled dist ───────────────────────────────────
Source: "apps\backend\dist\*";             DestDir: "{app}\backend\dist";             Flags: ignoreversion recursesubdirs createallsubdirs
Source: "apps\backend\node_modules\*";     DestDir: "{app}\backend\node_modules";     Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: ".cache,*.log"
Source: "apps\backend\prisma\*";           DestDir: "{app}\backend\prisma";           Flags: ignoreversion recursesubdirs createallsubdirs
Source: "apps\backend\package.json";       DestDir: "{app}\backend";                  Flags: ignoreversion
Source: "apps\backend\.env.production";    DestDir: "{app}\backend";  DestName: ".env"; Flags: ignoreversion onlyifdoesntexist

; ── Frontend built files (served by backend) ────────────────
Source: "apps\frontend\dist\*"; DestDir: "{app}\backend\public"; Flags: ignoreversion recursesubdirs createallsubdirs

; ── Launcher scripts ─────────────────────────────────────────
Source: "installer\scripts\service-launcher.js";  DestDir: "{app}"; Flags: ignoreversion
Source: "installer\scripts\start-pos.bat";         DestDir: "{app}"; DestName: "Start Restaurant POS.bat"; Flags: ignoreversion
Source: "installer\scripts\stop-pos.bat";          DestDir: "{app}"; DestName: "Stop Restaurant POS.bat";  Flags: ignoreversion
Source: "installer\scripts\backup.bat";            DestDir: "{app}"; DestName: "Backup Database.bat";      Flags: ignoreversion
Source: "installer\scripts\restore.bat";           DestDir: "{app}"; DestName: "Restore Database.bat";     Flags: ignoreversion
Source: "installer\scripts\register-startup.bat";  DestDir: "{app}"; Flags: ignoreversion
Source: "installer\scripts\unregister-startup.bat";DestDir: "{app}"; Flags: ignoreversion
Source: "installer\scripts\create-shortcuts.vbs";  DestDir: "{app}"; Flags: ignoreversion
Source: "installer\scripts\db-setup.bat";          DestDir: "{app}"; Flags: ignoreversion

; ── Assets ───────────────────────────────────────────────────
Source: "installer\assets\icon.ico";  DestDir: "{app}\assets"; Flags: ignoreversion
Source: "installer\assets\README.txt"; DestDir: "{app}";        Flags: ignoreversion isreadme

[Icons]
; Desktop
Name: "{autodesktop}\{#AppName}";         Filename: "{app}\Start Restaurant POS.bat"; IconFilename: "{app}\assets\icon.ico"; Tasks: desktopicon
; Start Menu
Name: "{group}\{#AppName}";               Filename: "{app}\Start Restaurant POS.bat"; IconFilename: "{app}\assets\icon.ico"; Tasks: startmenuicon
Name: "{group}\Stop {#AppName}";          Filename: "{app}\Stop Restaurant POS.bat";  Tasks: startmenuicon
Name: "{group}\Backup Database";          Filename: "{app}\Backup Database.bat";       Tasks: startmenuicon
Name: "{group}\Restore Database";         Filename: "{app}\Restore Database.bat";      Tasks: startmenuicon
Name: "{group}\Uninstall {#AppName}";     Filename: "{uninstallexe}";                  Tasks: startmenuicon

[Run]
; 1. Run database setup
Filename: "{app}\db-setup.bat"; Parameters: """{app}"" localhost 3306 root """""; \
  StatusMsg: "Setting up database..."; Flags: runhidden waituntilterminated

; 2. Register startup task
Filename: "{app}\register-startup.bat"; Parameters: """{app}"""; \
  StatusMsg: "Registering startup task..."; Flags: runhidden waituntilterminated; Tasks: autostart

; 3. Create shortcuts via VBScript
Filename: "cscript"; Parameters: "//nologo ""{app}\create-shortcuts.vbs"" ""{app}"""; \
  StatusMsg: "Creating shortcuts..."; Flags: runhidden waituntilterminated

; 4. Launch the app after install
Filename: "{app}\Start Restaurant POS.bat"; \
  Description: "Launch Restaurant POS now"; Flags: postinstall nowait skipifsilent shellexec

[UninstallRun]
Filename: "{app}\unregister-startup.bat"; Flags: runhidden waituntilterminated
Filename: "{app}\Stop Restaurant POS.bat"; Flags: runhidden waituntilterminated

[UninstallDelete]
Type: filesandordirs; Name: "{app}\backend\dist"
Type: filesandordirs; Name: "{app}\backend\node_modules"
Type: filesandordirs; Name: "{app}\node"
Type: filesandordirs; Name: "{app}\logs"
; NOTE: backups and uploads are preserved (uninsneveruninstall)

[Code]
var
  DbPage: TInputQueryWizardPage;
  DbHost, DbPort, DbUser, DbPass: String;

procedure InitializeWizard;
begin
  DbPage := CreateInputQueryPage(wpSelectDir,
    'Database Configuration',
    'Enter your MySQL/MariaDB connection details',
    'The installer will create the database automatically. Leave password blank if MySQL has no root password (default XAMPP setup).');

  DbPage.Add('MySQL Host:', False);
  DbPage.Add('MySQL Port:', False);
  DbPage.Add('MySQL Username:', False);
  DbPage.Add('MySQL Password (leave blank if none):', True);

  DbPage.Values[0] := 'localhost';
  DbPage.Values[1] := '3306';
  DbPage.Values[2] := 'root';
  DbPage.Values[3] := '';
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if CurPageID = DbPage.ID then begin
    if DbPage.Values[0] = '' then begin
      MsgBox('Please enter the MySQL host.', mbError, MB_OK);
      Result := False; Exit;
    end;
    if DbPage.Values[1] = '' then begin
      MsgBox('Please enter the MySQL port.', mbError, MB_OK);
      Result := False; Exit;
    end;
    if DbPage.Values[2] = '' then begin
      MsgBox('Please enter the MySQL username.', mbError, MB_OK);
      Result := False; Exit;
    end;
    DbHost := DbPage.Values[0];
    DbPort := DbPage.Values[1];
    DbUser := DbPage.Values[2];
    DbPass := DbPage.Values[3];
  end;
end;

function GetDbHost(Param: String): String;   begin Result := DbHost; end;
function GetDbPort(Param: String): String;   begin Result := DbPort; end;
function GetDbUser(Param: String): String;   begin Result := DbUser; end;
function GetDbPass(Param: String): String;   begin Result := DbPass; end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  EnvContent: String;
  DbUrl: String;
begin
  if CurStep = ssPostInstall then begin
    // Write final .env with user-provided DB credentials
    if DbPass = '' then
      DbUrl := 'mysql://' + DbUser + ':@' + DbHost + ':' + DbPort + '/restaurant_pos'
    else
      DbUrl := 'mysql://' + DbUser + ':' + DbPass + '@' + DbHost + ':' + DbPort + '/restaurant_pos';

    EnvContent :=
      'NODE_ENV=production' + #13#10 +
      'PORT=5000' + #13#10 +
      'APP_NAME=Restaurant POS' + #13#10 +
      'APP_URL=http://localhost:5000' + #13#10 +
      'FRONTEND_URL=http://localhost:5000' + #13#10 +
      'DATABASE_URL=' + DbUrl + #13#10 +
      'JWT_SECRET=rpos-prod-jwt-secret-key-change-this-32c' + #13#10 +
      'JWT_EXPIRES_IN=8h' + #13#10 +
      'JWT_REFRESH_SECRET=rpos-prod-refresh-secret-key-change-32c' + #13#10 +
      'JWT_REFRESH_EXPIRES_IN=30d' + #13#10 +
      'REDIS_URL=redis://localhost:6379' + #13#10 +
      'UPLOAD_DIR=uploads' + #13#10 +
      'MAX_FILE_SIZE=5242880' + #13#10 +
      'RATE_LIMIT_WINDOW_MS=900000' + #13#10 +
      'RATE_LIMIT_MAX=500' + #13#10 +
      'LOG_LEVEL=warn' + #13#10 +
      'LOG_DIR=logs' + #13#10;

    SaveStringToFile(ExpandConstant('{app}\backend\.env'), EnvContent, False);
  end;
end;
