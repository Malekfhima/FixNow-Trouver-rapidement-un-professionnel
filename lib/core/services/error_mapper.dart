import 'dart:async';
import 'dart:developer' as developer;

import 'package:flutter/foundation.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:fixnow/services/firebase_auth_service.dart'
    show GoogleSignInAbortedException;
import 'package:fixnow/services/storage_service.dart' show StorageException;

/// Single place that converts technical exceptions into clear,
/// jargon-free French messages for the user.
///
/// Raw errors are never shown in the UI: the technical detail is
/// logged in debug mode only ([developer.log]).
class ErrorMapper {
  ErrorMapper._();

  /// Returns a user-facing French message for [error].
  static String message(Object error) {
    if (error is GoogleSignInAbortedException) {
      return 'Connexion Google annulée.';
    }
    if (error is FirebaseFunctionsException) return emailOtpMessage(error);
    if (error is StorageException) return error.message;
    if (error is FirebaseAuthException) return _auth(error);
    if (error is FirebaseException) return _firestore(error);
    if (error is TimeoutException) {
      return 'Le serveur met trop de temps à répondre. Vérifiez votre connexion puis réessayez.';
    }
    if (error is FormatException) {
      return 'Saisie invalide. Vérifiez les champs du formulaire.';
    }
    // SocketException / ClientException / http errors…
    final s = error.toString().toLowerCase();
    // Flutter web : erreur js_interop « boxed » qui masque la vraie cause.
    if (s.contains('converted future')) {
      return 'Une erreur technique est survenue. Réessayez ou rechargez la page.';
    }
    if (s.contains('google sign-in aborted')) {
      return 'Connexion Google annulée.';
    }
    if (s.contains('socket') ||
        s.contains('network') ||
        s.contains('client_exception') ||
        s.contains('failed host lookup') ||
        s.contains('connection')) {
      return 'Pas de connexion internet. Vérifiez votre réseau et réessayez.';
    }
    return 'Une erreur est survenue. Veuillez réessayer.';
  }

  /// Traduit les [FirebaseFunctionsException] du backend OTP e-mail
  /// (codes throw côté functions → messages français).
  static String emailOtpMessage(FirebaseFunctionsException e) {
    switch (e.code) {
      case 'invalid-argument':
        final detail = e.message ?? '';
        if (detail.contains('6 chiffres')) {
          return 'Entrez le code à 6 chiffres reçu par e-mail.';
        }
        return detail.isNotEmpty && detail.length < 120
            ? detail
            : 'Saisie invalide. Vérifiez les champs du formulaire.';
      case 'failed-precondition':
        return (e.message ?? '').isNotEmpty && (e.message ?? '').length < 120
            ? e.message!
            : 'Action impossible pour le moment. Réessayez.';
      case 'deadline-exceeded':
        return 'Ce code a expiré. Demandez un nouveau code.';
      case 'resource-exhausted':
        return 'Trop de tentatives. Demandez un nouveau code.';
      case 'not-found':
        return 'Aucune demande de code active. Demandez un nouveau code.';
      case 'unavailable':
        return 'Le service de vérification par e-mail est momentanément '
            'indisponible. Réessayez dans quelques instants.';
      case 'unauthenticated':
        return 'Votre session a expiré. Veuillez vous reconnecter.';
      case 'internal':
        return 'Une erreur interne est survenue. Réessayez.';
    }
    _log(e);
    return 'Une erreur est survenue. Veuillez réessayer.';
  }

