import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app.dart';
import 'core/core_providers.dart';
import 'core/share/zalo_share_handler.dart';
import 'features/auth/auth_controller.dart';

Future<void> _tryInitFirebaseMessaging() async {
  try {
    await Firebase.initializeApp();
    await FirebaseMessaging.instance.requestPermission();
  } catch (_) {
    // Graceful no-op when google-services.json is not yet bundled in local dev builds
  }
}

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await _tryInitFirebaseMessaging();

  final container = ProviderContainer();
  await container.read(locationServiceProvider).initialize();
  await container.read(sharedZaloTextProvider.notifier).initialize();
  await container.read(authControllerProvider.notifier).restoreSession();

  runApp(
    UncontrolledProviderScope(
      container: container,
      child: const SmeDeliveryApp(),
    ),
  );
}
