import 'dart:async';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter_riverpod/legacy.dart';
import 'package:fixnow/core/services/error_mapper.dart';
import 'package:fixnow/services/email_otp_service.dart';
import 'package:fixnow/services/firebase_auth_service.dart';

class OtpState {
  final String phoneNumber;
  final String? verificationId;
  final int? resendToken;
  final int secondsRemaining;
  final bool isLoading;
  final bool isVerified;
  final bool passwordUpdated;
  final String? error;

  /// Mode de vérification : SMS (téléphone) ou e-mail (OTP transactionnel).
  final String mode; // 'phone' | 'email'
  final String email;

  /// Id du document `otpCodes/{otpId}` côté serveur (mode e-mail).
  final String? otpId;

  const OtpState({
    this.phoneNumber = '',
    this.verificationId,
    this.resendToken,
    this.secondsRemaining = 0,
    this.isLoading = false,
    this.isVerified = false,
    this.passwordUpdated = false,
    this.error,
    this.mode = 'phone',
    this.email = '',
    this.otpId,
  });

  bool get canResend => secondsRemaining == 0 && !isLoading;

  OtpState copyWith({
    String? phoneNumber,
    String? verificationId,
    int? resendToken,
    int? secondsRemaining,
    bool? isLoading,
    bool? isVerified,
    bool? passwordUpdated,
    String? error,
    bool clearError = false,
    String? mode,
    String? email,
    String? otpId,
  }) {
    return OtpState(
      phoneNumber: phoneNumber ?? this.phoneNumber,
      verificationId: verificationId ?? this.verificationId,
      resendToken: resendToken ?? this.resendToken,
      secondsRemaining: secondsRemaining ?? this.secondsRemaining,
      isLoading: isLoading ?? this.isLoading,
      isVerified: isVerified ?? this.isVerified,
      passwordUpdated: passwordUpdated ?? this.passwordUpdated,
      error: clearError ? null : error ?? this.error,
      mode: mode ?? this.mode,
      email: email ?? this.email,
      otpId: otpId ?? this.otpId,
    );
  }
}

class OtpController extends StateNotifier<OtpState> {
  OtpController(this._authService, this._emailOtpService)
      : super(const OtpState());

  final FirebaseAuthService _authService;
  final EmailOtpService _emailOtpService;
  Timer? _countdown;
  bool _disposed = false;

  Future<void> requestCode(String phoneNumber) async {
    if (state.isLoading || state.isVerified) return;
    if (phoneNumber.isEmpty) {
      state = state.copyWith(
        isLoading: false,
        error: 'Aucun numéro de téléphone fourni.',
      );
      return;
    }
    if (phoneNumber != state.phoneNumber) {
      _countdown?.cancel();
      state = OtpState(phoneNumber: phoneNumber, isLoading: true);
    } else {
      state = state.copyWith(isLoading: true, clearError: true);
    }

    try {
      await _authService.verifyPhoneNumber(
        phoneNumber: phoneNumber,
        resendToken: state.resendToken,
        onCompleted: (credential) {
          if (_disposed) return;
          unawaited(_verifyCredential(credential));
        },
        onFailed: (error) {
          if (_disposed) return;
          state = state.copyWith(
            isLoading: false,
            error: ErrorMapper.message(error),
          );
        },
        onCodeSent: (verificationId, resendToken) {
          if (_disposed) return;
          state = state.copyWith(
            isLoading: false,
            verificationId: verificationId,
            resendToken: resendToken,
            secondsRemaining: 60,
            clearError: true,
          );
          _startCountdown();
        },
        onAutoRetrieval: (verificationId) {
          if (_disposed) return;
          state = state.copyWith(verificationId: verificationId);
        },
      );
    } catch (error) {
      if (_disposed) return;
      state = state.copyWith(
        isLoading: false,
        error: ErrorMapper.message(error),
      );
    }
  }

