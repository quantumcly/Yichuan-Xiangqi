// One UCI command stream per app. A cancelled/failed search discards the
// process and its output. A normal search reuses the loaded network.
using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace Yichuan
{
    [DataContract]
    internal sealed class Parameters
    {
        [DataMember] public string fen;
        [DataMember] public string[] moves;
        [DataMember] public int time;
        [DataMember] public int threads;
        [DataMember] public int depth;
        [DataMember] public int nodes;
        [DataMember] public string filename;
        [DataMember] public string text;
    }

    internal sealed class Engine
    {
        readonly string directory, executable;
        readonly SemaphoreSlim gate = new SemaphoreSlim(1, 1);
        Process process;
        int threads;
        public static readonly int MaxThreads = Math.Max(1, Math.Min(8, Environment.ProcessorCount));
        static readonly Regex Move = new Regex(@"\A[a-i][0-9][a-i][0-9]\z");
        static readonly Regex Fen = new Regex(@"\A[1-9rnbakcpRNBAKCP/]{10,99} [wb] - - [0-9]{1,3} [0-9]{1,7}\z");

        public Engine(string dir, string binary = "pikafish.exe")
        {
            directory = dir;
            executable = Path.Combine(dir, binary);
        }

        public bool Available => File.Exists(executable) && File.Exists(Path.Combine(directory, "pikafish.nnue"));

        static bool IsMove(string s) => s != null && s.Length == 4 && Move.IsMatch(s)
            && s.Substring(0,2) != s.Substring(2);

        static void Validate(Parameters p)
        {
            // Only accept the normalized representation emitted by the game's
            // rules engine. No raw user text, file path or UCI option is forwarded.
            if (p.fen == null || p.fen.Length > 140 || !Fen.IsMatch(p.fen) ||
                p.fen.Count(c => c == 'K') != 1 || p.fen.Count(c => c == 'k') != 1)
                throw new ArgumentException("无法识别起始局面");
            string[] parts = p.fen.Split(' ');
            var ranks = parts[0].Split('/');
            if (ranks.Length != 10 || ranks.Any(r => r.Sum(c => char.IsDigit(c) ? c - '0' : 1) != 9)
                || int.Parse(parts[4]) > 119 || int.Parse(parts[5]) < 1)
                throw new ArgumentException("请检查局面和回合数");
            if (p.moves == null) p.moves = new string[0];
            if (p.moves.Length > 4096 || p.moves.Any(m => !IsMove(m)))
                throw new ArgumentException("着法无效或超长");
        }

        static long Value(string[] items, string name)
        {
            int n = Array.IndexOf(items, name);
            return n >= 0 && n + 1 < items.Length && long.TryParse(items[n + 1], out long v) ? v : 0;
        }

        static object ParseInfo(string line)
        {
            var items = line.Split(new[]{' '}, StringSplitOptions.RemoveEmptyEntries);
            int s = Array.IndexOf(items, "score"), pv = Array.IndexOf(items, "pv");
            if (pv < 0 || s < 0 || s + 2 >= items.Length || !int.TryParse(items[s + 2], out int score)) return null;
            string unit = items[s + 1];
            if (unit != "mate" && unit != "cp") return null;
            return new {
                unit, score, depth = Value(items, "depth"), time = Value(items, "time"),
                nodes = Value(items, "nodes"), nps = Value(items, "nps"),
                pv = items.Skip(pv + 1).TakeWhile(IsMove).Take(64).ToArray()
            };
        }

        static async Task<string> Next(Process p, CancellationToken stop)
        {
            stop.ThrowIfCancellationRequested();
            string line = await p.StandardOutput.ReadLineAsync().ConfigureAwait(false);
            stop.ThrowIfCancellationRequested();
            if (line == null || line.Contains("CRITICAL ERROR")) throw new IOException("引擎退出，请检查引擎和网络权重");
            return line.Trim();
        }

        static async Task Until(Process p, string marker, CancellationToken stop)
        {
            while (await Next(p, stop).ConfigureAwait(false) != marker) { }
        }

        static void Kill(Process p)
        {
            try { if (!p.HasExited) p.Kill(); }
            catch (InvalidOperationException) { }
            catch (System.ComponentModel.Win32Exception) { }
        }

        void DropProcess()
        {
            if (process == null) return;
            Kill(process);
            process.Dispose();
            process = null;
            threads = 0;
        }

        // Called after cancellation on window close. The active task also owns
        // a cancellation registration, covering races with initial process startup.
        public void Close()
        {
            if (!gate.Wait(0)) return;
            try { DropProcess(); }
            finally { gate.Release(); }
        }

        public async Task<string> Search(Parameters p, Action<object> report, CancellationToken cancel)
        {
            Validate(p);
            int ms = Math.Max(1, Math.Min(60000, p.time));
            int requestedThreads = Math.Max(1, Math.Min(p.threads, MaxThreads));
            await gate.WaitAsync(cancel).ConfigureAwait(false);
            try
            {
                using (var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancel))
                {
                    timeout.CancelAfter(ms + 25000);
                    CancellationToken stop = timeout.Token;
                    stop.ThrowIfCancellationRequested();
                    if (process != null && process.HasExited) DropProcess();
                    bool cold = process == null;
                    if (cold)
                    {
                        if (!Available) throw new FileNotFoundException("缺少皮卡鱼或网络权重，请完整解压");
                        var settings = new ProcessStartInfo {
                            FileName = executable, WorkingDirectory = directory, CreateNoWindow = true,
                            UseShellExecute = false, RedirectStandardInput = true, RedirectStandardOutput = true,
                            RedirectStandardError = true, StandardOutputEncoding = Encoding.UTF8
                        };
                        process = Process.Start(settings);
                        process.BeginErrorReadLine();
                        process.StandardInput.AutoFlush = true;
                    }
                    var engine = process;
                    using (stop.Register(() => Kill(engine)))
                    {
                        var input = engine.StandardInput;
                        if (cold)
                        {
                            input.WriteLine("uci");
                            await Until(engine, "uciok", stop).ConfigureAwait(false);
                            input.WriteLine("setoption name EvalFile value pikafish.nnue");
                            input.WriteLine("setoption name Hash value 128");
                        }
                        if (cold || threads != requestedThreads)
                        {
                            threads = requestedThreads;
                            input.WriteLine("setoption name Threads value " + threads);
                            if (cold) input.WriteLine("ucinewgame");
                            input.WriteLine("isready");
                            await Until(engine, "readyok", stop).ConfigureAwait(false);
                        }
                        input.WriteLine("position fen " + p.fen + (p.moves.Length == 0 ? "" : " moves " + string.Join(" ",p.moves)));
                        string command = "go movetime " + ms;
                        if (p.depth > 0) command += " depth " + Math.Min(120, p.depth);
                        if (p.nodes > 0) command += " nodes " + Math.Min(1000000000, p.nodes);
                        input.WriteLine(command);
                        while (true)
                        {
                            string line = await Next(engine, stop).ConfigureAwait(false);
                            if (line.StartsWith("bestmove ", StringComparison.Ordinal))
                            {
                                string result = line.Split(' ')[1];
                                if (!IsMove(result)) throw new IOException("引擎未返回有效着法");
                                return result;
                            }
                            if (line.StartsWith("info depth ", StringComparison.Ordinal))
                            {
                                object info = ParseInfo(line);
                                if (info != null) report(info);
                            }
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                DropProcess();
                cancel.ThrowIfCancellationRequested();
                if (ex is OperationCanceledException) throw new TimeoutException("引擎响应超时");
                throw;
            }
            finally { gate.Release(); }
        }
    }
}
