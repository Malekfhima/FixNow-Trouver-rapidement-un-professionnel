/// Normalisation et validation des numéros tunisiens au format E.164.
class TunisiaPhoneNumber {
  TunisiaPhoneNumber._();

  static final _international = RegExp(r'^\+216\d{8}$');
  static final _national = RegExp(r'^\d{8}$');

  /// Accepte un numéro local de 8 chiffres ou le même numéro en `+216`.
  /// Refuse explicitement les numéros des autres pays.
  static String? normalize(String? value) {
    if (value == null) return null;
    var compact = value.replaceAll(RegExp(r'[\s().-]'), '');

    if (compact.startsWith('00216')) {
      compact = '+216${compact.substring(5)}';
    } else if (RegExp(r'^216\d{8}$').hasMatch(compact)) {
      compact = '+$compact';
    }

    if (_international.hasMatch(compact)) return compact;
    if (_national.hasMatch(compact)) return '+216$compact';
    return null;
  }

  static String? validate(String? value) {
    if (value == null || value.trim().isEmpty) {
      return 'Le numéro de téléphone est requis';
    }
    if (normalize(value) == null) {
      return 'Entrez un numéro tunisien valide (+216, 8 chiffres).';
    }
    return null;
  }
}
