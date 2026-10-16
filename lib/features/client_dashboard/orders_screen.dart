import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:fixnow/core/theme/app_theme.dart';
import 'package:fixnow/core/widgets/app_alerts.dart';
import 'package:fixnow/core/widgets/primary_button.dart';
import 'package:fixnow/core/widgets/app_avatar.dart';
import 'package:fixnow/core/widgets/skeleton.dart';
import 'package:fixnow/features/booking/booking_controller.dart';
import 'package:fixnow/features/professional_profile/pro_profile_controller.dart';
import 'package:fixnow/features/client_dashboard/orders_history_controller.dart';
import 'package:fixnow/models/service_request_model.dart';
import 'package:fixnow/models/service_request_state_machine.dart';
import 'package:intl/intl.dart';

/// Orders / service requests screen.
class OrdersScreen extends ConsumerStatefulWidget {
  const OrdersScreen({super.key});

  @override
  ConsumerState<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends ConsumerState<OrdersScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs = TabController(length: 3, vsync: this);
  String _category = 'Tous';
  bool _searching = false;
  final _searchController = TextEditingController();

  @override
  void dispose() {
    _tabs.dispose();
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final requestsAsync = ref.watch(clientRequestsProvider);
    final active = ref.watch(activeOrdersProvider);
    final past = ref.watch(pastOrdersProvider);
    final disputes = ref.watch(disputedOrdersProvider);

    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      appBar: AppBar(
        title: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Mes Interventions'),
          Text('Suivi en temps réel & archives certifiées',
              style: AppTextStyles.caption.copyWith(
                  color: Theme.of(context).colorScheme.onSurfaceVariant)),
        ]),
        elevation: 0,
        backgroundColor: Colors.transparent,
        foregroundColor: Theme.of(context).colorScheme.onSurface,
        actions: [
          IconButton(
            tooltip: 'Rechercher',
            onPressed: () => setState(() => _searching = !_searching),
            icon: const Icon(Icons.search),
          ),
          IconButton(
            tooltip: 'Filtres',
            onPressed: () => setState(
                () => _category = _category == 'Tous' ? 'Plomberie' : 'Tous'),
            icon: const Icon(Icons.tune),
          ),
        ],
        bottom: TabBar(
          controller: _tabs,
          tabs: [
            Tab(text: 'En cours (${active.length})'),
            Tab(text: 'Passées (${past.length})'),
            Tab(text: 'Litiges (${disputes.length})'),
          ],
        ),
      ),
      body: requestsAsync.when(
        data: (requests) => Column(children: [
          if (_searching)
            Padding(
              padding: const EdgeInsets.fromLTRB(
                  AppSpacing.lg, AppSpacing.sm, AppSpacing.lg, 0),
              child: TextField(
                  controller: _searchController,
                  onChanged: (_) => setState(() {}),
                  decoration: const InputDecoration(
                      hintText: 'Rechercher une intervention',
                      prefixIcon: Icon(Icons.search))),
            ),
          SizedBox(
            height: 48,
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
              scrollDirection: Axis.horizontal,
              children: ['Tous', 'Plomberie', 'Électricité', 'Serrurerie']
                  .map((category) => Padding(
                        padding: const EdgeInsets.only(right: AppSpacing.sm),
                        child: FilterChip(
                            label: Text(category),
                            selected: _category == category,
                            onSelected: (_) =>
                                setState(() => _category = category)),
                      ))
                  .toList(),
            ),
          ),
          Expanded(
            child: TabBarView(
              controller: _tabs,
              children: [
                _requestList(context, _filtered(active)),
                _requestList(context, _filtered(past)),
                _requestList(context, disputes),
              ],
            ),
          ),
        ]),
        loading: () => const RequestCardSkeletonList(),
        error: (err, stack) => ErrorState(
          error: err,
          onRetry: () => ref.invalidate(clientRequestsProvider),
        ),
      ),
    );
  }

  List<ServiceRequest> _filtered(List<ServiceRequest> requests) {
    final query = _searchController.text.trim().toLowerCase();
    return requests.where((request) {
      final categoryQuery = switch (_category) {
        'Plomberie' => 'plomb',
        'Électricité' => 'electric',
        'Serrurerie' => 'serr',
        _ => '',
      };
      final matchesCategory = _category == 'Tous' ||
          request.categoryId.toLowerCase().contains(categoryQuery);
      final matchesSearch = query.isEmpty ||
          request.description.toLowerCase().contains(query) ||
          request.address.toLowerCase().contains(query);
      return matchesCategory && matchesSearch;
    }).toList();
  }

  Widget _requestList(BuildContext context, List<ServiceRequest> requests) {
    if (requests.isEmpty) {
      return EmptyState(
        icon: Icons.receipt_long_outlined,
        title: _tabs.index == 2 ? 'Aucun litige' : 'Aucune intervention',
        message: _tabs.index == 2
            ? 'Vous n’avez aucun litige déclaré.'
            : 'Vos demandes de service apparaîtront ici.',
        actionLabel: _tabs.index == 1 ? null : 'Trouver un professionnel',
        onAction: _tabs.index == 1 ? null : () => context.push('/search'),
      );
    }
    final live = requests
        .where((request) => request.status == ServiceRequestStatus.inProgress)
        .firstOrNull;
    return RefreshIndicator(
      onRefresh: () async => ref.invalidate(clientRequestsProvider),
      child: ListView.separated(
        padding: const EdgeInsets.all(AppSpacing.lg),
        itemCount: requests.length + (live == null ? 1 : 2),
        separatorBuilder: (_, __) => const SizedBox(height: AppSpacing.md),
        itemBuilder: (context, index) {
          if (live != null && index == 0) {
            return _ActiveMissionCard(request: live);
          }
          if (index == (live == null ? 0 : 1)) {
            return const _FixCareArchiveCard();
          }
          final requestIndex = index - (live == null ? 1 : 2);
          return _RequestCard(request: requests[requestIndex]);
        },
      ),
    );
  }
}

