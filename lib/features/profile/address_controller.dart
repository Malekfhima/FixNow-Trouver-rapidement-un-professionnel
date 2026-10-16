import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:fixnow/features/home/home_controller.dart';
import 'package:fixnow/models/address_model.dart';
import 'package:fixnow/services/firestore_service.dart';

final userAddressesProvider = Provider<List<Address>>((ref) {
  return ref.watch(userProfileProvider).value?.addresses ??
      const <Address>[];
});

class AddressController {
  final Ref _ref;

  AddressController(this._ref);

  Future<void> addAddress(Address address) async {
    final profile = _ref.read(userProfileProvider).value;
    if (profile == null) throw StateError('Profil utilisateur indisponible');
    if (profile.addresses.length >= 10) {
      throw StateError('Vous ne pouvez pas enregistrer plus de 10 adresses.');
    }
    final shouldBeDefault = address.isDefault || profile.addresses.isEmpty;
    final updated = [
      for (final existing in profile.addresses)
        existing.copyWith(
            isDefault: shouldBeDefault ? false : existing.isDefault),
      address.copyWith(isDefault: shouldBeDefault),
    ];
    await _ref
        .read(firestoreServiceProvider)
        .updateAddresses(profile.uid, updated);
    _ref.invalidate(userProfileProvider);
  }

  Future<void> updateAddress(Address previous, Address updatedAddress) async {
    final profile = _ref.read(userProfileProvider).value;
    if (profile == null) throw StateError('Profil utilisateur indisponible');
    final index = profile.addresses.indexOf(previous);
    if (index < 0) throw StateError('Cette adresse n’existe plus.');
    final addresses = [...profile.addresses];
    addresses[index] = updatedAddress;
    if (updatedAddress.isDefault) {
      for (var i = 0; i < addresses.length; i++) {
        if (i != index) addresses[i] = addresses[i].copyWith(isDefault: false);
      }
    } else if (previous.isDefault) {
      addresses[index] = updatedAddress.copyWith(isDefault: true);
    }
    await _ref
        .read(firestoreServiceProvider)
        .updateAddresses(profile.uid, addresses);
    _ref.invalidate(userProfileProvider);
  }

  Future<void> setDefaultAddress(String addressId) async {
    final profile = _ref.read(userProfileProvider).value;
    if (profile == null) throw StateError('Profil utilisateur indisponible');
    final index = int.tryParse(addressId);
    if (index == null || index < 0 || index >= profile.addresses.length) {
      throw ArgumentError.value(addressId, 'addressId', 'Adresse inconnue');
    }
    final updated = [
      for (var i = 0; i < profile.addresses.length; i++)
        profile.addresses[i].copyWith(isDefault: i == index),
    ];
    await _ref
        .read(firestoreServiceProvider)
        .updateAddresses(profile.uid, updated);
    _ref.invalidate(userProfileProvider);
  }

  Future<void> deleteAddress(Address address) async {
    final profile = _ref.read(userProfileProvider).value;
    if (profile == null) throw StateError('Profil utilisateur indisponible');
    final updated = [...profile.addresses]..remove(address);
    if (updated.isNotEmpty && !updated.any((item) => item.isDefault)) {
      updated[0] = updated[0].copyWith(isDefault: true);
    }
    await _ref
        .read(firestoreServiceProvider)
        .updateAddresses(profile.uid, updated);
    _ref.invalidate(userProfileProvider);
  }
}

final addressControllerProvider = Provider<AddressController>((ref) {
  return AddressController(ref);
});
