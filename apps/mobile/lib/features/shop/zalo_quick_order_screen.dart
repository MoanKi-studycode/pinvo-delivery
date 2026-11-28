import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:maplibre_gl/maplibre_gl.dart';
import 'package:uuid/uuid.dart';

import '../../core/config/app_config.dart';
import '../../core/core_providers.dart';
import '../../core/models/domain_models.dart';
import '../../core/network/api_client.dart';
import '../../core/share/zalo_share_handler.dart';

class ZaloQuickOrderScreen extends ConsumerStatefulWidget {
  const ZaloQuickOrderScreen({super.key});

  @override
  ConsumerState<ZaloQuickOrderScreen> createState() =>
      _ZaloQuickOrderScreenState();
}

class _ZaloQuickOrderScreenState extends ConsumerState<ZaloQuickOrderScreen> {
  static const _uuid = Uuid();

  final _zaloCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _nameCtrl = TextEditingController();
  final _labelCtrl = TextEditingController(text: 'Nhà riêng');
  final _addressCtrl = TextEditingController();
  final _codCtrl = TextEditingController(text: '0');
  final _shipFeeCtrl = TextEditingController(text: '20000');
  final _noteCtrl = TextEditingController();

  String _idempotencyKey = _uuid.v4();
  String _shippingPayer = 'RECEIVER';
  String _coordSource = 'MANUAL_PIN';
  String? _saveAddressMode;
  LatLngPoint? _selectedLocation;
  ParseZaloResult? _parseResult;
  MapLibreMapController? _mapController;

