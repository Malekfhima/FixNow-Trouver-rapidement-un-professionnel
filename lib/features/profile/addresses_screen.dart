import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:fixnow/core/theme/app_theme.dart';
import 'package:fixnow/core/widgets/app_alerts.dart';
import 'package:fixnow/features/profile/address_controller.dart';
import 'package:fixnow/features/profile/widgets/add_address_modal.dart';
import 'package:fixnow/features/home/home_controller.dart';
import 'package:fixnow/models/address_model.dart';

class AddressesScreen extends ConsumerStatefulWidget {
  const AddressesScreen({super.key});

  @override
  ConsumerState<AddressesScreen> createState() => _AddressesScreenState();
}

class _AddressesScreenState extends ConsumerState<AddressesScreen> {
  bool _busy = false;

  Future<void> _openForm([Address? address]) async {
    await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (_) => AddAddressModal(address: address),
    );
  }

  Future<void> _delete(Address address) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Supprimer cette adresse ?'),
        content: Text('« ${address.label} » sera supprimée.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(dialogContext, false),
              child: const Text('Annuler')),
          TextButton(
              onPressed: () => Navigator.pop(dialogContext, true),
              child: const Text('Supprimer')),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    await _run(
        () => ref.read(addressControllerProvider).deleteAddress(address));
  }

  Future<void> _run(Future<void> Function() action) async {
    setState(() => _busy = true);
    try {
      await action();
    } catch (error) {
      if (mounted) AppAlerts.fromError(context, error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final profileAsync = ref.watch(userProfileProvider);
    final addresses = profileAsync.value?.addresses ?? const <Address>[];
    final defaultAddress =
        addresses.where((address) => address.isDefault).firstOrNull ??
            (addresses.isEmpty ? null : addresses.first);

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
            icon: const Icon(Icons.arrow_back),
            onPressed: () => Navigator.of(context).maybePop()),
        title: const Text('Adresses & Accès Rapides'),
        actions: [
          IconButton(
            tooltip: 'Ajouter une adresse',
            onPressed: _busy ? null : _openForm,
            icon: const Icon(Icons.add),
          ),
        ],
      ),
      body: profileAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) =>
            Center(child: Text('Impossible de charger les adresses : $error')),
        data: (_) => ListView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          children: [
            Text(
              'Gérez vos lieux d’intervention et instructions d’accès sécurisées pour guider les artisans dès leur arrivée en urgence.',
              style: AppTextStyles.bodyMedium.copyWith(
                  color: Theme.of(context).colorScheme.onSurfaceVariant),
            ),
            const SizedBox(height: AppSpacing.lg),
            if (defaultAddress != null)
              _DefaultAddressCard(
                address: defaultAddress,
                busy: _busy,
                onEdit: () => _openForm(defaultAddress),
                onDelete: () => _delete(defaultAddress),
              ),
            if (addresses.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: AppSpacing.xl),
                child: Text(
                    'Aucune adresse enregistrée. Ajoutez votre premier lieu d’intervention.'),
              ),
            for (var index = 0; index < addresses.length; index++)
              if (!identical(addresses[index], defaultAddress) &&
                  addresses[index] != defaultAddress)
                _SecondaryAddressCard(
                  address: addresses[index],
                  busy: _busy,
                  onEdit: () => _openForm(addresses[index]),
                  onMakeDefault: () => _run(() => ref
                      .read(addressControllerProvider)
                      .setDefaultAddress('$index')),
                  onDelete: () => _delete(addresses[index]),
                ),
            const SizedBox(height: AppSpacing.lg),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(AppSpacing.lg),
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Ajouter rapidement un lieu',
                          style: AppTextStyles.h4),
                      const SizedBox(height: AppSpacing.sm),
                      const TextField(
                        readOnly: true,
                        decoration: InputDecoration(
                          hintText: 'Rechercher une adresse',
                          prefixIcon: Icon(Icons.search),
                          suffixIcon: Icon(Icons.my_location),
                        ),
                      ),
                      const SizedBox(height: AppSpacing.md),
                      SizedBox(
                        width: double.infinity,
                        child: FilledButton.icon(
                          onPressed: _busy ? null : _openForm,
                          icon: const Icon(Icons.add_location_alt_outlined),
                          label:
                              const Text('+ Configurer une nouvelle adresse'),
                        ),
                      ),
                    ]),
              ),
            ),
            const SizedBox(height: AppSpacing.lg),
            Card(
              color: AppColors.accent.withValues(alpha: .09),
              child: const ListTile(
                leading: Icon(Icons.shield_outlined, color: AppColors.accent),
                title: Text('FixCare Safe Access'),
                subtitle: Text(
                    'Vos codes et consignes restent privés dans votre profil et peuvent être retirés à tout moment.'),
              ),
            ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Contacter le gardien si injoignable'),
              subtitle: const Text(
                  'Autorisez l’artisan à sonner à la loge en cas d’urgence.'),
              value: false,
              onChanged: (_) => AppAlerts.info(
                  context, 'Cette préférence sera disponible prochainement.'),
            ),
          ],
        ),
      ),
    );
  }
}

class _DefaultAddressCard extends StatelessWidget {
  final Address address;
  final bool busy;
  final VoidCallback onEdit;
  final VoidCallback onDelete;

  const _DefaultAddressCard({
    required this.address,
    required this.busy,
    required this.onEdit,
    required this.onDelete,
  });

