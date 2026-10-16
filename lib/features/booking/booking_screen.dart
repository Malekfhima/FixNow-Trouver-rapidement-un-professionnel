import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:fixnow/core/constants/app_constants.dart';
import 'package:fixnow/core/theme/app_theme.dart';
import 'package:fixnow/core/utils/validators.dart';
import 'package:fixnow/core/widgets/app_alerts.dart';
import 'package:fixnow/core/widgets/app_avatar.dart';
import 'package:fixnow/core/widgets/primary_button.dart';
import 'package:fixnow/features/booking/booking_controller.dart';
import 'package:fixnow/features/home/home_controller.dart';
import 'package:fixnow/features/professional_profile/pro_profile_controller.dart';
import 'package:fixnow/models/address_model.dart';

class BookingScreen extends ConsumerStatefulWidget {
  final String? requestId;
  final String? proId;
  const BookingScreen({super.key, this.requestId, this.proId});

  @override
  ConsumerState<BookingScreen> createState() => _BookingScreenState();
}

class _BookingScreenState extends ConsumerState<BookingScreen> {
  final _formKey = GlobalKey<FormState>();
  final _descriptionController = TextEditingController();
  final _addressController = TextEditingController();
  final _accessController = TextEditingController();
  final _priceController = TextEditingController();
  final List<XFile> _photos = [];
  String _category = 'plomberie';
  String _categoryLabel = 'Fuite d’eau urgente';
  DateTime? _selectedDate;
  Address? _selectedAddress;
  bool _urgent = true;

  String? _selectedProId() {
    try {
      return GoRouterState.of(context).uri.queryParameters['proId'] ??
          widget.proId;
    } on GoError {
      return null;
    }
  }

  static const _categories = <String, String>{
    'Fuite d’eau urgente': 'plomberie',
    'Canalisation bouchée': 'plomberie',
    'Robinetterie': 'plomberie',
    'Chauffe-eau': 'plomberie',
    'Autre': 'general',
  };

  @override
  void initState() {
    super.initState();
    final addresses = ref.read(userProfileProvider).value?.addresses ??
        const <Address>[];
    _selectedAddress = addresses.where((item) => item.isDefault).firstOrNull ??
        (addresses.isEmpty ? null : addresses.first);
    _addressController.text = _selectedAddress?.fullAddress ?? '';
  }

  @override
  void dispose() {
    _descriptionController.dispose();
    _addressController.dispose();
    _accessController.dispose();
    _priceController.dispose();
    super.dispose();
  }

  Future<void> _pickPhotos() async {
    final left = AppConstants.maxPhotosPerRequest - _photos.length;
    if (left <= 0) return;
    final picked = await ImagePicker().pickMultiImage(
      maxWidth: 1920,
      maxHeight: 1920,
      imageQuality: 80,
      limit: left,
    );
    if (picked.isEmpty || !mounted) return;
    final valid = <XFile>[];
    for (final file in picked.take(left)) {
      if (await file.length() > 5 * 1024 * 1024) {
        if (mounted) {
          AppAlerts.info(context, 'Chaque photo doit faire 5 Mo maximum.');
        }
        continue;
      }
      valid.add(file);
    }
    if (mounted) setState(() => _photos.addAll(valid));
  }

