; ─────────────────────────────────────────────────────────────────────────────
; installer.nsh — Custom NSIS macros for Restaurant POS installer
; Included by electron-builder via the `include` directive in electron-builder.yml
; ─────────────────────────────────────────────────────────────────────────────

; ── Macro: Pre-install checks ─────────────────────────────────────────────────
!macro customInstall
  ; Check Windows version (require Windows 10+)
  ${If} ${AtLeastWin10}
    ; OK
  ${Else}
    MessageBox MB_OK|MB_ICONSTOP "Restaurant POS requires Windows 10 or later.$\n$\nInstallation will now exit."
    Quit
  ${EndIf}

  ; Check for MySQL — look for mysqld.exe in common locations
  FindFirst $0 $1 "$PROGRAMFILES64\MySQL\*\bin\mysqld.exe"
  FindClose $0
  ${If} $1 == ""
    FindFirst $0 $1 "$PROGRAMFILES\MySQL\*\bin\mysqld.exe"
    FindClose $0
  ${EndIf}
  ${If} $1 == ""
    ; Also check if MySQL service is registered
    ReadRegStr $R0 HKLM "SYSTEM\CurrentControlSet\Services\MySQL" "ImagePath"
    ${If} $R0 == ""
      MessageBox MB_YESNO|MB_ICONEXCLAMATION \
        "MySQL was not detected on this system.$\n$\nRestaurant POS requires MySQL 8.0 or later.$\n$\nDo you want to continue the installation anyway?$\n$\n(You can install MySQL later and configure the database connection from Settings.)" \
        IDYES +2
      Quit
    ${EndIf}
  ${EndIf}

  ; Create application data directories
  CreateDirectory "$APPDATA\Restaurant POS"
  CreateDirectory "$APPDATA\Restaurant POS\logs"
  CreateDirectory "$APPDATA\Restaurant POS\uploads"
  CreateDirectory "$APPDATA\Restaurant POS\backups"

  ; Write registry entries for Add/Remove Programs
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\RestaurantPOS" \
    "DisplayName" "Restaurant POS"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\RestaurantPOS" \
    "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\RestaurantPOS" \
    "Publisher" "Restaurant POS"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\RestaurantPOS" \
    "URLInfoAbout" "https://restaurantpos.app"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\RestaurantPOS" \
    "HelpLink" "https://restaurantpos.app/support"
  WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\RestaurantPOS" \
    "NoModify" 1
  WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\RestaurantPOS" \
    "NoRepair" 1
!macroend

; ── Macro: Post-uninstall cleanup ─────────────────────────────────────────────
!macro customUninstall
  ; Remove registry entries
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\RestaurantPOS"
  DeleteRegKey HKLM "Software\RestaurantPOS"

  ; NOTE: We intentionally do NOT delete $APPDATA\Restaurant POS
  ; This preserves the database config, logs, and uploads across uninstalls/updates.
  ; The user can manually delete %APPDATA%\Restaurant POS if they want a clean removal.

  MessageBox MB_OK|MB_ICONINFORMATION \
    "Restaurant POS has been uninstalled.$\n$\nYour data (database configuration, logs, uploads) has been preserved at:$\n$APPDATA\Restaurant POS$\n$\nYou may delete this folder manually if you want a complete removal."
!macroend
