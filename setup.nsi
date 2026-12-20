Unicode True
!include MUI2.nsh
Name "Omega Books"
OutFile "Omega-Books-3.0.1-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Omega Books"
RequestExecutionLevel user
Icon "omega.ico"
UninstallIcon "omega.ico"
SetCompressor zlib
!define MUI_FINISHPAGE_RUN "$INSTDIR\Omega Books.exe"
Var DataDir
!define MUI_PAGE_HEADER_TEXT "Choose application folder"
!define MUI_PAGE_HEADER_SUBTEXT "Where should Windows install Omega Books?"
!define MUI_DIRECTORYPAGE_TEXT_TOP "Choose an empty folder for the program or your existing Omega Books installation. You can choose a different drive for business records on the next screen."
!define MUI_DIRECTORYPAGE_TEXT_DESTINATION "Application folder"
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE CheckInstall
!insertmacro MUI_PAGE_DIRECTORY
!define MUI_PAGE_HEADER_TEXT "Choose data folder"
!define MUI_PAGE_HEADER_SUBTEXT "Where should Omega Books store company records and daily backups?"
!define MUI_DIRECTORYPAGE_VARIABLE $DataDir
!define MUI_DIRECTORYPAGE_TEXT_TOP "Choose a dedicated local folder outside the application folder. Select your existing data folder to reopen its books. Selecting a new folder starts empty and does not move existing records. This folder is kept on uninstall."
!define MUI_DIRECTORYPAGE_TEXT_DESTINATION "Company data and daily backups"
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE CheckData
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English
Function .onInit
StrCpy $DataDir "$LOCALAPPDATA\Omega Books Data"
ReadRegStr $0 HKCU "Software\OmegaBooks" "DataDirectory"
StrCmp $0 "" +2
StrCpy $DataDir $0
ReadRegStr $0 HKCU "Software\OmegaBooks" "ProgramDirectory"
StrCmp $0 "" +2
StrCpy $INSTDIR $0
FunctionEnd

Function EmptyFolder
StrCpy $4 "yes"
FindFirst $5 $6 "$7\*.*"
scan:
StrCmp $6 "" done
StrCmp $6 "." skip
StrCmp $6 ".." skip
StrCpy $4 "no"
Goto done
skip:
FindNext $5 $6
Goto scan
done:
FindClose $5
FunctionEnd

Function CheckInstall
IfFileExists "$INSTDIR\omega-data-path.txt" ok
StrCpy $7 $INSTDIR
Call EmptyFolder
StrCmp $4 "yes" ok
MessageBox MB_ICONEXCLAMATION "Use a new, dedicated program folder or an existing Omega Books installation."
Abort
ok:
ClearErrors
CreateDirectory "$INSTDIR"
GetTempFileName $1 "$INSTDIR"
IfErrors fail
Delete "$1"
Return
fail:
MessageBox MB_ICONEXCLAMATION "Choose an application folder where your Windows account can write."
Abort
FunctionEnd

Function CheckData
GetFullPathName $DataDir "$DataDir"
GetFullPathName $INSTDIR "$INSTDIR"
StrCpy $0 "$INSTDIR\"
StrCpy $1 "$DataDir\"
StrLen $2 $0
StrCpy $3 $1 $2
StrCmp $3 $0 overlap
StrLen $2 $1
StrCpy $3 $0 $2
StrCmp $3 $1 overlap
StrCpy $2 $DataDir 2
StrCmp $2 "\\" fail
IfFileExists "$DataDir\books.sqlite" 0 checkNew
MessageBox MB_YESNO|MB_ICONQUESTION "This folder already contains books.sqlite. Open these existing business records?" IDYES writeTest
Abort
checkNew:
StrCpy $7 $DataDir
Call EmptyFolder
StrCmp $4 "yes" writeTest
MessageBox MB_ICONEXCLAMATION "Use a new folder or an existing Omega Books data folder."
Abort
writeTest:
ClearErrors
CreateDirectory "$DataDir"
GetTempFileName $1 "$DataDir"
IfErrors fail
Delete "$1"
Return
overlap:
MessageBox MB_ICONEXCLAMATION "Choose separate folders. Neither folder may be inside the other."
Abort
fail:
MessageBox MB_ICONEXCLAMATION "Choose a writable folder on a local drive."
Abort
FunctionEnd

Section
SetOutPath "$INSTDIR"
File /r /x "electron.exe" /x "default_app.asar" "${RUNTIME}\*.*"
SetOutPath "$INSTDIR\resources\app"
File /r "app\*.*"
SetOutPath "$INSTDIR"
File "README.md"
ClearErrors
FileOpen $0 "$INSTDIR\omega-data-path.txt" w
IfErrors configError
FileWriteUTF16LE $0 "$DataDir"
FileClose $0
IfErrors configError
WriteRegStr HKCU "Software\OmegaBooks" "DataDirectory" "$DataDir"
WriteRegStr HKCU "Software\OmegaBooks" "ProgramDirectory" "$INSTDIR"
Goto configured
configError:
MessageBox MB_ICONSTOP "Could not save the data location. Please reinstall to a writable folder."
Abort
configured:
CreateShortcut "$DESKTOP\Omega Books.lnk" "$INSTDIR\Omega Books.exe"
CreateShortcut "$SMPROGRAMS\Omega Books.lnk" "$INSTDIR\Omega Books.exe"
WriteUninstaller "$INSTDIR\Uninstall.exe"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OmegaBooks" "DisplayName" "Omega Books"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OmegaBooks" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
Delete "$DESKTOP\Omega Books.lnk"
Delete "$SMPROGRAMS\Omega Books.lnk"
DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OmegaBooks"
Delete "$INSTDIR\omega-data-path.txt"
!include "installed-files.nsh"
Delete "$INSTDIR\README.md"
Delete "$INSTDIR\Uninstall.exe"
RMDir "$INSTDIR"
SectionEnd
