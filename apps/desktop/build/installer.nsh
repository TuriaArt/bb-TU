!macro customInit
  ; Terminate only GG.exe / bb.exe running from this install directory (no /T tree kill, no foreign bb.exe).
  nsExec::ExecToLog `powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -Command "$$dir = [System.IO.Path]::GetFullPath('$INSTDIR\.').TrimEnd([char]92) + [char]92; $$names = @('GG.exe','bb.exe'); for ($$i = 0; $$i -lt 10; $$i++) { $$procs = @(Get-CimInstance Win32_Process | Where-Object { $$_.ExecutablePath -and ($$names -contains $$_.Name) -and $$_.ExecutablePath.StartsWith($$dir, [System.StringComparison]::OrdinalIgnoreCase) }); if ($$procs.Count -eq 0) { break }; $$procs | ForEach-Object { Stop-Process -Id $$_.ProcessId -Force -ErrorAction SilentlyContinue }; Start-Sleep -Milliseconds 200 }"`
!macroend
