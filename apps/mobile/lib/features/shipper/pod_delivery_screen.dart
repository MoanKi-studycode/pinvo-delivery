import 'dart:io';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/core_providers.dart';
import '../../core/models/domain_models.dart';

class PodDeliveryScreen extends ConsumerStatefulWidget {
  const PodDeliveryScreen({super.key, required this.order});

  final OrderItem order;

  @override
  ConsumerState<PodDeliveryScreen> createState() => _PodDeliveryScreenState();
}

class _PodDeliveryScreenState extends ConsumerState<PodDeliveryScreen> {
  final _picker = ImagePicker();
  String? _photoPath;
  bool _updateCustomerCoord = false;
  bool _submitting = false;

  Future<void> _capturePhoto(ImageSource source) async {
    final file = await _picker.pickImage(source: source, imageQuality: 85);
    if (file != null && mounted) {
      setState(() => _photoPath = file.path);
    }
  }

  Future<void> _confirmDelivered() async {
    if (_photoPath == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Vui lòng chụp ảnh xác nhận giao hàng (POD).')),
      );
      return;
    }

    setState(() => _submitting = true);
    try {
      LatLngPoint? verifiedLocation;
      if (_updateCustomerCoord) {
        try {
          verifiedLocation =
              await ref.read(locationServiceProvider).getCurrentLocation();
        } catch (_) {}
      }

      // Offline-first: writes to Drift sync_queue immediately and syncs if online
      final summary =
          await ref.read(offlineSyncServiceProvider).enqueueOrderAction(
                orderId: widget.order.id,
                action: 'DELIVERED',
                localPhotoPath: _photoPath,
                verifiedLocation: verifiedLocation,
                updateCustomerCoord:
                    _updateCustomerCoord && verifiedLocation != null,
              );

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              summary.remainingCount == 0
                  ? 'Đã xác nhận giao hàng & tải ảnh POD lên đám mây!'
                  : 'Mất mạng: Đã lưu POD cục bộ vào hàng đợi Offline, tự động đồng bộ khi có sóng.',
            ),
            backgroundColor:
                summary.remainingCount == 0 ? Colors.green : Colors.orange,
          ),
        );
        Navigator.of(context).pop(true);
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Xác nhận Giao hàng (POD)')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Card(
              child: ListTile(
                title: Text(
                  '${widget.order.customerName ?? 'Khách lẻ'} — ${widget.order.customerPhone}',
                ),
                subtitle: Text(
                  '${widget.order.deliveryAddressText}\nCOD: ${formatVnd(widget.order.codAmount)}',
                ),
              ),
            ),
            const SizedBox(height: 16),
            if (_photoPath != null)
              ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: Image.file(
                  File(_photoPath!),
                  height: 220,
                  fit: BoxFit.cover,
                ),
              )
            else
              Container(
                height: 180,
                decoration: BoxDecoration(
                  color: Colors.grey.shade200,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Center(
                  child: Text('Chưa chụp ảnh bằng chứng giao hàng (POD)'),
                ),
              ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _capturePhoto(ImageSource.camera),
                    icon: const Icon(Icons.camera_alt),
                    label: const Text('Chụp ảnh POD'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _capturePhoto(ImageSource.gallery),
                    icon: const Icon(Icons.photo_library),
                    label: const Text('Chọn từ máy'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            CheckboxListTile(
              value: _updateCustomerCoord,
              onChanged: (v) =>
                  setState(() => _updateCustomerCoord = v ?? false),
              title: const Text('Cập nhật tọa độ cửa nhà'),
              subtitle: const Text(
                'Lưu vị trí GPS hiện tại thành tọa độ chuẩn (SHIPPER_VERIFIED) cho các đơn sau.',
              ),
            ),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: _submitting ? null : _confirmDelivered,
              style: FilledButton.styleFrom(
                backgroundColor: Colors.green.shade700,
                padding: const EdgeInsets.symmetric(vertical: 14),
              ),
              child: Text(
                _submitting ? 'Đang xử lý...' : 'Xác nhận Đã giao (Hỗ trợ Offline)',
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
