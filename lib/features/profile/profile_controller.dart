import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:fixnow/services/firebase_auth_service.dart';
import 'package:fixnow/services/firestore_service.dart';

class ProfileController {
  final Ref _ref;

  ProfileController(this._ref);

  Future<void> setPreference(String key, bool value) async {
    final user = _ref.read(currentUserProvider);
    if (user == null) throw StateError('Vous devez être connecté.');
    await _ref.read(firestoreServiceProvider).updateUser(
      user.uid,
      {'preferences.$key': value},
    );
  }
}

final profileControllerProvider = Provider<ProfileController>((ref) {
  return ProfileController(ref);
});
