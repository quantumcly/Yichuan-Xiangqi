using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyVersion("1.1.0.0")]
[assembly: AssemblyFileVersion("1.1.0.0")]
[assembly: AssemblyTitle("弈川")]
[assembly: AssemblyProduct("弈川 · 中国象棋")]

namespace Yichuan
{
    [DataContract]
    internal sealed class Request
    {
        [DataMember] public int id;
        [DataMember] public string action;
        [DataMember] public Parameters payload;
    }

    internal static class Program
    {
        public static bool Test;
        static readonly string LogFile = Path.GetFullPath("Yichuan-self-test.log");
        public static void Log(string line)
        {
            if (!Test) return;
            try { File.AppendAllText(LogFile, line + Environment.NewLine, Encoding.UTF8); }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }

        public static void Fail(Exception error)
        {
            Environment.ExitCode = 1;
            if (Test) Log("FAIL " + error);
            else MessageBox.Show("无法启动弈川。请完整解压并确认已安装 Microsoft Edge WebView2 运行时。\n\n" +
                error.Message, "弈川", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }

        [STAThread]
        static int Main(string[] arguments)
        {
            Test = arguments.Length == 1 && arguments[0] == "--self-test";
            Environment.ExitCode = Test ? 1 : 0;
            string data = Test ? Path.Combine(Path.GetTempPath(), "Yichuan-test-" + Guid.NewGuid().ToString("N")) :
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Yichuan");
            try
            {
                Log("Starting Yichuan 1.1.0 " + DateTime.UtcNow.ToString("u"));
                Directory.CreateDirectory(data);
                Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                CoreWebView2Environment.SetLoaderDllFolderPath(AppDomain.CurrentDomain.BaseDirectory);
                using (var app = new MainForm(data)) Application.Run(app);
            }
            catch (Exception e) { Fail(e); }
            finally
            {
                if (Test)
                {
                    for (int i = 0; i < 10 && Directory.Exists(data); ++i)
                    {
                        try { Directory.Delete(data, true); }
                        catch (IOException) { Thread.Sleep(120); }
                        catch (UnauthorizedAccessException) { break; }
                    }
                }
            }
            return Environment.ExitCode;
        }
    }

    internal sealed class MainForm : Form
    {
        // HTTPS here is an origin label. Every response is a stream from this
        // assembly; the host does not listen on a port or resolve this name.
        const string Root = "https://yichuan.invalid/";
        const string Home = Root + "index.html";
        const int StateMax = 32 * 1024 * 1024;
        const int ImportMax = 8 * 1024 * 1024;
        static readonly Encoding Utf8 = new UTF8Encoding(false, true);
        static readonly HashSet<string> ExportTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            { ".pgn", ".json", ".txt", ".fen" };
        static readonly Dictionary<string, string> Content = new Dictionary<string, string> {
            {"index.html", "text/html; charset=utf-8"}, {"style.css","text/css; charset=utf-8"},
            {"river.png","image/png"}, {"rivals.png","image/png"}, {"ai.js","text/javascript; charset=utf-8"},
            {"app.js","text/javascript; charset=utf-8"}, {"rules.js","text/javascript; charset=utf-8"},
            {"score.js","text/javascript; charset=utf-8"}, {"board.js","text/javascript; charset=utf-8"},
            {"desktop.js","text/javascript; charset=utf-8"}, {"trend.js","text/javascript; charset=utf-8"}
        };
        readonly WebView2 view = new WebView2();
        readonly Engine engine = new Engine(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "engine"));
        readonly string data, stateFile;
        readonly JavaScriptSerializer writer = new JavaScriptSerializer { MaxJsonLength = 128 * 1024 * 1024 };
        readonly DataContractJsonSerializer reader = new DataContractJsonSerializer(typeof(Request),
            new DataContractJsonSerializerSettings { MaxItemsInObjectGraph = 8192 });
        readonly System.Windows.Forms.Timer testTimeout = new System.Windows.Forms.Timer { Interval = 75000 };
        CoreWebView2 core;
        CancellationTokenSource current;
        bool closing, inDialog;