  Future<void> _selectDateTime() async {
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: _selectedDate ?? now.add(const Duration(days: 1)),
      firstDate: now,
      lastDate: now.add(const Duration(days: 365)),
    );
    if (date == null || !mounted) return;
    final time = await showTimePicker(
      context: context,
      initialTime: _selectedDate == null
          ? const TimeOfDay(hour: 9, minute: 0)
          : TimeOfDay.fromDateTime(_selectedDate!),
    );
    if (time != null) {
      setState(() => _selectedDate =
          DateTime(date.year, date.month, date.day, time.hour, time.minute));
    }
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final proId = _selectedProId();
    if (proId == null || proId.isEmpty) {
      AppAlerts.error(context, 'Aucun professionnel sélectionné');
      return;
    }
    final access = _accessController.text.trim();
    final address = [
      _addressController.text.trim(),
      if (access.isNotEmpty) 'Accès : $access',
      if (_selectedAddress?.notes?.trim().isNotEmpty == true)
        _selectedAddress!.notes!,
    ].join('\n');
    await ref.read(bookingControllerProvider.notifier).submitRequest(
          proId: proId,
          categoryId: _category,
          description: _descriptionController.text.trim(),
          address: address,
          scheduledDate: _urgent ? null : _selectedDate,
          budget: double.tryParse(_priceController.text.replaceAll(',', '.')),
          photos: _photos,
        );
    if (!mounted) return;
    final state = ref.read(bookingControllerProvider);
    if (state.isSuccess) {
      AppAlerts.success(context, 'Demande envoyée au professionnel');
      context.go('/orders');
    } else if (state.error != null) {
      AppAlerts.error(context, state.error!);
    }
  }

  @override
  Widget build(BuildContext context) {
    final proId = _selectedProId();
    final pro =
        proId == null ? null : ref.watch(proByIdProvider(proId)).value;
    final addresses = ref.watch(userProfileProvider).value?.addresses ??
        const <Address>[];
    final state = ref.watch(bookingControllerProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Réserver un service'),
        leading: IconButton(
            onPressed: () => context.pop(), icon: const Icon(Icons.arrow_back)),
      ),
      body: Form(
        key: _formKey,
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(
              AppSpacing.lg, AppSpacing.md, AppSpacing.lg, 120),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const _BookingProgress(),
              const SizedBox(height: AppSpacing.sm),
              Text('Étape 2/3 • Précisez votre besoin pour un chiffrage exact',
                  style: AppTextStyles.bodySmall.copyWith(
                      color: Theme.of(context).colorScheme.onSurfaceVariant)),
              const SizedBox(height: AppSpacing.lg),
              _SectionCard(
                title: 'Votre professionnel',
                child: Row(children: [
                  AppAvatar(url: pro?.avatarUrl, radius: 28),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                      child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                        Text(pro?.name ?? 'Chargement du professionnel…',
                            style: AppTextStyles.h4),
                        const SizedBox(height: 3),
                        Text(
                            pro == null
                                ? 'Profil en cours de chargement'
                                : '${pro.ratingAvg.toStringAsFixed(1)} ★ • ${pro.hourlyRate.toStringAsFixed(0)} TND/h',
                            style: AppTextStyles.bodySmall),
                        const SizedBox(height: 3),
                        const Text('Profil professionnel FixNow',
                            style: AppTextStyles.caption),
                      ])),
                  const Icon(Icons.verified_outlined, color: AppColors.primary),
                ]),
              ),
              const SizedBox(height: AppSpacing.lg),
              const Text('Quel est le problème ?', style: AppTextStyles.h3),
              const SizedBox(height: AppSpacing.sm),
              SizedBox(
                height: 48,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  children: _categories.entries.map((entry) {
                    final selected = _categoryLabel == entry.key;
                    return Padding(
                      padding: const EdgeInsets.only(right: AppSpacing.sm),
                      child: FilterChip(
                        label: Text(entry.key),
                        selected: selected,
                        onSelected: (_) => setState(() {
                          _categoryLabel = entry.key;
                          _category = entry.value;
                        }),
                      ),
                    );
                  }).toList(),
                ),
              ),
              const SizedBox(height: AppSpacing.md),
              TextFormField(
                controller: _descriptionController,
                minLines: 4,
                maxLines: 6,
                maxLength: 500,
                validator: (value) =>
                    Validators.minLength(value, 10, 'La description'),
                decoration: const InputDecoration(
                  hintText: 'Décrivez précisément les symptômes observés…',
                  alignLabelWithHint: true,
                  counterText: '',
                ),
              ),
              Align(
                alignment: Alignment.centerRight,
                child: ValueListenableBuilder<TextEditingValue>(
                  valueListenable: _descriptionController,
                  builder: (_, value, __) => Text('${value.text.length}/500',
                      style: AppTextStyles.caption),
                ),
              ),
              const SizedBox(height: AppSpacing.md),
              OutlinedButton.icon(
                onPressed: () => AppAlerts.info(context,
                    'La note vocale sera disponible dans une prochaine mise à jour.'),
                icon: const Icon(Icons.mic_none),
                label: const Text('Ajouter une note vocale (optionnel)'),
              ),
              const SizedBox(height: AppSpacing.lg),
              _SectionCard(
                title: 'Photos du problème',
                trailing: Text(
                    '${_photos.length}/${AppConstants.maxPhotosPerRequest} • Max 5 Mo'),
                child: Wrap(
                    spacing: AppSpacing.sm,
                    runSpacing: AppSpacing.sm,
                    children: [
                      for (var index = 0; index < _photos.length; index++)
                        Stack(children: [
                          ClipRRect(
                            borderRadius: AppRadius.mdAll,
                            child: _PickedThumb(
                                file: _photos[index], width: 76, height: 76),
                          ),
                          Positioned(
                            right: 0,
                            top: 0,
                            child: IconButton.filled(
                              constraints: const BoxConstraints.tightFor(
                                  width: 28, height: 28),
                              padding: EdgeInsets.zero,
                              style: IconButton.styleFrom(
                                  backgroundColor: AppColors.error),
                              onPressed: () =>
                                  setState(() => _photos.removeAt(index)),
                              icon: const Icon(Icons.close, size: 17),
                            ),
                          ),
                        ]),
                      if (_photos.length < AppConstants.maxPhotosPerRequest)
                        OutlinedButton(
                          style: OutlinedButton.styleFrom(
                              fixedSize: const Size(76, 76),
                              padding: EdgeInsets.zero),
                          onPressed: _pickPhotos,
                          child: const Icon(Icons.add_a_photo_outlined),
                        ),
                    ]),
              ),
              const SizedBox(height: AppSpacing.lg),
              const Text('Adresse d’intervention', style: AppTextStyles.h3),
              const SizedBox(height: AppSpacing.sm),
              if (addresses.isNotEmpty)
                Wrap(
                    spacing: AppSpacing.sm,
                    children: addresses
                        .map((address) => ChoiceChip(
                              label: Text(address.label.isEmpty
                                  ? 'Adresse'
                                  : address.label),
                              selected: address == _selectedAddress,
                              onSelected: (_) => setState(() {
                                _selectedAddress = address;
                                _addressController.text = address.fullAddress;
                                _accessController.text = [
                                  address.building,
                                  address.floor,
                                  address.streetCode,
                                  address.intercom,
                                ]
                                    .where((value) =>
                                        value?.trim().isNotEmpty == true)
                                    .join(', ');
                              }),
                            ))
                        .toList()),
              TextFormField(
                controller: _addressController,
                validator: (value) => Validators.required(value, 'L’adresse'),
                decoration: const InputDecoration(
                    labelText: 'Adresse complète',
                    prefixIcon: Icon(Icons.location_on_outlined)),
              ),
              const SizedBox(height: AppSpacing.sm),
              TextFormField(
                controller: _accessController,
                decoration: const InputDecoration(
                  labelText: 'Étage, bâtiment, digicode (facultatif)',
                  prefixIcon: Icon(Icons.door_front_door_outlined),
                ),
              ),
              const SizedBox(height: AppSpacing.lg),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                value: _urgent,
                onChanged: (value) => setState(() {
                  _urgent = value;
                  if (value) _selectedDate = null;
                }),
                title: const Text('⚡ Urgence immédiate'),
                subtitle: const Text(
                    'Arrivée estimée selon la disponibilité du professionnel'),
              ),
              if (!_urgent)
                OutlinedButton.icon(
                  onPressed: _selectDateTime,
                  icon: const Icon(Icons.calendar_month_outlined),
                  label: Text(_selectedDate == null
                      ? 'Choisir une date et une heure'
                      : DateFormat('dd/MM/yyyy à HH:mm')
                          .format(_selectedDate!)),
                ),
              if (!_urgent && _selectedDate == null)
                const Text('Choisissez un créneau pour continuer.',
                    style: TextStyle(color: AppColors.error)),
              const SizedBox(height: AppSpacing.lg),
              const _EstimateCard(),
              const SizedBox(height: AppSpacing.lg),
              TextFormField(
                controller: _priceController,
                keyboardType:
                    const TextInputType.numberWithOptions(decimal: true),
                validator: (value) {
                  if (value == null || value.trim().isEmpty) return null;
                  final amount = double.tryParse(value.replaceAll(',', '.'));
                  return amount == null || amount <= 0
                      ? 'Entrez un montant positif'
                      : null;
                },
                decoration: const InputDecoration(
                    labelText: 'Budget estimé (TND, optionnel)',
                    prefixIcon: Icon(Icons.payments_outlined)),
              ),
            ],
          ),
        ),
      ),
      bottomNavigationBar: BottomAppBar(
        child: Row(children: [
          const Expanded(
            flex: 1,
            child: Text('Dès 45 TND', style: AppTextStyles.h4),
          ),
          Expanded(
            flex: 2,
            child: PrimaryButton(
              label: 'Confirmer la demande',
              isLoading: state.isLoading,
              onPressed: !_urgent && _selectedDate == null ? null : _submit,
            ),
          ),
        ]),
      ),
    );
  }
}