class _ActiveMissionCard extends ConsumerWidget {
  final ServiceRequest request;
  const _ActiveMissionCard({required this.request});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final pro = request.proId == null
        ? null
        : ref.watch(proByIdProvider(request.proId!)).value;
    final code = request.id
        .substring(0, request.id.length > 6 ? 6 : request.id.length)
        .toUpperCase();
    return Card(
      color:
          Theme.of(context).colorScheme.primaryContainer.withValues(alpha: .4),
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            const Icon(Icons.local_shipping_outlined, color: AppColors.accent),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
                child: Text(
              request.status == ServiceRequestStatus.inProgress
                  ? 'Intervention en cours'
                  : request.statusLabel(),
              style: AppTextStyles.bodyMedium
                  .copyWith(fontWeight: FontWeight.w700),
            )),
            Text('#CMD-$code', style: AppTextStyles.caption),
          ]),
          const SizedBox(height: AppSpacing.md),
          Row(children: [
            AppAvatar(url: pro?.avatarUrl, radius: 23),
            const SizedBox(width: AppSpacing.md),
            Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                  Text(pro?.name ?? 'Professionnel',
                      style: AppTextStyles.bodyMedium
                          .copyWith(fontWeight: FontWeight.w700)),
                  Text(
                      '${pro?.ratingAvg.toStringAsFixed(1) ?? '—'} ★  •  ${request.categoryId}',
                      style: AppTextStyles.caption),
                ])),
          ]),
          const SizedBox(height: AppSpacing.md),
          Text(request.description,
              maxLines: 2, overflow: TextOverflow.ellipsis),
          const SizedBox(height: AppSpacing.md),
          const LinearProgressIndicator(value: .6, color: AppColors.primary),
          const SizedBox(height: AppSpacing.xs),
          const Text(
              'Accepté  •  En transit  •  Diagnostic  •  Réparation  •  Clôture',
              style: AppTextStyles.caption),
          const SizedBox(height: AppSpacing.md),
          Row(children: [
            Expanded(
                child: OutlinedButton.icon(
              onPressed: request.proId == null
                  ? null
                  : () => context.push('/chat/new?proId=${request.proId}'),
              icon: const Icon(Icons.message_outlined),
              label: const Text('Message'),
            )),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
                child: FilledButton.icon(
              onPressed: () => context.push('/orders/${request.id}'),
              icon: const Icon(Icons.near_me_outlined),
              label: const Text('Suivre'),
            )),
          ]),
        ]),
      ),
    );
  }
}

