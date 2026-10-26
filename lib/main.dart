import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart'
    show
        LicenseEntryWithLineBreaks,
        LicenseRegistry,
        kDebugMode,
        kIsWeb,
        kReleaseMode;
import 'package:flutter/services.dart' show rootBundle;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_app_check/firebase_app_check.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:fixnow/core/config/app_runtime.dart';
import 'package:fixnow/core/theme/app_theme.dart';
import 'package:fixnow/firebase_options.dart';
import 'package:fixnow/routing/app_router.dart';
import 'package:fixnow/core/widgets/app_bindings.dart';
import 'package:fixnow/services/notification_service.dart';
import 'package:fixnow/core/widgets/app_alerts.dart';
import 'package:fixnow/core/widgets/payment_policy_strip.dart';
import 'package:fixnow/core/theme/theme_mode_controller.dart';
import 'package:google_fonts/google_fonts.dart';

/// Background message handler — must be a top-level function.
@pragma('vm:entry-point')
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
}

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  GoogleFonts.config.allowRuntimeFetching = false;
  LicenseRegistry.addLicense(() async* {
    yield LicenseEntryWithLineBreaks([
      'Plus Jakarta Sans',
    ], await rootBundle.loadString('assets/google_fonts/OFL.txt'));
  });

  // Initialize Firebase (skip if not configured)
  try {
    await Firebase.initializeApp(
      options: DefaultFirebaseOptions.currentPlatform,
    );
    FirebaseMessaging.onBackgroundMessage(_firebaseMessagingBackgroundHandler);
    firebaseInitialized = true;
  } catch (e) {
    // Firebase not configured — app runs without backend
    firebaseInitialized = false;
    debugPrint('Firebase init skipped: $e');
  }

  // App Check : Play Integrity en release, provider debug en dev.
  // Aucun secret n'est commité :
  //   - provider debug → coller le jeton affiché en console dans
  //     Firebase Console > App Check > Enregistrement des appareils (dev),
  if (firebaseInitialized && !kIsWeb) {
    try {
      await FirebaseAppCheck.instance.activate(
        providerAndroid: kReleaseMode
            ? const AndroidPlayIntegrityProvider()
            : const AndroidDebugProvider(),
        providerApple: kReleaseMode
            ? const AppleDeviceCheckProvider()
            : const AppleDebugProvider(),
      );
      if (kDebugMode) {
        // Best-effort : journalise le jeton de debug à enregistrer dans
        // la console Firebase (aucune écriture permanente).
        final token = await FirebaseAppCheck.instance.getToken();
        debugPrint('App Check debug token: $token');
      }
    } catch (e) {
      // Jamais d'écran blanc à cause d'App Check (réseau, config…).
      debugPrint('App Check activation skipped: $e');
    }
  }

  final container = ProviderContainer();
  // Permet au NotificationService de naviguer hors du widget tree
  // (tap sur une notification push) via le GoRouter global.
  bindNotificationRouter(container);

  runApp(
    UncontrolledProviderScope(container: container, child: const FixNowApp()),
  );
}

/// Root widget of the FixNow application.
class FixNowApp extends ConsumerWidget {
  const FixNowApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(appRouterProvider);
    final themeMode = ref.watch(themeModeControllerProvider).materialThemeMode;

    return AppBindings(
      child: MaterialApp.router(
        title: 'FixNow',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        themeMode: themeMode,
        routerConfig: router,
        builder: (context, child) => OfflineBanner(
          child: LayoutBuilder(
            builder: (context, constraints) {
              final content = child ?? const SizedBox.shrink();
              final responsiveContent = constraints.maxWidth <= 640
                  ? content
                  : ColoredBox(
                      color: Theme.of(context).colorScheme.surface,
                      child: Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 600),
                          child: content,
                        ),
                      ),
                    );
              final policyStripHeight = 32 + MediaQuery.paddingOf(context).top;
              return Column(
                children: [
                  if (constraints.maxHeight >= policyStripHeight)
                    const PaymentPolicyStrip(),
                  Expanded(child: responsiveContent),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}
