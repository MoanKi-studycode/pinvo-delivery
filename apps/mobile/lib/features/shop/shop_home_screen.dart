import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/share/zalo_share_handler.dart';
import '../auth/auth_controller.dart';
import 'shop_cod_screen.dart';
import 'shop_map_hazards_screen.dart';
import 'shop_orders_screen.dart';
import 'zalo_quick_order_screen.dart';

class ShopHomeScreen extends ConsumerStatefulWidget {
  const ShopHomeScreen({super.key});

  @override
  ConsumerState<ShopHomeScreen> createState() => _ShopHomeScreenState();
}

class _ShopHomeScreenState extends ConsumerState<ShopHomeScreen> {
  int _currentIndex = 0;

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authControllerProvider).user;

    // Auto-switch to Smart Paste / Share Zalo tab when Android ACTION_SEND arrives
    ref.listen<String?>(sharedZaloTextProvider, (previous, next) {
      if (next != null && next.isNotEmpty && _currentIndex != 0) {
        setState(() => _currentIndex = 0);
      }
    });

    const pages = [
      ZaloQuickOrderScreen(),
      ShopOrdersScreen(),
      ShopMapHazardsScreen(),
      ShopCodScreen(),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Chủ Shop — Pinvo', style: TextStyle(fontSize: 16)),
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
            tooltip: 'Đăng xuất',
            icon: const Icon(Icons.logout),
            onPressed: () => ref.read(authControllerProvider.notifier).logout(),
          ),
        ],
      ),
      body: IndexedStack(index: _currentIndex, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _currentIndex,
        onDestinationSelected: (idx) => setState(() => _currentIndex = idx),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.share_location_outlined),
            selectedIcon: Icon(Icons.share_location),
            label: 'Lên đơn Zalo',
          ),
          NavigationDestination(
            icon: Icon(Icons.receipt_long_outlined),
            selectedIcon: Icon(Icons.receipt_long),
            label: 'Đơn hàng',
          ),
          NavigationDestination(
            icon: Icon(Icons.map_outlined),
            selectedIcon: Icon(Icons.map),
            label: 'Bản đồ & Ngập',
          ),
          NavigationDestination(
            icon: Icon(Icons.account_balance_wallet_outlined),
            selectedIcon: Icon(Icons.account_balance_wallet),
            label: 'COD',
          ),
        ],
      ),
    );
  }
}
