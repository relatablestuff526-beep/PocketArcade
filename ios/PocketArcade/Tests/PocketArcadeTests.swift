import XCTest
@testable import PocketArcade

final class PocketArcadeTests: XCTestCase {
    func testOfflineAssetsBundled() {
        let fm = FileManager.default
        guard let www = Bundle.main.resourceURL?.appendingPathComponent("www") else {
            XCTFail("Missing resourceURL")
            return
        }
        let requiredFiles = [
            "index.html",
            "css/app.css",
            "js/main.js",
            "js/engine/format.js",
            "js/engine/storage.js",
            "js/engine/sfx.js",
            "js/engine/achievements.js",
            "js/engine/router.js",
            "js/games/clicker.js",
            "js/games/puzzle2048.js",
            "js/games/blockblast.js",
            "js/games/shooter.js",
            "js/games/idle.js",
            "js/games/tycoon.js",
            "js/games/reflex.js",
            "js/emulators/vendor/jsnes.min.js",
            "js/emulators/rom-vault.js",
            "js/emulators/builtin-roms.js",
            "js/emulators/lair.js",
            "js/emulators/cores/nes-core.js",
            "js/emulators/cores/gb-core.js",
            "js/emulators/cores/sms-core.js",
            "js/emulators/cores/a2600-core.js",
            "js/emulators/cores/chip8-core.js",
            "js/emulators/cores/pocket16-core.js"
        ]
        for rel in requiredFiles {
            let path = www.appendingPathComponent(rel).path
            XCTAssertTrue(fm.fileExists(atPath: path), "Missing bundled offline file: \(rel)")
        }
    }

    func testMimeTypes() {
        XCTAssertEqual(OfflineSchemeHandler.mimeType(for: "html"), "text/html; charset=utf-8")
        XCTAssertEqual(OfflineSchemeHandler.mimeType(for: "css"), "text/css; charset=utf-8")
        XCTAssertEqual(OfflineSchemeHandler.mimeType(for: "js"), "application/javascript; charset=utf-8")
        XCTAssertEqual(OfflineSchemeHandler.mimeType(for: "png"), "image/png")
    }

    func testGameViewControllerLoadsWebView() {
        let vc = GameViewController()
        vc.loadViewIfNeeded()
        XCTAssertNotNil(vc.webView)
        XCTAssertEqual(vc.preferredStatusBarStyle, .lightContent)
    }
}
