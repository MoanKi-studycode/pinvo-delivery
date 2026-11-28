import 'package:flutter_foreground_task/flutter_foreground_task.dart';
import 'package:geolocator/geolocator.dart';

import '../models/domain_models.dart';

@pragma('vm:entry-point')
void startShiftLocationCallback() {
  FlutterForegroundTask.setTaskHandler(_ShiftLocationTaskHandler());
}

class _ShiftLocationTaskHandler extends TaskHandler {
  @override
  Future<void> onStart(DateTime timestamp, TaskStarter starter) async {}

  @override
  void onRepeatEvent(DateTime timestamp) {
    FlutterForegroundTask.updateService(
      notificationTitle: 'Pinvo Delivery — Đang trong ca giao',
      notificationText:
          'GPS hoạt động (${timestamp.hour.toString().padLeft(2, '0')}:${timestamp.minute.toString().padLeft(2, '0')}) — Bấm Kết thúc ca khi giao xong',
    );
  }

  @override
  Future<void> onDestroy(DateTime timestamp, bool isTimeout) async {}
}

abstract class LocationServiceController {
  bool get isShiftActive;
  Future<void> initialize();
  Future<bool> startShift();
  Future<void> stopShift();
  Future<LatLngPoint> getCurrentLocation();
}

/// Foreground-only GPS service compliant with Google Play policy (no ACCESS_BACKGROUND_LOCATION).
/// Started strictly when shipper taps "Bắt đầu ca giao" and stopped immediately on "Kết thúc ca" or token revocation.
class FlutterForegroundLocationService implements LocationServiceController {
  bool _isShiftActive = false;

  @override
  bool get isShiftActive => _isShiftActive;

  @override
  Future<void> initialize() async {
    FlutterForegroundTask.init(
      androidNotificationOptions: AndroidNotificationOptions(
        channelId: 'pinvo_delivery_shift_channel',
        channelName: 'Ca giao hàng Pinvo Delivery',
        channelDescription: 'Giữ tín hiệu GPS ổn định trong khi shipper đang giao hàng',
        channelImportance: NotificationChannelImportance.LOW,
        priority: NotificationPriority.LOW,
      ),
      iosNotificationOptions: const IOSNotificationOptions(
        showNotification: false,
        playSound: false,
      ),
      foregroundTaskOptions: ForegroundTaskOptions(
        eventAction: ForegroundTaskEventAction.repeat(15000),
        autoRunOnBoot: false,
        autoRunOnMyPackageReplaced: false,
        allowWakeLock: true,
        allowWifiLock: false,
      ),
    );
  }

  Future<void> _ensureForegroundLocationPermission() async {
    final serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) {
      throw StateError('Vui lòng bật GPS trên điện thoại trước khi bắt đầu ca giao.');
    }

    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (permission == LocationPermission.denied ||
        permission == LocationPermission.deniedForever) {
      throw StateError('Ứng dụng cần quyền vị trí khi sử dụng để dẫn đường và báo ngập.');
    }
  }

  @override
  Future<bool> startShift() async {
    await _ensureForegroundLocationPermission();

    final notificationPermission =
        await FlutterForegroundTask.checkNotificationPermission();
    if (notificationPermission != NotificationPermission.granted) {
      await FlutterForegroundTask.requestNotificationPermission();
    }

    final result = await FlutterForegroundTask.startService(
      serviceId: 256,
      serviceTypes: [ForegroundServiceTypes.location],
      notificationTitle: 'Pinvo Delivery — Đang trong ca giao',
      notificationText: 'GPS đang hoạt động phục vụ dẫn đường và báo ngập 1 chạm',
      callback: startShiftLocationCallback,
    );

    _isShiftActive = result is ServiceRequestSuccess;
    return _isShiftActive;
  }

  @override
  Future<void> stopShift() async {
    _isShiftActive = false;
    try {
      if (await FlutterForegroundTask.isRunningService) {
        await FlutterForegroundTask.stopService();
      }
    } catch (_) {
      // Safe no-op in unit tests / non-Android hosts
    }
  }

  @override
  Future<LatLngPoint> getCurrentLocation() async {
    await _ensureForegroundLocationPermission();
    final pos = await Geolocator.getCurrentPosition(
      locationSettings: const LocationSettings(
        accuracy: LocationAccuracy.high,
        timeLimit: Duration(seconds: 10),
      ),
    );
    return LatLngPoint(lat: pos.latitude, lng: pos.longitude);
  }
}
