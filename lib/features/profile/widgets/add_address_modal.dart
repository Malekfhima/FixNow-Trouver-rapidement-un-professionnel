import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geocoding/geocoding.dart';
import 'package:geolocator/geolocator.dart';
import 'package:fixnow/core/theme/app_theme.dart';
import 'package:fixnow/core/widgets/app_alerts.dart';
import 'package:fixnow/core/widgets/primary_button.dart';
import 'package:fixnow/features/profile/address_controller.dart';
import 'package:fixnow/models/address_model.dart';

class AddAddressModal extends ConsumerStatefulWidget {
  final Address? address;

  const AddAddressModal({super.key, this.address});

  @override
  ConsumerState<AddAddressModal> createState() => _AddAddressModalState();
}

class _AddAddressModalState extends ConsumerState<AddAddressModal> {
  final _formKey = GlobalKey<FormState>();
  late final _label = TextEditingController(text: widget.address?.label);
  late final _fullAddress =
      TextEditingController(text: widget.address?.fullAddress);
  late final _building = TextEditingController(text: widget.address?.building);
  late final _floor = TextEditingController(text: widget.address?.floor);
  late final _streetCode =
      TextEditingController(text: widget.address?.streetCode);
  late final _entryCode =
      TextEditingController(text: widget.address?.entryCode);
  late final _intercom = TextEditingController(text: widget.address?.intercom);
  late final _caretaker =
      TextEditingController(text: widget.address?.caretaker);
  late final _keyBox = TextEditingController(text: widget.address?.keyBoxCode);
  late final _water = TextEditingController(text: widget.address?.waterCutoff);
  late final _electric =
      TextEditingController(text: widget.address?.electricalPanel);
  late final _notes = TextEditingController(text: widget.address?.notes);
  late String _type = widget.address?.type ?? 'home';
  late bool _hasElevator = widget.address?.hasElevator ?? false;
  late bool _hasCaretaker = widget.address?.hasCaretaker ?? false;
  late bool _hasKeyBox = widget.address?.hasKeyBox ?? false;
  late bool _isDefault = widget.address?.isDefault ?? false;
  bool _saving = false;