  bool _isParsing = false;
  bool _isCreating = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final initialShared = ref.read(sharedZaloTextProvider);
      if (initialShared != null && initialShared.isNotEmpty) {
        _consumeAndParseSharedText(initialShared);
      }
    });
  }

  @override
  void dispose() {
    _zaloCtrl.dispose();
    _phoneCtrl.dispose();
    _nameCtrl.dispose();
    _labelCtrl.dispose();
    _addressCtrl.dispose();
    _codCtrl.dispose();
    _shipFeeCtrl.dispose();
    _noteCtrl.dispose();
    super.dispose();
  }

  Future<void> _consumeAndParseSharedText(String text) async {
    _zaloCtrl.text = text;
    ref.read(sharedZaloTextProvider.notifier).consume();
    await _parseZaloText();
  }

  Future<void> _parseZaloText() async {
    final rawText = _zaloCtrl.text.trim();
    if (rawText.isEmpty) return;

    setState(() => _isParsing = true);
    try {
      final parsed = await ref.read(apiClientProvider).parseZalo(rawText);
      setState(() {
        _parseResult = parsed;
        if (parsed.phone != null) _phoneCtrl.text = parsed.phone!;
        if (parsed.matchedCustomer?.fullName != null) {
          _nameCtrl.text = parsed.matchedCustomer!.fullName!;
        }
        _noteCtrl.text = parsed.note;
        if (_addressCtrl.text.isEmpty) {
          _addressCtrl.text =
              parsed.matchedCustomer?.defaultAddress?.addressText ??
                  parsed.note;
        }
        if (parsed.location != null) {
          _selectedLocation = parsed.location;
          _coordSource = parsed.coordSource ?? 'ZALO_LINK';
        } else if (parsed.matchedCustomer?.defaultAddress != null) {
          _selectedLocation = parsed.matchedCustomer!.defaultAddress!.location;
          _coordSource = 'MANUAL_PIN';
        } else {
          _selectedLocation = null;
          _coordSource = 'MANUAL_PIN';
        }
      });

      if (_selectedLocation != null && _mapController != null) {
        await _syncMapPin(_selectedLocation!);
      }

      // UC-03: Prompt dialog when new Zalo coordinate diverges > 200m from saved customer address
      if (parsed.exceedsDistanceThreshold && mounted) {
        final chosenMode = await showDialog<String>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('Tọa độ lệch hơn 200m'),
            content: Text(
              'Tọa độ mới lệch ${parsed.distanceWarningMeters}m so với địa chỉ mặc định đã lưu của khách. Bạn muốn xử lý thế nào?',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(ctx).pop('UPDATE_EXISTING'),
                child: const Text('Cập nhật địa chỉ cũ'),
              ),
              FilledButton(
                onPressed: () => Navigator.of(ctx).pop('NEW'),
                child: const Text('Lưu địa chỉ mới (VD: Công ty)'),
              ),
            ],
          ),
        );
        if (chosenMode != null && mounted) {
          setState(() => _saveAddressMode = chosenMode);
        }
      }
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(ApiClient.extractErrorMessage(err)),
            backgroundColor: Colors.red.shade700,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isParsing = false);
    }
  }

  Future<void> _syncMapPin(LatLngPoint point) async {
    final ctrl = _mapController;
    if (ctrl == null) return;
    await ctrl.clearCircles();
    await ctrl.addCircle(
      CircleOptions(
        geometry: LatLng(point.lat, point.lng),
        circleColor: '#DC2626',
        circleRadius: 8,
        circleStrokeColor: '#FFFFFF',
        circleStrokeWidth: 2,
      ),
    );
    await ctrl.animateCamera(
      CameraUpdate.newLatLngZoom(LatLng(point.lat, point.lng), 15),
    );
  }

  Future<void> _createOrder() async {
    if (_phoneCtrl.text.trim().length < 8 ||
        _addressCtrl.text.trim().isEmpty ||
        _selectedLocation == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Vui lòng nhập SĐT, địa chỉ và chấm ghim tọa độ trên bản đồ.',
          ),
        ),
      );
      return;
    }

    setState(() => _isCreating = true);
    try {
      await ref.read(apiClientProvider).createOrder(
            idempotencyKey: _idempotencyKey,
            customerPhone: _phoneCtrl.text.trim(),
            customerName: _nameCtrl.text.trim(),
            addressLabel: _labelCtrl.text.trim().isEmpty
                ? 'Nhà riêng'
                : _labelCtrl.text.trim(),
            addressText: _addressCtrl.text.trim(),
            location: _selectedLocation!,
            coordSource: _coordSource,
            saveAddressMode: _saveAddressMode,
            codAmount: int.tryParse(_codCtrl.text.trim()) ?? 0,
            shippingFee: int.tryParse(_shipFeeCtrl.text.trim()) ?? 0,
            shippingPayer: _shippingPayer,
            deliveryNote: _noteCtrl.text.trim(),
          );

      // Reset form & mint fresh Idempotency-Key for next order
      setState(() {
        _idempotencyKey = _uuid.v4();
        _zaloCtrl.clear();
        _phoneCtrl.clear();
        _nameCtrl.clear();
        _addressCtrl.clear();
        _noteCtrl.clear();
        _codCtrl.text = '0';
        _parseResult = null;
        _selectedLocation = null;
        _saveAddressMode = null;
      });

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Tạo đơn hàng thành công!'),
            backgroundColor: Colors.green,
          ),
        );
      }
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(ApiClient.extractErrorMessage(err)),
            backgroundColor: Colors.red.shade700,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isCreating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<String?>(sharedZaloTextProvider, (_, next) {
      if (next != null && next.isNotEmpty) {
        _consumeAndParseSharedText(next);
      }
    });

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Card(
            color: const Color(0xFFEFF6FF),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    '1. Chia sẻ từ Zalo hoặc dán tin nhắn',
                    style: TextStyle(fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _zaloCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(
                      hintText:
                          'VD: Anh Hùng 0905123456 2 thùng nước https://maps.app.goo.gl/xyz',
                      filled: true,
                      fillColor: Colors.white,
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 8),
                  FilledButton.icon(
                    onPressed: _isParsing ? null : _parseZaloText,
                    icon: const Icon(Icons.auto_fix_high),
                    label: Text(
                      _isParsing ? 'Đang tách...' : 'Tách SĐT & Tọa độ',
                    ),
                  ),
                  if (_parseResult != null && _parseResult!.location == null)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Text(
                        'Không tìm thấy tọa độ trong link — hãy chạm lên bản đồ bên dưới để chấm ghim thủ công.',
                        style: TextStyle(
                          color: Colors.amber.shade900,
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          // Mini MapLibre manual pin selector
          SizedBox(
            height: 210,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Stack(
                children: [
                  MapLibreMap(
                    styleString: AppConfig.resolvedMapStyle,
                    initialCameraPosition: CameraPosition(
                      target: LatLng(
                        _selectedLocation?.lat ?? 12.2388,
                        _selectedLocation?.lng ?? 109.1967,
                      ),
                      zoom: 14,
                    ),
                    onMapCreated: (ctrl) {
                      _mapController = ctrl;
                    },
                    onMapClick: (_, coords) async {
                      final picked = LatLngPoint(
                        lat: coords.latitude,
                        lng: coords.longitude,
                      );
                      setState(() {
                        _selectedLocation = picked;
                        _coordSource = 'MANUAL_PIN';
                      });
                      await _syncMapPin(picked);
                    },
                  ),
                  Positioned(
                    bottom: 8,
                    left: 8,
                    right: 8,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.black87,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        _selectedLocation == null
                            ? 'Chạm lên bản đồ để chấm ghim tọa độ giao hàng'
                            : 'Ghim: ${_selectedLocation!.lat.toStringAsFixed(5)}, ${_selectedLocation!.lng.toStringAsFixed(5)} ($_coordSource)',
                        style:
                            const TextStyle(color: Colors.white, fontSize: 12),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(
                    labelText: 'SĐT khách *',
                    border: OutlineInputBorder(),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _nameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Tên khách',
                    border: OutlineInputBorder(),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _addressCtrl,
            decoration: const InputDecoration(
              labelText: 'Địa chỉ giao hàng *',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _codCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Tiền hàng COD (đ)',
                    border: OutlineInputBorder(),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _shipFeeCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Phí ship (đ)',
                    border: OutlineInputBorder(),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            initialValue: _shippingPayer,
            decoration: const InputDecoration(
              labelText: 'Bên trả phí ship',
              border: OutlineInputBorder(),
            ),
            items: const [
              DropdownMenuItem(value: 'RECEIVER', child: Text('Khách trả')),
              DropdownMenuItem(value: 'SENDER', child: Text('Shop trả')),
            ],
            onChanged: (v) => setState(() => _shippingPayer = v ?? 'RECEIVER'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _noteCtrl,
            decoration: const InputDecoration(
              labelText: 'Ghi chú giao hàng',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _isCreating ? null : _createOrder,
            style: FilledButton.styleFrom(
              backgroundColor: Colors.green.shade700,
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
            child: Text(
              _isCreating ? 'Đang tạo đơn...' : 'Tạo đơn hàng (Idempotent)',
              style: const TextStyle(fontWeight: FontWeight.bold),
            ),
          ),
        ],
      ),
    );
  }
}
