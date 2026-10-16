import 'package:flutter_riverpod/legacy.dart';
import 'package:fixnow/core/services/error_mapper.dart';
import 'package:fixnow/services/firebase_auth_service.dart';

class ResetPasswordState {
  final bool isLoading;
  final bool isComplete;
  final String? error;

  const ResetPasswordState({
    this.isLoading = false,
    this.isComplete = false,
    this.error,
  });

  ResetPasswordState copyWith({
    bool? isLoading,
    bool? isComplete,
    String? error,
    bool clearError = false,
  }) {
    return ResetPasswordState(
      isLoading: isLoading ?? this.isLoading,
      isComplete: isComplete ?? this.isComplete,
      error: clearError ? null : error ?? this.error,
    );
  }
}

class ResetPasswordController extends StateNotifier<ResetPasswordState> {
  ResetPasswordController(this._authService)
      : super(const ResetPasswordState());

  final FirebaseAuthService _authService;

  Future<bool> reset({
    required String actionCode,
    required String password,
  }) async {
    if (actionCode.isEmpty) {
      state = state.copyWith(
        error: 'Lien de réinitialisation incomplet ou expiré.',
      );
      return false;
    }

    state = state.copyWith(isLoading: true, clearError: true);
    try {
      await _authService.confirmPasswordReset(
        code: actionCode,
        newPassword: password,
      );
      state = state.copyWith(isLoading: false, isComplete: true);
      return true;
    } catch (error) {
      state = state.copyWith(
        isLoading: false,
        error: ErrorMapper.message(error),
      );
      return false;
    }
  }
}

final resetPasswordControllerProvider =
    StateNotifierProvider<ResetPasswordController, ResetPasswordState>((ref) {
  return ResetPasswordController(ref.watch(firebaseAuthServiceProvider));
});
