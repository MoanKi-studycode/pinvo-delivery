import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:maplibre_gl/maplibre_gl.dart';

import '../../core/config/app_config.dart';
import '../../core/core_providers.dart';
import '../../core/models/domain_models.dart';
import '../../core/network/api_client.dart';

class ShopMapHazardsScreen extends ConsumerStatefulWidget {
  const ShopMapHazardsScreen({super.key});

  @override
  ConsumerState<ShopMapHazardsScreen> createState() =>
      _ShopMapHazardsScreenState();
}

class _ShopMapHazardsScreenState extends ConsumerState<ShopMapHazardsScreen> {
  List<HazardZoneModel> _hazards = const [];
  MapLibreMapController? _mapCtrl;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadHazards();
  }

  Future<void> _loadHazards() async {
    setState(() => _loading = true);
    try {
      final hazards = await ref.read(apiClientProvider).fetchActiveHazards();
      await ref.read(appDatabaseProvider).cacheHazards(hazards);
      if (mounted) {
        setState(() => _hazards = hazards);
        await _renderHazardPins();
      }
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(ApiClient.extractErrorMessage(err))),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _renderHazardPins() async {
    final ctrl = _mapCtrl;
    if (ctrl == null) return;
    await ctrl.clearCircles();
    for (final h in _hazards) {
      await ctrl.addCircle(
        CircleOptions(
          geometry: LatLng(h.centerPoint.lat, h.centerPoint.lng),
          circleColor: '#EF4444',
          circleOpacity: 0.45,
          circleRadius: 18,
          circleStrokeColor: '#991B1B',
          circleStrokeWidth: 2,
        ),
      );
    }
  }

  Future<void> _dismissHazard(String hazardId) async {
    try {
      await ref.read(apiClientProvider).dismissHazard(hazardId);
      await _loadHazards();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Đã tắt vùng ngập sớm!')),
        );
      }
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(ApiClient.extractErrorMessage(err))),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        SizedBox(
          height: 260,
          child: MapLibreMap(
            styleString: AppConfig.resolvedMapStyle,
            initialCameraPosition: const CameraPosition(
              target: LatLng(12.2388, 109.1967),
              zoom: 13,
            ),
            onMapCreated: (ctrl) {
              _mapCtrl = ctrl;
              _renderHazardPins();
            },
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Vùng ngập / kẹt đang hoạt động (${_hazards.length})',
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
              IconButton(
                icon: const Icon(Icons.refresh),
                onPressed: _loadHazards,
              ),
            ],
          ),
        ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _hazards.isEmpty
                  ? const Center(
                      child: Text('Không có vùng ngập nào đang hoạt động.'),
                    )
                  : ListView.builder(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      itemCount: _hazards.length,
                      itemBuilder: (context, idx) {
                        final h = _hazards[idx];
                        return Card(
                          child: ListTile(
                            leading: const Icon(
                              Icons.flood,
                              color: Colors.red,
                            ),
                            title: Text(h.hazardType),
                            subtitle: Text(
                              '${h.centerPoint.lat.toStringAsFixed(4)}, ${h.centerPoint.lng.toStringAsFixed(4)}',
                            ),
                            trailing: OutlinedButton(
                              onPressed: () => _dismissHazard(h.id),
                              child: const Text('Tắt sớm'),
                            ),
                          ),
                        );
                      },
                    ),
        ),
      ],
    );
  }
}
