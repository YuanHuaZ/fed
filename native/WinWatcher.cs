using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace FocusAnchorWatcher {
    class Program {
        [DllImport("user32.dll")]
        static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);

        [DllImport("user32.dll")]
        static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

        [DllImport("user32.dll")]
        static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll")]
        static extern bool IsIconic(IntPtr hWnd);

        [DllImport("user32.dll")]
        static extern bool IsWindow(IntPtr hWnd);

        static volatile bool running = true;

        static string EscapeJson(string s) {
            if (string.IsNullOrEmpty(s)) return "";
            StringBuilder sb = new StringBuilder(s.Length + 8);
            foreach (char c in s) {
                switch (c) {
                    case '\\': sb.Append("\\\\"); break;
                    case '"': sb.Append("\\\""); break;
                    case '\n': sb.Append("\\n"); break;
                    case '\r': sb.Append("\\r"); break;
                    case '\t': sb.Append("\\t"); break;
                    default:
                        if (c < 32) {
                            sb.AppendFormat("\\u{0:X4}", (int)c);
                        } else {
                            sb.Append(c);
                        }
                        break;
                }
            }
            return sb.ToString();
        }

        static void CommandLoop() {
            try {
                string line;
                while ((line = Console.ReadLine()) != null) {
                    string trimmed = line.Trim();
                    if (trimmed == "QUIT") {
                        running = false;
                        break;
                    }
                    if (trimmed.StartsWith("RESTORE ")) {
                        string[] parts = trimmed.Split(' ');
                        if (parts.Length >= 3) {
                            long dVal, sVal;
                            if (long.TryParse(parts[1], out dVal) && dVal != 0) {
                                IntPtr dHwnd = new IntPtr(dVal);
                                if (IsWindow(dHwnd)) ShowWindowAsync(dHwnd, 6);
                            }
                            if (long.TryParse(parts[2], out sVal) && sVal != 0) {
                                IntPtr sHwnd = new IntPtr(sVal);
                                if (IsWindow(sHwnd)) {
                                    if (IsIconic(sHwnd)) ShowWindowAsync(sHwnd, 9);
                                    SetForegroundWindow(sHwnd);
                                }
                            }
                        }
                    } else if (trimmed.StartsWith("FOCUS ")) {
                        string[] parts = trimmed.Split(' ');
                        long hVal;
                        if (parts.Length >= 2 && long.TryParse(parts[1], out hVal) && hVal != 0) {
                            IntPtr hwnd = new IntPtr(hVal);
                            if (IsWindow(hwnd)) {
                                if (IsIconic(hwnd)) ShowWindowAsync(hwnd, 9);
                                SetForegroundWindow(hwnd);
                            }
                        }
                    }
                }
            } catch {
            }
            running = false;
        }

        static void Main(string[] args) {
            Console.OutputEncoding = new UTF8Encoding(false);
            Console.InputEncoding = new UTF8Encoding(false);

            Thread cmdThread = new Thread(CommandLoop);
            cmdThread.IsBackground = true;
            cmdThread.Start();

            long lastHwnd = 0;
            string lastTitle = "";
            string lastProc = "";

            while (running) {
                try {
                    IntPtr fg = GetForegroundWindow();
                    long hVal = fg.ToInt64();
                    if (hVal != 0) {
                        StringBuilder sb = new StringBuilder(512);
                        GetWindowText(fg, sb, 512);
                        string title = sb.ToString();

                        uint pid = 0;
                        GetWindowThreadProcessId(fg, out pid);
                        string procName = "";
                        if (pid > 0) {
                            try {
                                using (Process p = Process.GetProcessById((int)pid)) {
                                    procName = p.ProcessName;
                                }
                            } catch {}
                        }

                        if (hVal != lastHwnd || title != lastTitle || procName != lastProc) {
                            lastHwnd = hVal;
                            lastTitle = title;
                            lastProc = procName;
                            string json = string.Format(
                                "{{\"hwnd\":\"{0}\",\"pid\":{1},\"proc\":\"{2}\",\"title\":\"{3}\"}}",
                                hVal,
                                pid,
                                EscapeJson(procName),
                                EscapeJson(title)
                            );
                            Console.WriteLine(json);
                            Console.Out.Flush();
                        }
                    }
                } catch {}
                Thread.Sleep(350);
            }
        }
    }
}
