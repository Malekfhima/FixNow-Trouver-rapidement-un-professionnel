import 'package:flutter_riverpod/legacy.dart';
import 'package:flutter/foundation.dart';
import 'package:fixnow/core/services/error_mapper.dart';
import 'package:fixnow/services/firebase_auth_service.dart';
import 'package:fixnow/services/firestore_service.dart';
import 'package:fixnow/models/user_model.dart';
import 'package:fixnow/models/professional_model.dart';

/// State class for AuthController.
class AuthState {
  final bool isLoading;
  final String? error;

  const AuthState({this.isLoading = false, this.error});

  AuthState copyWith({bool? isLoading, String? error}) {
    return AuthState(
      isLoading: isLoading ?? this.isLoading,
      error: error,
    );
  }
}

/// Controller for Auth screens logic.
class AuthController extends StateNotifier<AuthState> {
  final FirebaseAuthService _authService;
  final FirestoreService _firestoreService;

  AuthController(this._authService, this._firestoreService)
      : super(const AuthState());

  Future<bool> login(String email, String password) async {
    state = state.copyWith(isLoading: true);
    try {
      await _authService.signInWithEmail(email: email, password: password);
      state = state.copyWith(isLoading: false);
      return true;
    } catch (e) {
      state = state.copyWith(isLoading: false, error: ErrorMapper.message(e));
      return false;
    }
  }

  Future<bool> register({
    required String email,
    required String password,
    required String name,
    bool asPro = false,
    String? phone,
    String? postalCode,
    String? city,
  }) async {
    state = state.copyWith(isLoading: true);
    try {
      final credential =
          await _authService.signUpWithEmail(email: email, password: password);

      if (credential.user != null) {
        // Everyone is a client; the pro flag adds professional capabilities.
        final newUser = AppUser(
          uid: credential.user!.uid,
          role: UserRole.client,
          isPro: asPro,
          name: name,
          email: email,
          phone: phone,
          createdAt: DateTime.now(),
        );
        await _firestoreService.createUser(newUser);
        if ((postalCode?.isNotEmpty ?? false) || (city?.isNotEmpty ?? false)) {
          await _firestoreService.updateUser(credential.user!.uid, {
            if (postalCode?.isNotEmpty == true) 'postalCode': postalCode,
            if (city?.isNotEmpty == true) 'city': city,
          });
        }

        // Pros get a (pending) professional profile.
        if (asPro) {
          await _firestoreService.createProfessional(
            Professional(
              uid: credential.user!.uid,
              name: name,
              categories: const [],
              bio: '',
              hourlyRate: 0,
              status: ProStatus.pending,
              createdAt: DateTime.now(),
            ),
          );
        }

        // Update Firebase display name
        await _authService.updateDisplayName(name);

        // Email de vérification (best-effort) : sans cet appel, Firebase
        // n'envoie AUCUN email à l'inscription — d'où « je ne reçois pas
        // l'email » avec une adresse Gmail.
        try {
          await credential.user?.sendEmailVerification();
        } catch (verifyError) {
          debugPrint('sendEmailVerification failed: $verifyError');
        }
      }

      state = state.copyWith(isLoading: false);
      return true;
    } catch (e) {
      state = state.copyWith(isLoading: false, error: ErrorMapper.message(e));
      return false;
    }
  }

  /// Upgrades the current client account with professional capabilities.
  /// Creates the pending professional profile if needed.
  Future<bool> becomePro() async {
    final user = _authService.currentUser;
    if (user == null) {
      state = state.copyWith(error: 'Vous devez être connecté');
      return false;
    }

    state = state.copyWith(isLoading: true);
    try {
      final profile = await _firestoreService.getUser(user.uid);
      if (profile == null) {
        state = state.copyWith(isLoading: false, error: 'Profil introuvable');
        return false;
      }
      if (!profile.isPro) {
        // An admin keeps their 'admin' role — only the isPro flag is added.
        // (Previously an admin using "Devenir professionnel" was downgraded
        // to role 'pro', silently losing their privileges.)
        await _firestoreService.updateUser(user.uid, {
          'isPro': true,
          if (profile.role != UserRole.admin) 'role': UserRole.pro.name,
        });
      }

      // Create the pending professional profile if it doesn't exist yet.
      final existingPro = await _firestoreService.getProfessional(user.uid);
      if (existingPro == null) {
        await _firestoreService.createProfessional(
          Professional(
            uid: user.uid,
            name: profile.name,
            categories: const [],
            bio: '',
            hourlyRate: 0,
            status: ProStatus.pending,
            createdAt: DateTime.now(),
          ),
        );
      }

      state = state.copyWith(isLoading: false);
      return true;
    } catch (e) {
      state = state.copyWith(isLoading: false, error: ErrorMapper.message(e));
      return false;
    }
  }

  Future<bool> signInWithGoogle() async {
    state = state.copyWith(isLoading: true);
    try {
      final credential = await _authService.signInWithGoogle();

      if (credential.user != null) {
        // Check if user already exists in Firestore
        // Email de vérification si Google n'a pas encore validé l'adresse.
        try {
          if (credential.user != null && !credential.user!.emailVerified) {
            await credential.user!.sendEmailVerification();
          }
        } catch (verifyError) {
          debugPrint('sendEmailVerification failed: $verifyError');
        }
        final existingUser =
            await _firestoreService.getUser(credential.user!.uid);
        if (existingUser == null) {
          // Create new user profile
          final newUser = AppUser(
            uid: credential.user!.uid,
            role: UserRole.client,
            name: credential.user!.displayName ?? 'User',
            email: credential.user!.email ?? '',
            avatarUrl: credential.user!.photoURL,
            createdAt: DateTime.now(),
          );
          await _firestoreService.createUser(newUser);
        }
      }

      state = state.copyWith(isLoading: false);
      return true;
    } catch (e) {
      state = state.copyWith(isLoading: false, error: ErrorMapper.message(e));
      return false;
    }
  }

  /// Sends a password reset email. Returns true on success.
  Future<bool> sendPasswordReset(String email) async {
    state = state.copyWith(isLoading: true);
    try {
      await _authService.sendPasswordResetEmail(email);
      state = state.copyWith(isLoading: false);
      return true;
    } catch (e) {
      state = state.copyWith(isLoading: false, error: ErrorMapper.message(e));
      return false;
    }
  }

  /// Sets a new password for the user who just proved ownership of their
  /// phone number (OTP). Returns true on success; errors are mapped to
  /// French in [AuthState.error].
  Future<bool> updatePassword(String newPassword) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      await _authService.updatePassword(newPassword);
      state = state.copyWith(isLoading: false);
      return true;
    } catch (e) {
      state = state.copyWith(isLoading: false, error: ErrorMapper.message(e));
      return false;
    }
  }

  /// Signs the user out. Never throws — the UI always navigates back to
  /// the login screen, and a failure is surfaced in [AuthState.error].
  Future<void> signOut() async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      await _authService.signOut();
      state = state.copyWith(isLoading: false);
    } catch (e) {
      state = state.copyWith(isLoading: false, error: ErrorMapper.message(e));
    }
  }
}

/// Provider for AuthController.
final authControllerProvider =
    StateNotifierProvider<AuthController, AuthState>((ref) {
  final authService = ref.watch(firebaseAuthServiceProvider);
  final firestoreService = ref.watch(firestoreServiceProvider);
  return AuthController(authService, firestoreService);
});
