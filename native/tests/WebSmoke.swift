// Compiled only into a throwaway testing bundle. No testing bridge is in the app.
import AppKit
import WebKit

enum WebSmoke {
    static let root = Bundle.main.bundleURL.deletingLastPathComponent()
    static let stateFile = root.appendingPathComponent("state.json")

    static func fail(_ message: String) -> Never {
        FileHandle.standardError.write(Data(("WKWebView test failed: " + message + "\n").utf8))
        exit(1)
    }

    static func prepare(_ window: NSWindow) {
        let size = (ProcessInfo.processInfo.environment["YICHUAN_SIZE"] ?? "1200x850")
            .split(separator: "x").compactMap { Double($0) }
        if size.count == 2 { window.setContentSize(CGSize(width: size[0], height: size[1])) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 60) { fail("60-second timeout") }
    }

    static func configure(_ config: WKWebViewConfiguration) {
        config.websiteDataStore = .nonPersistent()
        let logger = """
        window.__smokeErrors = [];
        addEventListener('error', e => __smokeErrors.push(e.message
          ? e.message+' @ '+e.filename+':'+e.lineno
          : 'resource error '+(e.target.src || e.target.href || e.target.tagName)), true);
        addEventListener('unhandledrejection', e => __smokeErrors.push('unhandled promise: '+String(e.reason)));
        const reportError = console.error.bind(console);
        console.error = (...args) => { __smokeErrors.push('console.error: '+args.join(' ')); reportError(...args); };
        """
        config.userContentController.addUserScript(WKUserScript(source: logger, injectionTime: .atDocumentStart,
                                                               forMainFrameOnly: true))
    }

    static func run(_ view: WKWebView, shutdown: @escaping () -> Void) {
        let resources = Bundle.main.resourceURL!
        let check = try! String(contentsOf: resources.appendingPathComponent("web-smoke.js"), encoding: .utf8)
        let extra = try! String(contentsOf: resources.appendingPathComponent("extra.js"), encoding: .utf8)
        let test = check + "\nconst extra = await (async () => {\n" + extra + "\n})();\n" + """
        await sleep(120);
        assert(!__smokeErrors.length, __smokeErrors.join(' | '));
        return JSON.stringify({ok:true,engine:reply,depth:info.depth,size:[innerWidth,innerHeight],extra});
        """
        view.callAsyncJavaScript(test, arguments: [:], in: nil, in: .page) { result in
            shutdown()
            switch result {
            case .failure(let error):
                fail(String(describing: (error as NSError).userInfo))
            case .success(let output):
                guard FileManager.default.fileExists(atPath: stateFile.path) else { fail("state file missing") }
                print(output)
            }
            guard ProcessInfo.processInfo.environment["YICHUAN_CAPTURE"] == "1" else { exit(0) }
            let config = WKSnapshotConfiguration()
            config.afterScreenUpdates = false
            view.takeSnapshot(with: config) { image, error in
                guard let data = image?.tiffRepresentation,
                      let png = NSBitmapImageRep(data: data)?.representation(using: .png, properties: [:]) else {
                    fail("Snapshot failed: " + String(describing: error))
                }
                do { try png.write(to: root.appendingPathComponent("capture.png")) }
                catch { fail(error.localizedDescription) }
                exit(0)
            }
        }
    }
}
