using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace WorkbenchAtelierLauncher
{
    static class NativeMethods
    {
        public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")]
        public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

        [DllImport("user32.dll")]
        public static extern bool IsWindowVisible(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll")]
        public static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern bool SetProcessDPIAware();

        public const int SW_RESTORE = 9;

        // Win32 Job Object to guarantee child Vite process exits when launcher exits
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        public static extern IntPtr CreateJobObject(IntPtr lpJobAttributes, string lpName);

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern bool SetInformationJobObject(
            IntPtr hJob,
            int infoType,
            IntPtr lpJobObjectInfo,
            uint cbJobObjectInfoLength);

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern bool AssignProcessToJobObject(IntPtr hJob, IntPtr hProcess);

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern bool CloseHandle(IntPtr hObject);

        public const int JobObjectExtendedLimitInformation = 9;
        public const uint JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE = 0x2000;

        [StructLayout(LayoutKind.Sequential)]
        public struct JOBOBJECT_BASIC_LIMIT_INFORMATION
        {
            public long PerProcessUserTimeLimit;
            public long PerJobUserTimeLimit;
            public uint LimitFlags;
            public UIntPtr MinimumWorkingSetSize;
            public UIntPtr MaximumWorkingSetSize;
            public uint ActiveProcessLimit;
            public UIntPtr Affinity;
            public uint PriorityClass;
            public uint SchedulingClass;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct IO_COUNTERS
        {
            public ulong ReadOperationCount;
            public ulong WriteOperationCount;
            public ulong OtherOperationCount;
            public ulong ReadTransferCount;
            public ulong WriteTransferCount;
            public ulong OtherTransferCount;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION
        {
            public JOBOBJECT_BASIC_LIMIT_INFORMATION BasicLimitInformation;
            public IO_COUNTERS IoInfo;
            public UIntPtr ProcessMemoryLimit;
            public UIntPtr JobMemoryLimit;
            public UIntPtr PeakProcessMemoryUsed;
            public UIntPtr PeakJobMemoryUsed;
        }
    }

    sealed class ChildProcessJob : IDisposable
    {
        private IntPtr _handle;

        public ChildProcessJob()
        {
            _handle = NativeMethods.CreateJobObject(IntPtr.Zero, null);
            if (_handle == IntPtr.Zero) return;

            var info = new NativeMethods.JOBOBJECT_EXTENDED_LIMIT_INFORMATION();
            info.BasicLimitInformation.LimitFlags = NativeMethods.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;

            int len = Marshal.SizeOf(typeof(NativeMethods.JOBOBJECT_EXTENDED_LIMIT_INFORMATION));
            IntPtr ptr = Marshal.AllocHGlobal(len);
            try
            {
                Marshal.StructureToPtr(info, ptr, false);
                NativeMethods.SetInformationJobObject(_handle, NativeMethods.JobObjectExtendedLimitInformation, ptr, (uint)len);
            }
            finally
            {
                Marshal.FreeHGlobal(ptr);
            }
        }

        public void AddProcess(Process proc)
        {
            if (_handle != IntPtr.Zero && proc != null && !proc.HasExited)
            {
                try { NativeMethods.AssignProcessToJobObject(_handle, proc.Handle); } catch { }
            }
        }

        public void Dispose()
        {
            if (_handle != IntPtr.Zero)
            {
                NativeMethods.CloseHandle(_handle);
                _handle = IntPtr.Zero;
            }
        }
    }

    sealed class SplashForm : Form
    {
        private readonly Label _statusLabel;

        public SplashForm(Icon appIcon)
        {
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.CenterScreen;
            ShowInTaskbar = false;
            TopMost = true;
            Size = new Size(340, 108);
            BackColor = Color.FromArgb(14, 13, 17);
            DoubleBuffered = true;

            if (appIcon != null)
            {
                Icon = appIcon;
                var pic = new PictureBox
                {
                    Image = appIcon.ToBitmap(),
                    SizeMode = PictureBoxSizeMode.Zoom,
                    Location = new Point(22, 26),
                    Size = new Size(52, 52),
                    BackColor = Color.Transparent
                };
                Controls.Add(pic);
            }

            var title = new Label
            {
                Text = "Workbench Atelier",
                Font = new Font("Georgia", 13.5f, FontStyle.Regular),
                ForeColor = Color.FromArgb(245, 239, 228),
                Location = new Point(88, 28),
                AutoSize = true,
                BackColor = Color.Transparent
            };
            Controls.Add(title);

            _statusLabel = new Label
            {
                Text = "Lighting the desk...",
                Font = new Font("Segoe UI", 9f, FontStyle.Regular),
                ForeColor = Color.FromArgb(229, 170, 59),
                Location = new Point(90, 58),
                AutoSize = true,
                BackColor = Color.Transparent
            };
            Controls.Add(_statusLabel);
        }

        public void SetStatus(string text)
        {
            if (IsDisposed) return;
            if (InvokeRequired)
            {
                try { BeginInvoke(new Action<string>(SetStatus), text); } catch { }
                return;
            }
            _statusLabel.Text = text;
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            using (var pen = new Pen(Color.FromArgb(140, 229, 170, 59), 1.5f))
            {
                e.Graphics.DrawRectangle(pen, 1, 1, Width - 3, Height - 3);
            }
        }
    }

    sealed class AtelierAppContext : ApplicationContext
    {
        private const string ServerUrl = "http://127.0.0.1:5173";
        private const string DefaultAtelierDir = @"E:\Workbench\atelier";

        private readonly string _atelierDir;
        private readonly string _dataRoot;
        private readonly string _logPath;
        private readonly string _cfgPath;
        private readonly string _profileDir;
        private readonly Icon _appIcon;
        private readonly NotifyIcon _tray;
        private readonly ToolStripMenuItem _lanToggleItem;
        private readonly ToolStripMenuItem _copyLanItem;
        private readonly ChildProcessJob _job = new ChildProcessJob();
        private readonly Queue<string> _recentLog = new Queue<string>();
        private readonly object _logLock = new object();

        private Process _serverProc;
        private Process _browserProc;
        private bool _lanEnabled;
        private bool _lanTrayNotified;
        private bool _ownsServer;
        private bool _shuttingDown;
        private SplashForm _splash;

        public AtelierAppContext(string[] args)
        {
            _atelierDir = ResolveAtelierDir(args);
            _dataRoot = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "WorkbenchAtelier");
            Directory.CreateDirectory(_dataRoot);
            _logPath = Path.Combine(_dataRoot, "server.log");
            _cfgPath = Path.Combine(_dataRoot, "launcher.cfg");
            _profileDir = Path.Combine(_dataRoot, "AppProfile");
            _lanEnabled = LoadLanSetting(args);

            _appIcon = ExtractSelfIcon();

            var menu = new ContextMenuStrip();
            var openItem = new ToolStripMenuItem("Open Workbench Atelier", null, delegate { OpenOrFocusApp(); });
            openItem.Font = new Font(openItem.Font, FontStyle.Bold);
            menu.Items.Add(openItem);
            menu.Items.Add(new ToolStripMenuItem("Open in Default Browser", null, delegate { OpenInDefaultBrowser(); }));
            menu.Items.Add(new ToolStripSeparator());

            _lanToggleItem = new ToolStripMenuItem("Allow LAN Access (iPad / Wi-Fi)");
            _lanToggleItem.CheckOnClick = false;
            _lanToggleItem.Checked = _lanEnabled;
            _lanToggleItem.Click += delegate { ToggleLanAccess(); };
            menu.Items.Add(_lanToggleItem);

            _copyLanItem = new ToolStripMenuItem("Copy iPad / LAN URL", null, delegate { CopyLanUrl(); });
            _copyLanItem.Enabled = _lanEnabled;
            menu.Items.Add(_copyLanItem);

            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add(new ToolStripMenuItem("Restart Local Server", null, delegate { RestartServerAsync(); }));
            menu.Items.Add(new ToolStripMenuItem("View Server Log", null, delegate { OpenLogFile(); }));
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add(new ToolStripMenuItem("Quit Atelier", null, delegate { ShutdownAndExit(); }));

            _tray = new NotifyIcon
            {
                Icon = _appIcon ?? SystemIcons.Application,
                Text = _lanEnabled ? "Workbench Atelier (LAN On)" : "Workbench Atelier",
                ContextMenuStrip = menu,
                Visible = true
            };
            _tray.DoubleClick += delegate { OpenOrFocusApp(); };

            BootAsync();
        }

        private void BootAsync()
        {
            if (string.IsNullOrEmpty(_atelierDir) || !Directory.Exists(_atelierDir))
            {
                MessageBox.Show(
                    "Could not locate the Atelier directory.\nExpected: " + DefaultAtelierDir +
                    "\n\nPlace Workbench Atelier.exe inside E:\\Workbench or pass --dir <path>.",
                    "Workbench Atelier",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                ShutdownAndExit();
                return;
            }

            _splash = new SplashForm(_appIcon);
            _splash.Show();
            Application.DoEvents();

            ThreadPool.QueueUserWorkItem(delegate
            {
                try
                {
                    if (!IsServerUp(350))
                    {
                        _splash.SetStatus("Starting local sanctuary server...");
                        if (!StartViteServer())
                        {
                            CloseSplash();
                            ShowStartupError("Failed to start the local Vite server.");
                            PostExit();
                            return;
                        }

                        bool ready = false;
                        for (int i = 0; i < 120; i++)
                        {
                            if (_shuttingDown) return;
                            if (_serverProc != null && _serverProc.HasExited)
                            {
                                CloseSplash();
                                ShowStartupError("The local server exited unexpectedly (code " + _serverProc.ExitCode + ").");
                                PostExit();
                                return;
                            }
                            if (IsServerUp(250))
                            {
                                ready = true;
                                break;
                            }
                            Thread.Sleep(125);
                        }

                        if (!ready)
                        {
                            CloseSplash();
                            ShowStartupError("Timed out waiting for " + ServerUrl + " to respond.");
                            PostExit();
                            return;
                        }
                    }

                    _splash.SetStatus("Opening Workbench...");
                    LaunchAppWindow();
                    Thread.Sleep(450);
                    CloseSplash();
                }
                catch (Exception ex)
                {
                    CloseSplash();
                    ShowStartupError(ex.Message);
                    PostExit();
                }
            });
        }

        private bool StartViteServer()
        {
            string nodePath = FindNodeExe();
            string viteBin = Path.Combine(_atelierDir, @"node_modules\vite\bin\vite.js");

            if (string.IsNullOrEmpty(nodePath))
            {
                AppendLog("node.exe not found in PATH or standard Program Files locations.");
                return false;
            }
            if (!File.Exists(viteBin))
            {
                AppendLog("Vite entry script missing: " + viteBin);
                return false;
            }

            try
            {
                File.WriteAllText(_logPath, "=== Workbench Atelier Server Log (" + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + ") ===\r\n");
            }
            catch { }

            string hostArg = _lanEnabled ? "0.0.0.0" : "127.0.0.1";
            var psi = new ProcessStartInfo
            {
                FileName = nodePath,
                Arguments = "\"" + viteBin + "\" --host " + hostArg + " --port 5173 --strictPort",
                WorkingDirectory = _atelierDir,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8,
                StandardErrorEncoding = Encoding.UTF8
            };
            psi.EnvironmentVariables["ATELIER_LAN"] = _lanEnabled ? "1" : "0";

            _serverProc = new Process { StartInfo = psi, EnableRaisingEvents = true };
            _serverProc.OutputDataReceived += delegate(object s, DataReceivedEventArgs e)
            {
                if (!string.IsNullOrEmpty(e.Data)) AppendLog(e.Data);
            };
            _serverProc.ErrorDataReceived += delegate(object s, DataReceivedEventArgs e)
            {
                if (!string.IsNullOrEmpty(e.Data)) AppendLog("[err] " + e.Data);
            };

            if (!_serverProc.Start()) return false;
            _ownsServer = true;
            _job.AddProcess(_serverProc);
            _serverProc.BeginOutputReadLine();
            _serverProc.BeginErrorReadLine();
            return true;
        }

        private void LaunchAppWindow()
        {
            string browser = FindAppModeBrowser();
            if (!string.IsNullOrEmpty(browser))
            {
                string args =
                    "--app=" + ServerUrl +
                    " --user-data-dir=\"" + _profileDir + "\"" +
                    " --window-size=1440,900" +
                    " --no-first-run" +
                    " --no-default-browser-check" +
                    " --disable-background-mode";

                var psi = new ProcessStartInfo
                {
                    FileName = browser,
                    Arguments = args,
                    UseShellExecute = false
                };

                DateTime launchedAt = DateTime.UtcNow;
                _browserProc = new Process { StartInfo = psi, EnableRaisingEvents = true };
                _browserProc.Exited += delegate
                {
                    if (!_shuttingDown)
                    {
                        // If Chromium handed off quickly to an existing profile window, give it a moment to appear
                        double aliveSec = (DateTime.UtcNow - launchedAt).TotalSeconds;
                        Thread.Sleep(aliveSec < 2.0 ? 1800 : 400);
                        if (!HasVisibleAtelierWindow())
                        {
                            if (_lanEnabled)
                            {
                                // Keep local server alive in tray while LAN access is enabled for iPad
                                if (!_lanTrayNotified)
                                {
                                    _lanTrayNotified = true;
                                    string lanUrl = GetPrimaryLanUrl() ?? "http://<this-pc-ip>:5173";
                                    ShowBalloon("Workbench Atelier (LAN Active)", "Server stayed running for your iPad at " + lanUrl + ". Right-click tray icon to quit.");
                                }
                            }
                            else
                            {
                                PostExit();
                            }
                        }
                    }
                };
                _browserProc.Start();
            }
            else
            {
                OpenInDefaultBrowser();
            }
        }

        private void OpenOrFocusApp()
        {
            if (FocusExistingWindow()) return;
            if (!IsServerUp(300))
            {
                RestartServerAsync();
                return;
            }
            LaunchAppWindow();
        }

        private void OpenInDefaultBrowser()
        {
            try
            {
                Process.Start(new ProcessStartInfo { FileName = ServerUrl, UseShellExecute = true });
            }
            catch { }
        }

        private void RestartServerAsync()
        {
            ThreadPool.QueueUserWorkItem(delegate
            {
                StopOwnedServer();
                if (StartViteServer())
                {
                    for (int i = 0; i < 80; i++)
                    {
                        if (IsServerUp(250)) break;
                        Thread.Sleep(125);
                    }
                    OpenOrFocusApp();
                }
            });
        }

        private void OpenLogFile()
        {
            try
            {
                if (!File.Exists(_logPath)) File.WriteAllText(_logPath, "No server log entries yet.\r\n");
                Process.Start(new ProcessStartInfo { FileName = _logPath, UseShellExecute = true });
            }
            catch { }
        }

        private bool LoadLanSetting(string[] args)
        {
            foreach (string a in args)
            {
                if (string.Equals(a, "--lan", StringComparison.OrdinalIgnoreCase)) return true;
            }
            try
            {
                if (File.Exists(_cfgPath))
                {
                    string text = File.ReadAllText(_cfgPath);
                    return text.IndexOf("lan=1", StringComparison.OrdinalIgnoreCase) >= 0;
                }
            }
            catch { }
            return false;
        }

        private void SaveLanSetting(bool enabled)
        {
            try { File.WriteAllText(_cfgPath, "lan=" + (enabled ? "1" : "0") + "\r\n"); } catch { }
        }

        private void ToggleLanAccess()
        {
            _lanEnabled = !_lanEnabled;
            SaveLanSetting(_lanEnabled);
            _lanToggleItem.Checked = _lanEnabled;
            _copyLanItem.Enabled = _lanEnabled;
            _tray.Text = _lanEnabled ? "Workbench Atelier (LAN On)" : "Workbench Atelier";

            ThreadPool.QueueUserWorkItem(delegate
            {
                StopOwnedServer();
                if (StartViteServer())
                {
                    for (int i = 0; i < 80; i++)
                    {
                        if (IsServerUp(250)) break;
                        Thread.Sleep(125);
                    }
                    if (_lanEnabled)
                    {
                        string url = GetPrimaryLanUrl() ?? "http://<this-pc-ip>:5173";
                        ShowBalloon("LAN Access Enabled", "Open on your iPad: " + url);
                    }
                    else
                    {
                        ShowBalloon("LAN Access Disabled", "Server is now restricted to localhost (127.0.0.1).");
                    }
                }
            });
        }

        private void CopyLanUrl()
        {
            string url = GetPrimaryLanUrl();
            if (string.IsNullOrEmpty(url))
            {
                ShowBalloon("LAN URL Unavailable", "No private Wi-Fi/Ethernet IPv4 address detected.");
                return;
            }
            try
            {
                Clipboard.SetText(url);
                ShowBalloon("Copied iPad URL", url + " copied to clipboard.");
            }
            catch { }
        }

        private void ShowBalloon(string title, string text)
        {
            if (_tray == null) return;
            try
            {
                _tray.BalloonTipTitle = title;
                _tray.BalloonTipText = text;
                _tray.ShowBalloonTip(3500);
            }
            catch { }
        }

        private static string GetPrimaryLanUrl()
        {
            try
            {
                string fallback = null;
                foreach (NetworkInterface ni in NetworkInterface.GetAllNetworkInterfaces())
                {
                    if (ni.OperationalStatus != OperationalStatus.Up) continue;
                    if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback ||
                        ni.NetworkInterfaceType == NetworkInterfaceType.Tunnel) continue;
                    string desc = (ni.Description ?? "").ToLowerInvariant();
                    if (desc.Contains("virtual") || desc.Contains("hyper-v") || desc.Contains("vmware") || desc.Contains("vbox") || desc.Contains("wsl")) continue;

                    IPInterfaceProperties props = ni.GetIPProperties();
                    foreach (UnicastIPAddressInformation ua in props.UnicastAddresses)
                    {
                        if (ua.Address.AddressFamily != AddressFamily.InterNetwork) continue;
                        byte[] b = ua.Address.GetAddressBytes();
                        bool isPrivate = (b[0] == 192 && b[1] == 168) ||
                                         (b[0] == 10) ||
                                         (b[0] == 172 && b[1] >= 16 && b[1] <= 31);
                        if (!isPrivate) continue;
                        string candidate = "http://" + ua.Address.ToString() + ":5173";
                        if (b[0] == 192 && b[1] == 168) return candidate;
                        if (fallback == null) fallback = candidate;
                    }
                }
                return fallback;
            }
            catch
            {
                return null;
            }
        }

        private void AppendLog(string line)
        {
            lock (_logLock)
            {
                _recentLog.Enqueue(line);
                while (_recentLog.Count > 25) _recentLog.Dequeue();
                try { File.AppendAllText(_logPath, line + "\r\n"); } catch { }
            }
        }

        private string GetRecentLogText()
        {
            lock (_logLock)
            {
                return string.Join("\n", _recentLog.ToArray());
            }
        }

        private void ShowStartupError(string headline)
        {
            string log = GetRecentLogText();
            string msg = headline;
            if (!string.IsNullOrEmpty(log))
            {
                msg += "\n\nRecent server output:\n" + log;
            }
            MessageBox.Show(msg, "Workbench Atelier", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }

        private void CloseSplash()
        {
            var sp = _splash;
            _splash = null;
            if (sp == null || sp.IsDisposed) return;
            if (sp.InvokeRequired)
            {
                try { sp.BeginInvoke(new Action(delegate { sp.Close(); sp.Dispose(); })); } catch { }
            }
            else
            {
                try { sp.Close(); sp.Dispose(); } catch { }
            }
        }

        private void PostExit()
        {
            if (_tray != null && _tray.ContextMenuStrip != null && _tray.ContextMenuStrip.InvokeRequired)
            {
                try { _tray.ContextMenuStrip.BeginInvoke(new Action(ShutdownAndExit)); return; } catch { }
            }
            ShutdownAndExit();
        }

        private void StopOwnedServer()
        {
            if (!_ownsServer || _serverProc == null) return;
            try
            {
                if (!_serverProc.HasExited)
                {
                    _serverProc.Kill();
                    _serverProc.WaitForExit(2000);
                }
            }
            catch { }
            finally
            {
                try { _serverProc.Dispose(); } catch { }
                _serverProc = null;
                _ownsServer = false;
            }
        }

        private void ShutdownAndExit()
        {
            if (_shuttingDown) return;
            _shuttingDown = true;
            CloseSplash();
            StopOwnedServer();
            try { _job.Dispose(); } catch { }
            try
            {
                if (_tray != null)
                {
                    _tray.Visible = false;
                    _tray.Dispose();
                }
            }
            catch { }
            ExitThread();
        }

        public static bool FocusExistingWindow()
        {
            IntPtr found = FindAtelierWindow();
            if (found != IntPtr.Zero)
            {
                NativeMethods.ShowWindow(found, NativeMethods.SW_RESTORE);
                NativeMethods.SetForegroundWindow(found);
                return true;
            }
            return false;
        }

        private static bool HasVisibleAtelierWindow()
        {
            return FindAtelierWindow() != IntPtr.Zero;
        }

        private static IntPtr FindAtelierWindow()
        {
            IntPtr found = IntPtr.Zero;
            NativeMethods.EnumWindows(delegate(IntPtr hWnd, IntPtr lParam)
            {
                if (!NativeMethods.IsWindowVisible(hWnd)) return true;
                var sb = new StringBuilder(256);
                NativeMethods.GetWindowText(hWnd, sb, sb.Capacity);
                string title = sb.ToString();
                if (title.IndexOf("Workbench Atelier", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    found = hWnd;
                    return false;
                }
                return true;
            }, IntPtr.Zero);
            return found;
        }

        public static bool IsServerUp(int timeoutMs)
        {
            try
            {
                var req = (HttpWebRequest)WebRequest.Create(ServerUrl + "/");
                req.Method = "GET";
                req.KeepAlive = false;
                req.Timeout = timeoutMs;
                req.ReadWriteTimeout = timeoutMs;
                req.Proxy = null;
                using (var res = (HttpWebResponse)req.GetResponse())
                {
                    return (int)res.StatusCode >= 200 && (int)res.StatusCode < 500;
                }
            }
            catch
            {
                return false;
            }
        }

        private static string ResolveAtelierDir(string[] args)
        {
            for (int i = 0; i < args.Length - 1; i++)
            {
                if (string.Equals(args[i], "--dir", StringComparison.OrdinalIgnoreCase) && Directory.Exists(args[i + 1]))
                {
                    return Path.GetFullPath(args[i + 1]);
                }
            }

            string exeDir = AppDomain.CurrentDomain.BaseDirectory;
            string[] candidates = new string[]
            {
                Path.Combine(exeDir, "atelier"),
                Path.GetFullPath(Path.Combine(exeDir, @"..\atelier")),
                exeDir,
                DefaultAtelierDir
            };

            foreach (string c in candidates)
            {
                if (Directory.Exists(c) && File.Exists(Path.Combine(c, "package.json")) && File.Exists(Path.Combine(c, "vite.config.ts")))
                {
                    return c;
                }
            }
            return DefaultAtelierDir;
        }

        private static string FindNodeExe()
        {
            string pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
            foreach (string dir in pathEnv.Split(';'))
            {
                if (string.IsNullOrWhiteSpace(dir)) continue;
                try
                {
                    string candidate = Path.Combine(dir.Trim(), "node.exe");
                    if (File.Exists(candidate)) return candidate;
                }
                catch { }
            }

            string[] fallbacks = new string[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"nodejs\node.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"nodejs\node.exe"),
                @"C:\Program Files\nodejs\node.exe",
                @"C:\Program Files (x86)\nodejs\node.exe"
            };
            foreach (string f in fallbacks)
            {
                if (File.Exists(f)) return f;
            }
            return null;
        }

        private static string FindAppModeBrowser()
        {
            string[] candidates = new string[]
            {
                @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                @"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
                @"C:\Program Files\Google\Chrome\Application\chrome.exe",
                @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe")
            };
            foreach (string c in candidates)
            {
                if (File.Exists(c)) return c;
            }
            return null;
        }

        private static Icon ExtractSelfIcon()
        {
            try { return Icon.ExtractAssociatedIcon(Application.ExecutablePath); }
            catch { return null; }
        }
    }

    static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            try { NativeMethods.SetProcessDPIAware(); } catch { }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            bool createdNew;
            using (var mutex = new Mutex(true, @"Local\WorkbenchAtelierLauncher_v1", out createdNew))
            {
                if (!createdNew)
                {
                    if (!AtelierAppContext.FocusExistingWindow() && AtelierAppContext.IsServerUp(400))
                    {
                        try
                        {
                            Process.Start(new ProcessStartInfo { FileName = "http://127.0.0.1:5173", UseShellExecute = true });
                        }
                        catch { }
                    }
                    return;
                }

                Application.Run(new AtelierAppContext(args));
            }
        }
    }
}
