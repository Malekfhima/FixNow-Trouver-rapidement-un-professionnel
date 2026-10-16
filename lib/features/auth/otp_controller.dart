import 'dart:async';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter_riverpod/legacy.dart';
import 'package:fixnow/core/services/error_mapper.dart';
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

  const OtpState({
    this.phoneNumber = '',
    this.verificationId,
    this.resendToken,
    this.secondsRemaining = 0,
    this.isLoading = false,
    this.isVerified = false,
    this.passwordUpdated = false,
    this.error,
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
    );
  }
}

class OtpController extends StateNotifier<OtpState> {
  OtpController(this._authService) : super(const OtpState());

  final FirebaseAuthService _authService;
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
  return OtpController(ref.watch(firebaseAuthServiceProvider));
});