class _BookingProgress extends StatelessWidget {
  const _BookingProgress();

  @override
  Widget build(BuildContext context) => Row(children: [
        const _Step(label: 'Diagnostic', done: true),
        Expanded(child: Container(height: 2, color: AppColors.primary)),
        const _Step(label: 'Détails & Photos', active: true),
        Expanded(
            child: Container(
                height: 2,
                color: Theme.of(context).colorScheme.outlineVariant)),
        const _Step(label: 'Créneau & Validation'),
      ]);
}

class _Step extends StatelessWidget {
  final String label;
  final bool done;
  final bool active;
  const _Step({required this.label, this.done = false, this.active = false});

  @override
  Widget build(BuildContext context) => SizedBox(
        width: 82,
        child: Column(children: [
          CircleAvatar(
            radius: 13,
            backgroundColor: active || done
                ? AppColors.primary
                : Theme.of(context).colorScheme.surfaceContainerHighest,
            child: Icon(
                done
                    ? Icons.check
                    : active
                        ? Icons.edit
                        : Icons.circle,
                size: 14,
                color: active || done
                    ? Colors.white
                    : Theme.of(context).colorScheme.onSurfaceVariant),
          ),
          const SizedBox(height: 4),
          Text(label,
              textAlign: TextAlign.center,
              style: AppTextStyles.caption.copyWith(
                color: active
                    ? AppColors.primary
                    : Theme.of(context).colorScheme.onSurfaceVariant,
                fontWeight: active ? FontWeight.w700 : FontWeight.normal,
              )),
        ]),
      );
}

