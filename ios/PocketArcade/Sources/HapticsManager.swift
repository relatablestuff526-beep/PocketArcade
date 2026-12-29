import UIKit

final class HapticsManager {
    private let lightImpact = UIImpactFeedbackGenerator(style: .light)
    private let mediumImpact = UIImpactFeedbackGenerator(style: .medium)
    private let heavyImpact = UIImpactFeedbackGenerator(style: .heavy)
    private let notification = UINotificationFeedbackGenerator()

    init() {
        lightImpact.prepare()
        mediumImpact.prepare()
    }

    func trigger(style: String) {
        DispatchQueue.main.async {
            switch style {
            case "light":
                self.lightImpact.impactOccurred()
            case "medium":
                self.mediumImpact.impactOccurred()
            case "heavy":
                self.heavyImpact.impactOccurred()
            case "success":
                self.notification.notificationOccurred(.success)
            case "warning":
                self.notification.notificationOccurred(.warning)
            case "error":
                self.notification.notificationOccurred(.error)
            default:
                self.lightImpact.impactOccurred()
            }
        }
    }
}
