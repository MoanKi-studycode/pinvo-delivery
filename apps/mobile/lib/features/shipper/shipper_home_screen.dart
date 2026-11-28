import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/core_providers.dart';
import '../../core/models/domain_models.dart';
import '../../core/network/api_client.dart';
import '../auth/auth_controller.dart';
import 'pod_delivery_screen.dart';
import 'shipper_cod_screen.dart';

class ShipperHomeScreen extends ConsumerStatefulWidget {
  const ShipperHomeScreen({super.key});

  @override
  ConsumerState<ShipperHomeScreen> createState() => _ShipperHomeScreenState();
}

class _ShipperHomeScreenState extends ConsumerState<ShipperHomeScreen> {
  ActiveRouteModel? _activeRoute;
  bool _loading = true;
  bool _shiftActive = false;
  int _pendingSyncCount = 0;
  bool _isReportingHazard = false;

  @override
  void initState() {
    super.initState();
    _shiftActive = ref.read(locationServiceProvider).isShiftActive;
    _loadRoute();
  }

  Future<void> _loadRoute() async {
    setState(() => _loading = true);
    final db = ref.read(appDatabaseProvider);
    try {
      final route = await ref.read(apiClientProvider).fetchMyActiveRoute();
      if (route != null) {
        await db.cacheActiveRoute(route);
      }
      final pending = await db.getPendingSyncEvents();
      if (mounted) {
        setState(() {
          _activeRoute = route;
          _pendingSyncCount = pending.length;
        });
      }
    } catch (_) {
      // Offline fallback: read last cached route & stops directly from Drift SQLite
      final cached = await db.getCachedActiveRoute();
      final pending = await db.getPendingSyncEvents();
      if (mounted) {
        setState(() {
          _activeRoute = cached;
          _pendingSyncCount = pending.length;
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _toggleShift() async {
    final locationService = ref.read(locationServiceProvider);
    try {
      if (_shiftActive) {
        await locationService.stopShift();
        setState(() => _shiftActive = false);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Đã kết thúc ca giao và tắt dịch vụ định vị.'),
            ),
          );
        }
      } else {
        final started = await locationService.startShift();
        setState(() => _shiftActive = started);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                started
                    ? 'Đã bật ca giao hàng (Foreground GPS đang chạy).'
                    : 'Không thể bật dịch vụ định vị.',
              ),
            ),
          );
        }
      }
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(err.toString())),
        );
      }
    }
  }

  /// Launches external map navigation passing exact `lat,lng` coordinates (NEVER address text per PRD UC-06).
  Future<void> _navigateToStop(LatLngPoint location) async {
    final googleMapsUri = Uri.parse(
      'https://www.google.com/maps/dir/?api=1&destination=${location.lat},${location.lng}&travelmode=motorcycle',
    );
    if (!await launchUrl(googleMapsUri, mode: LaunchMode.externalApplication)) {
      final geoUri = Uri.parse(
        'geo:${location.lat},${location.lng}?q=${location.lat},${location.lng}',
      );
      await launchUrl(geoUri, mode: LaunchMode.externalApplication);
    }
  }

  /// 1-Tap Flood/Traffic Hazard Report using current GPS coordinates (UC-07).
  Future<void> _reportHazardOneTap() async {
    setState(() => _isReportingHazard = true);
    try {
      final currentLoc =
          await ref.read(locationServiceProvider).getCurrentLocation();
      await ref.read(apiClientProvider).reportHazard(
            hazardType: 'FLOOD',
            location: currentLoc,
            radiusMeters: 80,
            ttlMinutes: 150,
          );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Đã báo vùng ngập 80m (hiệu lực 2.5 giờ) tới các shipper cùng shop!',
            ),
            backgroundColor: Colors.orange,
          ),
        );
      }
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(ApiClient.extractErrorMessage(err, err.toString()))),
        );
      }
    } finally {
      if (mounted) setState(() => _isReportingHazard = false);
    }
  }

  Future<void> _flushOfflineQueue() async {
    final summary =
        await ref.read(offlineSyncServiceProvider).processPendingQueue();
    await _loadRoute();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Đồng bộ: ${summary.syncedCount} thành công, ${summary.conflictCount} xung đột, còn ${summary.remainingCount} chờ.',
          ),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authControllerProvider).user;

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Shipper — Tuyến giao', style: TextStyle(fontSize: 16)),
            if (user != null)
              Text(
                user.fullName,
                style: const TextStyle(fontSize: 12, color: Colors.white70),
              ),
          ],
        ),
        backgroundColor: const Color(0xFF0F172A),
        foregroundColor: Colors.white,
        actions: [
          IconButton(
            tooltip: 'Chốt sổ COD',
            icon: const Icon(Icons.account_balance_wallet),
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => ShipperCodScreen(routeId: _activeRoute?.id),
                ),
              );
            },
          ),
          IconButton(
            tooltip: 'Đăng xuất',
            icon: const Icon(Icons.logout),
            onPressed: () => ref.read(authControllerProvider.notifier).logout(),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: Colors.red.shade700,
        foregroundColor: Colors.white,
        onPressed: _isReportingHazard ? null : _reportHazardOneTap,
        icon: const Icon(Icons.flood),
        label: Text(_isReportingHazard ? 'Đang gửi...' : 'Báo ngập 1 chạm'),
      ),
      body: RefreshIndicator(
        onRefresh: _loadRoute,
        child: Column(
          children: [
            // Shift Start / Stop Bar (Foreground Location Service)
            Container(
              color: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              child: Row(
                children: [
                  Expanded(
                    child: FilledButton.icon(
                      onPressed: _toggleShift,
                      style: FilledButton.styleFrom(
                        backgroundColor: _shiftActive
                            ? Colors.red.shade700
                            : Colors.green.shade700,
                      ),
                      icon: Icon(_shiftActive ? Icons.stop_circle : Icons.play_arrow),
                      label: Text(
                        _shiftActive ? 'Kết thúc ca giao' : 'Bắt đầu ca giao',
                      ),
                    ),
                  ),
                  if (_pendingSyncCount > 0) ...[
                    const SizedBox(width: 8),
                    OutlinedButton.icon(
                      onPressed: _flushOfflineQueue,
                      icon: const Icon(Icons.sync),
                      label: Text('Sync ($_pendingSyncCount)'),
                    ),
                  ],
                ],
              ),
            ),

            // Red Hazard Fallback Banner (UC-04)
            if (_activeRoute?.hasHazardFallback == true)
              Container(
                width: double.infinity,
                color: Colors.red.shade700,
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                child: Row(
                  children: [
                    const Icon(Icons.warning_amber_rounded, color: Colors.white),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        _activeRoute!.warning ??
                            'Tuyến có thể đi qua vùng ngập/kẹt — chú ý quan sát',
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.bold,
                          fontSize: 13,
                        ),
                      ),
                    ),
                  ],
                ),
              ),

            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : _activeRoute == null || _activeRoute!.stops.isEmpty
                      ? ListView(
                          children: const [
                            SizedBox(height: 120),
                            Center(
                              child: Text('Hiện chưa có chuyến giao đang hoạt động.'),
                            ),
                          ],
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.fromLTRB(16, 12, 16, 96),
                          itemCount: _activeRoute!.stops.length,
                          separatorBuilder: (_, _) => const SizedBox(height: 10),
                          itemBuilder: (context, idx) {
                            final stop = _activeRoute!.stops[idx];
                            final delivered = stop.status == 'DELIVERED';
                            return Card(
                              child: Padding(
                                padding: const EdgeInsets.all(14),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        CircleAvatar(
                                          radius: 14,
                                          backgroundColor: delivered
                                              ? Colors.green
                                              : const Color(0xFF1D4ED8),
                                          child: Text(
                                            '${stop.stopOrder ?? (idx + 1)}',
                                            style: const TextStyle(
                                              color: Colors.white,
                                              fontSize: 12,
                                            ),
                                          ),
                                        ),
                                        const SizedBox(width: 10),
                                        Expanded(
                                          child: Text(
                                            '${stop.customerName ?? 'Khách lẻ'} — ${stop.customerPhone}',
                                            style: const TextStyle(
                                              fontWeight: FontWeight.bold,
                                            ),
                                          ),
                                        ),
                                        Chip(
                                          label: Text(
                                            stop.status,
                                            style: const TextStyle(fontSize: 11),
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 6),
                                    Text(stop.deliveryAddressText),
                                    const SizedBox(height: 4),
                                    Text(
                                      'COD: ${formatVnd(stop.codAmount)} • Ship (${stop.shippingPayer == 'RECEIVER' ? 'Khách' : 'Shop'}): ${formatVnd(stop.shippingFee)}',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w600,
                                        fontSize: 13,
                                      ),
                                    ),
                                    const SizedBox(height: 10),
                                    Row(
                                      children: [
                                        if (stop.deliveryLocation != null)
                                          OutlinedButton.icon(
                                            onPressed: () => _navigateToStop(
                                              stop.deliveryLocation!,
                                            ),
                                            icon: const Icon(Icons.navigation),
                                            label: const Text('Chỉ đường'),
                                          ),
                                        const Spacer(),
                                        if (!delivered)
                                          FilledButton.icon(
                                            onPressed: () async {
                                              final updated =
                                                  await Navigator.of(context)
                                                      .push<bool>(
                                                MaterialPageRoute(
                                                  builder: (_) =>
                                                      PodDeliveryScreen(
                                                    order: stop,
                                                  ),
                                                ),
                                              );
                                              if (updated == true) {
                                                await _loadRoute();
                                              }
                                            },
                                            icon: const Icon(Icons.camera_alt),
                                            label: const Text('Đã giao / POD'),
                                          ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
            ),
          ],
        ),
      ),
    );
  }
}
