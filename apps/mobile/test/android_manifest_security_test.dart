import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

void main() {
  test(
    'AndroidManifest.xml complies with Google Play policy and Zalo Share intent',
    () {
      final manifestFile = File('android/app/src/main/AndroidManifest.xml');
      expect(
        manifestFile.existsSync(),
        isTrue,
        reason: 'AndroidManifest.xml must exist in apps/mobile',
      );

      final content = manifestFile.readAsStringSync();

      // STRICT PROHIBITION (AGENTS.md 1.2): Never declare ACCESS_BACKGROUND_LOCATION
      expect(
        content.contains('ACCESS_BACKGROUND_LOCATION'),
        isFalse,
        reason:
            'ACCESS_BACKGROUND_LOCATION is strictly forbidden by AGENTS.md and Google Play direction',
      );

      // Required Foreground Location Service declarations
      expect(content.contains('android.permission.FOREGROUND_SERVICE'), isTrue);
      expect(
        content.contains('android.permission.FOREGROUND_SERVICE_LOCATION'),
        isTrue,
      );
      expect(content.contains('android:foregroundServiceType="location"'), isTrue);

      // Required Zalo ACTION_SEND text/plain intent-filter
      expect(content.contains('android.intent.action.SEND'), isTrue);
      expect(content.contains('android:mimeType="text/plain"'), isTrue);
    },
  );
}
