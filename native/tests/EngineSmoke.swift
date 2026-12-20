import Foundation

/// Run through native/tests/check.sh. Exercises the real executable and network.
@main enum EngineSmoke {
    static func main() {
        signal(SIGPIPE, SIG_IGN)
        let directory = URL(fileURLWithPath: CommandLine.arguments[1])
        let start = "rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1"
        precondition(Engine.Search(id: 1, params: ["fen": start + "\nquit"]) == nil)
        precondition(Engine.Search(id: 2, params: ["fen": start, "moves": ["h2e2\nquit"]]) == nil)
        precondition(Engine.Search(id: 3, params: ["fen": "9/9/9/9/9/9/9/9/9/9 w"]) == nil)
        precondition(Engine.Search(id: 4, params: ["fen": start, "moves": "h2e2"]) == nil)
        let prefix = "info depth 10 score cp -18 "
        let suffix = " nodes 4 time 2 pv h9g7"
        for bound in ["upperbound", "lowerbound"] {
            precondition(Engine.info(prefix + bound + " wdl 16 931 53" + suffix) == nil)
        }
        precondition(Engine.info(prefix + "wdl 16 931 53" + suffix)?["wdl"] as? [Int] == [16, 931, 53])
        for bad in ["", "wdl 0 1000", "wdl 0 1000 x", "wdl -1 1000 1", "wdl 1 999 1", "wdl 1001 0 0"] {
            let report = Engine.info(prefix + bad + suffix)
            precondition(report?["wdl"] == nil && report?["score"] as? Int == -18)
        }
        let cold: [String: Any] = ["fen": start, "time": 1000, "threads": 2]
        var outcomes: [Int: String] = [:]
        var depth: [Int: Int] = [:]
        var wdl: [Int: [Int]] = [:]
        var mate: [Int: Int] = [:]
        var engine: Engine!
        engine = Engine(directory: directory) { id, event, payload in
            if event == "info" {
                let fields = payload as! [String: Any]
                depth[id] = fields["depth"] as? Int
                precondition(["cp", "mate"].contains(fields["unit"] as! String))
                precondition(!(fields["pv"] as! [String]).isEmpty)
                let triple = fields["wdl"] as! [Int]
                precondition(triple.count == 3 && triple.allSatisfy { (0...1000).contains($0) })
                precondition(triple.reduce(0, +) == 1000)
                wdl[id] = triple
                mate[id] = fields["unit"] as? String == "mate" ? fields["score"] as? Int : nil
                if id == 2 && depth[id]! >= 4 {
                    engine.search(id: 3, params: ["fen": start, "moves": ["h2e2"], "time": 380, "threads": 1])
                }
                return
            }
            print("request", id, event, payload, "depth", depth[id] ?? 0, "wdl", wdl[id] ?? [])
            precondition(outcomes[id] == nil && event != "error")
            outcomes[id] = event
            if id == 3 {
                precondition(event == "done" && depth[id] != nil)
                engine.search(id: 4, params: ["fen": start, "time": 800, "depth": 6, "threads": 2])
            } else if id == 4 {
                let redWin = "4k4/R8/1R7/9/4P4/9/9/9/9/4K4 w - - 0 1"
                engine.search(id: 5, params: ["fen": redWin, "time": 800, "depth": 9, "threads": 1])
            } else if id == 5 {
                precondition(mate[id] == 1 && payload as? String == "b7b9" && wdl[id] == [1000, 0, 0])
                let blackWin = "4k4/9/9/9/9/4p4/9/1r7/r8/4K4 b - - 0 1"
                engine.search(id: 6, params: ["fen": blackWin, "time": 800, "depth": 9, "threads": 1])
            } else if id == 6 {
                precondition(mate[id] == 1 && payload as? String == "b2b0" && wdl[id] == [1000, 0, 0])
                let blackLoss = "4k4/R8/1R7/9/4P4/9/9/9/9/4K4 b - - 0 1"
                engine.search(id: 7, params: ["fen": blackLoss, "time": 800, "depth": 9, "threads": 1])
            } else if id == 7 {
                precondition(mate[id] == -1 && wdl[id] == [0, 0, 1000])
            }
        }
        precondition(engine.available)
        engine.search(id: 1, params: cold)
        engine.search(id: 2, params: cold)
        let end = Date().addingTimeInterval(25)
        while outcomes[7] == nil && end > Date() {
            RunLoop.main.run(until: Date().addingTimeInterval(0.02))
        }
        engine.shutdown()
        precondition(outcomes == [1: "cancel", 2: "cancel", 3: "done", 4: "done", 5: "done", 6: "done", 7: "done"])
        precondition(depth[4] == 6)
        print("Pikafish UCI integration OK")
    }
}
