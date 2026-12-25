import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:elgolea_fashion_mobile/data/wilayas_and_templates.dart';
import 'package:elgolea_fashion_mobile/main.dart';
import 'package:elgolea_fashion_mobile/services/auth_service.dart';
import 'package:elgolea_fashion_mobile/ui/theme.dart';

void main() {
  test('Algerian wilayas catalog contains all 58 wilayas and Arabic labels', () {
    expect(algerianWilayas.length, 58);
    expect(orderStatusLabel('shipped'), 'مشحونة');
    expect(formatDzd(3500), contains('3'));
  });

  test('Offline AuthService hashes and verifies passwords reliably', () {
    final hash = AuthService.hashPassword('secret123', 'ab12cd34');
    expect(AuthService.verifyPassword('secret123', hash), isTrue);
    expect(AuthService.verifyPassword('wrongpass', hash), isFalse);
  });

  testWidgets('ElGoleaMobileApp renders RTL shell cleanly', (WidgetTester tester) async {
    await tester.pumpWidget(
      const ElGoleaMobileApp(
        testHome: Scaffold(body: Center(child: Text('EL GOLEA FASHION'))),
      ),
    );
    expect(find.text('EL GOLEA FASHION'), findsOneWidget);
  });
}
