import AppKit
import WebKit

struct LauncherConfig: Decodable { let projectPath: String; let nodePath: String }

final class GameApp: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate {
    private var window: NSWindow!
    private var web: WKWebView!
    private var status: NSTextField!
    private var loading: NSStackView!
    private var child: Process?
    private var startupLogURL: URL?
    private var log: FileHandle?
    private var config: LauncherConfig!
    private var polling: Timer?
    private var attempts = 0
    private var checking = false
    private var quitting = false
    private var loaded = false
    private let homeURL = URL(string: "http://localhost:5173/")!

    func applicationDidFinishLaunching(_ notification: Notification) {
        installMenus()
        let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: min(1360, screen.width - 60), height: min(850, screen.height - 80)),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "Phật Quốc 3D"
        window.minSize = NSSize(width: 900, height: 620)
        window.delegate = self
        window.isReleasedWhenClosed = false
        window.backgroundColor = NSColor(calibratedRed: 0.96, green: 0.95, blue: 0.90, alpha: 1)
        window.collectionBehavior = [.fullScreenPrimary]
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        web = WKWebView(frame: window.contentView!.bounds, configuration: configuration)
        web.autoresizingMask = [.width, .height]
        web.navigationDelegate = self
        web.allowsBackForwardNavigationGestures = false
        window.contentView!.addSubview(web)
        if let iconURL = Bundle.main.url(forResource: "PhatQuoc", withExtension: "icns"),
           let icon = NSImage(contentsOf: iconURL) {
            NSApp.applicationIconImage = icon
        }
        let logo = NSImageView(image: NSApp.applicationIconImage)
        logo.setFrameSize(NSSize(width: 88, height: 88))
        logo.widthAnchor.constraint(equalToConstant: 88).isActive = true
        logo.heightAnchor.constraint(equalToConstant: 88).isActive = true
        let title = NSTextField(labelWithString: "Phật Quốc 3D")
        title.font = .systemFont(ofSize: 30, weight: .semibold)
        status = NSTextField(labelWithString: "Đang mở cổng chùa…")
        status.font = .systemFont(ofSize: 15)
        status.textColor = .secondaryLabelColor
        let spinner = NSProgressIndicator()
        spinner.style = .spinning
        spinner.startAnimation(nil)
        loading = NSStackView(views: [logo, title, status, spinner])
        loading.orientation = .vertical
        loading.spacing = 18
        loading.translatesAutoresizingMaskIntoConstraints = false
        window.contentView!.addSubview(loading)
        NSLayoutConstraint.activate([loading.centerXAnchor.constraint(equalTo: window.contentView!.centerXAnchor), loading.centerYAnchor.constraint(equalTo: window.contentView!.centerYAnchor)])
        web.isHidden = true
        window.center()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        do {
            let url = Bundle.main.url(forResource: "launcher", withExtension: "json")!
            config = try JSONDecoder().decode(LauncherConfig.self, from: Data(contentsOf: url))
            begin()
        } catch { showError("Không đọc được cấu hình app. Hãy tạo lại app từ thư mục dự án.") }
    }

    private func installMenus() {
        let menu = NSMenu()
        let app = NSMenuItem(); menu.addItem(app)
        let appMenu = NSMenu(); app.submenu = appMenu
        appMenu.addItem(withTitle: "Về Phật Quốc 3D", action: #selector(about), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Ẩn Phật Quốc 3D", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(withTitle: "Thoát Phật Quốc 3D", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let game = NSMenuItem(); menu.addItem(game)
        let gameMenu = NSMenu(title: "Trò chơi"); game.submenu = gameMenu
        gameMenu.addItem(withTitle: "Tải lại game", action: #selector(reloadGame), keyEquivalent: "r")
        gameMenu.addItem(withTitle: "Mở trong trình duyệt", action: #selector(openBrowser), keyEquivalent: "b")
        gameMenu.addItem(withTitle: "Toàn màn hình", action: #selector(fullscreen), keyEquivalent: "f")
        gameMenu.addItem(.separator())
        gameMenu.addItem(withTitle: "Hướng dẫn chơi", action: #selector(showGuide), keyEquivalent: "?")
        gameMenu.addItem(withTitle: "Mở thư mục dự án", action: #selector(openProject), keyEquivalent: "")
        gameMenu.addItem(withTitle: "Xem nhật ký khởi động", action: #selector(openLog), keyEquivalent: "")
        for item in appMenu.items + gameMenu.items where item.action != #selector(NSApplication.terminate(_:)) && item.action != #selector(NSApplication.hide(_:)) { item.target = self }
        let edit = NSMenuItem(); menu.addItem(edit)
        let editMenu = NSMenu(title: "Sửa"); edit.submenu = editMenu
        editMenu.addItem(withTitle: "Hoàn tác", action: Selector(("undo:")), keyEquivalent: "z")
        editMenu.addItem(withTitle: "Cắt", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "Sao chép", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Dán", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "Chọn tất cả", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        NSApp.mainMenu = menu
    }

    private func begin() {
        attempts = 0; loaded = false
        status.stringValue = "Đang kiểm tra thế giới đã lưu…"
        checkHealth(initial: true)
    }

    private func showGame() {
        guard !quitting && !loaded else { return }
        polling?.invalidate()
        loaded = true
        status.stringValue = "Đang dựng cảnh chùa…"
        web.load(URLRequest(url: homeURL, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20))
    }

    private func childIsReady() -> Bool {
        // startServer writes this line after PostgreSQL and both rooms are ready.
        // startServer() truncates this app-owned log before every launch.
        guard child?.isRunning == true, let url = startupLogURL,
              let handle = try? FileHandle(forReadingFrom: url) else { return false }
        defer { try? handle.close() }
        let prefix = handle.readData(ofLength: 8192)
        return String(decoding: prefix, as: UTF8.self).contains("PHATQUOC_READY http://localhost:5173")
    }

    private func checkHealth(initial: Bool = false) {
        guard !quitting && !loaded else { return }
        if childIsReady() { showGame(); return }
        guard !checking else { return }
        checking = true
        var request = URLRequest(url: URL(string: "http://127.0.0.1:5173/api/health")!)
        request.timeoutInterval = 2
        request.cachePolicy = .reloadIgnoringLocalCacheData
        URLSession.shared.dataTask(with: request) { [weak self] data, response, error in
            DispatchQueue.main.async {
                guard let self = self else { return }
                self.checking = false
                guard !self.quitting && !self.loaded else { return }
                if self.childIsReady() { self.showGame(); return }
                let json = data.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
                if json?["application"] as? String == "phat-quoc-3d", json?["ok"] as? Bool == true {
                    self.showGame()
                } else if initial {
                    if response != nil || error == nil {
                        self.showError("Cổng 5173 đang được một chương trình khác sử dụng. Hãy đóng phiên game cũ hoặc chương trình đó, rồi mở lại app.")
                    } else { self.startServer() }
                } else {
                    self.attempts += 1
                    if self.attempts >= 20 {
                        // A first-run macOS access sheet can hold Node before it emits any output.
                        // Keep polling so approval resumes the same launch, even after a long wait.
                        let length = self.startupLogURL.flatMap { try? $0.resourceValues(forKeys: [.fileSizeKey]).fileSize } ?? 0
                        if length == 0 {
                            self.status.stringValue = "Đang chờ đọc thư mục game. Nếu macOS hỏi quyền Documents, hãy chọn Cho phép để mở thế giới đã lưu."
                        } else {
                            self.status.stringValue = "Đang mở thế giới đã lưu… Có thể xem tiến trình trong Trò chơi → Xem nhật ký khởi động."
                        }
                    }
                }
            }
        }.resume()
    }

    private func startServer() {
        let fm = FileManager.default
        let entry = URL(fileURLWithPath: config.projectPath).appendingPathComponent("dist/server/scripts/desktop.js")
        guard fm.fileExists(atPath: entry.path), fm.isExecutableFile(atPath: config.nodePath) else {
            showError("Không tìm thấy game hoặc Node. Giữ nguyên thư mục Phật Quốc 3D trong Documents/ChatGPT, rồi tạo lại app nếu đã di chuyển thư mục.")
            return
        }
        do {
            let dataDirectory = URL(fileURLWithPath: config.projectPath).appendingPathComponent(".data")
            try fm.createDirectory(at: dataDirectory, withIntermediateDirectories: true)
            let logURL = dataDirectory.appendingPathComponent("desktop.log")
            startupLogURL = logURL
            if !fm.fileExists(atPath: logURL.path) { fm.createFile(atPath: logURL.path, contents: nil) }
            log = try FileHandle(forWritingTo: logURL)
            try log!.truncate(atOffset: 0)
            let process = Process()
            process.executableURL = URL(fileURLWithPath: config.nodePath)
            process.arguments = [entry.path]
            process.currentDirectoryURL = URL(fileURLWithPath: config.projectPath)
            var env = ProcessInfo.processInfo.environment
            env["PHATQUOC_PARENT_PID"] = String(ProcessInfo.processInfo.processIdentifier)
            process.environment = env
            process.standardOutput = log; process.standardError = log
            process.standardInput = FileHandle.nullDevice
            process.terminationHandler = { [weak self] p in
                DispatchQueue.main.async {
                    guard let self = self else { return }
                    self.polling?.invalidate()
                    self.child = nil
                    if self.quitting { NSApp.reply(toApplicationShouldTerminate: true) }
                    else { self.showError("Máy chủ game đã dừng (mã \(p.terminationStatus)). Công trình đã xác nhận vẫn được lưu. Xem nhật ký rồi mở lại app.") }
                }
            }
            child = process
            try process.run()
            status.stringValue = "Đang khởi động game và dữ liệu…"
            polling = Timer.scheduledTimer(withTimeInterval: 0.6, repeats: true) { [weak self] _ in self?.checkHealth() }
        } catch { child = nil; showError("Không khởi động được game: \(error.localizedDescription)") }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard loaded else { return }
        loading.isHidden = true; web.isHidden = false
        window.makeFirstResponder(web)
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { showError("Không mở được cửa sổ game. Thử Trò chơi → Tải lại game.") }
    }
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
        let local = url.scheme == "http" && url.host == "localhost" && url.port == 5173
        decisionHandler(local ? .allow : .cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        showError("Cửa sổ đồ họa vừa dừng. Công trình đã lưu vẫn còn; dùng Trò chơi → Tải lại game để tiếp tục.")
    }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        window.makeKeyAndOrderFront(nil); return true
    }
    func windowShouldClose(_ sender: NSWindow) -> Bool { NSApp.terminate(nil); return false }
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if quitting { return .terminateLater }
        quitting = true; polling?.invalidate()
        guard let process = child, process.isRunning else { return .terminateNow }
        web.isHidden = true; loading.isHidden = false
        status.stringValue = "Đang đóng thế giới an toàn…"
        process.terminate()
        return .terminateLater
    }
    private func showError(_ message: String) {
        guard !quitting else { return }
        status.stringValue = "Chưa mở được game"
        let alert = NSAlert(); alert.messageText = "Phật Quốc 3D"; alert.informativeText = message
        alert.addButton(withTitle: "Đã hiểu")
        alert.addButton(withTitle: "Xem nhật ký")
        alert.beginSheetModal(for: window) { [weak self] response in
            if response == .alertSecondButtonReturn { self?.openLog() }
        }
    }
    @objc private func reloadGame() {
        if loaded { web.reload(); return }
        if child?.isRunning == true {
            attempts = 0
            checkHealth()
            if !loaded && polling?.isValid != true {
                polling = Timer.scheduledTimer(withTimeInterval: 0.6, repeats: true) { [weak self] _ in self?.checkHealth() }
            }
        } else { begin() }
    }
    @objc private func openBrowser() { if loaded { NSWorkspace.shared.open(homeURL) } }
    @objc private func fullscreen() { window.toggleFullScreen(nil) }
    @objc private func openProject() { if let config = config { NSWorkspace.shared.open(URL(fileURLWithPath: config.projectPath)) } }
    @objc private func openLog() {
        if let config = config { NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath: config.projectPath).appendingPathComponent(".data/desktop.log")]) }
    }
    @objc private func about() {
        NSApp.orderFrontStandardAboutPanel(options: [.applicationName: "Phật Quốc 3D", .applicationVersion: (Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""), .credits: NSAttributedString(string: "Cùng xây chùa, từ những viên gạch nhỏ.\nGame và dữ liệu chạy trên máy của bạn.")])
    }
    @objc private func showGuide() {
        let alert = NSAlert(); alert.messageText = "Cùng vào chùa xây dựng"
        alert.informativeText = "Bấm Vào Tham Quan để đi chùa, lái xe và đi chơi. Chọn Công Trình khi muốn góp gạch.\nBấm Tự Động một lần để nhân vật tự đi và xây liên tục. Bấm Dừng lại để nghỉ hoặc Tự tay xây để điều khiển.\nNút Âm thanh: chọn Giọng nam / Giọng nữ và nghe thử. Nút loa tắt toàn bộ âm thanh.\n\nW A S D: đi · Space: nhảy\nGiữ chuột phải hoặc mũi tên: nhìn quanh\nNhấp trái để xây · V ngắm toàn cảnh · M chọn công trình · T chọn dụng cụ\nKéo hoặc cuộn để xoay và thu phóng trong toàn cảnh.\nShift chạy · F lên/xuống xe · Space phanh khi lái · G thỉnh chuông hoặc gõ mõ.\nXưởng tự do: E chọn cấu kiện · R xoay · X gỡ\n\nCmd+B mở thêm trên trình duyệt. Giữ app mở khi người khác đang chơi.\nĐóng cửa sổ hoặc Cmd+Q để thoát; công trình đã lưu vẫn còn."
        alert.addButton(withTitle: "Vào chơi")
        alert.beginSheetModal(for: window)
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let delegate = GameApp()
app.delegate = delegate
app.run()
