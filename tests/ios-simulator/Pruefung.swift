import XCTest

/// Legt die App im Simulator ueber Safari auf den Home-Bildschirm und startet sie. Bilder landen in /tmp/bilder.
final class Pruefung: XCTestCase {
    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    func shot(_ name: String) {
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/bilder/\(name).png"))
    }
    func tap(_ app: XCUIApplication, _ labels: [String], wait: TimeInterval = 15) -> Bool {
        // Nur Knoepfe und Listenzeilen: dieselben Woerter stehen auch als Text in der Anleitung auf der Seite.
        let named = NSPredicate(format: "label IN %@ OR identifier IN %@", labels, labels)
        let q = [app.buttons.matching(named), app.cells.matching(named), app.cells.containing(named)]
        let end = Date().addingTimeInterval(wait)
        while Date() < end {
            if let e = q.flatMap({ $0.allElementsBoundByIndex }).first(where: { $0.exists && $0.isHittable }) { e.tap(); return true }
            sleep(1)
        }
        return false
    }

    func seen(_ label: String) -> Bool {
        [safari.cells[label].firstMatch, safari.buttons[label].firstMatch].contains { $0.exists && $0.isHittable }
    }

    func testInstall() {
        continueAfterFailure = false
        // Beim ersten Start verschluckt Safari die Adresse manchmal: so oft oeffnen, bis die Seite da ist.
        let step = safari.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS[c] 'Safari'")).firstMatch
        for _ in 0..<5 where !step.exists {
            XCUIDevice.shared.system.open(URL(string: "http://localhost:8123/Battle-Monsters/ios/")!)
            _ = tap(home, ["Open"], wait: 2)
            _ = step.waitForExistence(timeout: 20)
        }
        XCTAssert(step.exists, safari.debugDescription)
        sleep(4); shot("1-safari")
        if !tap(safari, ["Share", "ShareButton"], wait: 5) {
            XCTAssert(tap(safari, ["More", "MoreMenuButton", "Page Menu", "PageFormatMenuButton"]), safari.debugDescription)
            sleep(2); shot("2-menue")
            XCTAssert(tap(safari, ["Share", "ShareButton"]), safari.debugDescription)
        }
        sleep(3); shot("3-teilen")
        if !tap(safari, ["Add to Home Screen"], wait: 4) {
            _ = tap(safari, ["More", "View More"], wait: 3); sleep(2)
            for _ in 0..<4 where !(seen("Add to Home Screen")) { safari.swipeUp(); sleep(1) }
            shot("4-mehr")
            XCTAssert(tap(safari, ["Add to Home Screen"]), safari.debugDescription)
        }
        sleep(3); shot("5-hinzufuegen")
        XCTAssert(tap(safari, ["Add"]) || tap(home, ["Add"]), safari.debugDescription)
        sleep(5)
        startFromHome("6")
    }
    func testOffline() { startFromHome("8") }

    func startFromHome(_ n: String) {
        XCUIDevice.shared.press(.home); sleep(2)
        let icon = home.icons["Battle Monsters"].firstMatch
        for _ in 0..<4 where !(icon.exists && icon.isHittable) { home.swipeLeft(); sleep(1) }
        shot("\(n)-home")
        XCTAssert(icon.waitForExistence(timeout: 10), home.debugDescription)
        icon.tap(); sleep(5); shot("\(n)-start"); sleep(40); shot("\(n)-spiel")
    }
}
