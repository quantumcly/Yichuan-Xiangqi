import AppKit
import WebKit

/// All file system access is restricted to our private state file, bundled
/// resources and the URL that the user picks in the macOS open/save panel.
@main
final class App: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private let files = FileManager.default
    private let resources = Bundle.main.resourceURL!
    private lazy var index = resources.appendingPathComponent("web/index.html")
#if YICHUAN_TEST
    private let stateFile = WebSmoke.stateFile
#else
    private lazy var stateFile = files.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("com.yichuan.xiangqi", isDirectory: true)
        .appendingPathComponent("state.json")
#endif
    private lazy var engine = Engine(directory: resources.appendingPathComponent("engine")) { [weak self] in
        self?.reply($0, $1, $2)
    }
    private var window: NSWindow!
    private var view: WKWebView!
    private var showingPanel = false
    private let canvas = NSColor(srgbRed: 0.972, green: 0.963, blue: 0.941, alpha: 1)
    private let maxStateBytes = 32 * 1024 * 1024
    private let maxFileBytes = 8 * 1024 * 1024

    static func main() {
        signal(SIGPIPE, SIG_IGN)
        let app = NSApplication.shared
        let delegate = App()
#if YICHUAN_TEST
        app.setActivationPolicy(.accessory)
#else
        app.setActivationPolicy(.regular)
#endif
        app.delegate = delegate
        withExtendedLifetime(delegate) { app.run() }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.appearance = NSAppearance(named: .aqua)
        setupMenu()
        let usable = NSScreen.main?.visibleFrame.size ?? CGSize(width: 1440, height: 900)
        let rect = NSRect(x: 0, y: 0, width: min(1200, usable.width - 28), height: min(850, usable.height - 52))
        window = NSWindow(contentRect: rect, styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered, defer: false)
        window.title = "弈川"
        window.backgroundColor = canvas
        window.titlebarAppearsTransparent = true
        window.collectionBehavior.insert(.fullScreenPrimary)
        window.contentMinSize = NSSize(width: 840, height: 640)
        window.isReleasedWhenClosed = false
        window.center()
#if YICHUAN_TEST
        WebSmoke.prepare(window)
        startWebView()
#else
        window.setFrameAutosaveName("YichuanMain")
        startWebView()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
#endif
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) { engine.shutdown() }

    private func setupMenu() {
        let bar = NSMenu()
        func add(_ title: String) -> NSMenu {
            let menu = NSMenu(title: title)
            let item = NSMenuItem()
            item.submenu = menu
            bar.addItem(item)
            return menu
        }
        let app = add("弈川")
        app.addItem(withTitle: "关于弈川", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        app.addItem(.separator())
        app.addItem(withTitle: "隐藏弈川", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        app.addItem(withTitle: "隐藏其他", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
            .keyEquivalentModifierMask = [.command, .option]
        app.addItem(.separator())
        app.addItem(withTitle: "退出弈川", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")

        let edit = add("编辑")
        for (label, selector, key) in [
            ("撤销", "undo:", "z"), ("重做", "redo:", "Z"), ("剪切", "cut:", "x"),
            ("复制", "copy:", "c"), ("粘贴", "paste:", "v"), ("全选", "selectAll:", "a")
        ] {
            edit.addItem(withTitle: label, action: NSSelectorFromString(selector), keyEquivalent: key)
        }
        let windows = add("窗口")
        windows.addItem(withTitle: "关闭", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        windows.addItem(withTitle: "最小化", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windows.addItem(withTitle: "缩放", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        windows.addItem(withTitle: "进入全屏幕", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
            .keyEquivalentModifierMask = [.control, .command]
        NSApp.mainMenu = bar
        NSApp.windowsMenu = windows
    }

    private func startWebView() {
        let config = WKWebViewConfiguration()
#if YICHUAN_TEST
        WebSmoke.configure(config)
#endif
        let controller = config.userContentController
        controller.add(self, name: "yichuan")
        let state = try? String(contentsOf: stateFile, encoding: .utf8)
        let settings: [String: Any] = ["state": state as Any? ?? NSNull(), "available": engine.available,
                                      "maxThreads": Engine.threadLimit]
        do {
            let script = try String(contentsOf: resources.appendingPathComponent("bridge.js"), encoding: .utf8)
            let args = String(decoding: try JSONSerialization.data(withJSONObject: settings), as: UTF8.self)
            let inject = WKUserScript(source: script + "(" + args + ");", injectionTime: .atDocumentStart, forMainFrameOnly: true)
            controller.addUserScript(inject)
        } catch {
            NSAlert(error: error).runModal()
            NSApp.terminate(nil)
            return
        }
        view = WKWebView(frame: window.contentView!.bounds, configuration: config)
        view.navigationDelegate = self
        view.uiDelegate = self
        view.underPageBackgroundColor = canvas
        view.allowsBackForwardNavigationGestures = false
        view.autoresizingMask = [.width, .height]
        window.contentView = view
        window.makeFirstResponder(view)
        view.loadFileURL(index, allowingReadAccessTo: index.deletingLastPathComponent())
    }

    private func trusted(_ url: URL?) -> Bool {
        guard let url = url, url.isFileURL else { return false }
        return url.standardizedFileURL.path == index.standardizedFileURL.path
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let local = navigationAction.targetFrame?.isMainFrame == true && trusted(navigationAction.request.url)
        decisionHandler(local ? .allow : .cancel)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        engine.shutdown()
#if YICHUAN_TEST
        WebSmoke.fail("WebKit process exited")
#else
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "yichuan")
        startWebView()
#endif
    }

#if YICHUAN_TEST
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        WebSmoke.run(webView) { self.engine.shutdown() }
    }
#endif

    private func reply(_ id: Int, _ event: String, _ payload: Any) {
        view.callAsyncJavaScript("window.Native._receive(id,event,payload)",
                                 arguments: ["id": id, "event": event, "payload": payload],
                                 in: nil, in: .page) { result in
            if case .failure(let error) = result { NSLog("弈川：%@", error.localizedDescription) }
        }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.webView === view, message.frameInfo.isMainFrame, trusted(message.frameInfo.request.url),
              let request = message.body as? [String: Any], let id = request["id"] as? Int,
              let action = request["action"] as? String, let payload = request["payload"] as? [String: Any] else { return }
        switch action {
        case "search": engine.search(id: id, params: payload)
        case "stop": engine.stop()
        case "export", "import":
            guard !showingPanel, window.attachedSheet == nil else { return reply(id, "error", "请先关闭当前文件窗口") }
            if action == "export" { exportGame(id, payload) } else { importGame(id) }
        case "save":
            guard let text = payload["text"] as? String, text.utf8.count <= maxStateBytes else {
                return reply(id, "error", "棋谱库超过 32 MB，请先导出备份")
            }
            do {
                try files.createDirectory(at: stateFile.deletingLastPathComponent(), withIntermediateDirectories: true)
                try Data(text.utf8).write(to: stateFile, options: .atomic)
                reply(id, "done", true)
            } catch { reply(id, "error", "未能保存棋谱库。" + error.localizedDescription) }
        default: reply(id, "error", "不支持的请求")
        }
    }

    private func exportGame(_ id: Int, _ payload: [String: Any]) {
        guard let filename = payload["filename"] as? String, let text = payload["text"] as? String,
              !filename.isEmpty, !filename.hasPrefix("."), !filename.contains("/"), !filename.contains(":"),
              filename.rangeOfCharacter(from: .controlCharacters) == nil, text.utf8.count <= maxStateBytes else {
            return reply(id, "error", "请检查文件名和棋谱大小")
        }
        showingPanel = true
        let panel = NSSavePanel()
        panel.title = "导出棋谱"
        panel.nameFieldStringValue = filename
        panel.canCreateDirectories = true
        panel.isExtensionHidden = false
        panel.beginSheetModal(for: window) { [weak self] response in
            guard let self = self else { return }
            self.showingPanel = false
            guard response == .OK, let url = panel.url else { return self.reply(id, "done", false) }
            do {
                try Data(text.utf8).write(to: url, options: .atomic)
                self.reply(id, "done", true)
            } catch { self.reply(id, "error", "导出失败。" + error.localizedDescription) }
        }
    }

    private func importGame(_ id: Int) {
        showingPanel = true
        let panel = NSOpenPanel()
        panel.title = "导入棋谱"
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = false
        panel.beginSheetModal(for: window) { [weak self] response in
            guard let self = self else { return }
            self.showingPanel = false
            guard response == .OK, let url = panel.url else { return self.reply(id, "done", NSNull()) }
            do {
                let values = try url.resourceValues(forKeys: [.fileSizeKey, .isRegularFileKey])
                guard values.isRegularFile == true, let size = values.fileSize, size <= self.maxFileBytes else {
                    return self.reply(id, "error", "请选择 8 MB 以内的文本棋谱")
                }
                let data = try Data(contentsOf: url)
                let gb = String.Encoding(rawValue: CFStringConvertEncodingToNSStringEncoding(
                    CFStringEncoding(CFStringEncodings.GB_18030_2000.rawValue)))
                let utf16 = data.starts(with: [0xff, 0xfe]) || data.starts(with: [0xfe, 0xff])
                guard var text = String(data: data, encoding: utf16 ? .utf16 : .utf8) ?? String(data: data, encoding: gb),
                      !text.utf8.contains(0) else { return self.reply(id, "error", "无法识别文本编码") }
                if text.first == "\u{feff}" { text.removeFirst() }
                self.reply(id, "done", ["name": url.lastPathComponent, "text": text])
            } catch { self.reply(id, "error", "读取失败。" + error.localizedDescription) }
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let panel = NSAlert()
        panel.messageText = message
        panel.addButton(withTitle: "好")
        panel.beginSheetModal(for: window) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let panel = NSAlert()
        panel.messageText = message
        panel.addButton(withTitle: "确定")
        panel.addButton(withTitle: "取消")
        panel.beginSheetModal(for: window) { completionHandler($0 == .alertFirstButtonReturn) }
    }
}
