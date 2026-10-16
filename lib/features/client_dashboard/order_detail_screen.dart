import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_map/flutter_map.dart' as fm;
import 'package:geocoding/geocoding.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';

import 'package:fixnow/core/theme/app_theme.dart';
import 'package:fixnow/core/services/error_mapper.dart';
import 'package:fixnow/core/widgets/app_alerts.dart';
import 'package:fixnow/core/widgets/app_avatar.dart';
import 'package:fixnow/core/widgets/request_photo_gallery.dart';
import 'package:fixnow/core/widgets/skeleton.dart';
import 'package:fixnow/models/service_request_model.dart';
import 'package:fixnow/services/firebase_auth_service.dart';
import 'package:fixnow/services/firestore_service.dart';
import 'package:fixnow/features/professional_profile/pro_profile_controller.dart';
import 'package:fixnow/models/professional_model.dart';
import 'package:fixnow/models/service_request_state_machine.dart';

/// Détail d'une demande de service, ouvert depuis une notification push
/// (`newRequest` → route `/orders/{requestId}`).
///
/// Affiche la demande (statut, description, date, devis du pro) et les
/// actions client autorisées par la machine à états des règles Firestore :
/// accepter un devis reçu (quoted → accepted) ou annuler (→ cancelled).
class OrdersDetailScreen extends ConsumerStatefulWidget {
  final String requestId;
  const OrdersDetailScreen({super.key, required this.requestId});

  @override
  ConsumerState<OrdersDetailScreen> createState() => _OrdersDetailScreenState();
}

class _OrdersDetailScreenState extends ConsumerState<OrdersDetailScreen> {
  bool _acting = false;

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(currentUserProvider);
    if (user == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    final requestAsync = ref.watch(_requestProvider(widget.requestId));
    final proId = requestAsync.value?.proId;
    final proAsync = proId == null
        ? const AsyncValue<Professional?>.data(null)
        : ref.watch(proLiveTrackingProvider(proId));

    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      appBar: AppBar(
        title: const Text('Suivi d’intervention'),
        backgroundColor: Colors.transparent,
        elevation: 0,
        foregroundColor: Theme.of(context).colorScheme.onSurface,
      ),
      body: requestAsync.when(
        loading: () => const RequestCardSkeletonList(
          padding: EdgeInsets.all(AppSpacing.lg),
          spacing: AppSpacing.md,
        ),
        error: (e, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(AppSpacing.xl),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.error_outline_rounded,
                    size: 64, color: AppColors.error),
                const SizedBox(height: AppSpacing.lg),
                Text(ErrorMapper.message(e), textAlign: TextAlign.center),
                const SizedBox(height: AppSpacing.lg),
                FilledButton.icon(
                  onPressed: () => ref.invalidate(_requestProvider),
                  icon: const Icon(Icons.refresh_rounded, size: 18),
                  label: const Text('Réessayer'),
                ),
              ],
            ),
          ),
        ),
        data: (request) {
          if (request == null) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.receipt_long_rounded,
                      size: 64, color: AppColors.warning),
                  const SizedBox(height: AppSpacing.lg),
                  Text('Demande introuvable',
                      style: AppTextStyles.h4.copyWith(
                          color:
                              Theme.of(context).colorScheme.onSurfaceVariant)),
                ],
              ),
            );
          }
          return _RequestDetail(
            request: request,
            pro: proAsync.value,
            acting: _acting,
            onAcceptQuote: () =>
                _transition(request, ServiceRequestStatus.accepted),
            onDecline: () =>
                _transition(request, ServiceRequestStatus.cancelled),
            onEdit: request.status == ServiceRequestStatus.pending
                ? () => _editRequest(request)
                : null,
          );
        },
      ),
    );
  }

  Future<void> _transition(
    ServiceRequest request,
    ServiceRequestStatus target,
  ) async {
    if (_acting) return;
    setState(() => _acting = true);
    try {
      await ref
          .read(firestoreServiceProvider)
          .updateRequestStatus(request.id, target);
      if (!mounted) return;
      AppAlerts.success(
          context,
          target == ServiceRequestStatus.accepted
              ? 'Devis accepté'
              : 'Demande annulée');
      // Devis accepté : on reste sur l'écran pour afficher l'état mis à jour.
      if (target != ServiceRequestStatus.accepted) context.go('/orders');
    } catch (e) {
      if (!mounted) return;
      AppAlerts.error(context, ErrorMapper.message(e));
    } finally {
      if (mounted) setState(() => _acting = false);
    }
  }

  /// Modifie une demande EN ATTENTE (description, adresse, date) —
  /// mise à jour autorisée par les règles Firestore (statut inchangé).
  Future<void> _editRequest(ServiceRequest request) async {
    final descriptionController =
        TextEditingController(text: request.description);
    final addressController = TextEditingController(text: request.address);
    DateTime? scheduledDate = request.scheduledDate;
    final formKey = GlobalKey<FormState>();

    final saved = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (dialogContext, setDialogState) => AlertDialog(
          title: const Text('Modifier la demande'),
          content: Form(
            key: formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextFormField(
                  controller: descriptionController,
                  maxLines: 3,
                  decoration: const InputDecoration(labelText: 'Description'),
                  validator: (v) => (v == null || v.trim().length < 10)
                      ? '10 caractères minimum'
                      : null,
                ),
                const SizedBox(height: AppSpacing.md),
                TextFormField(
                  controller: addressController,
                  decoration: const InputDecoration(labelText: 'Adresse'),
                  validator: (v) => (v == null || v.trim().isEmpty)
                      ? 'Adresse requise'
                      : null,
                ),
                const SizedBox(height: AppSpacing.md),
                OutlinedButton.icon(
                  onPressed: () async {
                    final picked = await showDatePicker(
                      context: dialogContext,
                      initialDate: scheduledDate ??
                          DateTime.now().add(const Duration(days: 1)),
                      firstDate: DateTime.now(),
                      lastDate: DateTime.now().add(const Duration(days: 365)),
                    );
                    if (picked != null) {
                      setDialogState(() => scheduledDate = picked);
                    }
                  },
                  icon: const Icon(Icons.calendar_today_outlined, size: 18),
                  label: Text(scheduledDate == null
                      ? 'Date (optionnelle)'
                      : 'Le ${scheduledDate!.day}/${scheduledDate!.month}/${scheduledDate!.year}'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext, false),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: () {
                if (formKey.currentState?.validate() ?? false) {
                  Navigator.pop(dialogContext, true);
                }
              },
              child: const Text('Enregistrer'),
            ),
          ],
        ),
      ),
    );

    if (saved != true || !mounted) return;

    setState(() => _acting = true);
    try {
      // Uniquement les champs autorisés au client par les règles
      // (description, address, scheduledDate) — statut inchangé.
      await ref.read(firestoreServiceProvider).updateServiceRequest(
        request.id,
        {
          'description': descriptionController.text.trim(),
          'address': addressController.text.trim(),
          'scheduledDate': scheduledDate,
        },
      );
      if (!mounted) return;
      AppAlerts.success(context, 'Demande modifiée');
    } catch (e) {
      if (!mounted) return;
      AppAlerts.error(context, ErrorMapper.message(e));
    } finally {
      if (mounted) setState(() => _acting = false);
    }
  }
}