  @override
  Widget build(BuildContext context) {
    final outline = Theme.of(context).colorScheme.outlineVariant;
    return Card(
      shape: RoundedRectangleBorder(
        borderRadius: AppRadius.lgAll,
        side: const BorderSide(color: AppColors.primary, width: 1.2),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Container(
              padding: const EdgeInsets.all(AppSpacing.sm),
              decoration: BoxDecoration(
                  color: AppColors.primaryContainer,
                  borderRadius: AppRadius.mdAll),
              child: const Icon(Icons.home_outlined, color: AppColors.primary),
            ),
            const SizedBox(width: AppSpacing.md),
            Expanded(child: Text(address.label, style: AppTextStyles.h4)),
            const Chip(label: Text('PAR DÉFAUT')),
            PopupMenuButton<String>(
              onSelected: (value) => value == 'edit' ? onEdit() : onDelete(),
              itemBuilder: (_) => const [
                PopupMenuItem(value: 'edit', child: Text('Modifier')),
                PopupMenuItem(value: 'delete', child: Text('Supprimer')),
              ],
            ),
          ]),
          const SizedBox(height: AppSpacing.md),
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Icon(Icons.location_on, color: AppColors.accent),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
                child:
                    Text(address.fullAddress, style: AppTextStyles.bodyMedium)),
          ]),
          if (address.building?.isNotEmpty == true ||
              address.floor?.isNotEmpty == true) ...[
            const SizedBox(height: AppSpacing.md),
            Text(
                '${address.building ?? ''} • ${address.floor ?? ''}${address.hasElevator ? ' • Ascenseur' : ''}',
                style: AppTextStyles.bodySmall),
          ],
          const SizedBox(height: AppSpacing.sm),
          Row(children: [
            Expanded(
                child: _AccessCodeTile(
                    label: 'Digicode',
                    value: address.streetCode ??
                        address.entryCode ??
                        'Non renseigné')),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
                child: _AccessCodeTile(
                    label: 'Interphone',
                    value: address.intercom ?? 'Non renseigné')),
          ]),
          if (address.waterCutoff?.isNotEmpty == true ||
              address.electricalPanel?.isNotEmpty == true) ...[
            const SizedBox(height: AppSpacing.md),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(AppSpacing.md),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.surfaceContainerLow,
                borderRadius: AppRadius.mdAll,
                border: Border.all(color: outline),
              ),
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (address.waterCutoff?.isNotEmpty == true)
                      Text('💧 Arrivée d’eau : ${address.waterCutoff}',
                          style: AppTextStyles.bodySmall),
                    if (address.electricalPanel?.isNotEmpty == true)
                      Text('⚡ Tableau électrique : ${address.electricalPanel}',
                          style: AppTextStyles.bodySmall),
                    if (address.notes?.isNotEmpty == true)
                      Text(address.notes!, style: AppTextStyles.bodySmall),
                  ]),
            ),
          ],
          const SizedBox(height: AppSpacing.md),
          OutlinedButton.icon(
            onPressed: busy ? null : onEdit,
            icon: const Icon(Icons.edit_outlined),
            label: const Text('Modifier les accès'),
          ),
        ]),
      ),
    );
  }
}

class _SecondaryAddressCard extends StatelessWidget {
  final Address address;
  final bool busy;
  final VoidCallback onEdit;
  final VoidCallback onMakeDefault;
  final VoidCallback onDelete;

  const _SecondaryAddressCard({
    required this.address,
    required this.busy,
    required this.onEdit,
    required this.onMakeDefault,
    required this.onDelete,
  });

  @override
  Widget build(BuildContext context) => Card(
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.md),
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              const Icon(Icons.location_on_outlined, color: AppColors.primary),
              const SizedBox(width: AppSpacing.sm),
              Expanded(child: Text(address.label, style: AppTextStyles.h4)),
              Chip(
                  label: Text(address.type == 'office'
                      ? 'Pro'
                      : address.type == 'rental'
                          ? 'Bailleur'
                          : 'Adresse')),
              IconButton(
                onPressed: busy ? null : onDelete,
                tooltip: 'Supprimer',
                icon: const Icon(Icons.delete_outline, color: AppColors.error),
              ),
            ]),
            Text(address.fullAddress, style: AppTextStyles.bodySmall),
            if (address.streetCode?.isNotEmpty == true ||
                address.keyBoxCode?.isNotEmpty == true)
              Text('Accès : ${address.streetCode ?? address.keyBoxCode}',
                  style: AppTextStyles.caption),
            Wrap(spacing: AppSpacing.sm, children: [
              TextButton(
                  onPressed: busy ? null : onEdit,
                  child: const Text('Modifier')),
              TextButton(
                  onPressed: busy ? null : onMakeDefault,
                  child: const Text('Activer par défaut')),
            ]),
          ]),
        ),
      );
}

class _AccessCodeTile extends StatelessWidget {
  final String label;
  final String value;
  const _AccessCodeTile({required this.label, required this.value});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(AppSpacing.md),
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.surfaceContainerLow,
          borderRadius: AppRadius.mdAll,
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(label, style: AppTextStyles.caption),
          Text(value,
              style: AppTextStyles.bodyMedium
                  .copyWith(fontWeight: FontWeight.w600)),
        ]),
      );
}
