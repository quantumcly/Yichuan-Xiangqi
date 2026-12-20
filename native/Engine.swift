import Foundation

/// Pikafish uses stateless UCI position commands. Keep its NNUE weights warm
/// between moves, but accept a bestmove only for the request that sent go.
final class Engine {
    typealias Emit = (_ id: Int, _ event: String, _ payload: Any) -> Void
    static let threadLimit = min(8, max(1, ProcessInfo.processInfo.activeProcessorCount))

    struct Search {
        let id: Int
        let position: String
        let go: String
        let threads: Int
        let ms: Int

        init?(id: Int, params: [String: Any]) {
            guard let fen = params["fen"] as? String, fen.utf8.count < 200,
                  let start = Self.normalize(fen) else { return nil }
            guard let moves = (params["moves"] ?? [String]()) as? [String],
                  moves.count <= 2048, moves.allSatisfy(Self.iccs) else { return nil }
            self.id = id
            position = "position fen " + start + (moves.isEmpty ? "" : " moves " + moves.joined(separator: " "))
            threads = min(Engine.threadLimit, max(1, params["threads"] as? Int ?? 2))
            ms = min(300_000, max(1, params["time"] as? Int ?? 1500))
            var command = "go movetime \(ms)"
            if let depth = params["depth"] as? Int { command += " depth \(min(120, max(1, depth)))" }
            if let nodes = params["nodes"] as? Int { command += " nodes \(min(1_000_000_000, max(1, nodes)))" }
            go = command
        }

        static func iccs(_ value: String) -> Bool {
            guard value.utf8.count == 4 else { return false }
            let b = Array(value.utf8)
            return (97...105).contains(b[0]) && (48...57).contains(b[1])
                && (97...105).contains(b[2]) && (48...57).contains(b[3]) && (b[0] != b[2] || b[1] != b[3])
        }

        // Never forward arbitrary text or control characters to the engine.
        static func normalize(_ fen: String) -> String? {
            let fields = fen.split(separator: " ").map(String.init)
            guard [2, 4, 6].contains(fields.count), ["w", "b", "r"].contains(fields[1]) else { return nil }
            let board = fields[0].replacingOccurrences(of: "H", with: "N").replacingOccurrences(of: "h", with: "n")
                .replacingOccurrences(of: "E", with: "B").replacingOccurrences(of: "e", with: "b")
            let ranks = board.split(separator: "/", omittingEmptySubsequences: false)
            guard ranks.count == 10 else { return nil }
            var counts: [Character: Int] = [:]
            for (row, cells) in ranks.enumerated() {
                var file = 0
                for piece in cells {
                    if "123456789".contains(piece), let width = piece.wholeNumberValue {
                        file += width
                    } else {
                        guard "RNBAKCPrnbakcp".contains(piece) else { return nil }
                        if piece == "k" && (row > 2 || !(3...5).contains(file)) { return nil }
                        if piece == "K" && (row < 7 || !(3...5).contains(file)) { return nil }
                        counts[piece, default: 0] += 1
                        if counts[piece]! > ("Pp".contains(piece) ? 5 : 2) { return nil }
                        file += 1
                    }
                }
                guard file == 9 else { return nil }
            }
            guard counts["K"] == 1, counts["k"] == 1 else { return nil }
            if fields.count > 2 && (fields[2] != "-" || fields[3] != "-") { return nil }
            var clock = "0 1"
            if fields.count == 6 {
                guard let quiet = Int(fields[4]), let full = Int(fields[5]),
                      (0...99999).contains(quiet), (0...99999).contains(full) else { return nil }
                clock = "\(quiet) \(max(1, full))"
            }
            return board + (fields[1] == "b" ? " b - - " : " w - - ") + clock
        }
    }

    private enum Phase { case off, boot, sync, ready, searching, stopping }
    private var phase: Phase = .off
    private var generation = 0
    private var configured = 0
    private var process: Process?
    private var stdin: FileHandle?
    private var active: Search?
    private var pending: Search?
    private var timeout: DispatchWorkItem?
    private let directory: URL
    private let emit: Emit

    init(directory: URL, emit: @escaping Emit) {
        self.directory = directory
        self.emit = emit
    }

    var available: Bool {
        FileManager.default.isExecutableFile(atPath: directory.appendingPathComponent("pikafish").path)
            && FileManager.default.isReadableFile(atPath: directory.appendingPathComponent("pikafish.nnue").path)
    }

    // State transitions occur on the main thread. Only pipe reads run off it.
    func search(id: Int, params: [String: Any]) {
        stop()
        guard available else { return emit(id, "error", "未找到皮卡鱼引擎或神经网络文件") }
        guard let request = Search(id: id, params: params) else { return emit(id, "error", "引擎无法识别该局面或着法") }
        pending = request
        advance()
    }

    func stop() {
        if let request = pending { emit(request.id, "cancel", "") }
        pending = nil
        if let request = active { emit(request.id, "cancel", "") }
        active = nil
        if phase == .searching {
            // Do not dispatch a new position until the interrupted bestmove arrives.
            phase = .stopping
            watch(3)
            send("stop")
        }
    }

