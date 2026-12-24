import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'secure_storage_service.dart';

/// Asks the phone to confirm its owner with a fingerprint, face or screen lock.
/// Uses the platform's own prompt, so no biometric data reaches the app.
class BiometricGate {
  static const MethodChannel channel = MethodChannel('healthvibe/biometric');

  const BiometricGate();

  Future<bool> isAvailable() async {
    try {
      return await channel.invokeMethod<bool>('isAvailable') ?? false;
    } on PlatformException {
      return false;
    } on MissingPluginException {
      return false;
    }
  }

  Future<bool> unlock(String reason) async {
    try {
      return await channel.invokeMethod<bool>('unlock', reason) ?? false;
    } on PlatformException {
      return false;
    }
  }
}

/// Covers the app when a signed-in person opens it, or returns after
/// [graceSeconds], until the phone's owner is confirmed. A phone with no screen
/// lock has nothing to check against, so the app is not covered there.
class AppLock extends StatefulWidget {
  final Widget child;
  final BiometricGate gate;
  final int graceSeconds;
  final Future<bool> Function()? hasSession;

  const AppLock({
    super.key,
    required this.child,
    this.gate = const BiometricGate(),
    this.graceSeconds = 60,
    this.hasSession,
  });

  @override
  State<AppLock> createState() => _AppLockState();
}

class _AppLockState extends State<AppLock> with WidgetsBindingObserver {
  bool _locked = false;
  bool _asking = false;
  DateTime? _leftAt;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _lockIfNeeded();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (_asking) return; // the system prompt itself pauses the app
    if (state == AppLifecycleState.paused) {
      _leftAt = DateTime.now();
    } else if (state == AppLifecycleState.resumed && _leftAt != null) {
      final away = DateTime.now().difference(_leftAt!).inSeconds;
      _leftAt = null;
      if (away >= widget.graceSeconds) _lockIfNeeded();
    }
  }

  Future<void> _lockIfNeeded() async {
    final signedIn = await (widget.hasSession ?? SecureStorageService.instance.hasValidSession)();
    if (!signedIn || !await widget.gate.isAvailable() || !mounted) return;
    setState(() => _locked = true);
    await _unlock();
  }

  bool get _arabic => WidgetsBinding.instance.platformDispatcher.locale.languageCode != 'en';

  Future<void> _unlock() async {
    if (_asking) return;
    _asking = true;
    final ok = await widget.gate.unlock(_arabic ? 'افتح ملفك الطبي' : 'Unlock your medical file');
    _asking = false;
    if (ok && mounted) setState(() => _locked = false);
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        ExcludeSemantics(excluding: _locked, child: widget.child),
        if (_locked)
          Positioned.fill(
            child: Material(
              child: Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.lock_outline, size: 56),
                    const SizedBox(height: 16),
                    FilledButton(
                      onPressed: _unlock,
                      child: Text(_arabic ? 'افتح التطبيق' : 'Unlock'),
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }
}
