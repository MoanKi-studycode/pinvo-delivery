import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:receive_sharing_intent/receive_sharing_intent.dart';

/// Holds incoming text shared directly from Zalo via Android ACTION_SEND (`text/plain`).
class SharedZaloTextNotifier extends Notifier<String?> {
  StreamSubscription<List<SharedMediaFile>>? _subscription;

  @override
  String? build() {
    ref.onDispose(() {
      _subscription?.cancel();
    });
    return null;
  }

  /// Starts listening for both cold-start shares and warm in-memory shares from Zalo.
  Future<void> initialize() async {
    _subscription?.cancel();
    _subscription = ReceiveSharingIntent.instance.getMediaStream().listen(
      _handleSharedFiles,
      onError: (_) {},
    );

    try {
      final initialFiles =
          await ReceiveSharingIntent.instance.getInitialMedia();
      if (initialFiles.isNotEmpty) {
        _handleSharedFiles(initialFiles);
        await ReceiveSharingIntent.instance.reset();
      }
    } catch (_) {
      // Ignore on unsupported desktop/test platforms
    }
  }

  void _handleSharedFiles(List<SharedMediaFile> files) {
    for (final file in files) {
      final value = file.path.trim();
      if (value.isNotEmpty &&
          (file.type == SharedMediaType.text ||
              file.type == SharedMediaType.url)) {
        state = value;
        return;
      }
    }
  }

  void setSharedText(String text) {
    state = text;
  }

  void consume() {
    state = null;
  }
}

final sharedZaloTextProvider =
    NotifierProvider<SharedZaloTextNotifier, String?>(
  SharedZaloTextNotifier.new,
);
