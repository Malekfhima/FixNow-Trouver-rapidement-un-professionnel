import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:fixnow/core/theme/app_theme.dart';
import 'package:fixnow/core/utils/tunisia_phone_number.dart';
import 'package:fixnow/core/utils/validators.dart';
import 'package:fixnow/features/auth/otp_controller.dart';
import 'package:fixnow/features/home/home_controller.dart' show userProfileProvider;

class OtpVerificationScreen extends ConsumerStatefulWidget {
  const OtpVerificationScreen({
    super.key,
    required this.phoneNumber,
    this.purpose = 'phone',
    this.email,
    this.initialCode,
    this.otpId,
  });

  final String phoneNumber;

  /// 'phone' : OTP SMS (par défaut) ; 'email' : OTP transactionnel.
  final String purpose;

  /// Adresse e-mail (mode e-mail) ; par défaut celle du profil courant.
  final String? email;

  /// Code pré-rempli par deep link `fixnow://fixnow.app/verify-otp`.
  final String? initialCode;

  /// Id du document otpCodes (deep link), utilisé pour la vérification.
  final String? otpId;

  @override
  ConsumerState<OtpVerificationScreen> createState() =>
      _OtpVerificationScreenState();
}

class _OtpVerificationScreenState extends ConsumerState<OtpVerificationScreen> {
  final _codeController = TextEditingController();
  final _codeFocusNode = FocusNode();
  final _formKey = GlobalKey<FormState>();
  final _passwordFormKey = GlobalKey<FormState>();
  final _passwordController = TextEditingController();
  final _confirmController = TextEditingController();
  bool _requestStarted = false;