  @override
  void dispose() {
    for (final controller in [
      _label,
      _fullAddress,
      _building,
      _floor,
      _streetCode,
      _entryCode,
      _intercom,
      _caretaker,
      _keyBox,
      _water,
      _electric,
      _notes,
    ]) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _useGps() async {
    try {
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        throw StateError('Autorisez la localisation pour utiliser le GPS.');
      }
      final position = await Geolocator.getCurrentPosition();
      final placemarks = await Geocoding().placemarkFromCoordinates(
        position.latitude,
        position.longitude,
      );
      if (placemarks.isEmpty) throw StateError('Adresse GPS introuvable.');
      final place = placemarks.first;
      final address = [
        place.street,
        place.postalCode,
        place.locality,
      ].whereType<String>().where((value) => value.trim().isNotEmpty).join(', ');
      if (address.isNotEmpty) setState(() => _fullAddress.text = address);
    } catch (error) {
      if (mounted) AppAlerts.fromError(context, error);
    }
  }

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false) || _saving) return;
    setState(() => _saving = true);
    final address = Address(
      label: _label.text.trim().isEmpty ? _typeLabel : _label.text.trim(),
      fullAddress: _fullAddress.text.trim(),
      type: _type,
      building: _building.text.trim(),
      floor: _floor.text.trim(),
      streetCode: _streetCode.text.trim(),
      entryCode: _entryCode.text.trim(),
      intercom: _intercom.text.trim(),
      caretaker: _caretaker.text.trim(),
      keyBoxCode: _keyBox.text.trim(),
      waterCutoff: _water.text.trim(),
      electricalPanel: _electric.text.trim(),
      notes: _notes.text.trim(),
      hasElevator: _hasElevator,
      hasCaretaker: _hasCaretaker,
      hasKeyBox: _hasKeyBox,
      isDefault: _isDefault,
    );
    try {
      if (widget.address == null) {
        await ref.read(addressControllerProvider).addAddress(address);
      } else {
        await ref
            .read(addressControllerProvider)
            .updateAddress(widget.address!, address);
      }
      if (!mounted) return;
      final messenger = ScaffoldMessenger.of(context);
      Navigator.of(context).pop(true);
      messenger.showSnackBar(
        const SnackBar(content: Text('Adresse enregistrée avec succès.')),
      );
    } catch (error) {
      if (mounted) AppAlerts.fromError(context, error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  String get _typeLabel => switch (_type) {
        'office' => 'Bureau',
        'rental' => 'Locatif',
        'other' => 'Autre',
        _ => 'Domicile',
      };

  Widget _field(
    TextEditingController controller,
    String label, {
    String? Function(String?)? validator,
    int maxLines = 1,
  }) =>
      TextFormField(
        controller: controller,
        validator: validator,
        maxLines: maxLines,
        decoration: InputDecoration(labelText: label),
      );

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return SafeArea(
      child: Padding(
        padding:
            EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
        child: SizedBox(
          height: MediaQuery.sizeOf(context).height * .92,
          child: Column(
            children: [
              AppBar(
                automaticallyImplyLeading: false,
                title: Text(
                    widget.address == null
                        ? 'Nouvelle Adresse & Accès'
                        : 'Modifier l’adresse',
                    style: AppTextStyles.h2),
                leading: IconButton(
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ),
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(AppSpacing.xl),
                  child: Form(
                    key: _formKey,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Container(
                          padding: const EdgeInsets.all(AppSpacing.lg),
                          decoration: BoxDecoration(
                            gradient: LinearGradient(colors: [
                              colors.primaryContainer,
                              colors.primaryContainer.withValues(alpha: .35),
                            ]),
                            borderRadius: AppRadius.lgAll,
                          ),
                          child: const Row(children: [
                            Icon(Icons.bolt, color: AppColors.primary),
                            SizedBox(width: AppSpacing.sm),
                            Expanded(
                                child: Text(
                                    'Des accès précis aident l’artisan à intervenir plus rapidement.')),
                            Text('24/7',
                                style: TextStyle(
                                    color: AppColors.error,
                                    fontWeight: FontWeight.bold)),
                          ]),
                        ),
                        const SizedBox(height: AppSpacing.lg),
                        SegmentedButton<String>(
                          segments: const [
                            ButtonSegment(
                                value: 'home', label: Text('Domicile')),
                            ButtonSegment(
                                value: 'office', label: Text('Bureau')),
                            ButtonSegment(
                                value: 'rental', label: Text('Locatif')),
                            ButtonSegment(value: 'other', label: Text('Autre')),
                          ],
                          selected: {_type},
                          showSelectedIcon: false,
                          onSelectionChanged: (selection) =>
                              setState(() => _type = selection.first),
                        ),
                        const SizedBox(height: AppSpacing.md),
                        _field(_label, 'Libellé personnalisé (facultatif)'),
                        _field(_fullAddress, 'Adresse complète',
                            validator: (v) => (v == null || v.trim().isEmpty)
                                ? 'Adresse obligatoire'
                                : null),
                        Align(
                          alignment: Alignment.centerLeft,
                          child: OutlinedButton.icon(
                            onPressed: _useGps,
                            icon: const Icon(Icons.my_location),
                            label:
                                const Text('Utiliser ma position GPS exacte'),
                          ),
                        ),
                        Container(
                          height: 90,
                          margin: const EdgeInsets.symmetric(
                              vertical: AppSpacing.md),
                          decoration: BoxDecoration(
                            color: colors.primaryContainer,
                            borderRadius: AppRadius.mdAll,
                          ),
                          child: const Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(Icons.location_on,
                                    color: AppColors.accent),
                                SizedBox(width: AppSpacing.sm),
                                Text('Aperçu de l’adresse • position vérifiée'),
                              ]),
                        ),
                        Row(children: [
                          Expanded(
                              child: _field(_building, 'Bâtiment / escalier')),
                          const SizedBox(width: AppSpacing.md),
                          Expanded(child: _field(_floor, 'Étage / porte')),
                        ]),
                        SwitchListTile(
                          contentPadding: EdgeInsets.zero,
                          title: const Text('Présence d’un ascenseur'),
                          value: _hasElevator,
                          onChanged: (value) =>
                              setState(() => _hasElevator = value),
                        ),
                        const SizedBox(height: AppSpacing.md),
                        const Text('Codes & accès', style: AppTextStyles.h4),
                        Row(children: [
                          Expanded(child: _field(_streetCode, 'Digicode rue')),
                          const SizedBox(width: AppSpacing.md),
                          Expanded(child: _field(_entryCode, 'Digicode sas')),
                        ]),
                        _field(_intercom, 'Nom sur l’interphone'),
                        SwitchListTile(
                          contentPadding: EdgeInsets.zero,
                          title: const Text('Gardien / loge'),
                          value: _hasCaretaker,
                          onChanged: (value) =>
                              setState(() => _hasCaretaker = value),
                        ),
                        if (_hasCaretaker)
                          _field(_caretaker, 'Nom ou numéro de la loge'),
                        SwitchListTile(
                          contentPadding: EdgeInsets.zero,
                          title: const Text('Boîte à clés sécurisée'),
                          value: _hasKeyBox,
                          onChanged: (value) =>
                              setState(() => _hasKeyBox = value),
                        ),
                        if (_hasKeyBox)
                          _field(_keyBox, 'Code de la boîte à clés'),
                        const SizedBox(height: AppSpacing.md),
                        Card(
                          color: colors.primaryContainer.withValues(alpha: .55),
                          child: Padding(
                            padding: const EdgeInsets.all(AppSpacing.md),
                            child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const ListTile(
                                    contentPadding: EdgeInsets.zero,
                                    leading: Icon(Icons.build,
                                        color: AppColors.primary),
                                    title: Text('Consignes techniques'),
                                    subtitle: Text('Spécial artisans'),
                                  ),
                                  _field(_water,
                                      'Arrivée d’eau générale (ex. sous l’évier)'),
                                  _field(_electric,
                                      'Disjoncteur / tableau électrique'),
                                  _field(_notes,
                                      'Stationnement et précisions d’accès',
                                      maxLines: 3),
                                ]),
                          ),
                        ),
                        SwitchListTile(
                          contentPadding: EdgeInsets.zero,
                          title: const Text('Adresse principale par défaut'),
                          value: _isDefault,
                          onChanged: (value) =>
                              setState(() => _isDefault = value),
                        ),
                        const ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: Icon(Icons.shield_outlined,
                              color: AppColors.primary),
                          title: Text('FixCare Safe Access'),
                          subtitle: Text(
                              'Les codes d’accès restent privés et sont partagés uniquement lorsque nécessaire à l’intervention.'),
                        ),
                        PrimaryButton(
                          label: 'Enregistrer cette adresse d’intervention',
                          isLoading: _saving,
                          onPressed: _save,
                        ),
                        TextButton(
                          onPressed: () => Navigator.of(context).pop(),
                          child: const Text('Annuler les modifications'),
                        ),
                      ],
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
}
