import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/core_providers.dart';
import '../../core/models/domain_models.dart';
import '../../core/network/api_client.dart';

class ShopOrdersScreen extends ConsumerStatefulWidget {
  const ShopOrdersScreen({super.key});

  @override
  ConsumerState<ShopOrdersScreen> createState() => _ShopOrdersScreenState();
}

class _ShopOrdersScreenState extends ConsumerState<ShopOrdersScreen> {
  List<OrderItem> _orders = const [];
  List<ShipperItem> _shippers = const [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final api = ref.read(apiClientProvider);
      final results = await Future.wait([
        api.fetchOrders(),
        api.fetchShippers(),
      ]);
      if (mounted) {
        setState(() {
          _orders = results[0] as List<OrderItem>;
          _shippers = (results[1] as List<ShipperItem>)
              .where((s) => s.isActive)
              .toList();
        });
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

  Future<void> _showReassignDialog(OrderItem order) async {
    if (_shippers.isEmpty) return;
    String selectedShipperId = _shippers.first.id;
    final reasonCtrl = TextEditingController();

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Chuyển đơn giữa ca'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: selectedShipperId,
                decoration: const InputDecoration(
                  labelText: 'Chọn Shipper nhận đơn',
                  border: OutlineInputBorder(),
                ),
                items: _shippers
                    .map(
                      (s) => DropdownMenuItem(
                        value: s.id,
                        child: Text('${s.fullName} (${s.phone})'),
                      ),
                    )
                    .toList(),
                onChanged: (v) {
                  if (v != null) {
                    setDialogState(() => selectedShipperId = v);
                  }
                },
              ),
              const SizedBox(height: 12),
              TextField(
                controller: reasonCtrl,
                decoration: const InputDecoration(
                  labelText: 'Lý do chuyển',
                  border: OutlineInputBorder(),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Hủy'),
            ),
            FilledButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              child: const Text('Xác nhận'),
            ),
          ],
        ),
      ),
    );

    if (confirmed == true) {
      try {
        await ref.read(apiClientProvider).reassignOrder(
              orderId: order.id,
              toShipperId: selectedShipperId,
              reason: reasonCtrl.text.trim(),
            );
        await _loadData();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Đã chuyển đơn cho shipper mới!')),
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
    reasonCtrl.dispose();
  }

  Future<void> _autoAssignPending() async {
    final pendingIds = _orders
        .where((o) => o.status == 'CREATED')
        .map((o) => o.id)
        .toList();
    if (pendingIds.isEmpty || _shippers.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Cần ít nhất 1 đơn Chờ giao và 1 Shipper hoạt động.'),
        ),
      );
      return;
    }

    final today = DateTime.now().toIso8601String().substring(0, 10);
    try {
      await ref.read(apiClientProvider).autoAssignRoutes(
            tripDate: today,
            orderIds: pendingIds,
            shipperIds: _shippers.map((s) => s.id).toList(),
          );
      await _loadData();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Đã chia tuyến tự động & gửi Push cho Shipper!'),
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
      onRefresh: _loadData,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
            child: Row(
              children: [
                Expanded(
                  child: FilledButton.icon(
                    onPressed: _autoAssignPending,
                    icon: const Icon(Icons.alt_route),
                    label: const Text('Tự động chia tuyến đơn chờ'),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _orders.isEmpty
                    ? const Center(child: Text('Chưa có đơn hàng nào.'))
                    : ListView.separated(
                        padding: const EdgeInsets.all(16),
                        itemCount: _orders.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 10),
                        itemBuilder: (context, idx) {
                          final order = _orders[idx];
                          final canReassign = order.status != 'DELIVERED' &&
                              order.status != 'CANCELLED';
                          return Card(
                            child: ListTile(
                              title: Text(
                                '${order.customerName ?? 'Khách lẻ'} — ${order.customerPhone}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                  fontSize: 14,
                                ),
                              ),
                              subtitle: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(order.deliveryAddressText),
                                  const SizedBox(height: 4),
                                  Text(
                                    'COD: ${formatVnd(order.codAmount)} • Ship: ${formatVnd(order.shippingFee)} • ${order.status}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ),
                              trailing: canReassign
                                  ? IconButton(
                                      tooltip: 'Chuyển shipper',
                                      icon: const Icon(Icons.swap_horiz),
                                      onPressed: () =>
                                          _showReassignDialog(order),
                                    )
                                  : const Icon(
                                      Icons.check_circle,
                                      color: Colors.green,
                                    ),
                            ),
                          );
                        },
                      ),
          ),
        ],
      ),
    );
  }
}