class _FixCareArchiveCard extends StatelessWidget {
  const _FixCareArchiveCard();
  @override
  Widget build(BuildContext context) => const Card(
        child: ListTile(
          leading: Icon(Icons.shield_outlined, color: AppColors.primary),
          title: Text('FixNow • documents et garanties'),
          subtitle:
              Text('Retrouvez ici les devis et factures de vos interventions.'),
        ),
      );
}

class _RequestCard extends ConsumerStatefulWidget {
  final ServiceRequest request;
  const _RequestCard({required this.request});

  @override
  ConsumerState<_RequestCard> createState() => _RequestCardState();
}

class _RequestCardState extends ConsumerState<_RequestCard> {
  bool _busy = false;

  Future<void> _run(Future<String?> Function() action) async {
    setState(() => _busy = true);
    final error = await action();
    if (!mounted) return;
    setState(() => _busy = false);
    if (error != null) {
      AppAlerts.error(context, error);
    }
  }

  Future<void> _confirmCancel() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Annuler la demande ?'),
        content: const Text(
          'Le professionnel sera notifié. Cette action est définitive.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Retour'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text(
              'Annuler la demande',
              style: TextStyle(color: AppColors.error),
            ),
          ),
        ],
      ),
    );
    if (ok == true) {
      await _run(() => ref
          .read(bookingControllerProvider.notifier)
          .cancelRequest(widget.request));
    }
  }

  @override
  Widget build(BuildContext context) {
    final request = widget.request;
    final statusColor = _getStatusColor(request.status);
    final canCancel = request.canBeCancelledByClient;
    final canAcceptQuote = request.canClientAcceptQuote;
    final hasQuote = request.quotePrice != null &&
        (request.status == ServiceRequestStatus.quoted ||
            request.status == ServiceRequestStatus.accepted ||
            request.status == ServiceRequestStatus.inProgress);

    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: AppRadius.lgAll,
        border: Border.all(color: Theme.of(context).colorScheme.outlineVariant),
        boxShadow: AppShadows.sm,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.sm, vertical: 4),
                decoration: BoxDecoration(
                  color: statusColor.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(AppRadius.sm),
                ),
                child: Text(
                  _getStatusLabel(request.status).toUpperCase(),
                  style: AppTextStyles.caption.copyWith(
                    color: statusColor,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              Text(
                DateFormat('dd MMM yyyy').format(request.createdAt),
                style: AppTextStyles.caption,
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          Text(
            request.description,
            style:
                AppTextStyles.bodyMedium.copyWith(fontWeight: FontWeight.w600),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: AppSpacing.sm),

          // Pro name (resolved via FutureProvider.family)
          if (request.proId != null)
            Row(
              children: [
                Icon(Icons.engineering_outlined,
                    size: 14,
                    color: Theme.of(context).colorScheme.onSurfaceVariant),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(
                    'Prestataire : ${ref.watch(proByIdProvider(request.proId!)).value?.name ?? '…'}',
                    style: AppTextStyles.caption,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
          Row(
            children: [
              Icon(Icons.location_on_outlined,
                  size: 14,
                  color: Theme.of(context).colorScheme.onSurfaceVariant),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  request.address,
                  style: AppTextStyles.caption,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),

          // Quote block
          if (hasQuote) ...[
            const SizedBox(height: AppSpacing.md),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(AppSpacing.md),
              decoration: BoxDecoration(
                color: Theme.of(context)
                    .colorScheme
                    .primaryContainer
                    .withValues(alpha: 0.4),
                borderRadius: AppRadius.mdAll,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Devis : ${request.quotePrice!.toStringAsFixed(0)} TND',
                    style: AppTextStyles.bodyMedium.copyWith(
                      color: AppColors.primary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  if (request.quoteNote?.isNotEmpty == true) ...[
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      request.quoteNote!,
                      style: AppTextStyles.bodySmall.copyWith(
                          color:
                              Theme.of(context).colorScheme.onSurfaceVariant),
                    ),
                  ],
                ],
              ),
            ),
          ],

          if (request.price != null || request.budget != null) ...[
            const SizedBox(height: AppSpacing.md),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  _priceLabel,
                  style: AppTextStyles.bodySmall,
                ),
                Text(
                  '${(_priceValue ?? 0).toInt()} TND',
                  style: AppTextStyles.bodyMedium.copyWith(
                    color: AppColors.primary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ],

          // Actions — driven by the state machine (status + role)
          if (canAcceptQuote || canCancel || request.canBeReviewed) ...[
            const SizedBox(height: AppSpacing.md),
            Row(
              children: [
                if (canAcceptQuote) ...[
                  Expanded(
                    child: PrimaryButton(
                      label: 'Accepter le devis',
                      isExpanded: true,
                      onPressed: _busy
                          ? null
                          : () => _run(() => ref
                              .read(bookingControllerProvider.notifier)
                              .acceptQuote(widget.request)),
                    ),
                  ),
                  const SizedBox(width: AppSpacing.md),
                ],
                if (request.canBeReviewed)
                  Expanded(
                    child: PrimaryButton(
                      label: 'Noter le pro',
                      isExpanded: true,
                      onPressed: () => context.push(
                        '/review/${request.id}?proId=${request.proId ?? ''}',
                      ),
                    ),
                  ),
                if (canCancel)
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: _busy ? null : _confirmCancel,
                      icon: const Icon(Icons.close_rounded,
                          size: 18, color: AppColors.error),
                      label: const Text(
                        'Annuler',
                        style: TextStyle(color: AppColors.error),
                      ),
                      style: OutlinedButton.styleFrom(
                        side: const BorderSide(color: AppColors.error),
                        shape: RoundedRectangleBorder(
                            borderRadius: AppRadius.lgAll),
                      ),
                    ),
                  ),
              ],
            ),
          ],
          const SizedBox(height: AppSpacing.sm),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton.icon(
              onPressed: () => context.push('/orders/${request.id}'),
              icon: const Icon(Icons.open_in_new, size: 16),
              label: const Text('Détails & suivi'),
            ),
          ),
        ],
      ),
    );
  }

  /// Prix affiché : le prix convenu (price, ou quotePrice une fois le
  /// devis accepté) prime sur le budget indicatif du client.
  double? get _priceValue {
    final r = widget.request;
    final agreed = r.price ??
        (r.status == ServiceRequestStatus.accepted ||
                r.status == ServiceRequestStatus.inProgress ||
                r.status == ServiceRequestStatus.completed
            ? r.quotePrice
            : null);
    return agreed ?? r.budget;
  }

  String get _priceLabel {
    final r = widget.request;
    final agreed = r.price != null ||
        (r.status != ServiceRequestStatus.quoted &&
            r.status != ServiceRequestStatus.pending &&
            r.quotePrice != null);
    return agreed ? 'Prix convenu' : 'Budget estimé';
  }

  Color _getStatusColor(ServiceRequestStatus status) {
    switch (status) {
      case ServiceRequestStatus.pending:
        return AppColors.warning;
      case ServiceRequestStatus.accepted:
        return AppColors.primary;
      case ServiceRequestStatus.declined:
        return AppColors.error;
      case ServiceRequestStatus.quoted:
        return AppColors.accent;
      case ServiceRequestStatus.inProgress:
        return AppColors.info;
      case ServiceRequestStatus.completed:
        return AppColors.success;
      case ServiceRequestStatus.cancelled:
        return Theme.of(context).colorScheme.onSurfaceVariant;
    }
  }

  String _getStatusLabel(ServiceRequestStatus status) {
    switch (status) {
      case ServiceRequestStatus.pending:
        return 'En attente';
      case ServiceRequestStatus.accepted:
        return 'Acceptée';
      case ServiceRequestStatus.declined:
        return 'Refusée';
      case ServiceRequestStatus.quoted:
        return 'Devis reçu';
      case ServiceRequestStatus.inProgress:
        return 'En cours';
      case ServiceRequestStatus.completed:
        return 'Terminée';
      case ServiceRequestStatus.cancelled:
        return 'Annulée';
    }
  }
}
