import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/core_providers.dart';
import '../../core/models/domain_models.dart';
import '../../core/network/api_client.dart';

class ShipperCodScreen extends ConsumerStatefulWidget {
  const ShipperCodScreen({super.key, this.routeId});

  final String? routeId;

  @override
  ConsumerState<ShipperCodScreen> createState() => _ShipperCodScreenState();
}

class _ShipperCodScreenState extends ConsumerState<ShipperCodScreen> {
  final _noteCtrl = TextEditingController();
  CodSettlementItem? _submitted;
  bool _submitting = false;

  @override
  void dispose() {
    _noteCtrl.dispose();
    super.dispose();
  }

  Future<void> _submitCod() async {
    setState(() => _submitting = true);
    try {
      final result = await ref.read(apiClientProvider).submitCodSettlement(
            routeId: widget.routeId,
            note: _noteCtrl.text.trim(),
          );
      if (mounted) {
        setState(() => _submitted = result);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Đã gửi phiếu chốt sổ COD tới Chủ Shop!'),
            backgroundColor: Colors.green,
          ),
        );
      }
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(ApiClient.extractErrorMessage(err))),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Chốt sổ COD cuối ca')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Hệ thống sẽ tự động tổng hợp các đơn đã giao (DELIVERED), tách riêng Tiền hàng COD và Phí ship khách trả.',
              style: TextStyle(color: Colors.black87),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _noteCtrl,
              decoration: const InputDecoration(
                labelText: 'Ghi chú nộp tiền (tùy chọn)',
                hintText: 'VD: Đã nộp đủ tiền mặt tại quầy',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: _submitting ? null : _submitCod,
              icon: const Icon(Icons.send),
              label: Text(
                _submitting ? 'Đang tổng hợp...' : 'Gửi phiếu chốt sổ COD',
              ),
            ),
            if (_submitted != null) ...[
              const SizedBox(height: 24),
              Card(
                color: Colors.green.shade50,
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Phiếu đối soát đã tạo',
                        style: TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 16,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Tiền hàng COD: ${formatVnd(_submitted!.totalCodGoods)}',
                      ),
                      Text(
                        'Phí ship thu khách: ${formatVnd(_submitted!.totalShippingCollected)}',
                      ),
                      const Divider(),
                      Text(
                        'Tổng phải nộp: ${formatVnd(_submitted!.totalCodGoods + _submitted!.totalShippingCollected)}',
                        style: const TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 16,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text('Trạng thái: ${_submitted!.status}'),
                    ],
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
