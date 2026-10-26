import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fixnow/features/admin/admin_controller.dart';

void main() {
  test(
    'Firestore admin permission errors explain the required custom claim',
    () {
      final error = FirebaseException(
        plugin: 'cloud_firestore',
        code: 'permission-denied',
      );

      expect(adminErrorMessage(error), contains('admin: true'));
      expect(adminErrorMessage(error), contains('reconnectez-vous'));
    },
  );

  test('non-permission errors retain the standard French mapping', () {
    final error = FirebaseException(
      plugin: 'cloud_firestore',
      code: 'unavailable',
    );

    expect(adminErrorMessage(error), contains('indisponible'));
  });
}
