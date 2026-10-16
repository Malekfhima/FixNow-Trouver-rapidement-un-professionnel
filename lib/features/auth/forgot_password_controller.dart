import 'package:flutter_riverpod/legacy.dart';
import 'package:fixnow/core/services/error_mapper.dart';
import 'package:fixnow/services/firebase_auth_service.dart';

class ForgotPasswordState {
  final bool isLoading;
  final bool emailSent;
  final String? error;

  const ForgotPasswordState({
    this.isLoading = false,
    this.emailSent = false,
    this.error,
  });

  ForgotPasswordState copyWith({
    bool? isLoading,
    bool? emailSent,
    String? error,
    bool clearError = false,
  }) {
    return ForgotPasswordState(
      isLoading: isLoading ?? this.isLoading,
      emailSent: emailSent ?? this.emailSent,
      error: clearError ? null : error ?? this.error,
    );
  }
}

class ForgotPasswordController extends StateNotifier<ForgotPasswordState> {
  ForgotPasswordController(this._authService)
      : super(const ForgotPasswordState());

  final FirebaseAuthService _authService;

  Future<bool> sendResetEmail(String email) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      await _authService.sendPasswordResetEmail(email.trim());
      state = state.copyWith(isLoading: false, emailSent: true);
      return true;
    } catch (error) {
      state = state.copyWith(
        isLoading: false,
        error: ErrorMapper.message(error),
      );
      return false;
    }
  }

  void clearConfirmation() {
    state = const ForgotPasswordState();
  }
}

final forgotPasswordControllerProvider =
    StateNotifierProvider<ForgotPasswordController, ForgotPasswordState>((ref) {
  return ForgotPasswordController(ref.watch(firebaseAuthServiceProvider));
});