  Future<bool> verifyCode(String code) async {
    final verificationId = state.verificationId;
    if (verificationId == null || code.length != 6) {
      state =
          state.copyWith(error: 'Entrez le code à 6 chiffres reçu par SMS.');
      return false;
    }

    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final credential = _authService.phoneCredential(
        verificationId: verificationId,
        smsCode: code,
      );
      return await _verifyCredential(credential);
    } catch (error) {
      state = state.copyWith(
        isLoading: false,
        error: ErrorMapper.message(error),
      );
      return false;
    }
  }

  Future<bool> _verifyCredential(PhoneAuthCredential credential) async {
    if (_disposed) return false;
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final result = await _authService.signInWithPhone(credential);
      final user = result.user;
      if (_disposed) {
        await _authService.signOut();
        return false;
      }
      if (user == null) {
        state = state.copyWith(
          isLoading: false,
          error: 'Impossible de vérifier ce compte. Réessayez.',
        );
        return false;
      }

      final created = user.metadata.creationTime;
      final freshAccount = created == null ||
          DateTime.now().difference(created) < const Duration(minutes: 2);
      final hasPassword = user.providerData
          .any((provider) => provider.providerId == 'password');

      if (freshAccount || !hasPassword) {
        await _authService.signOut();
        if (_disposed) return false;
        state = state.copyWith(
          isLoading: false,
          error: freshAccount
              ? 'Aucun compte existant n’est associé à ce numéro. '
                  'Utilisez votre adresse e-mail ou inscrivez-vous.'
              : 'Ce compte utilise une connexion par téléphone et ne possède '
                  'pas de mot de passe à réinitialiser.',
        );
        return false;
      }

      state = state.copyWith(isLoading: false, isVerified: true);
      return true;
    } catch (error) {
      if (_disposed) return false;
      state = state.copyWith(
        isLoading: false,
        error: ErrorMapper.message(error),
      );
      return false;
    }
  }

  /// ── Mode E-MAIL (OTP transactionnel, backend functions/) ──────────
  ///
  /// Throttling double : 1 envoi / 60 s côté serveur (HttpsError
  /// failed-precondition) ET compte à rebours local de 60 s côté app.
  Future<void> requestEmailOtpCode(
    String email, {
    String purpose = 'verify',
    String? userName,
  }) async {
    if (state.isLoading || state.isVerified) return;
    final normalized = email.trim().toLowerCase();
    if (normalized.isEmpty) {
      state = state.copyWith(
        isLoading: false,
        error: 'Aucune adresse e-mail fournie.',
      );
      return;
    }
    // Nouvelle adresse : réinitialise l'état (comme pour le téléphone).
    if (normalized != state.email) {
      _countdown?.cancel();
      state = OtpState(
        mode: 'email',
        email: normalized,
        isLoading: true,
      );
    } else {
      state = state.copyWith(
        mode: 'email',
        isLoading: true,
        clearError: true,
      );
    }

    try {
      final result = await _emailOtpService.requestOtp(
        email: normalized,
        purpose: purpose,
        userName: userName,
      );
      if (_disposed) return;
      state = state.copyWith(
        isLoading: false,
        otpId: result.otpId,
        secondsRemaining: 60,
        clearError: true,
      );
      _startCountdown();
    } catch (error) {
      if (_disposed) return;
      state = state.copyWith(
        isLoading: false,
        error: ErrorMapper.message(error),
      );
    }
  }

  /// Vérifie le code e-mail (hash comparé côté serveur).
  ///
  /// [otpId] est fourni par le deep link quand la demande a été créée par
  /// une session précédente (ouverture directe depuis l'e-mail).
  Future<bool> verifyEmailCode(String code, {String? otpId}) async {
    if (code.length != 6) {
      state =
          state.copyWith(error: 'Entrez le code à 6 chiffres reçu par e-mail.');
      return false;
    }
    final effectiveOtpId = otpId ?? state.otpId;
    state = state.copyWith(
      isLoading: true,
      clearError: true,
      otpId: effectiveOtpId,
    );
    try {
      final ok = await _emailOtpService.verifyOtp(
        code: code,
        otpId: effectiveOtpId,
      );
      if (_disposed) return false;
      state = state.copyWith(isLoading: false, isVerified: ok);
      return ok;
    } catch (error) {
      if (_disposed) return false;
      state = state.copyWith(
        isLoading: false,
        error: ErrorMapper.message(error),
      );
      return false;
    }
  }

  Future<bool> updatePassword(String password) async {
    if (!state.isVerified) return false;
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      await _authService.updatePassword(password);
      await _authService.signOut();
      if (_disposed) return false;
      state = state.copyWith(isLoading: false, passwordUpdated: true);
      return true;
    } catch (error) {
      if (_disposed) return false;
      state = state.copyWith(
        isLoading: false,
        error: ErrorMapper.message(error),
      );
      return false;
    }
  }

  void _startCountdown() {
    _countdown?.cancel();
    _countdown = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_disposed) {
        timer.cancel();
        return;
      }
      final remaining = state.secondsRemaining;
      if (remaining <= 1) {
        timer.cancel();
        state = state.copyWith(secondsRemaining: 0);
      } else {
        state = state.copyWith(secondsRemaining: remaining - 1);
      }
    });
  }

  @override
  void dispose() {
    _disposed = true;
    _countdown?.cancel();
    super.dispose();
  }
}

final otpControllerProvider =
    StateNotifierProvider.autoDispose<OtpController, OtpState>((ref) {
  return OtpController(
    ref.watch(firebaseAuthServiceProvider),
    ref.watch(emailOtpServiceProvider),
  );
});
