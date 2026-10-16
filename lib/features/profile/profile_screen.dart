import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:fixnow/core/theme/app_theme.dart';
import 'package:fixnow/core/widgets/app_avatar.dart';
import 'package:fixnow/features/auth/auth_controller.dart';
import 'package:fixnow/features/home/home_controller.dart';
import 'package:fixnow/core/theme/theme_mode_controller.dart';
import 'package:fixnow/models/user_model.dart';
import 'package:fixnow/features/booking/booking_controller.dart';
import 'package:fixnow/features/profile/profile_controller.dart';
import 'package:fixnow/core/widgets/app_alerts.dart';

/// Client profile / settings screen.
class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(userProfileProvider);
    final requests = ref.watch(clientRequestsProvider).value ?? const [];
    final profile = user.value;
    final completedCount =
        requests.where((request) => request.status.name == 'completed').length;
    final defaultAddress =
        profile?.addresses.where((item) => item.isDefault).firstOrNull ??
            (profile?.addresses.isNotEmpty == true
                ? profile!.addresses.first
                : null);

    Future<void> setPreference(String key, bool value) async {
      try {
        await ref.read(profileControllerProvider).setPreference(key, value);
      } catch (error) {
        if (context.mounted) AppAlerts.fromError(context, error);
      }
    }

    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      appBar: AppBar(
        title: Text(defaultAddress?.label ?? 'Mon profil'),
        actions: [
          IconButton(
              tooltip: 'Notifications',
              onPressed: () => context.push('/notifications'),
              icon: const Icon(Icons.notifications_outlined)),
          Padding(
            padding: const EdgeInsets.only(right: AppSpacing.md),
            child: AppAvatar(url: profile?.avatarUrl, radius: 17),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(AppSpacing.xl),
        child: Column(
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(AppSpacing.lg),
                child: Column(children: [
                  AppAvatar(url: profile?.avatarUrl, radius: 42),
                  const SizedBox(height: AppSpacing.md),
                  Text(profile?.name ?? 'Utilisateur', style: AppTextStyles.h3),
                  const SizedBox(height: AppSpacing.xs),
                  const Chip(
                      avatar: Icon(Icons.verified,
                          size: 16, color: AppColors.primary),
                      label: Text('Client FixNow')),
                  Text(profile?.email ?? '', style: AppTextStyles.bodySmall),
                  if (profile?.phone?.isNotEmpty == true)
                    Text(profile!.phone!, style: AppTextStyles.bodySmall),
                  const SizedBox(height: AppSpacing.md),
                  OutlinedButton(
                    onPressed: () => context.push('/profile/edit'),
                    child: const Text('Modifier mes coordonnées'),
                  ),
                ]),
              ),
            ),

            Row(children: [
              Expanded(
                  child: _ProfileStat(
                      label: 'Interventions', value: '$completedCount')),
              const SizedBox(width: AppSpacing.sm),
              const Expanded(
                  child: _ProfileStat(label: 'Économies', value: '—')),
              const SizedBox(width: AppSpacing.sm),
              const Expanded(
                  child: _ProfileStat(label: 'Courtoisie', value: '—')),
            ]),

            Card(
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.all(AppSpacing.lg),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                      colors: [Color(0xFF1E3A8A), AppColors.primary]),
                  borderRadius: AppRadius.lgAll,
                  boxShadow: AppShadows.sm,
                ),
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('FIXNOW EXCLUSIVE',
                          style: TextStyle(
                              color: Colors.white70,
                              fontWeight: FontWeight.w700)),
                      const SizedBox(height: AppSpacing.xs),
                      Text('FixCare Protect+',
                          style:
                              AppTextStyles.h3.copyWith(color: Colors.white)),
                      const SizedBox(height: AppSpacing.sm),
                      const Text(
                          'Avantages et conditions disponibles auprès de FixCare.',
                          style: TextStyle(color: Colors.white)),
                      const SizedBox(height: AppSpacing.md),
                      ElevatedButton(
                        onPressed: () => AppAlerts.info(context,
                            'Les adhésions FixCare ne sont pas encore gérées dans l’application.'),
                        style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.white,
                            foregroundColor: AppColors.primary),
                        child: const Text('Gérer l’adhésion'),
                      ),
                    ]),
              ),
            ),

            _SettingsSection(
              title: 'Gestion du domicile & Artisans',
              children: [
                _MenuItem(
                    icon: Icons.location_on_outlined,
                    label:
                        'Mes adresses de dépannage${profile?.addresses.isNotEmpty == true ? ' (${profile!.addresses.length})' : ''}',
                    onTap: () => context.push('/profile/addresses')),
                _MenuItem(
                    icon: Icons.credit_card_outlined,
                    label: 'Moyens de paiement',
                    onTap: () => AppAlerts.info(context,
                        'Aucun paiement en ligne n’est proposé dans FixNow.')),
                _MenuItem(
                    icon: Icons.favorite_border,
                    label: 'Mes artisans favoris',
                    onTap: () => AppAlerts.info(
                        context, 'Aucun écran de favoris n’est configuré.')),
              ],
            ),
            _SettingsSection(
              title: 'Assurances & Certifications',
              children: [
                _MenuItem(
                    icon: Icons.receipt_long_outlined,
                    label: 'Factures & Garanties',
                    onTap: () => context.push('/orders')),
                _MenuItem(
                    icon: Icons.home_work_outlined,
                    label: 'Assurance habitation liée',
                    onTap: () => AppAlerts.info(context,
                        'Aucune assurance habitation n’est liée à ce compte.')),
                _MenuItem(
                    icon: Icons.privacy_tip_outlined,
                    label: 'Sécurité & Données RGPD',
                    onTap: () => AppAlerts.info(context,
                        'Les paramètres biométriques ne sont pas configurés.')),
              ],
            ),
            _SettingsSection(
              title: 'Préférences de dépannage',
              children: [
                SwitchListTile(
                  title: const Text('Alertes SMS approche artisan'),
                  value: profile?.preferences['smsArrival'] ?? true,
                  onChanged: (value) => setPreference('smsArrival', value),
                ),
                SwitchListTile(
                  title: const Text('Devis instantanés & Chat pro'),
                  value: profile?.preferences['instantQuotes'] ?? true,
                  onChanged: (value) => setPreference('instantQuotes', value),
                ),
                SwitchListTile(
                  title: const Text('Mode sombre automatique'),
                  value: profile?.preferences['automaticDarkMode'] ?? false,
                  onChanged: (value) =>
                      setPreference('automaticDarkMode', value),
                ),
              ],
            ),

            const SizedBox(height: AppSpacing.xxl),

            _MenuItem(
              icon: Icons.person_outline,
              label: 'Modifier le profil',
              onTap: () {
                if (user.value?.isPro ?? false) {
                  context.push('/pro-profile-edit');
                } else {
                  context.push('/profile/edit');
                }
              },
            ),
            if (user.value?.isPro ?? false) ...[
              _MenuItem(
                icon: Icons.work_outline,
                label: 'Mes demandes (pro)',
                onTap: () => context.push('/pro-dashboard'),
              ),
              _MenuItem(
                icon: Icons.rate_review_outlined,
                label: 'Mes avis',
                onTap: () => context.push('/pro-reviews'),
              ),
            ] else
              _MenuItem(
                icon: Icons.add_business_outlined,
                label: 'Devenir professionnel',
                onTap: () async {
                  final ok = await ref
                      .read(authControllerProvider.notifier)
                      .becomePro();
                  if (!context.mounted) return;
                  if (ok) {
                    context.push('/pro-profile-edit');
                  } else {
                    final error = ref.read(authControllerProvider).error;
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text(
                          error ??
                              'Impossible de passer en compte professionnel',
                        ),
                      ),
                    );
                  }
                },
              ),
            if (user.value?.role == UserRole.admin)
              _MenuItem(
                icon: Icons.admin_panel_settings_outlined,
                label: 'Administration',
                onTap: () => context.push('/admin'),
              ),
            _MenuItem(
              icon: Icons.location_on_outlined,
              label: 'Mes adresses',
              onTap: () => context.push('/profile/addresses'),
            ),
            _MenuItem(
              icon: Icons.notifications_outlined,
              label: 'Notifications',
              onTap: () => context.push('/notifications'),
            ),

            // ── Theme selector (system / light / dark) ──────────────
            Card(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                child: Row(
                  children: [
                    Icon(Icons.dark_mode_outlined,
                        color: Theme.of(context).colorScheme.onSurfaceVariant),
                    const SizedBox(width: AppSpacing.lg),
                    const Expanded(
                      child: Text('Thème', style: AppTextStyles.bodyMedium),
                    ),
                    SegmentedButton<AppThemeMode>(
                      selected: {
                        ref.watch(themeModeControllerProvider).mode,
                      },
                      segments: const [
                        ButtonSegment(
                            value: AppThemeMode.system,
                            icon:
                                Icon(Icons.settings_suggest_outlined, size: 18),
                            tooltip: 'Système'),
                        ButtonSegment(
                            value: AppThemeMode.light,
                            icon: Icon(Icons.light_mode_outlined, size: 18),
                            tooltip: 'Clair'),
                        ButtonSegment(
                            value: AppThemeMode.dark,
                            icon: Icon(Icons.dark_mode_outlined, size: 18),
                            tooltip: 'Sombre'),
                      ],
                      onSelectionChanged: (selection) {
                        ref
                            .read(themeModeControllerProvider.notifier)
                            .setMode(selection.first);
                      },
                      showSelectedIcon: false,
                      style: const ButtonStyle(
                        visualDensity: VisualDensity.compact,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            _MenuItem(
              icon: Icons.help_outline,
              label: 'Aide & support',
              onTap: () => _showSupportDialog(context),
            ),
            _MenuItem(
              icon: Icons.info_outline,
              label: 'À propos',
              onTap: () => _showAboutDialog(context),
            ),
            if (kDebugMode)
              _MenuItem(
                icon: Icons.science_outlined,
                label: 'Nettoyage démo (debug)',
                onTap: () => context.push('/debug-cleanup'),
              ),

            const SizedBox(height: AppSpacing.xxl),
            // Logout
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: () async {
                  await ref.read(authControllerProvider.notifier).signOut();
                  if (!context.mounted) return;
                  // Le router redirige déjà vers /login quand la session
                  // tombe ; on force la navigation au cas où.
                  context.go('/login');
                  final error = ref.read(authControllerProvider).error;
                  if (error != null) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Déconnexion : $error')),
                    );
                  }
                },
                icon: const Icon(Icons.logout, color: AppColors.error),
                label: const Text(
                  'Se déconnecter',
                  style: TextStyle(color: AppColors.error),
                ),
                style: OutlinedButton.styleFrom(
                  side: const BorderSide(color: AppColors.error),
                  shape: RoundedRectangleBorder(
                    borderRadius: AppRadius.lgAll,
                  ),
                  padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ── Aide & support ──────────────────────────────────────────────────
  void _showSupportDialog(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: AppRadius.lgAll),
        title: const Text('Aide & support', style: AppTextStyles.h4),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Une question, un problème ? Notre équipe vous répond '
              'du lundi au samedi, de 9h à 18h.',
              style:
                  AppTextStyles.bodyMedium.copyWith(color: cs.onSurfaceVariant),
            ),
            const SizedBox(height: AppSpacing.lg),
            ListTile(
              contentPadding: EdgeInsets.zero,
              dense: true,
              leading:
                  const Icon(Icons.email_outlined, color: AppColors.primary),
              title: const Text('support@fixnow.app',
                  style: AppTextStyles.bodyMedium),
              onTap: () => launchUrl(
                Uri(scheme: 'mailto', path: 'support@fixnow.app'),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Fermer'),
          ),
        ],
      ),
    );
  }

  // ── À propos ────────────────────────────────────────────────────────
  void _showAboutDialog(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: AppRadius.lgAll),
        title: const Text('À propos de FixNow', style: AppTextStyles.h4),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(
                    color: AppColors.primary.withValues(alpha: 0.1),
                    borderRadius: AppRadius.mdAll,
                  ),
                  child: const Icon(Icons.handyman_rounded,
                      color: AppColors.primary, size: 28),
                ),
                const SizedBox(width: AppSpacing.md),
                const Expanded(
                  child: Text('FixNow', style: AppTextStyles.h3),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.md),
            const Text(
              'Version 1.0.0',
              style: AppTextStyles.bodySmall,
            ),
            const SizedBox(height: AppSpacing.sm),
            Text(
              'La marketplace locale qui met en relation clients et '
              'professionnels du service à domicile : plomberie, '
              'électricité, menuiserie et plus encore.',
              style:
                  AppTextStyles.bodyMedium.copyWith(color: cs.onSurfaceVariant),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Fermer'),
          ),
        ],
      ),
    );
  }
}

