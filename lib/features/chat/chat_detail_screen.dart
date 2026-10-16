import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:fixnow/core/theme/app_theme.dart';
import 'package:fixnow/core/widgets/app_avatar.dart';
import 'package:fixnow/core/widgets/skeleton.dart';
import 'package:fixnow/features/chat/chat_controller.dart';
import 'package:fixnow/services/firebase_auth_service.dart';
import 'package:fixnow/models/chat_model.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:fixnow/features/professional_profile/pro_profile_controller.dart';
import 'package:fixnow/features/booking/booking_controller.dart';
import 'package:fixnow/models/service_request_model.dart';
import 'package:fixnow/models/service_request_state_machine.dart';
import 'package:image_picker/image_picker.dart';

/// Chat detail screen for a single conversation.
class ChatDetailScreen extends ConsumerStatefulWidget {
  final String chatId;
  const ChatDetailScreen({super.key, required this.chatId});

  @override
  ConsumerState<ChatDetailScreen> createState() => _ChatDetailScreenState();
}

class _ChatDetailScreenState extends ConsumerState<ChatDetailScreen> {
  final _messageController = TextEditingController();

  @override
  void dispose() {
    _messageController.dispose();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    // Mark the conversation as read when it becomes visible again
    // (returning to the screen with unread messages).
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        ref
            .read(chatDetailControllerProvider(widget.chatId).notifier)
            .markReadNow();
      }
    });
  }

  void _sendMessage() {
    final text = _messageController.text;
    if (text.trim().isEmpty) return;

    ref
        .read(chatDetailControllerProvider(widget.chatId).notifier)
        .sendMessage(text);
    _messageController.clear();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(chatDetailControllerProvider(widget.chatId));

    // Resolve the other participant's display name (pro profile first,
    // user profile as fallback).
    final otherId = state.otherId;
    final otherName = otherId == null
        ? 'Conversation'
        : (ref.watch(proByIdProvider(otherId)).value?.name ??
            ref.watch(userByIdProvider(otherId)).value?.name ??
            'Conversation');
    final otherAvatar = otherId == null
        ? null
        : (ref.watch(proByIdProvider(otherId)).value?.avatarUrl ??
            ref.watch(userByIdProvider(otherId)).value?.avatarUrl);
    final linkedRequest = ref
        .watch(clientRequestsProvider)
        .value
        ?.where((request) =>
            request.proId == otherId &&
            request.status != ServiceRequestStatus.completed &&
            request.status != ServiceRequestStatus.cancelled &&
            request.status != ServiceRequestStatus.declined)
        .firstOrNull;

    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      appBar: AppBar(
        title: Row(
          children: [
            AppAvatar(
              url: otherAvatar,
              radius: 18,
              foregroundColor: AppColors.primary,
            ),
            const SizedBox(width: AppSpacing.sm),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(otherName, style: AppTextStyles.h4),
                Text(
                  state.isLoading ? 'Chargement...' : 'Conversation FixNow',
                  style: AppTextStyles.caption,
                ),
              ],
            ),
          ],
        ),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded),
          onPressed: () => context.pop(),
        ),
        actions: [
          IconButton(
            tooltip: 'Appeler le professionnel',
            onPressed: () => ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                  content: Text(
                      'Le numéro du professionnel n’est pas disponible dans cette conversation.')),
            ),
            icon: const Icon(Icons.call_outlined),
          ),
        ],
      ),
      body: Column(
        children: [
          if (linkedRequest != null)
            Material(
              color: Theme.of(context)
                  .colorScheme
                  .primaryContainer
                  .withValues(alpha: .42),
              child: ListTile(
                dense: true,
                leading:
                    const Icon(Icons.work_outline, color: AppColors.primary),
                title: Text(
                  '#CMD-${linkedRequest.id.substring(0, linkedRequest.id.length > 6 ? 6 : linkedRequest.id.length).toUpperCase()} · ${linkedRequest.categoryId}',
                  style: AppTextStyles.bodySmall
                      .copyWith(fontWeight: FontWeight.w700),
                ),
                subtitle: Text(
                  linkedRequest.quotePrice == null
                      ? linkedRequest.statusLabel()
                      : 'Devis ${linkedRequest.quotePrice!.toStringAsFixed(2)} TND • ${linkedRequest.statusLabel()}',
                  style: AppTextStyles.caption,
                ),
                trailing: IconButton(
                  tooltip: 'Ouvrir la demande',
                  onPressed: () => context.push('/orders/${linkedRequest.id}'),
                  icon: const Icon(Icons.folder_open_outlined),
                ),
              ),
            ),
          Expanded(
            child: state.isLoading
                ? const MessageBubblesSkeleton()
                : state.error != null
                    ? Center(
                        child: Padding(
                          padding: const EdgeInsets.all(AppSpacing.xl),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.cloud_off_rounded,
                                size: 48,
                                color: Theme.of(context)
                                    .colorScheme
                                    .onSurfaceVariant,
                              ),
                              const SizedBox(height: AppSpacing.md),
                              Text(
                                'Erreur : ${state.error}',
                                textAlign: TextAlign.center,
                                style: AppTextStyles.bodyMedium,
                              ),
                              const SizedBox(height: AppSpacing.lg),
                              OutlinedButton.icon(
                                onPressed: () => ref
                                    .read(chatDetailControllerProvider(
                                            widget.chatId)
                                        .notifier)
                                    .loadChat(),
                                icon:
                                    const Icon(Icons.refresh_rounded, size: 18),
                                label: const Text('Réessayer'),
                              ),
                            ],
                          ),
                        ),
                      )
                    : state.messages.isEmpty
                        ? ListView(
                            padding: const EdgeInsets.all(AppSpacing.lg),
                            children: const [
                              _SafetyNotice(),
                              Center(
                                child: Text(
                                  'Commencez la conversation...',
                                  style: AppTextStyles.bodySmall,
                                ),
                              ),
                            ],
                          )
                        : ListView.builder(
                            padding: const EdgeInsets.all(AppSpacing.lg),
                            reverse: true,
                            itemCount: state.messages.length,
                            itemBuilder: (context, index) {
                              final msg = state
                                  .messages[state.messages.length - index - 1];
                              final currentUser =
                                  ref.watch(currentUserProvider);
                              final isMe = msg.senderId == currentUser?.uid;
                              if (index == state.messages.length - 1) {
                                return Column(children: [
                                  const _SafetyNotice(),
                                  _MessageBubble(
                                      message: msg,
                                      isMe: isMe,
                                      avatarUrl: otherAvatar),
                                ]);
                              }
                              return _MessageBubble(
                                  message: msg,
                                  isMe: isMe,
                                  avatarUrl: otherAvatar);
                            },
                          ),
          ),

          SizedBox(
            height: 44,
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
              scrollDirection: Axis.horizontal,
              children: [
                for (final suggestion in const [
                  '📍 Digicode',
                  '🚗 Parking',
                  '🔔 Étage / accès',
                  '👍 Bien reçu',
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: AppSpacing.sm),
                    child: ActionChip(
                      label: Text(suggestion),
                      onPressed: () {
                        _messageController.text = suggestion;
                        _messageController.selection =
                            TextSelection.collapsed(offset: suggestion.length);
                      },
                    ),
                  ),
              ],
            ),
          ),
          // Input area
          Container(
            padding: const EdgeInsets.all(AppSpacing.lg),
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.surface,
              boxShadow: [
                BoxShadow(
                  color: Theme.of(context)
                      .colorScheme
                      .onSurface
                      .withValues(alpha: 0.05),
                  blurRadius: 10,
                  offset: const Offset(0, -2),
                ),
              ],
            ),
            child: SafeArea(
              top: false,
              child: Row(
                children: [
                  IconButton(
                    tooltip: 'Pièces jointes',
                    icon: const Icon(Icons.add_circle_outline,
                        color: AppColors.primary),
                    onPressed: () => showModalBottomSheet<void>(
                      context: context,
                      builder: (sheetContext) => SafeArea(
                        child: Wrap(children: [
                          ListTile(
                            leading: const Icon(Icons.camera_alt_outlined),
                            title: const Text('Prendre une photo'),
                            onTap: () {
                              Navigator.pop(sheetContext);
                              ref
                                  .read(chatDetailControllerProvider(
                                          widget.chatId)
                                      .notifier)
                                  .sendImage(source: ImageSource.camera);
                            },
                          ),
                          ListTile(
                            leading: const Icon(Icons.photo_library_outlined),
                            title: const Text('Choisir dans la galerie'),
                            onTap: () {
                              Navigator.pop(sheetContext);
                              ref
                                  .read(chatDetailControllerProvider(
                                          widget.chatId)
                                      .notifier)
                                  .sendImage();
                            },
                          ),
                          ListTile(
                            leading: const Icon(Icons.request_quote_outlined),
                            title: const Text('Transmettre le devis'),
                            onTap: () {
                              Navigator.pop(sheetContext);
                              if (linkedRequest != null) {
                                context.push('/orders/${linkedRequest.id}');
                              }
                            },
                          ),
                        ]),
                      ),
                    ),
                  ),
                  IconButton(
                    icon: Icon(Icons.camera_alt_outlined,
                        color: Theme.of(context).colorScheme.onSurfaceVariant),
                    tooltip: 'Envoyer une photo',
                    onPressed: () => ref
                        .read(chatDetailControllerProvider(widget.chatId)
                            .notifier)
                        .sendImage(source: ImageSource.camera),
                  ),
                  Expanded(
                    child: TextField(
                      controller: _messageController,
                      decoration: InputDecoration(
                        hintText: 'Écrivez à ${otherName.split(' ').first}…',
                        border: OutlineInputBorder(
                          borderRadius: AppRadius.fullAll,
                          borderSide: BorderSide.none,
                        ),
                        filled: true,
                        fillColor: Theme.of(context).colorScheme.surface,
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: AppSpacing.lg,
                          vertical: AppSpacing.sm,
                        ),
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Message vocal',
                    onPressed: () => ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text(
                            'L’enregistrement vocal n’est pas encore disponible.'),
                      ),
                    ),
                    icon: const Icon(Icons.mic_none, color: AppColors.primary),
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  Container(
                    padding: const EdgeInsets.all(AppSpacing.sm),
                    decoration: const BoxDecoration(
                      color: AppColors.primary,
                      shape: BoxShape.circle,
                    ),
                    child: IconButton(
                      icon: Icon(Icons.send_rounded,
                          color: Theme.of(context).colorScheme.onPrimary,
                          size: 18),
                      onPressed: _sendMessage,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _MessageBubble extends StatelessWidget {
  final ChatMessage message;
  final bool isMe;
  final String? avatarUrl;

  const _MessageBubble(
      {required this.message, required this.isMe, this.avatarUrl});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.sm),
      child: Row(
        mainAxisAlignment:
            isMe ? MainAxisAlignment.end : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (!isMe) ...[
            AppAvatar(url: avatarUrl, radius: 14),
            const SizedBox(width: AppSpacing.xs),
          ],
          Flexible(
              child: Container(
            constraints: BoxConstraints(
                maxWidth: MediaQuery.of(context).size.width * 0.75),
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.lg,
              vertical: AppSpacing.md,
            ),
            decoration: BoxDecoration(
              color: isMe
                  ? AppColors.primary
                  : Theme.of(context).colorScheme.surface,
              borderRadius: BorderRadius.only(
                topLeft: const Radius.circular(AppRadius.md),
                topRight: const Radius.circular(AppRadius.md),
                bottomLeft: Radius.circular(isMe ? AppRadius.md : 4),
                bottomRight: Radius.circular(isMe ? 4 : AppRadius.md),
              ),
              border: isMe
                  ? null
                  : Border.all(
                      color: Theme.of(context).colorScheme.outlineVariant),
            ),
            child: Column(
              crossAxisAlignment:
                  isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
              children: [
                // Image message (optional)
                if (message.imageUrl != null) ...[
                  ClipRRect(
                    borderRadius: AppRadius.mdAll,
                    child: CachedNetworkImage(
                      imageUrl: message.imageUrl!,
                      width: 220,
                      fit: BoxFit.cover,
                      placeholder: (_, __) => const SizedBox(
                        width: 220,
                        height: 140,
                        child: Center(child: CircularProgressIndicator()),
                      ),
                      errorWidget: (_, __, ___) => const SizedBox(
                        width: 220,
                        height: 60,
                        child: Center(child: Icon(Icons.broken_image_outlined)),
                      ),
                    ),
                  ),
                  const SizedBox(height: AppSpacing.xs),
                ],
                if (message.text.isNotEmpty)
                  Text(
                    message.text,
                    style: AppTextStyles.bodyMedium.copyWith(
                      color: isMe
                          ? Theme.of(context).colorScheme.onPrimary
                          : Theme.of(context).colorScheme.onSurface,
                    ),
                  ),
                Text(
                  '${_formatTime(message.timestamp)}${isMe ? (message.read ? '  ✓✓' : '  ✓') : ''}',
                  style: AppTextStyles.caption.copyWith(
                    color: isMe
                        ? Theme.of(context)
                            .colorScheme
                            .onPrimary
                            .withValues(alpha: 0.8)
                        : Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          )),
        ],
      ),
    );
  }

  String _formatTime(DateTime dt) {
    return '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
  }
}

class _SafetyNotice extends StatelessWidget {
  const _SafetyNotice();

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: AppSpacing.lg),
        padding: const EdgeInsets.all(AppSpacing.md),
        decoration: BoxDecoration(
          color: Theme.of(context)
              .colorScheme
              .primaryContainer
              .withValues(alpha: .4),
          borderRadius: AppRadius.mdAll,
        ),
        child: const Row(children: [
          Icon(Icons.shield_outlined, color: AppColors.primary),
          SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Text(
              'Échangez en toute sécurité. Ne transmettez les codes d’accès que si nécessaire à l’intervention.',
              style: AppTextStyles.caption,
            ),
          ),
        ]),
      );
}