/// Streams the request document (null when missing or unreadable).
final _requestProvider = StreamProvider.family
    .autoDispose<ServiceRequest?, String>((ref, requestId) {
  return ref.watch(firestoreServiceProvider).requestStream(requestId);
});

class _RequestDetail extends StatelessWidget {
  final ServiceRequest request;
  final Professional? pro;
  final bool acting;
  final VoidCallback onAcceptQuote;
  final VoidCallback onDecline;
  final VoidCallback? onEdit;

  const _RequestDetail({
    required this.request,
    required this.pro,
    required this.acting,
    required this.onAcceptQuote,
    required this.onDecline,
    this.onEdit,
  });

  @override
  Widget build(BuildContext context) {
    final statusLabel = switch (request.status) {
      ServiceRequestStatus.pending => 'En attente de réponse',
      ServiceRequestStatus.accepted => 'Devis accepté',
      ServiceRequestStatus.quoted => 'Devis reçu',
      ServiceRequestStatus.inProgress => 'Intervention en cours',
      ServiceRequestStatus.completed => 'Prestation terminée',
      ServiceRequestStatus.declined => 'Refusée par le pro',
      ServiceRequestStatus.cancelled => 'Annulée',
    };

    return ListView(
      padding: const EdgeInsets.all(AppSpacing.lg),
      children: [
        _TrackingMapCard(request: request, pro: pro),
        const SizedBox(height: AppSpacing.md),
        _OrderTrackingTimeline(
            status: request.status, createdAt: request.createdAt),
        const SizedBox(height: AppSpacing.md),
        Container(
          padding: const EdgeInsets.all(AppSpacing.lg),
          decoration: BoxDecoration(
            color: Theme.of(context).colorScheme.surface,
            borderRadius: AppRadius.lgAll,
            border:
                Border.all(color: Theme.of(context).colorScheme.outlineVariant),
            boxShadow: AppShadows.sm,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  AppAvatar(
                    url: pro?.avatarUrl,
                    radius: 24,
                    foregroundColor: AppColors.primary,
                  ),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(pro?.name ?? 'Professionnel',
                            style: AppTextStyles.bodyMedium
                                .copyWith(fontWeight: FontWeight.w700)),
                        Text(statusLabel,
                            style: AppTextStyles.caption.copyWith(
                                color: Theme.of(context)
                                    .colorScheme
                                    .onSurfaceVariant)),
                      ],
                    ),
                  ),
                  if (pro != null)
                    IconButton(
                      tooltip: 'Contacter le professionnel',
                      onPressed: () =>
                          context.push('/chat/new?proId=${pro!.uid}'),
                      icon: const Icon(Icons.chat_bubble_outline,
                          color: AppColors.primary),
                    ),
                ],
              ),
              const SizedBox(height: AppSpacing.md),
              Row(children: [
                const Icon(Icons.verified_outlined,
                    color: AppColors.primary, size: 18),
                const SizedBox(width: AppSpacing.xs),
                const Text('Profil FixNow', style: AppTextStyles.caption),
                const Spacer(),
                if ((pro?.ratingAvg ?? 0) > 0)
                  Text('${pro!.ratingAvg.toStringAsFixed(1)} ★',
                      style: AppTextStyles.bodySmall),
              ]),
              const SizedBox(height: AppSpacing.md),
              Text(
                  'Commande #CMD-${request.id.substring(0, request.id.length > 6 ? 6 : request.id.length).toUpperCase()}',
                  style: AppTextStyles.caption
                      .copyWith(fontWeight: FontWeight.w700)),
              const SizedBox(height: AppSpacing.xs),
              Chip(
                label: Text(request.categoryId.isEmpty
                    ? 'Intervention'
                    : request.categoryId),
                visualDensity: VisualDensity.compact,
              ),
              Text(request.description,
                  style: AppTextStyles.bodyMedium,
                  maxLines: 6,
                  overflow: TextOverflow.ellipsis),
              if (request.photos.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.md),
                RequestPhotoGallery(photoUrls: request.photos),
              ],
              if (request.scheduledDate != null) ...[
                const SizedBox(height: AppSpacing.sm),
                Text(
                  'Intervention prévue le '
                  '${request.scheduledDate!.day}/${request.scheduledDate!.month}/${request.scheduledDate!.year}',
                  style: AppTextStyles.caption.copyWith(
                      color: Theme.of(context).colorScheme.onSurfaceVariant),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),

        // Devis (champ `price` réservé au pro, jamais écrit par le client).
        if (request.price != null)
          Container(
            padding: const EdgeInsets.all(AppSpacing.lg),
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.surface,
              borderRadius: AppRadius.lgAll,
              border: Border.all(
                  color: Theme.of(context).colorScheme.outlineVariant),
              boxShadow: AppShadows.sm,
            ),
            child: Row(
              children: [
                const Icon(Icons.request_quote_rounded,
                    color: AppColors.primary),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Text('Devis : ${request.price!.toStringAsFixed(0)} TND',
                      style: AppTextStyles.bodyMedium
                          .copyWith(fontWeight: FontWeight.w700)),
                ),
              ],
            ),
          ),
        if (request.price != null) const SizedBox(height: AppSpacing.md),

        // No payment provider is currently integrated; never present legacy
        // payment fields as proof that a transaction actually occurred.
        if (request.price != null &&
            (request.status == ServiceRequestStatus.accepted ||
                request.status == ServiceRequestStatus.inProgress ||
                request.status == ServiceRequestStatus.completed)) ...[
          Container(
            padding: const EdgeInsets.all(AppSpacing.md),
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.surface,
              borderRadius: AppRadius.mdAll,
              border: Border.all(
                color: Theme.of(context).colorScheme.outlineVariant,
              ),
            ),
            child: const Row(
              children: [
                Icon(Icons.info_outline_rounded, size: 20),
                SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Text(
                    'Le paiement en ligne n’est pas disponible. '
                    'Convenez du règlement directement avec le professionnel.',
                    style: AppTextStyles.bodySmall,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.md),
        ],

        // Actions client : accepter un devis reçu ou annuler une demande
        // en attente (transitions autorisées par les règles Firestore).
        if (request.canBeCancelledByClient ||
            request.status == ServiceRequestStatus.quoted)
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: acting || !request.canBeCancelledByClient
                      ? null
                      : onDecline,
                  child: Text(request.canBeCancelledByClient
                      ? 'Annuler sans frais'
                      : 'Annulation indisponible'),
                ),
              ),
              if (request.status == ServiceRequestStatus.pending &&
                  onEdit != null) ...[
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: OutlinedButton(
                    onPressed: acting ? null : onEdit,
                    child: const Text('Modifier'),
                  ),
                ),
              ],
              if (request.status == ServiceRequestStatus.quoted) ...[
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: FilledButton(
                    onPressed: acting ? null : onAcceptQuote,
                    child: const Text('Accepter le devis'),
                  ),
                ),
              ],
            ],
          ),
      ],
    );
  }
}