    func shutdown() {
        active = nil
        pending = nil
        reset()
    }

    private func reset() {
        timeout?.cancel()
        timeout = nil
        generation += 1
        phase = .off
        configured = 0
        try? stdin?.close()
        stdin = nil
        if let p = process, p.isRunning { p.terminate() }
        process = nil
    }

    private func fail(_ reason: String) {
        let job = active ?? pending
        let retry = phase == .stopping
        reset()
        active = nil
        if retry { advance(); return }
        pending = nil
        if let job = job { emit(job.id, "error", reason) }
    }

    private func watch(_ seconds: Double) {
        timeout?.cancel()
        let task = DispatchWorkItem { [weak self] in self?.fail("皮卡鱼响应超时，请重试") }
        timeout = task
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: task)
    }

    private func send(_ line: String) {
        do { try stdin?.write(contentsOf: Data((line + "\n").utf8)) }
        catch { fail("无法向皮卡鱼发送局面") }
    }

    private func boot() {
        let task = Process()
        let input = Pipe(), output = Pipe()
        task.executableURL = directory.appendingPathComponent("pikafish")
        task.currentDirectoryURL = directory
        task.standardInput = input
        task.standardOutput = output
        task.standardError = output
        do { try task.run() }
        catch { fail("无法启动皮卡鱼引擎"); return }
        phase = .boot
        process = task
        stdin = input.fileHandleForWriting
        let ticket = generation
        let reader = output.fileHandleForReading
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            var buffer = Data()
            while true {
                let batch = reader.availableData
                if batch.isEmpty { break }
                buffer.append(batch)
                while let end = buffer.firstIndex(of: 10) {
                    let line = String(decoding: buffer[..<end], as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
                    buffer.removeSubrange(...end)
                    DispatchQueue.main.async { [weak self] in
                        guard let self = self, self.generation == ticket else { return }
                        self.receive(line)
                    }
                }
            }
            DispatchQueue.main.async { [weak self] in
                guard let self = self, self.generation == ticket else { return }
                self.fail("皮卡鱼意外退出，请检查引擎及对应权重")
            }
        }
        watch(18)
        send("uci")
    }

    private func advance() {
        guard let job = pending else { return }
        switch phase {
        case .off: boot()
        case .ready:
            if job.threads != configured {
                configured = job.threads
                phase = .sync
                watch(18)
                send("setoption name Threads value \(configured)\nisready")
                return
            }
            active = job
            pending = nil
            phase = .searching
            watch(Double(job.ms) / 1000.0 + 8)
            send(job.position + "\n" + job.go)
        default: break
        }
    }

    private func receive(_ line: String) {
        if line == "uciok" && phase == .boot {
            phase = .sync
            configured = pending?.threads ?? 1
            watch(18)
            send("setoption name EvalFile value pikafish.nnue\nsetoption name Hash value 128\nsetoption name UCI_ShowWDL value true\nsetoption name Threads value \(configured)\nucinewgame\nisready")
        } else if line == "readyok" && phase == .sync {
            timeout?.cancel()
            phase = .ready
            advance()
        } else if line.hasPrefix("bestmove "), phase == .searching || phase == .stopping {
            let request = active
            active = nil
            timeout?.cancel()
            phase = .ready
            if let request = request {
                let move = String(line.split(separator: " ")[1])
                if Search.iccs(move) { emit(request.id, "done", move) }
                else { emit(request.id, "error", "引擎未返回可用着法") }
            }
            advance()
        } else if line.hasPrefix("info depth "), let job = active, let report = Self.info(line) {
            emit(job.id, "info", report)
        }
    }

    static func info(_ line: String) -> [String: Any]? {
        let words = line.split(separator: " ")
        guard !words.contains("upperbound"), !words.contains("lowerbound"),
              let score = words.firstIndex(of: "score"), score + 2 < words.count,
              let value = Int(words[score + 2]), let start = words.firstIndex(of: "pv") else { return nil }
        func number(_ name: Substring) -> Int {
            guard let i = words.firstIndex(of: name), i + 1 < words.count else { return 0 }
            return Int(words[i + 1]) ?? 0
        }
        let pv = words.dropFirst(start + 1).prefix(64).map(String.init).prefix(while: Search.iccs)
        var report: [String: Any] = [
            "depth": number("depth"), "score": value, "unit": String(words[score + 1]),
            "nodes": number("nodes"), "nps": number("nps"), "time": number("time"), "pv": Array(pv)
        ]
        // Preserve the side-to-move ordering and per-mille precision. Missing
        // or invalid triples must never look like an actual engine estimate.
        if let i = words.firstIndex(of: "wdl"), i + 3 < start {
            let wdl = words[(i + 1)...(i + 3)].compactMap { Int($0) }
            if wdl.count == 3 && wdl.allSatisfy({ (0...1000).contains($0) }) && wdl.reduce(0, +) == 1000 {
                report["wdl"] = wdl
            }
        }
        return report
    }
}
