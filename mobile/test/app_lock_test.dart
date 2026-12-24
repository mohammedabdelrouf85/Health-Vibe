import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:health_vibe_mobile/core/security/app_lock.dart';

class FakeGate extends BiometricGate {
  final bool available;
  bool answer;
  FakeGate({this.available = true, this.answer = false});

  @override
  Future<bool> isAvailable() async => available;
  @override
  Future<bool> unlock(String reason) async => answer;
}

void main() {
  Future<void> pump(WidgetTester tester, FakeGate gate, {bool session = true}) async {
    await tester.pumpWidget(MaterialApp(
      home: AppLock(gate: gate, hasSession: () async => session, child: const Text('file')),
    ));
    await tester.pumpAndSettle();
  }

  testWidgets('stays covered until the owner is confirmed', (tester) async {
    final gate = FakeGate();
    await pump(tester, gate);
    expect(find.byIcon(Icons.lock_outline), findsOneWidget);
    gate.answer = true;
    await tester.tap(find.byType(FilledButton));
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.lock_outline), findsNothing);
  });

  testWidgets('a signed-out person is not asked', (tester) async {
    await pump(tester, FakeGate(), session: false);
    expect(find.byIcon(Icons.lock_outline), findsNothing);
  });

  testWidgets('a phone with no screen lock is not covered', (tester) async {
    await pump(tester, FakeGate(available: false));
    expect(find.byIcon(Icons.lock_outline), findsNothing);
  });
}