final _destinationCoordinatesProvider =
    FutureProvider.autoDispose.family<LatLng?, String>((ref, address) async {
  final normalizedAddress = address.trim();
  if (normalizedAddress.isEmpty) return null;

  final locations = await Geocoding().locationFromAddress(normalizedAddress);
  if (locations.isEmpty) return null;
  return LatLng(locations.first.latitude, locations.first.longitude);
});

class _TrackingMapCard extends ConsumerWidget {
  final ServiceRequest request;
  final Professional? pro;
  const _TrackingMapCard({required this.request, required this.pro});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isInProgress = request.status == ServiceRequestStatus.inProgress;
    final destinationAsync = isInProgress
        ? ref.watch(_destinationCoordinatesProvider(request.address))
        : const AsyncValue<LatLng?>.data(null);
    final liveLocation = pro?.location;
    final proPosition = liveLocation == null
        ? null
        : LatLng(liveLocation.latitude, liveLocation.longitude);
    final destination = destinationAsync.value;
    final directDistance = proPosition == null || destination == null
        ? null
        : _distanceKm(proPosition, destination);
    final center = proPosition != null && destination != null
        ? LatLng(
            (proPosition.latitude + destination.latitude) / 2,
            (proPosition.longitude + destination.longitude) / 2,
          )
        : proPosition ?? destination;
    final zoom = directDistance == null
        ? 14.0
        : directDistance < 1
            ? 15.0
            : directDistance < 3
                ? 13.0
                : directDistance < 8
                    ? 11.0
                    : 9.0;

