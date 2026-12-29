import UIKit
import WebKit

final class GameViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private(set) var webView: WKWebView!
    private let haptics = HapticsManager()
    private let storageDefaultsKey = "pocketarcade_save_v1"

    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .lightContent
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 16/255, green: 19/255, blue: 24/255, alpha: 1.0)
        setupWebView()
        loadOfflineArcade()
    }

    private func setupWebView() {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        let userContent = WKUserContentController()
        userContent.add(self, name: "haptic")
        userContent.add(self, name: "storage")

        // Inject native UserDefaults backup if available so offline saves survive WebKit cache purges
        if let saved = UserDefaults.standard.string(forKey: storageDefaultsKey),
           let encoded = try? JSONSerialization.data(withJSONObject: [saved]),
           let arrayLiteral = String(data: encoded, encoding: .utf8) {
            let scriptSource = "window.__PA_NATIVE_SAVE__ = (\(arrayLiteral))[0];"
            let userScript = WKUserScript(source: scriptSource, injectionTime: .atDocumentStart, forMainFrameOnly: true)
            userContent.addUserScript(userScript)
        }
        config.userContentController = userContent

        if let wwwDir = Bundle.main.resourceURL?.appendingPathComponent("www") {
            let handler = OfflineSchemeHandler(rootDirectory: wwwDir)
            config.setURLSchemeHandler(handler, forURLScheme: OfflineSchemeHandler.scheme)
        }

        let wv = WKWebView(frame: view.bounds, configuration: config)
        wv.translatesAutoresizingMaskIntoConstraints = false
        wv.navigationDelegate = self
        wv.isOpaque = false
        wv.backgroundColor = view.backgroundColor
        wv.scrollView.backgroundColor = view.backgroundColor
        wv.scrollView.bounces = false
        wv.scrollView.contentInsetAdjustmentBehavior = .never
        wv.scrollView.showsVerticalScrollIndicator = false
        wv.scrollView.showsHorizontalScrollIndicator = false

        view.addSubview(wv)
        NSLayoutConstraint.activate([
            wv.topAnchor.constraint(equalTo: view.topAnchor),
            wv.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            wv.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            wv.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])
        self.webView = wv
    }

    private func loadOfflineArcade() {
        if let url = URL(string: "\(OfflineSchemeHandler.scheme)://app/index.html") {
            webView.load(URLRequest(url: url))
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "haptic", let body = message.body as? [String: Any], let style = body["style"] as? String {
            haptics.trigger(style: style)
        } else if message.name == "storage", let body = message.body as? [String: Any], let payload = body["payload"] as? String {
            let key = (body["key"] as? String) ?? storageDefaultsKey
            UserDefaults.standard.set(payload, forKey: key)
        }
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        if let scheme = navigationAction.request.url?.scheme?.lowercased(),
           scheme == OfflineSchemeHandler.scheme || scheme == "about" {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
        }
    }
}
