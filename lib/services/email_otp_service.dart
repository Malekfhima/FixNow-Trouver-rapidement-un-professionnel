import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Service de vérification OTP par e-mail (backend `functions/`).
///
/// Aucune clé d'API côté client : l'app appelle uniquement des
/// callable functions (`requestEmailOtp`, `verifyEmailOtp`).
/// Sans backend déployé (plan Firebase Spark), les erreurs renvoient
/// des messages explicites via [ErrorMapper.emailOtpMessage].
class EmailOtpRequestResult {
  /// Id du document `otpCodes/{otpId}` créé côté serveur.
  final String otpId;

  /// Deep link `fixnow://…/verify-otp?code=…` (ouverture auto de l'app).
  final String verifyLink;

  /// Secours https si FixNow n'est pas installé sur l'appareil.
  final String webLink;

  const EmailOtpRequestResult({
    required this.otpId,
    required this.verifyLink,
    required this.webLink,
  });
}

class EmailOtpService {
  EmailOtpService({FirebaseFunctions? functions}) : _providedFunctions = functions;

  final FirebaseFunctions? _providedFunctions;

  /// Lazy : la construction du provider ne doit PAS toucher à Firebase
  /// (tests sans `Firebase.initializeApp()` / mode dégradé sans backend).
  FirebaseFunctions get _functions =>
      _providedFunctions ?? FirebaseFunctions.instance;

  /// Demande l'envoi d'un code OTP par e-mail.
  ///
  /// Throttling serveur : 1 envoi / 60 s par adresse (HttpsError
  /// `failed-precondition` → message « Attendez X s »).
  Future<EmailOtpRequestResult> requestOtp({
    required String email,
    String? userName,
    String purpose = 'verify',
  }) async {
    final callable = _functions.httpsCallable('requestEmailOtp');
    final result = await callable.call(<String, dynamic>{
      'email': email,
      'userName': ?userName,
      'purpose': purpose,
    });
    final data = Map<String, dynamic>.from(result.data as Map);
    return EmailOtpRequestResult(
      otpId: data['otpId'] as String? ?? '',
      verifyLink: data['verifyLink'] as String? ?? '',
      webLink: data['webLink'] as String? ?? '',
    );
  }

  /// Vérifie le code saisi (la comparaison du hash est serveur).
  ///
  /// Renvoie `true` si vérifié ; lève sinon (messages via
  /// [ErrorMapper.emailOtpMessage]) :
  ///  - code incorrect (5 tentatives max puis blocage) ;
  ///  - code expiré (10 minutes) ;
  ///  - aucune demande active.
  Future<bool> verifyOtp({required String code, String? otpId}) async {
    final callable = _functions.httpsCallable('verifyEmailOtp');
    final result = await callable.call(<String, dynamic>{
      'code': code,
      'otpId': ?(otpId != null && otpId.isNotEmpty ? otpId : null),
    });
    return result.data['verified'] == true;
  }
}

final emailOtpServiceProvider = Provider<EmailOtpService>((ref) {
  return EmailOtpService();
});