        public MainForm(string root)
        {
            data = root;
            stateFile = Path.Combine(data, "state.json");
            Text = "弈川 · 中国象棋";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            StartPosition = FormStartPosition.CenterScreen;
            AutoScaleMode = AutoScaleMode.None;
            var work = Screen.PrimaryScreen.WorkingArea;
            float dpi;
            using (var g = CreateGraphics()) dpi = g.DpiX / 96f;
            ClientSize = new Size(Math.Min((int)(1200 * dpi), work.Width - 28),
                                  Math.Min((int)(850 * dpi), work.Height - (int)(58 * dpi)));
            MinimumSize = new Size(Math.Min((int)(840 * dpi), work.Width), Math.Min((int)(680 * dpi), work.Height));
            view.Dock = DockStyle.Fill;
            view.DefaultBackgroundColor = Color.FromArgb(250, 247, 238);
            Controls.Add(view);
            testTimeout.Tick += (s,e) => FinishTest(false, "75 s timeout");
            FormClosing += (s,e) => {
                closing = true;
                testTimeout.Stop();
                current?.Cancel();
                engine.Close();
            };
            Shown += Start;
        }

        async void Start(object sender, EventArgs args)
        {
            try
            {
                if (Program.Test) testTimeout.Start();
                var environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(data, "WebView2"));
                if (closing) return;
                await view.EnsureCoreWebView2Async(environment);
                if (closing) return;
                core = view.CoreWebView2;
                Program.Log("WebView2 " + environment.BrowserVersionString);
                core.Settings.AreHostObjectsAllowed = false;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.Settings.IsWebMessageEnabled = true;
                core.NavigationStarting += (s, e) => e.Cancel = e.Uri != Home;
                core.FrameNavigationStarting += (s, e) => e.Cancel = true;
                core.NewWindowRequested += (s, e) => e.Handled = true;
                core.PermissionRequested += (s, e) => e.State = CoreWebView2PermissionState.Deny;
                core.DownloadStarting += (s, e) => e.Cancel = true;
                core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
                core.WebResourceRequested += (s,e) => {
                    string uri = e.Request.Uri;
                    string name = uri.StartsWith(Root, StringComparison.Ordinal) ? uri.Substring(Root.Length) : "";
                    if (e.Request.Method == "GET" && Content.TryGetValue(name, out string mime))
                    {
                        var stream = typeof(MainForm).Assembly.GetManifestResourceStream("web." + name);
                        if (stream != null) {
                            e.Response = environment.CreateWebResourceResponse(stream, 200, "OK",
                                "Content-Type: " + mime + "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
                            return;
                        }
                    }
                    e.Response = environment.CreateWebResourceResponse(null, 403, "Forbidden", "Cache-Control: no-store");
                };
                core.WebMessageReceived += OnMessage;
                core.Navigate(Home);
            }
            catch (Exception e) { if (!closing) { Program.Fail(e); Close(); } }
        }

        void Reply(int id, string kind, object value)
        {
            if (closing || core == null || core.Source != Home) return;
            core.PostWebMessageAsJson(writer.Serialize(new { id, kind, value }));
        }

        void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs args)
        {
            if (closing || core.Source != Home || args.Source != Home) return;
            try
            {
                string json = args.WebMessageAsJson;
                if (json.Length > StateMax * 2 + 1024) throw new InvalidDataException("数据过大");
                Request request;
                using (var stream = new MemoryStream(Utf8.GetBytes(json)))
                    request = (Request)reader.ReadObject(stream);
                if (request == null || request.id < 0 || request.payload == null) return;
                // The WebView2 callback must return before a native modal dialog.
                BeginInvoke(new Action(() => Dispatch(request)));
            }
            catch (Exception ex) { Program.Log("Invalid web message: " + ex.Message); }
        }