  static String _auth(FirebaseAuthException e) {
    switch (e.code.split('/').last) {
      case 'invalid-api-key':
      case 'api-key-not-valid':
        return 'Configuration Firebase invalide : vérifiez la clé API Web '
            'dans le fichier .env, puis relancez l’application.';
      case 'invalid-email':
        return 'Adresse e-mail invalide.';
      case 'user-not-found':
        return 'Aucun compte associé à cette adresse e-mail.';
      case 'wrong-password':
      case 'invalid-credential':
        return 'E-mail ou mot de passe incorrect.';
      case 'user-disabled':
        return 'Ce compte a été désactivé. Contactez le support.';
      case 'email-already-in-use':
        return 'Un compte existe déjà avec cette adresse e-mail.';
      case 'weak-password':
        return 'Mot de passe trop faible (6 caractères minimum).';
      case 'too-many-requests':
        return 'Trop de tentatives. Réessayez dans quelques minutes.';
      case 'network-request-failed':
        return 'Pas de connexion internet. Vérifiez votre réseau.';
      case 'requires-recent-login':
        return 'Veuillez vous reconnecter pour effectuer cette action.';
      case 'invalid-verification-code':
        return 'Code de vérification incorrect.';
      case 'no-current-user':
        return 'Session expirée : vérifiez le code SMS puis réessayez.';
      case 'invalid-phone-number':
        return 'Numéro tunisien invalide (format international, ex. +216…).';
      case 'operation-not-allowed':
        return 'Cette méthode de connexion est désactivée (activez le '
            'fournisseur dans la console Firebase → Authentication).';
      case 'phone-number-already-in-use':
      case 'credential-already-in-use':
        return 'Ce numéro est déjà associé à un autre compte.';
      case 'provider-already-linked':
        return 'Ce numéro est déjà lié à votre compte.';
      case 'popup-blocked':
        return 'Le navigateur a bloqué la fenêtre de connexion Google. '
            'Autorisez les pop-ups pour ce site, puis réessayez.';
      case 'cancelled-popup-request':
      case 'popup-closed-by-user':
        return 'Connexion Google annulée.';
      case 'unauthorized-domain':
        return 'Domaine non autorisé : ajoutez l’adresse du site dans '
            'Firebase Console → Authentication → Settings → Authorized domains.';
      case 'account-exists-with-different-credential':
        return 'Un compte existe déjà avec cet e-mail via une autre méthode '
            '(e-mail ou SMS). Connectez-vous d’abord avec cette méthode.';
      case 'google-account':
        return 'Ce compte utilise la connexion Google : connectez-vous avec Google (aucun mot de passe à réinitialiser).';
      case 'google-missing-token':
        return 'Connexion Google impossible : empreinte SHA-1/SHA-256 de l\'application manquante dans la console Firebase.';
    }
    _log(e);
    return 'Connexion impossible. Veuillez réessayer.';
  }

  static String _firestore(FirebaseException e) {
    switch (e.code.split('/').last) {
      case 'no-app':
        return 'Firebase n’est pas initialisé. Vérifiez la configuration '
            'Firebase et relancez l’application avec le fichier .env.';
      case 'invalid-api-key':
      case 'api-key-not-valid':
        return 'Configuration Firebase invalide : vérifiez la clé API Web '
            'dans le fichier .env, puis relancez l’application.';
      case 'permission-denied':
        return 'Action non autorisée.';
      case 'not-found':
        return 'Élément introuvable. Il a peut-être été supprimé.';
      case 'already-exists':
        return 'Cet élément existe déjà.';
      case 'failed-precondition':
        return 'Action impossible pour le moment. Réessayez.';
      case 'aborted':
      case 'unavailable':
        return 'Service momentanément indisponible. Réessayez.';
      case 'image-too-large':
        return 'Image trop lourde : 5 Mo maximum. Réduisez sa taille et réessayez.';
      case 'unauthorized':
        return 'Action non autorisée sur ce fichier.';
      case 'quota-exceeded':
        return 'Espace de stockage saturé. Réessayez plus tard.';
      case 'unauthenticated':
        return 'Votre session a expiré. Veuillez vous reconnecter.';
      case 'resource-exhausted':
        return 'Quota atteint. Réessayez plus tard.';
    }
    _log(e);
    return 'Une erreur est survenue. Veuillez réessayer.';
  }

  static void _log(Object e) {
    if (kDebugMode) {
      developer.log(e.toString(), name: 'fixnow.error');
    }
  }
}