  @override
  void initState() {
    super.initState();
    final isEmailMode = widget.purpose == 'email';
    // Deep link : pré-remplir le code reçu par e-mail.
    if (isEmailMode && widget.initialCode != null) {
      final digits = widget.initialCode!.replaceAll(RegExp(r'\D'), '');
      _codeController.text = digits;
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || _requestStarted) return;
      _requestStarted = true;
      if (isEmailMode) {
        _startEmailFlow(autoVerifyOnClick: widget.initialCode != null);
      } else {
        ref
            .read(otpControllerProvider.notifier)
            .requestCode(widget.phoneNumber);
      }
    });
  }

  /// Mode e-mail : demande d'un OTP (sauf si le deep link fournit déjà le
  /// code — ouverture automatique de la vérification).
  Future<void> _startEmailFlow({required bool autoVerifyOnClick}) async {
    // Seed côté client pour rerendre le document serveur attendu.
    final controller = ref.read(otpControllerProvider.notifier);
    if (autoVerifyOnClick) {
      final ok = await controller.verifyEmailCode(
        _codeController.text.trim(),
        otpId: widget.otpId,
      );
      if (!mounted) return;
      if (ok) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Adresse vérifiée. Merci !'),
            backgroundColor: AppColors.success,
          ),
        );
        context.go('/profile');
      } else {
        final error = ref.read(otpControllerProvider).error;
        if (error != null) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(error)));
        }
      }
      return;
    }
    final email = widget.email ??
        ref.read(userProfileProvider).value?.email ??
        '';
    await controller.requestEmailOtpCode(email);
    if (!mounted) return;
    final error = ref.read(otpControllerProvider).error;
    if (error != null) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error)));
    }
  }

  @override
  void dispose() {
    _codeController.dispose();
    _codeFocusNode.dispose();
    _passwordController.dispose();
    _confirmController.dispose();
    super.dispose();
  }

  String _maskedPhone(String phone) {
    final normalized = TunisiaPhoneNumber.normalize(phone);
    if (normalized == null) return phone;
    final digits = normalized.substring(4);
    return '+216 ${digits.substring(0, 2)} •••• ${digits.substring(6)}';
  }

  /// Masque l'adresse e-mail pour l'affichage (ex. m••••@gmail.com).
  String _maskedEmail(String email) {
    if (email.isEmpty) return 'votre adresse e-mail';
    final at = email.indexOf('@');
    if (at <= 1) return email;
    return '${email[0]}••••${email.substring(at)}';
  }  /// Adresse e-mail à afficher : param d'URL → état contrôleur → profil.
  String _resolveEmail(OtpState state) {
    if (widget.email != null && widget.email!.isNotEmpty) {
      return widget.email!;
    }
    if (state.email.isNotEmpty) return state.email;
    return ref.read(userProfileProvider).value?.email ?? '';
  }


  Future<void> _verify() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final notifier = ref.read(otpControllerProvider.notifier);
    final success = widget.purpose == 'email'
        ? await notifier.verifyEmailCode(_codeController.text.trim())
        : await notifier.verifyCode(_codeController.text.trim());
    if (!mounted) return;
    if (!success) {
      await HapticFeedback.vibrate();
      if (!mounted) return;
      final error = ref.read(otpControllerProvider).error;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(error ?? 'Code de vérification invalide.')),
      );
    }
  }

  Future<void> _pasteCode() async {
    final data = await Clipboard.getData(Clipboard.kTextPlain);
    final code = data?.text?.replaceAll(RegExp(r'\D'), '') ?? '';
    if (code.length != 6) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
              content: Text('Aucun code à 6 chiffres dans le presse-papiers.')),
        );
      }
      return;
    }
    _codeController.text = code;
    if (mounted) setState(() {});
  }

  Future<void> _savePassword() async {
    if (!(_passwordFormKey.currentState?.validate() ?? false)) return;
    final success = await ref
        .read(otpControllerProvider.notifier)
        .updatePassword(_passwordController.text);
    if (!mounted) return;
    if (success) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Mot de passe modifié. Vous pouvez vous connecter.'),
          backgroundColor: AppColors.success,
        ),
      );
      context.go('/login');
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(otpControllerProvider);
    final colors = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          tooltip: 'Retour',
          icon: const Icon(Icons.arrow_back),
          onPressed: () => Navigator.of(context).maybePop(),
        ),
        centerTitle: true,
        title: const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.handyman_rounded, color: AppColors.primary),
            SizedBox(width: AppSpacing.xs),
            Text('FixNow'),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Profil',
            onPressed: () => context.go('/login'),
            icon: const Icon(Icons.account_circle_outlined),
          ),
        ],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.xl,
            AppSpacing.sm,
            AppSpacing.xl,
            AppSpacing.xxl,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.md,
                    vertical: AppSpacing.sm,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.primary.withValues(alpha: 0.09),
                    borderRadius: AppRadius.fullAll,
                  ),
                  child: const Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.shield_outlined,
                          color: AppColors.primary, size: 18),
                      SizedBox(width: AppSpacing.xs),
                      Flexible(
                        child: Text(
                          'SÉCURITÉ DOUBLE FACTEUR FIXGUARD™',
                          style: TextStyle(
                            color: AppColors.primary,
                            fontWeight: FontWeight.w700,
                            fontSize: 11,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: AppSpacing.xl),
              const Center(
                child: SizedBox(
                  width: 92,
                  height: 92,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      Icon(Icons.smartphone_rounded,
                          size: 78, color: AppColors.primary),
                      Positioned(
                        right: 8,
                        bottom: 11,
                        child: CircleAvatar(
                          radius: 19,
                          backgroundColor: Colors.white,
                          child: Icon(Icons.lock_rounded,
                              size: 23, color: AppColors.accent),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: AppSpacing.md),
              Text(
                'Vérification de sécurité',
                textAlign: TextAlign.center,
                style: AppTextStyles.h1.copyWith(color: colors.onSurface),
              ),
              const SizedBox(height: AppSpacing.md),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.md,
                  vertical: AppSpacing.sm,
                ),
                decoration: BoxDecoration(
                  color: colors.surfaceContainerLow,
                  borderRadius: AppRadius.mdAll,
                ),
                child: Row(
                  children: [
                    Icon(
                      widget.purpose == 'email'
                          ? Icons.mail_outline_rounded
                          : Icons.sms_outlined,
                      color: AppColors.primary,
                    ),
                    const SizedBox(width: AppSpacing.sm),
                    Expanded(
                      child: Text(
                        widget.purpose == 'email'
                            ? 'Code envoyé à ${_maskedEmail(_resolveEmail(state))}'
                            : 'Code envoyé au ${_maskedPhone(widget.phoneNumber)}',
                        style: AppTextStyles.bodyMedium,
                      ),
                    ),
                    TextButton(
                      onPressed: () => Navigator.of(context).maybePop(),
                      child: const Text('MODIFIER'),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.xl),
              if (!state.isVerified) ...[
                Form(
                  key: _formKey,
                  child: TextFormField(
                    controller: _codeController,
                    focusNode: _codeFocusNode,
                    autofocus: true,
                    keyboardType: TextInputType.number,
                    autofillHints: const [AutofillHints.oneTimeCode],
                    inputFormatters: [
                      FilteringTextInputFormatter.digitsOnly,
                      LengthLimitingTextInputFormatter(6),
                    ],
                    textInputAction: TextInputAction.done,
                    onChanged: (_) => setState(() {}),
                    onFieldSubmitted: (_) => _verify(),
                    validator: (value) => (value?.length ?? 0) == 6
                        ? null
                        : 'Saisissez les 6 chiffres du code.',
                    decoration: const InputDecoration(
                      counterText: '',
                      border: InputBorder.none,
                      contentPadding: EdgeInsets.zero,
                    ),
                    style: const TextStyle(
                      color: Colors.transparent,
                      height: 0.01,
                    ),
                    cursorColor: Colors.transparent,
                    showCursor: false,
                    maxLength: 6,
                    maxLengthEnforcement: MaxLengthEnforcement.enforced,
                  ),
                ),
                GestureDetector(
                  onTap: _codeFocusNode.requestFocus,
                  child: LayoutBuilder(
                    builder: (context, constraints) {
                      const gap = AppSpacing.sm;
                      final boxWidth = ((constraints.maxWidth - gap * 5) / 6)
                          .clamp(0.0, 48.0);
                      return Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: List.generate(6, (index) {
                          final value = _codeController.text;
                          final active =
                              index == value.length && value.length < 6;
                          return Container(
                            width: boxWidth,
                            height: 56,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: colors.surface,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: active
                                    ? AppColors.primary
                                    : colors.outlineVariant,
                                width: active ? 2 : 1,
                              ),
                            ),
                            child: Text(
                              index < value.length ? value[index] : '',
                              style: AppTextStyles.h3.copyWith(
                                color: colors.onSurface,
                              ),
                            ),
                          );
                        }),
                      );
                    },
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
                Align(
                  alignment: Alignment.centerRight,
                  child: TextButton.icon(
                    onPressed: _pasteCode,
                    icon: const Icon(Icons.content_paste_outlined, size: 18),
                    label: const Text('Coller le code'),
                  ),
                ),
                Text(
                  'Code à usage unique valable 10 minutes',
                  textAlign: TextAlign.center,
                  style: AppTextStyles.bodySmall
                      .copyWith(color: colors.onSurfaceVariant),
                ),
                const SizedBox(height: AppSpacing.md),
                Text(
                  state.secondsRemaining > 0
                      ? 'Renvoyer un nouveau code dans '
                          '${_formatCountdown(state.secondsRemaining)}'
                      : 'Vous n’avez pas reçu le code ?',
                  textAlign: TextAlign.center,
                  style: AppTextStyles.bodyMedium,
                ),
                const SizedBox(height: AppSpacing.sm),
                if (widget.purpose == 'email')
                  OutlinedButton.icon(
                    onPressed: state.canResend
                        ? () => _startEmailFlow(autoVerifyOnClick: false)
                        : null,
                    icon: const Icon(Icons.forward_to_inbox_rounded),
                    label: const Text('Renvoyer l’e-mail'),
                  )
                else ...[
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: state.canResend
                              ? () => ref
                                  .read(otpControllerProvider.notifier)
                                  .requestCode(widget.phoneNumber)
                              : null,
                          icon: const Icon(Icons.sms_outlined),
                          label: const Text('Par SMS'),
                        ),
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: !kIsWeb && state.secondsRemaining == 0
                              ? () => ScaffoldMessenger.of(context).showSnackBar(
                                    const SnackBar(
                                      content: Text(
                                        'L’appel vocal n’est pas activé par '
                                        'la configuration Firebase actuelle.',
                                      ),
                                    ),
                                  )
                              : null,
                          icon: const Icon(Icons.call_outlined),
                          label: const Text('Appel vocal'),
                        ),
                      ),
                    ],
                  ),
                ],
                const SizedBox(height: AppSpacing.lg),
                SizedBox(
                  height: 54,
                  child: ElevatedButton(
                    onPressed: state.isLoading ? null : _verify,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                    ),
                    child: state.isLoading
                        ? const SizedBox(
                            width: 22,
                            height: 22,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : const Text('Valider le code & Continuer →'),
                  ),
                ),
              ] else if (widget.purpose == 'email') ...[
                Container(
                  padding: const EdgeInsets.all(AppSpacing.md),
                  decoration: BoxDecoration(
                    color: AppColors.success.withValues(alpha: 0.1),
                    borderRadius: AppRadius.mdAll,
                  ),
                  child: const Row(
                    children: [
                      Icon(Icons.verified_user_outlined,
                          color: AppColors.success),
                      SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: Text(
                          'Adresse e-mail vérifiée. Votre compte est confirmé.',
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),
                SizedBox(
                  height: 54,
                  child: ElevatedButton(
                    onPressed: () => context.go('/profile'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                    ),
                    child: const Text('Retour au profil'),
                  ),
                ),
              ] else ...[
                Container(
                  padding: const EdgeInsets.all(AppSpacing.md),
                  decoration: BoxDecoration(
                    color: AppColors.success.withValues(alpha: 0.1),
                    borderRadius: AppRadius.mdAll,
                  ),
                  child: const Row(
                    children: [
                      Icon(Icons.verified_user_outlined,
                          color: AppColors.success),
                      SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: Text(
                          'Numéro vérifié. Choisissez un nouveau mot de passe.',
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),
                Form(
                  key: _passwordFormKey,
                  child: Column(
                    children: [
                      TextFormField(
                        controller: _passwordController,
                        validator: Validators.password,
                        obscureText: true,
                        autofillHints: const [AutofillHints.newPassword],
                        decoration: const InputDecoration(
                          hintText: 'Nouveau mot de passe',
                          prefixIcon: Icon(Icons.lock_outline),
                        ),
                      ),
                      const SizedBox(height: AppSpacing.md),
                      TextFormField(
                        controller: _confirmController,
                        obscureText: true,
                        validator: (value) => Validators.confirmPassword(
                            value, _passwordController.text),
                        decoration: const InputDecoration(
                          hintText: 'Confirmer le mot de passe',
                          prefixIcon: Icon(Icons.lock_reset_outlined),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),
                SizedBox(
                  height: 54,
                  child: ElevatedButton(
                    onPressed: state.isLoading ? null : _savePassword,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                    ),
                    child: state.isLoading
                        ? const CircularProgressIndicator(color: Colors.white)
                        : const Text('Enregistrer le nouveau mot de passe'),
                  ),
                ),
              ],
              if (state.error != null) ...[
                const SizedBox(height: AppSpacing.md),
                Text(
                  state.error!,
                  textAlign: TextAlign.center,
                  style: AppTextStyles.bodySmall.copyWith(color: colors.error),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

String _formatCountdown(int seconds) {
  final minutes = seconds ~/ 60;
  final remainingSeconds = seconds % 60;
  return '${minutes.toString().padLeft(2, '0')}:'
      '${remainingSeconds.toString().padLeft(2, '0')}';
}
