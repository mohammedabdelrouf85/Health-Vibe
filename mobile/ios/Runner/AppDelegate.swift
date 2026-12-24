import Flutter
import LocalAuthentication
import UIKit

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    registerBiometricChannel(engineBridge.applicationRegistrar.messenger())
  }

  /// Face ID, Touch ID or the device passcode. The app only learns yes or no.
  private func registerBiometricChannel(_ messenger: FlutterBinaryMessenger) {
    FlutterMethodChannel(name: "healthvibe/biometric", binaryMessenger: messenger).setMethodCallHandler { call, result in
      let context = LAContext()
      let available = context.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil)
      switch call.method {
      case "isAvailable":
        result(available)
      case "unlock":
        guard available else { result(false); return }
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: (call.arguments as? String) ?? "Health Vibe AI") { ok, _ in
          DispatchQueue.main.async { result(ok) }
        }
      default:
        result(FlutterMethodNotImplemented)
      }
    }
  }
}
