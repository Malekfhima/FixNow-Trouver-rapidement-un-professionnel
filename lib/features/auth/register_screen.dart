import 'package:firebase_auth/firebase_auth.dart' show PhoneAuthCredential;
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';
import 'package:fixnow/core/config/app_runtime.dart' show phoneAuthEnabled;
import 'package:fixnow/core/theme/app_theme.dart';
import 'package:fixnow/core/widgets/app_alerts.dart';
import 'package:fixnow/core/widgets/primary_button.dart';
import 'package:fixnow/core/utils/tunisia_phone_number.dart';
import 'package:fixnow/core/utils/validators.dart';
import 'package:fixnow/features/auth/auth_controller.dart';
import 'package:fixnow/services/firebase_auth_service.dart';
import 'package:fixnow/services/firestore_service.dart';
import 'package:geocoding/geocoding.dart';
import 'package:geolocator/geolocator.dart';

/// Registration screen.
class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _firstNameController = TextEditingController();
  final _lastNameController = TextEditingController();
  final _emailController = TextEditingController();
  final _postalCodeController = TextEditingController();
  final _cityController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  final _phoneController = TextEditingController();
  final _smsController = TextEditingController();
  bool _isPro = false;
  bool _obscurePassword = true;
  bool _obscureConfirm = true;
  bool _acceptedTerms = false;

  /// Vrai après un essai de soumission sans avoir accepté les CGU :
  /// affiche l'erreur EN LIGNE sous la case (plus lisible qu'une snackbar seule).
  bool _showCguError = false;

  // ── Étape 2 (optionnelle) : liaison du numéro au compte ───────
  bool _linkStep = false;
  bool _verifyInProgress = false;
  String? _verificationId;
  int? _resendToken;
  String _pendingPhone = '';

  @override
  void dispose() {
    _firstNameController.dispose();
    _lastNameController.dispose();
    _emailController.dispose();
    _postalCodeController.dispose();
    _cityController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    _phoneController.dispose();
    _smsController.dispose();
    super.dispose();
  }

  Future<void> _register() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    if (!_acceptedTerms) {
      setState(() => _showCguError = true);
      AppAlerts.error(context,
          'Veuillez accepter les CGU et la politique de confidentialité.');
      return;
    }
    setState(() => _showCguError = false);
    final enteredPhone = _phoneController.text.trim();
    final phone =
        phoneAuthEnabled ? TunisiaPhoneNumber.normalize(enteredPhone)! : '';
    final success = await ref.read(authControllerProvider.notifier).register(
          name:
              '${_firstNameController.text.trim()} ${_lastNameController.text.trim()}',
          email: _emailController.text.trim(),
          password: _passwordController.text,
          asPro: _isPro,
          phone: TunisiaPhoneNumber.normalize(enteredPhone)!,
          postalCode: _postalCodeController.text.trim(),
          city: _cityController.text.trim(),
        );

    if (success && mounted) {
      if (phone.isNotEmpty) {
        setState(() {
          _pendingPhone = phone;
          _linkStep = true;
        });
        AppAlerts.success(
          context,
          'Compte créé ! Vérifiez votre numéro pour pouvoir '
          'réinitialiser votre mot de passe par SMS.',
        );
        return;
      }
      AppAlerts.success(
        context,
        'Compte créé ! Un email de vérification vient de vous être envoyé '
        '(pensez à vérifier vos spams).',
      );
      context.go('/');
    } else if (mounted) {
      final error = ref.read(authControllerProvider).error;
      AppAlerts.error(context, error ?? "Échec de l'inscription");
    }
  }

  Future<void> _useGps() async {
    try {
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        throw StateError(
            'Autorisez la localisation pour compléter votre commune.');
      }
      final position = await Geolocator.getCurrentPosition();
      final places = await Geocoding().placemarkFromCoordinates(
        position.latitude,
        position.longitude,
      );
      if (places.isNotEmpty && mounted) {
        setState(() {
          _postalCodeController.text = places.first.postalCode ?? '';
          _cityController.text =
              places.first.locality ?? places.first.subAdministrativeArea ?? '';
        });
      }
    } catch (error) {
      if (mounted) AppAlerts.fromError(context, error);
    }
  }

  int get _passwordStrength {
    final password = _passwordController.text;
    return [
      password.length >= 8,
      RegExp(r'\d').hasMatch(password),
      RegExp(r'[A-Z]').hasMatch(password),
    ].where((valid) => valid).length;
  }

  /// Création de compte avec Google (aucun mot de passe : le profil
  /// Firestore est créé par le contrôleur, comme à la connexion).
  Future<void> _registerWithGoogle() async {
    if (!_acceptedTerms) {
      setState(() => _showCguError = true);
      AppAlerts.error(context,
          'Veuillez accepter les CGU et la politique de confidentialité.');
      return;
    }
    final success =
        await ref.read(authControllerProvider.notifier).signInWithGoogle();
    if (!mounted) return;
    if (success) {
      context.go('/');
    } else {
      final error = ref.read(authControllerProvider).error;
      AppAlerts.error(context, error ?? 'Échec de la connexion Google');
    }
  }

  // ── Étape 2 : liaison du numéro (code SMS) ─────────────────────

  Future<void> _requestCode() async {
    setState(() => _verifyInProgress = true);
    try {
      await ref.read(firebaseAuthServiceProvider).verifyPhoneNumber(
            phoneNumber: _pendingPhone,
            onCompleted: _linkCredential,
            onFailed: (error) {
              if (!mounted) return;
              setState(() => _verifyInProgress = false);
              AppAlerts.fromError(context, error);
            },
            onCodeSent: (verificationId, resendToken) {
              if (!mounted) return;
              setState(() {
                _verifyInProgress = false;
                _verificationId = verificationId;
                _resendToken = resendToken;
              });
            },
            onAutoRetrieval: (verificationId) {
              _verificationId = verificationId;
            },
            resendToken: _resendToken,
          );
    } catch (e) {
      if (!mounted) return;
      setState(() => _verifyInProgress = false);
      AppAlerts.fromError(context, e);
    }
  }

  Future<void> _submitCode() async {
    final verificationId = _verificationId;
    if (verificationId == null) {
      AppAlerts.warning(context, 'Aucun code de vérification disponible');
      return;
    }
    final code = _smsController.text.trim();
    if (code.length != 6) {
      AppAlerts.error(context, 'Code SMS invalide (6 chiffres)');
      return;
    }
    final credential = ref
        .read(firebaseAuthServiceProvider)
        .phoneCredential(verificationId: verificationId, smsCode: code);
    await _linkCredential(credential);
  }

  Future<void> _linkCredential(PhoneAuthCredential credential) async {
    final authService = ref.read(firebaseAuthServiceProvider);
    setState(() => _verifyInProgress = true);
    try {
      // updatePhoneNumber (et NON signInWithCredential) : on LIE le numéro
      // au compte email créé, on ne connecte pas à un autre compte.
      await authService.linkPhoneNumber(credential);

      // Best-effort : mémoriser le numéro dans le profil Firestore.
      final uid = authService.currentUser?.uid;
      if (uid != null) {
        try {
          await ref
              .read(firestoreServiceProvider)
              .updateUser(uid, {'phone': _pendingPhone});
        } catch (_) {
          // Le lien est déjà fait : la synchro du profil n'est pas bloquante.
        }
      }

      if (!mounted) return;
      AppAlerts.success(
        context,
        'Numéro lié ! Vous pourrez réinitialiser votre mot de passe par SMS.',
      );
      context.go('/');
    } catch (e) {
      if (!mounted) return;
      setState(() => _verifyInProgress = false);
      AppAlerts.fromError(context, e);
    }
  }

  Widget _buildLinkStep(AuthState authState, ColorScheme cs) {
    return Scaffold(
      backgroundColor: cs.surface,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.xl,
            vertical: AppSpacing.xxxxl,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 56,
                height: 56,
                decoration: BoxDecoration(
                  color: cs.primaryContainer,
                  borderRadius: AppRadius.lgAll,
                ),
                child: Icon(
                  Icons.phone_android_rounded,
                  color: cs.primary,
                  size: 28,
                ),
              ),
              const SizedBox(height: AppSpacing.xxxxl),
              Text(
                'Lier votre\nnuméro',
                style:
                    AppTextStyles.displayMedium.copyWith(color: cs.onSurface),
              ),
              const SizedBox(height: AppSpacing.sm),
              Text(
                'Entrez le code envoyé au $_pendingPhone : ce numéro vous '
                'permettra de réinitialiser votre mot de passe par SMS.',
                key: const ValueKey('link-phone-description'),
                style: AppTextStyles.bodyLarge
                    .copyWith(color: cs.onSurfaceVariant),
              ),
              const SizedBox(height: AppSpacing.xxxxl),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(AppSpacing.lg),
                decoration: BoxDecoration(
                  color: cs.primaryContainer,
                  borderRadius: AppRadius.lgAll,
                ),
                child: Row(
                  children: [
                    Icon(Icons.sms_outlined, color: cs.primary, size: 20),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Text(
                        'Code envoyé au $_pendingPhone',
                        key: const ValueKey('link-sms-banner'),
                        style: AppTextStyles.bodySmall.copyWith(
                          color: cs.primary,
                          fontWeight: FontWeight.w500,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.lg),
              TextField(
                controller: _smsController,
                keyboardType: TextInputType.number,
                maxLength: 6,
                textAlign: TextAlign.center,
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _submitCode(),
                style: AppTextStyles.h2.copyWith(letterSpacing: 8),
                decoration: const InputDecoration(
                  hintText: '— — — — — —',
                  prefixIcon: Icon(Icons.pin_outlined),
                  counterText: '',
                ),
              ),
              const SizedBox(height: AppSpacing.lg),
              PrimaryButton(
                label: 'Vérifier et lier',
                isLoading: _verifyInProgress || authState.isLoading,
                onPressed: _verifyInProgress || authState.isLoading
                    ? null
                    : _submitCode,
              ),
              const SizedBox(height: AppSpacing.md),
              Center(
                child: TextButton(
                  onPressed: _verifyInProgress ? null : _requestCode,
                  child: Text(
                    'Renvoyer le code',
                    style: AppTextStyles.bodyMedium.copyWith(
                      color: cs.primary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ),
              Center(
                child: TextButton(
                  onPressed: _verifyInProgress ? null : () => context.go('/'),
                  child: Text(
                    'Passer pour l’instant',
                    style: AppTextStyles.bodyMedium.copyWith(
                      color: cs.onSurfaceVariant,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authControllerProvider);
    final cs = Theme.of(context).colorScheme;

    // Étape 2 : vérification SMS du numéro renseigné à l'inscription.
    if (_linkStep) return _buildLinkStep(authState, cs);

    return Scaffold(
      backgroundColor: cs.surface,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.xl,
            vertical: AppSpacing.xxxxl,
          ),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // ── Brand ───────────────────────────────────────
                Container(
                  width: 56,
                  height: 56,
                  decoration: BoxDecoration(
                    color: cs.primaryContainer,
                    borderRadius: AppRadius.lgAll,
                  ),
                  child: Icon(
                    Icons.person_add_outlined,
                    color: cs.primary,
                    size: 28,
                  ),
                ),
                const SizedBox(height: AppSpacing.xxxxl),

                // ── Heading ─────────────────────────────────────
                Text(
                  'Créer un\ncompte',
                  style: AppTextStyles.displayMedium.copyWith(
                    color: cs.onSurface,
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Rejoignez la communauté FixNow',
                  style: AppTextStyles.bodyLarge.copyWith(
                    color: cs.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: AppSpacing.xxxxl),

                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(AppSpacing.lg),
                  decoration: BoxDecoration(
                    color: cs.primaryContainer.withValues(alpha: .65),
                    borderRadius: AppRadius.lgAll,
                  ),
                  child: const Row(children: [
                    Icon(Icons.shield_outlined, color: AppColors.primary),
                    SizedBox(width: AppSpacing.md),
                    Expanded(
                        child: Text(
                            '100% sans carte bancaire à l’inscription. Le règlement s’effectue après devis auprès du technicien.')),
                  ]),
                ),
                const SizedBox(height: AppSpacing.lg),

                SegmentedButton<bool>(
                  segments: const [
                    ButtonSegment(value: false, label: Text('Particulier')),
                    ButtonSegment(value: true, label: Text('Artisan Pro')),
                  ],
                  selected: {_isPro},
                  showSelectedIcon: false,
                  onSelectionChanged: (selection) =>
                      setState(() => _isPro = selection.first),
                ),
                const SizedBox(height: AppSpacing.lg),

                Row(children: [
                  Expanded(
                      child: TextFormField(
                    controller: _firstNameController,
                    validator: (v) => Validators.required(v, 'Le prénom'),
                    textInputAction: TextInputAction.next,
                    textCapitalization: TextCapitalization.words,
                    decoration: const InputDecoration(labelText: 'Prénom'),
                  )),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                      child: TextFormField(
                    controller: _lastNameController,
                    validator: (v) => Validators.required(v, 'Le nom'),
                    textInputAction: TextInputAction.next,
                    textCapitalization: TextCapitalization.words,
                    decoration: const InputDecoration(labelText: 'Nom'),
                  )),
                ]),
                const SizedBox(height: AppSpacing.lg),

                // ── Email ───────────────────────────────────────
                TextFormField(
                  controller: _emailController,
                  validator: Validators.email,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(
                    hintText: 'Adresse email',
                    prefixIcon: Icon(Icons.email_outlined),
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),

                // ── Phone ───────────────────────────────────────
                TextFormField(
                  controller: _phoneController,
                  keyboardType: TextInputType.phone,
                  textInputAction: TextInputAction.next,
                  validator: (value) {
                    return TunisiaPhoneNumber.validate(value);
                  },
                  decoration: const InputDecoration(
                    hintText: 'Téléphone mobile (+216)',
                    prefixIcon: Icon(Icons.phone_outlined),
                    suffixIcon: phoneAuthEnabled
                        ? Padding(
                            padding: EdgeInsets.all(AppSpacing.sm),
                            child: Chip(label: Text('Alertes SMS 24/7')),
                          )
                        : Padding(
                            padding: EdgeInsets.all(AppSpacing.sm),
                            child: Chip(label: Text('Alertes SMS')),
                          ),
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Les alertes d’intervention et la réinitialisation par SMS dépendent de la disponibilité du service téléphonique.',
                  style: AppTextStyles.caption
                      .copyWith(color: cs.onSurfaceVariant),
                ),
                const SizedBox(height: AppSpacing.lg),
                Row(children: [
                  Expanded(
                      child: TextFormField(
                    controller: _postalCodeController,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(labelText: 'Code postal'),
                  )),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                      child: TextFormField(
                    controller: _cityController,
                    decoration: const InputDecoration(labelText: 'Commune'),
                  )),
                  IconButton(
                      onPressed: _useGps,
                      tooltip: 'Localiser',
                      icon: const Icon(Icons.my_location,
                          color: AppColors.primary)),
                ]),
                const SizedBox(height: AppSpacing.lg),

                // ── Password ────────────────────────────────────
                TextFormField(
                  controller: _passwordController,
                  validator: Validators.password,
                  obscureText: _obscurePassword,
                  textInputAction: TextInputAction.next,
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(
                    hintText: 'Mot de passe',
                    prefixIcon: const Icon(Icons.lock_outline),
                    suffixIcon: IconButton(
                      icon: Icon(
                        _obscurePassword
                            ? Icons.visibility_off_outlined
                            : Icons.visibility_outlined,
                      ),
                      onPressed: () =>
                          setState(() => _obscurePassword = !_obscurePassword),
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
                LinearProgressIndicator(
                  value: _passwordStrength / 3,
                  color: _passwordStrength == 3
                      ? AppColors.success
                      : _passwordStrength == 2
                          ? AppColors.warning
                          : AppColors.error,
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                    _passwordStrength == 3
                        ? 'Mot de passe fort'
                        : _passwordStrength == 2
                            ? 'Mot de passe moyen'
                            : 'Mot de passe faible',
                    style: AppTextStyles.caption),
                Wrap(spacing: AppSpacing.md, children: [
                  _PasswordRule(
                      label: '8 caractères',
                      valid: _passwordController.text.length >= 8),
                  _PasswordRule(
                      label: 'Un chiffre',
                      valid: RegExp(r'\d').hasMatch(_passwordController.text)),
                  _PasswordRule(
                      label: 'Une majuscule',
                      valid:
                          RegExp(r'[A-Z]').hasMatch(_passwordController.text)),
                ]),
                const SizedBox(height: AppSpacing.lg),

                // ── Confirm password ────────────────────────────
                TextFormField(
                  controller: _confirmPasswordController,
                  validator: (v) =>
                      Validators.confirmPassword(v, _passwordController.text),
                  obscureText: _obscureConfirm,
                  textInputAction: TextInputAction.done,
                  onFieldSubmitted: (_) => _register(),
                  decoration: InputDecoration(
                    hintText: 'Confirmer le mot de passe',
                    prefixIcon: const Icon(Icons.lock_outline),
                    suffixIcon: IconButton(
                      icon: Icon(
                        _obscureConfirm
                            ? Icons.visibility_off_outlined
                            : Icons.visibility_outlined,
                      ),
                      onPressed: () =>
                          setState(() => _obscureConfirm = !_obscureConfirm),
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),

                // ── Divider ────────────────────────────────────────
                Row(
                  children: [
                    Expanded(
                      child: Divider(color: cs.outlineVariant),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.lg,
                      ),
                      child: Text(
                        'ou',
                        style: AppTextStyles.bodySmall.copyWith(
                          color: cs.onSurfaceVariant,
                        ),
                      ),
                    ),
                    Expanded(
                      child: Divider(color: cs.outlineVariant),
                    ),
                  ],
                ),
                const SizedBox(height: AppSpacing.xxl),

                // ── Google button (création de compte Gmail) ───
                SizedBox(
                  width: double.infinity,
                  height: 52,
                  child: OutlinedButton.icon(
                    onPressed: authState.isLoading ? null : _registerWithGoogle,
                    icon: SvgPicture.asset(
                      'assets/icons/google.svg',
                      width: 20,
                      height: 20,
                    ),
                    label: const Text('Continuer avec Google'),
                  ),
                ),
                const SizedBox(height: AppSpacing.xxl),

                // ── Submit ──────────────────────────────────────
                // ── CGU — juste au-dessus du bouton pour ne pas être
                //    manquée (cause n°1 de blocage à l'inscription) ──
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: _acceptedTerms,
                  onChanged: (value) => setState(() {
                    _acceptedTerms = value ?? false;
                    if (_acceptedTerms) _showCguError = false;
                  }),
                  title: const Text(
                      'J’accepte les CGU et la politique de confidentialité.'),
                  controlAffinity: ListTileControlAffinity.leading,
                ),
                if (_showCguError)
                  const Padding(
                    padding: EdgeInsets.only(
                      left: AppSpacing.lg,
                      bottom: AppSpacing.sm,
                    ),
                    child: Row(
                      children: [
                        Icon(Icons.error_outline,
                            size: 16, color: AppColors.error),
                        SizedBox(width: AppSpacing.xs),
                        Expanded(
                          child: Text(
                            'Cochez la case ci-dessus pour créer votre compte.',
                            style: TextStyle(
                                color: AppColors.error, fontSize: 12),
                          ),
                        ),
                      ],
                    ),
                  ),
                const SizedBox(height: AppSpacing.md),

                // ── Submit ───────────────────────────
                PrimaryButton(
                  label: 'Créer mon compte sans frais',
                  isLoading: authState.isLoading,
                  onPressed: _register,
                ),
                const SizedBox(height: AppSpacing.xxl),

                // ── Login link ──────────────────────────────────
                Center(
                  child: Text.rich(
                    TextSpan(
                      text: 'Vous possédez déjà un compte ? ',
                      style: AppTextStyles.bodyMedium.copyWith(
                        color: cs.onSurfaceVariant,
                      ),
                      children: [
                        TextSpan(
                          text: 'Se connecter',
                          style: AppTextStyles.bodyMedium.copyWith(
                            color: cs.primary,
                            fontWeight: FontWeight.w600,
                          ),
                          recognizer: TapGestureRecognizer()
                            ..onTap = () => context.go('/login'),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _PasswordRule extends StatelessWidget {
  final String label;
  final bool valid;
  const _PasswordRule({required this.label, required this.valid});

  @override
  Widget build(BuildContext context) =>
      Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(valid ? Icons.check_circle : Icons.circle_outlined,
            size: 14,
            color: valid
                ? AppColors.success
                : Theme.of(context).colorScheme.onSurfaceVariant),
        const SizedBox(width: 4),
        Text(label, style: AppTextStyles.caption),
      ]);
}
