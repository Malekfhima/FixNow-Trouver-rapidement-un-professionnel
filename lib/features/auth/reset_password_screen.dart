import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:fixnow/core/theme/app_theme.dart';
import 'package:fixnow/core/utils/validators.dart';
import 'package:fixnow/features/auth/reset_password_controller.dart';

class ResetPasswordScreen extends ConsumerStatefulWidget {
  const ResetPasswordScreen({super.key, required this.actionCode});

  final String actionCode;

  @override
  ConsumerState<ResetPasswordScreen> createState() =>
      _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends ConsumerState<ResetPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _showPassword = false;
  bool _showConfirm = false;

  @override
  void dispose() {
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  int get _strength {
    final value = _password.text;
    return [
      value.length >= 8,
      RegExp('[A-Z]').hasMatch(value),
      RegExp(r'\d').hasMatch(value),
      RegExp(r'[^A-Za-z0-9]').hasMatch(value),
    ].where((valid) => valid).length;
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final success =
        await ref.read(resetPasswordControllerProvider.notifier).reset(
              actionCode: widget.actionCode,
              password: _password.text,
            );
    if (success && mounted) context.go('/password-reset-success');
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(resetPasswordControllerProvider);
    final color = switch (_strength) {
      0 || 1 => AppColors.error,
      2 => AppColors.warning,
      3 => AppColors.primary,
      _ => AppColors.success,
    };

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          tooltip: 'Retour',
          onPressed: () => Navigator.of(context).maybePop(),
          icon: const Icon(Icons.arrow_back),
        ),
        centerTitle: true,
        title: const Text('Nouveau mot de passe'),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(AppSpacing.xl),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Icon(Icons.lock_reset_outlined,
                    size: 56, color: AppColors.primary),
                const SizedBox(height: AppSpacing.md),
                Text(
                  'Sécurisez votre compte',
                  textAlign: TextAlign.center,
                  style: AppTextStyles.h1.copyWith(
                    color: Theme.of(context).colorScheme.onSurface,
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
                const Text(
                  'Choisissez un mot de passe unique et difficile à deviner.',
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: AppSpacing.xl),
                TextFormField(
                  controller: _password,
                  obscureText: !_showPassword,
                  onChanged: (_) => setState(() {}),
                  validator: (value) {
                    if ((value?.length ?? 0) < 8) {
                      return '8 caractères minimum.';
                    }
                    return null;
                  },
                  decoration: InputDecoration(
                    labelText: 'Nouveau mot de passe',
                    prefixIcon: const Icon(Icons.lock_outline),
                    suffixIcon: IconButton(
                      onPressed: () =>
                          setState(() => _showPassword = !_showPassword),
                      icon: Icon(_showPassword
                          ? Icons.visibility_off_outlined
                          : Icons.visibility_outlined),
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
                LinearProgressIndicator(
                  value: _strength / 4,
                  color: color,
                  backgroundColor: color.withValues(alpha: 0.15),
                  minHeight: 7,
                  borderRadius: AppRadius.fullAll,
                ),
                const SizedBox(height: AppSpacing.sm),
                Text(
                  ['Très faible', 'Faible', 'Moyen', 'Bon', 'Fort'][_strength],
                  style: AppTextStyles.label.copyWith(color: color),
                ),
                const SizedBox(height: AppSpacing.sm),
                for (final rule in [
                  ('8 caractères minimum', _password.text.length >= 8),
                  (
                    'Une lettre majuscule',
                    RegExp('[A-Z]').hasMatch(_password.text)
                  ),
                  ('Un chiffre', RegExp(r'\d').hasMatch(_password.text)),
                  (
                    'Un symbole',
                    RegExp(r'[^A-Za-z0-9]').hasMatch(_password.text)
                  ),
                ])
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 2),
                    child: Row(
                      children: [
                        Icon(
                          rule.$2 ? Icons.check_circle : Icons.circle_outlined,
                          size: 17,
                          color: rule.$2
                              ? AppColors.success
                              : AppColors.textSecondary,
                        ),
                        const SizedBox(width: AppSpacing.sm),
                        Text(rule.$1),
                      ],
                    ),
                  ),
                const SizedBox(height: AppSpacing.lg),
                TextFormField(
                  controller: _confirm,
                  obscureText: !_showConfirm,
                  validator: (value) => Validators.confirmPassword(
                    value,
                    _password.text,
                  ),
                  decoration: InputDecoration(
                    labelText: 'Confirmer le mot de passe',
                    prefixIcon: const Icon(Icons.lock_outline),
                    suffixIcon: IconButton(
                      onPressed: () =>
                          setState(() => _showConfirm = !_showConfirm),
                      icon: Icon(_showConfirm
                          ? Icons.visibility_off_outlined
                          : Icons.visibility_outlined),
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
                const ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(Icons.devices_outlined),
                  title: Text('Déconnecter les autres appareils'),
                  subtitle: Text(
                    'Cette action nécessite une configuration serveur et '
                    'n’est pas disponible dans cette application.',
                  ),
                  enabled: false,
                ),
                const ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(Icons.fingerprint),
                  title: Text('Connexion biométrique'),
                  subtitle: Text('Non configurée sur cet appareil.'),
                  enabled: false,
                ),
                if (state.error != null) ...[
                  const SizedBox(height: AppSpacing.md),
                  Text(state.error!,
                      style: TextStyle(
                          color: Theme.of(context).colorScheme.error)),
                ],
                const SizedBox(height: AppSpacing.lg),
                SizedBox(
                  height: 52,
                  child: ElevatedButton(
                    onPressed: state.isLoading ? null : _submit,
                    child: state.isLoading
                        ? const CircularProgressIndicator(color: Colors.white)
                        : const Text('Enregistrer le nouveau mot de passe'),
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
                const Text(
                  'Aucun paiement par carte bancaire : le règlement de vos '
                  'interventions s’effectue auprès de l’artisan après devis '
                  'accepté et réalisation des travaux.',
                  textAlign: TextAlign.center,
                  style: AppTextStyles.caption,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
