import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/core_providers.dart';
import '../../core/models/domain_models.dart';
import '../../core/network/api_client.dart';

class ShopCodScreen extends ConsumerStatefulWidget {
  const ShopCodScreen({super.key});

  @override
  ConsumerState<ShopCodScreen> createState() => _ShopCodScreenState();
}

class _ShopCodScreenState extends ConsumerState<ShopCodScreen> {
  List<CodSettlementItem> _items = const [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await ref.read(apiClientProvider).fetchCodSettlements();
      if (mounted) setState(() => _items = list);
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

  Future<void> _confirm(String id) async {
    try {
      await ref.read(apiClientProvider).confirmCodSettlement(id);
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Đã xác nhận thu đủ tiền COD & ghi Audit Log!'),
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
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: _loading
          ? const Center(child: CircularProgressIndicator())
          : _items.isEmpty
              ? const Center(child: Text('Chưa có phiếu đối soát COD nào.'))
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: _items.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (context, idx) {
                    final item = _items[idx];
                    final pending = item.status == 'SHIPPER_SUBMITTED';
                    return Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  'Ngày ${item.settlementDate}',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                Chip(label: Text(item.status)),
                              ],
                            ),
                            Text('Tiền hàng COD: ${formatVnd(item.totalCodGoods)}'),
                            Text(
                              'Phí ship thu khách: ${formatVnd(item.totalShippingCollected)}',
                            ),
                            Text(
                              'Tổng nộp: ${formatVnd(item.totalCodGoods + item.totalShippingCollected)}',
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                color: Color(0xFF1D4ED8),
                              ),
                            ),
                            if (pending) ...[
                              const SizedBox(height: 10),
                              Align(
                                alignment: Alignment.centerRight,
                                child: FilledButton.icon(
                                  onPressed: () => _confirm(item.id),
                                  icon: const Icon(Icons.check_circle_outline),
                                  label: const Text('Xác nhận đã nhận đủ'),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    );
                  },
                ),
    );
  }
}
