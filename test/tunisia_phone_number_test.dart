import 'package:fixnow/core/utils/tunisia_phone_number.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('TunisiaPhoneNumber', () {
    test('normalise un numéro tunisien local de 8 chiffres', () {
      expect(TunisiaPhoneNumber.normalize('12 345 678'), '+21612345678');
    });

    test('conserve le format international tunisien', () {
      expect(TunisiaPhoneNumber.normalize('+216 12 345 678'), '+21612345678');
      expect(TunisiaPhoneNumber.normalize('0021612345678'), '+21612345678');
    });

    test('refuse les indicatifs des autres pays et les longueurs invalides',
        () {
      expect(TunisiaPhoneNumber.normalize('+33612345678'), isNull);
      expect(TunisiaPhoneNumber.normalize('1234567'), isNull);
      expect(TunisiaPhoneNumber.normalize('012345678'), isNull);
    });
  });
}
