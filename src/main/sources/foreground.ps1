# Desktop Pet: reports the foreground window.
#
# Prints one compact JSON line whenever the foreground window changes:
#   {"process":"Spotify","title":"Spotify Premium","path":"C:\\...\\Spotify.exe","fullscreen":false}
# and one whenever the battery changes (present is false on a PC without one):
#   {"battery":{"percent":7,"charging":false,"present":true}}
# It needs no admin rights, makes no network connections, checks at most once a second,
# and exits when the pet that started it ($ParentPid, set by the pet) goes away.

$ErrorActionPreference = 'SilentlyContinue'

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class DesktopPetForeground {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern IntPtr GetShellWindow();
  [DllImport("user32.dll")] public static extern IntPtr GetDesktopWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr hWnd, uint flags);
  [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFO info);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr hWnd, int index);
  public const int GWL_STYLE = -16;
  public const uint WS_CAPTION = 0x00C00000;
  [StructLayout(LayoutKind.Sequential)] public struct SYSTEM_POWER_STATUS { public byte ACLineStatus; public byte BatteryFlag; public byte BatteryLifePercent; public byte SystemStatusFlag; public int BatteryLifeTime; public int BatteryFullLifeTime; }
  [DllImport("kernel32.dll")] public static extern bool GetSystemPowerStatus(out SYSTEM_POWER_STATUS status);

  // ACLineStatus 1 = plugged in; BatteryFlag 8 = charging, 128 = no battery, 255 = unknown.
  public static string Battery() {
    SYSTEM_POWER_STATUS s;
    if (!GetSystemPowerStatus(out s)) return null;
    bool present = s.BatteryFlag != 128 && s.BatteryFlag != 255 && s.BatteryLifePercent != 255;
    bool charging = s.ACLineStatus == 1 || (s.BatteryFlag & 8) != 0;
    int percent = s.BatteryLifePercent <= 100 ? s.BatteryLifePercent : 100;
    return "{\"battery\":{\"percent\":" + percent + ",\"charging\":" + (charging ? "true" : "false") + ",\"present\":" + (present ? "true" : "false") + "}}";
  }

  public static bool IsFullscreen(IntPtr hWnd) {
    if (hWnd == IntPtr.Zero || hWnd == GetShellWindow() || hWnd == GetDesktopWindow()) return false;
    RECT r;
    if (!GetWindowRect(hWnd, out r)) return false;
    MONITORINFO mi = new MONITORINFO();
    mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
    if (!GetMonitorInfo(MonitorFromWindow(hWnd, 2), ref mi)) return false;
    return CoversAsFullscreen(r, mi.rcMonitor, IsZoomed(hWnd), unchecked((uint)GetWindowLong(hWnd, GWL_STYLE)));
  }

  // A window is fullscreen when it covers its whole monitor, unless it is a maximized window
  // with a title bar: with the taskbar set to auto-hide, those cover the monitor too.
  // Real fullscreen (games, video players, a browser after F11) has no title bar.
  public static bool CoversAsFullscreen(RECT window, RECT monitor, bool zoomed, uint style) {
    bool covers = window.Left <= monitor.Left && window.Top <= monitor.Top
        && window.Right >= monitor.Right && window.Bottom >= monitor.Bottom;
    if (!covers) return false;
    return !(zoomed && (style & WS_CAPTION) == WS_CAPTION);
  }

  public static string Title(IntPtr hWnd) {
    StringBuilder sb = new StringBuilder(512);
    GetWindowText(hWnd, sb, sb.Capacity);
    return sb.ToString();
  }
}
"@

$last = ''
$lastBattery = ''
while ($true) {
  if ($ParentPid -and -not (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue)) { break }

  $hWnd = [DesktopPetForeground]::GetForegroundWindow()
  $info = @{ process = ''; title = ''; path = ''; fullscreen = $false }
  if ($hWnd -ne [IntPtr]::Zero) {
    $procId = 0
    [void][DesktopPetForeground]::GetWindowThreadProcessId($hWnd, [ref]$procId)
    $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
    if ($proc) {
      $info.process = $proc.ProcessName
      if ($proc.Path) { $info.path = $proc.Path }
    }
    $info.title = [DesktopPetForeground]::Title($hWnd)
    $info.fullscreen = [DesktopPetForeground]::IsFullscreen($hWnd)
  }

  $json = $info | ConvertTo-Json -Compress
  if ($json -ne $last) {
    [Console]::Out.WriteLine($json)
    [Console]::Out.Flush()
    $last = $json
  }

  $battery = [DesktopPetForeground]::Battery()
  if ($battery -and $battery -ne $lastBattery) {
    [Console]::Out.WriteLine($battery)
    [Console]::Out.Flush()
    $lastBattery = $battery
  }
  Start-Sleep -Milliseconds 1000
}