class _MenuItem extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  const _MenuItem({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: ListTile(
        leading:
            Icon(icon, color: Theme.of(context).colorScheme.onSurfaceVariant),
        title: Text(label, style: AppTextStyles.bodyMedium),
        trailing: Icon(Icons.chevron_right_rounded,
            color: Theme.of(context).colorScheme.onSurfaceVariant),
        onTap: onTap,
        shape: RoundedRectangleBorder(borderRadius: AppRadius.lgAll),
      ),
    );
  }
}

class _ProfileStat extends StatelessWidget {
  final String label;
  final String value;
  const _ProfileStat({required this.label, required this.value});

  @override
  Widget build(BuildContext context) => Card(
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.sm),
          child: Column(children: [
            Text(value,
                style: AppTextStyles.h4.copyWith(color: AppColors.primary)),
            Text(label,
                textAlign: TextAlign.center, style: AppTextStyles.caption),
          ]),
        ),
      );
}

class _SettingsSection extends StatelessWidget {
  final String title;
  final List<Widget> children;
  const _SettingsSection({required this.title, required this.children});

  @override
  Widget build(BuildContext context) => Card(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(
                AppSpacing.lg, AppSpacing.lg, AppSpacing.lg, AppSpacing.xs),
            child: Text(title, style: AppTextStyles.h4),
          ),
          ...children,
        ]),
      );
}