        void Dispatch(Request r)
        {
            if (closing || core.Source != Home) return;
            Parameters p = r.payload;
            try
            {
                switch (r.action)
                {
                    case "boot":
                        Program.Log("Local board assets loaded");
                        Reply(r.id, "init", new {
                            available = engine.Available, maxThreads = Engine.MaxThreads, test = Program.Test,
                            state = File.Exists(stateFile) ? File.ReadAllText(stateFile, Utf8) : null
                        });
                        return;
                    case "save":
                        SaveAtomic(stateFile, p.text);
                        Reply(r.id, "done", true); return;
                    case "import":
                    case "export":
                        if (inDialog || Program.Test) throw new InvalidOperationException("当前无法打开文件窗口");
                        inDialog = true;
                        try { Reply(r.id, "done", r.action == "import" ? Import() : (object)Export(p)); }
                        finally { inDialog = false; }
                        return;
                    case "stop":
                        current?.Cancel(); return;
                    case "search":
                        Search(r.id, p); return;
                    case "test":
                        if (Program.Test) FinishTest(p.filename == "OK" && File.Exists(stateFile), p.text);
                        return;
                    default: throw new ArgumentException("未知请求");
                }
            }
            catch (Exception ex) { Reply(r.id, "error", ex.Message); }
        }

        async void Search(int id, Parameters parameters)
        {
            current?.Cancel();
            var request = current = new CancellationTokenSource();
            try
            {
                var progress = new Progress<object>(data => {
                    if (request == current && !request.IsCancellationRequested) Reply(id, "info", data);
                });
                string result = await Task.Run(() => engine.Search(parameters,
                    ((IProgress<object>)progress).Report, request.Token));
                request.Token.ThrowIfCancellationRequested();
                Reply(id, "done", result);
            }
            catch (OperationCanceledException) { Reply(id, "cancel", ""); }
            catch (Exception e) { Reply(id, "error", e.Message); }
            finally { if (request == current) current = null; request.Dispose(); }
        }

        // Restrict exports to user-selected text documents, including when an
        // imported score supplies a misleading suggested name or extension.
        bool Export(Parameters p)
        {
            string name = p.filename;
            if (string.IsNullOrWhiteSpace(name) || name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 ||
                !ExportTypes.Contains(Path.GetExtension(name))) throw new ArgumentException("文件名无效");
            string ext = Path.GetExtension(name).Substring(1);
            using (var panel = new SaveFileDialog {
                FileName = name, Title = "导出棋谱", RestoreDirectory = true, DefaultExt = ext,
                Filter = ext.ToUpperInvariant() + " (*." + ext + ")|*." + ext, OverwritePrompt = true
            })
            {
                if (panel.ShowDialog(this) != DialogResult.OK) return false;
                if (!ExportTypes.Contains(Path.GetExtension(panel.FileName))) throw new ArgumentException("请选择棋谱文件扩展名");
                SaveAtomic(panel.FileName, p.text);
                return true;
            }
        }

        object Import()
        {
            using (var panel = new OpenFileDialog {
                Title = "导入棋谱", CheckFileExists = true, RestoreDirectory = true,
                Filter = "棋谱文本|*.pgn;*.txt;*.json;*.fen;*.iccs;*.wxf|所有文件|*.*"
            })
            {
                if (panel.ShowDialog(this) != DialogResult.OK) return null;
                if (new FileInfo(panel.FileName).Length > ImportMax) throw new InvalidDataException("请选择 8 MB 以内的文件");
                string text;
                try { text = File.ReadAllText(panel.FileName, Utf8); }
                catch (DecoderFallbackException) { text = File.ReadAllText(panel.FileName, Encoding.GetEncoding("GB18030")); }
                if (text.IndexOf('\0') >= 0) throw new InvalidDataException("请选择文本棋谱");
                return new { name = Path.GetFileName(panel.FileName), text };
            }
        }

        static void SaveAtomic(string path, string text)
        {
            if (text == null || Utf8.GetByteCount(text) > StateMax) throw new InvalidDataException("文件超过 32 MB");
            string tmp = Path.Combine(Path.GetDirectoryName(path), Guid.NewGuid().ToString("N") + ".tmp");
            try
            {
                File.WriteAllText(tmp, text, Utf8);
                if (File.Exists(path)) File.Replace(tmp, path, null);
                else File.Move(tmp, path);
            }
            finally { if (File.Exists(tmp)) File.Delete(tmp); }
        }

        void FinishTest(bool passed, string detail)
        {
            if (!Program.Test || closing) return;
            Program.Log((passed ? "PASS " : "FAIL ") + detail);
            Environment.ExitCode = passed ? 0 : 1;
            Close();
        }
    }
}
