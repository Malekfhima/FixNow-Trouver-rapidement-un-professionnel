import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:fixnow/core/config/app_runtime.dart' show phoneAuthEnabled;
import 'package:fixnow/core/theme/app_theme.dart';
import 'package:fixnow/core/utils/tunisia_phone_number.dart';
import 'package:fixnow/core/utils/validators.dart';
import 'package:fixnow/features/auth/forgot_password_controller.dart';

enum _RecoveryMethod { email, sms }

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() =>
      _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();
  _RecoveryMethod _method = _RecoveryMethod.email;

  @override
  void dispose() {
    _emailController.dispose();
    _phoneController.dispose();
    super.dispose();
  }

  Future<void> _sendEmail() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final sent = await ref
        .read(forgotPasswordControllerProvider.notifier)
        .sendResetEmail(_emailController.text);
    if (sent && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Lien envoyé. Vérifiez votre boîte mail et vos spams.'),
          backgroundColor: AppColors.success,
        ),
      );
    }
  }

  String? _validatePhone(String? value) {
    return TunisiaPhoneNumber.validate(value);
  }

  String _normalizedPhone() =>
      TunisiaPhoneNumber.normalize(_phoneController.text)!;

  Future<void> _continueBySms() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    if (!phoneAuthEnabled) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content:
              Text('La récupération par SMS est momentanément indisponible.'),
        ),
      );
      return;
    }
    await context.push(
      '/otp-verification?purpose=recovery&phone='
      '${Uri.encodeComponent(_normalizedPhone())}',
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(forgotPasswordControllerProvider);
    final colors = Theme.of(context).colorScheme;
    final isEmail = _method == _RecoveryMethod.email;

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
            tooltip: 'Connexion',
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
                      Text(
                        'PROTOCOLE DE SÉCURITÉ FIXGUARD™',
                        style: TextStyle(
                          color: AppColors.primary,
                          fontWeight: FontWeight.w700,
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: AppSpacing.xl),
              const Icon(Icons.lock_reset_rounded,
                  size: 54, color: AppColors.primary),
              const SizedBox(height: AppSpacing.md),
              Text(
                'Mot de passe oublié ?',
                textAlign: TextAlign.center,
                style: AppTextStyles.h1.copyWith(color: colors.onSurface),
              ),
              const SizedBox(height: AppSpacing.sm),
              Text(
                'Choisissez comment vérifier votre identité pour retrouver '
                'l’accès à votre compte FixNow.',
                textAlign: TextAlign.center,
                style: AppTextStyles.bodyMedium
                    .copyWith(color: colors.onSurfaceVariant),
              ),
              const SizedBox(height: AppSpacing.xl),
              SegmentedButton<_RecoveryMethod>(
                segments: const [
                  ButtonSegment(
                    value: _RecoveryMethod.email,
                    icon: Icon(Icons.email_outlined),
                    label: Text('Par E-mail'),
                  ),
                  ButtonSegment(
                    value: _RecoveryMethod.sms,
                    icon: Icon(Icons.sms_outlined),
                    label: Text('Par SMS ⚡'),
                  ),
                ],
                selected: {_method},
                showSelectedIcon: false,
                onSelectionChanged: (selection) =>
                    setState(() => _method = selection.first),
              ),
              const SizedBox(height: AppSpacing.sm),
              if (isEmail)
                Align(
                  alignment: Alignment.centerLeft,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.sm, vertical: AppSpacing.xs),
                    decoration: BoxDecoration(
                      color: AppColors.primary.withValues(alpha: 0.1),
                      borderRadius: AppRadius.fullAll,
                    ),
                    child: const Text(
                      'Recommandé',
                      style: TextStyle(
                        color: AppColors.primary,
                        fontWeight: FontWeight.w600,
                        fontSize: 11,
                      ),
                    ),
                  ),
                ),
              const SizedBox(height: AppSpacing.md),
              Form(
                key: _formKey,
                child: isEmail
                    ? TextFormField(
                        key: const ValueKey('recovery-email'),
                        controller: _emailController,
                        validator: Validators.email,
                        keyboardType: TextInputType.emailAddress,
                        autofillHints: const [AutofillHints.email],
                        textInputAction: TextInputAction.done,
                        onFieldSubmitted: (_) => _sendEmail(),
                        decoration: InputDecoration(
                          hintText: 'Adresse e-mail',
                          prefixIcon: const Icon(Icons.email_outlined),
                          suffixIcon: IconButton(
                            tooltip: 'Effacer',
                            onPressed: _emailController.clear,
                            icon: const Icon(Icons.close),
                          ),
                          helperText:
                              'Le lien de réinitialisation est valable 15 minutes.',
                        ),
                      )
                    : TextFormField(
                        key: const ValueKey('recovery-phone'),
                        controller: _phoneController,
                        validator: _validatePhone,
                        keyboardType: TextInputType.phone,
                        autofillHints: const [AutofillHints.telephoneNumber],
                        textInputAction: TextInputAction.done,
                        onFieldSubmitted: (_) => _continueBySms(),
                        decoration: const InputDecoration(
                          hintText: '12 345 678',
                          prefixIcon: Icon(Icons.phone_outlined),
                          prefix: Padding(
                            padding: EdgeInsets.only(right: AppSpacing.sm),
                            child: Text('🇹🇳 +216'),
                          ),
                        ),
                      ),
              ),
              if (!isEmail)
                Padding(
                  padding: const EdgeInsets.only(top: AppSpacing.sm),
                  child: Text(
                    'Saisissez le numéro mobile lié à votre compte.',
                    style: AppTextStyles.bodySmall
                        .copyWith(color: colors.onSurfaceVariant),
                  ),
                ),
              if (state.error != null) ...[
                const SizedBox(height: AppSpacing.sm),
                Text(
                  state.error!,
                  style: AppTextStyles.bodySmall.copyWith(color: colors.error),
                ),
              ],
              const SizedBox(height: AppSpacing.lg),
              SizedBox(
                height: 54,
                child: ElevatedButton(
                  onPressed: state.isLoading
                      ? null
                      : isEmail
                          ? _sendEmail
                          : _continueBySms,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(
                      borderRadius: AppRadius.mdAll,
                    ),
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
                      : Text(isEmail
                          ? 'Envoyer le lien de réinitialisation →'
                          : 'Envoyer le code SMS'),
                ),
              ),
              const SizedBox(height: AppSpacing.xxl),
              const _HowItWorksCard(),
              const SizedBox(height: AppSpacing.md),
              TextButton(
                onPressed: () => context.go('/login'),
                child: const Text(
                  'Vous vous souvenez de votre mot de passe ? '
                  'Se connecter à mon compte',
                  textAlign: TextAlign.center,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _HowItWorksCard extends StatelessWidget {
  const _HowItWorksCard();

  static const _steps = [
    'Vérification d’identité',
    'Réception du lien ou SMS',
    'Nouveau mot de passe sécurisé',
  ];

  @override
  Widget build(BuildContext context) => Card(
        color: Theme.of(context).colorScheme.surfaceContainerLow,
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.lg),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Comment ça marche ?', style: AppTextStyles.h4),
              const SizedBox(height: AppSpacing.md),
              for (var index = 0; index < _steps.length; index++) ...[
                Row(
                  children: [
                    CircleAvatar(
                      radius: 14,
                      backgroundColor: AppColors.primary.withValues(alpha: 0.1),
                      child: Text(
                        '${index + 1}',
                        style: const TextStyle(
                          color: AppColors.primary,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(child: Text(_steps[index])),
                  ],
                ),
                if (index < _steps.length - 1)
                  const SizedBox(height: AppSpacing.md),
              ],
            ],
          ),
        ),
      );
}