    return Container(
      height: 230,
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceContainerLow,
        borderRadius: AppRadius.lgAll,
        border: Border.all(color: Theme.of(context).colorScheme.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: !isInProgress
          ? const _TrackingMapMessage(
              icon: Icons.location_searching,
              message: 'Le suivi GPS s’active au début de l’intervention.',
            )
          : center == null
              ? _TrackingMapMessage(
                  icon: Icons.location_searching,
                  message: destinationAsync.hasError
                      ? 'Adresse introuvable sur la carte. '
                          'En attente de la position de l’artisan.'
                      : 'En attente de la position GPS de l’artisan.',
                )
              : Stack(
                  children: [
                    Positioned.fill(
                      child: fm.FlutterMap(
                        key: ValueKey((center, zoom)),
                        options: fm.MapOptions(
                          initialCenter: center,
                          initialZoom: zoom,
                          interactionOptions: const fm.InteractionOptions(
                            flags: fm.InteractiveFlag.pinchZoom |
                                fm.InteractiveFlag.drag |
                                fm.InteractiveFlag.doubleTapZoom,
                          ),
                        ),
                        children: [
                          fm.TileLayer(
                            urlTemplate:
                                'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                            userAgentPackageName: 'com.fixnow.app',
                          ),
                          if (proPosition != null && destination != null)
                            fm.PolylineLayer(
                              polylines: [
                                fm.Polyline(
                                  points: [proPosition, destination],
                                  color: AppColors.primary,
                                  strokeWidth: 4,
                                ),
                              ],
                            ),
                          fm.MarkerLayer(
                            markers: [
                              if (proPosition != null)
                                fm.Marker(
                                  point: proPosition,
                                  width: 44,
                                  height: 44,
                                  child: const _TrackingMarker(
                                    icon: Icons.local_shipping_rounded,
                                    color: AppColors.primary,
                                  ),
                                ),
                              if (destination != null)
                                fm.Marker(
                                  point: destination,
                                  width: 44,
                                  height: 44,
                                  child: const _TrackingMarker(
                                    icon: Icons.location_on_rounded,
                                    color: AppColors.accent,
                                  ),
                                ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    Positioned(
                      left: AppSpacing.md,
                      top: AppSpacing.md,
                      right: AppSpacing.md,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: Theme.of(context)
                              .colorScheme
                              .surface
                              .withValues(alpha: .94),
                          borderRadius: AppRadius.fullAll,
                        ),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: AppSpacing.md,
                            vertical: AppSpacing.sm,
                          ),
                          child: Text(
                            proPosition == null
                                ? 'En attente du GPS artisan'
                                : 'GPS en direct • ${pro?.name ?? 'Artisan'}',
                            style: AppTextStyles.caption,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ),
                    ),
                    if (proPosition != null && destination != null)
                      Positioned(
                        left: AppSpacing.md,
                        bottom: AppSpacing.md,
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            color: Theme.of(context)
                                .colorScheme
                                .surface
                                .withValues(alpha: .94),
                            borderRadius: AppRadius.mdAll,
                          ),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: AppSpacing.md,
                              vertical: AppSpacing.sm,
                            ),
                            child: Text(
                              'Ligne directe : '
                              '${directDistance!.toStringAsFixed(1)} km',
                              style: AppTextStyles.caption,
                            ),
                          ),
                        ),
                      ),
                    const Positioned(
                      right: AppSpacing.xs,
                      bottom: AppSpacing.xs,
                      child: Text(
                        '© OpenStreetMap',
                        style: TextStyle(
                          fontSize: 9,
                          color: AppColors.textSecondary,
                          backgroundColor: Colors.white70,
                        ),
                      ),
                    ),
                  ],
                ),
    );
  }