class _SectionCard extends StatelessWidget {
  final String title;
  final Widget child;
  final Widget? trailing;
  const _SectionCard({required this.title, required this.child, this.trailing});

  @override
  Widget build(BuildContext context) => Card(
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.md),
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(child: Text(title, style: AppTextStyles.h4)),
              if (trailing != null) Flexible(child: trailing!),
            ]),
            const SizedBox(height: AppSpacing.md),
            child,
          ]),
        ),
      );
}

class _EstimateCard extends StatelessWidget {
  const _EstimateCard();
  @override
  Widget build(BuildContext context) => Card(
        color: Theme.of(context)
            .colorScheme
            .primaryContainer
            .withValues(alpha: .35),
        child: const Padding(
          padding: EdgeInsets.all(AppSpacing.lg),
          child: Column(children: [
            _EstimateRow(label: 'Diagnostic & déplacement', amount: '35 TND'),
            _EstimateRow(label: 'Main d’œuvre · 1ère heure', amount: '45 TND'),
            _EstimateRow(label: 'Pièces', amount: 'Sur devis'),
            Divider(),
            _EstimateRow(
                label: 'Base estimative', amount: 'Dès 45 TND', strong: true),
            SizedBox(height: AppSpacing.sm),
            Text(
                'Aucun paiement en ligne. Le règlement se fait auprès de '
                'l’artisan après validation du devis et des travaux.',
                style: AppTextStyles.caption),
          ]),
        ),
      );
}

class _EstimateRow extends StatelessWidget {
  final String label;
  final String amount;
  final bool strong;
  const _EstimateRow(
      {required this.label, required this.amount, this.strong = false});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(children: [
          Expanded(
              child: Text(label,
                  style: strong
                      ? AppTextStyles.bodyMedium
                          .copyWith(fontWeight: FontWeight.bold)
                      : AppTextStyles.bodySmall)),
          Text(amount,
              style: strong
                  ? AppTextStyles.bodyMedium
                      .copyWith(fontWeight: FontWeight.bold)
                  : AppTextStyles.bodySmall),
        ]),
      );
}

class _PickedThumb extends StatelessWidget {
  final XFile file;
  final double width;
  final double height;
  const _PickedThumb(
      {required this.file, required this.width, required this.height});
  @override
  Widget build(BuildContext context) => FutureBuilder<Uint8List>(
        future: file.readAsBytes(),
        builder: (context, snapshot) {
          if (snapshot.hasData) {
            return Image.memory(snapshot.data!,
                width: width, height: height, fit: BoxFit.cover);
          }
          return SizedBox(
              width: width,
              height: height,
              child: const Center(
                  child: CircularProgressIndicator(strokeWidth: 2)));
        },
      );
}