  static double _distanceKm(LatLng a, LatLng b) =>
      const Distance().as(LengthUnit.Kilometer, a, b);
}

class _TrackingMapMessage extends StatelessWidget {
  final IconData icon;
  final String message;

  const _TrackingMapMessage({required this.icon, required this.message});

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.xl),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 42, color: AppColors.primary),
              const SizedBox(height: AppSpacing.sm),
              Text(message, textAlign: TextAlign.center),
            ],
          ),
        ),
      );
}

class _TrackingMarker extends StatelessWidget {
  final IconData icon;
  final Color color;

  const _TrackingMarker({required this.icon, required this.color});

  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
          color: color,
          shape: BoxShape.circle,
          boxShadow: AppShadows.md,
        ),
        child: Icon(icon, color: Colors.white, size: 22),
      );
}

class _OrderTrackingTimeline extends StatelessWidget {
  final ServiceRequestStatus status;
  final DateTime createdAt;
  const _OrderTrackingTimeline({required this.status, required this.createdAt});

  @override
  Widget build(BuildContext context) {
    final activeStep = switch (status) {
      ServiceRequestStatus.pending => 0,
      ServiceRequestStatus.quoted || ServiceRequestStatus.accepted => 1,
      ServiceRequestStatus.inProgress => 2,
      ServiceRequestStatus.completed => 3,
      ServiceRequestStatus.declined || ServiceRequestStatus.cancelled => -1,
    };
    const labels = [
      'Demande envoyée',
      'Devis accepté',
      'Artisan en route / intervention',
      'Prestation terminée & facture',
    ];
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Suivi de la demande', style: AppTextStyles.h4),
          const SizedBox(height: AppSpacing.md),
          if (activeStep < 0)
            Text(
                'Demande ${status == ServiceRequestStatus.cancelled ? 'annulée' : 'refusée'}.',
                style:
                    AppTextStyles.bodyMedium.copyWith(color: AppColors.error)),
          for (var index = 0; index < labels.length; index++)
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              SizedBox(
                width: 32,
                child: Column(children: [
                  Icon(
                    index < activeStep
                        ? Icons.check_circle
                        : index == activeStep
                            ? Icons.radio_button_checked
                            : Icons.radio_button_unchecked,
                    color: index <= activeStep
                        ? AppColors.primary
                        : Theme.of(context).colorScheme.outlineVariant,
                    size: 20,
                  ),
                  if (index < labels.length - 1)
                    Container(
                      width: 2,
                      height: 26,
                      color: index < activeStep
                          ? AppColors.primary
                          : Theme.of(context).colorScheme.outlineVariant,
                    ),
                ]),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(top: 2, bottom: AppSpacing.md),
                  child: Text(labels[index],
                      style: AppTextStyles.bodySmall.copyWith(
                        fontWeight: index == activeStep
                            ? FontWeight.w700
                            : FontWeight.normal,
                        color: index == activeStep ? AppColors.primary : null,
                      )),
                ),
              ),
              if (index == 0)
                Text('${createdAt.day}/${createdAt.month}',
                    style: AppTextStyles.caption),
            ]),
        ]),
      ),
    );
  }
}
