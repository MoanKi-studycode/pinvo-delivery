import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'features/auth/auth_controller.dart';
import 'features/auth/login_screen.dart';
import 'features/shipper/shipper_home_screen.dart';
import 'features/shop/shop_home_screen.dart';

final appRouterProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authControllerProvider);

  return GoRouter(
    initialLocation: '/login',
    redirect: (context, state) {
      if (authState.isInitializing) return null;

      final isLogin = state.matchedLocation == '/login';
      final user = authState.user;

      if (user == null) {
        return isLogin ? null : '/login';
      }

      if (isLogin) {
        return user.isShopOwner ? '/shop' : '/shipper';
      }

      if (user.isShopOwner && state.matchedLocation.startsWith('/shipper')) {
        return '/shop';
      }
      if (user.isShipper && state.matchedLocation.startsWith('/shop')) {
        return '/shipper';
      }
      return null;
    },
    routes: [
      GoRoute(
        path: '/login',
        builder: (_, _) => const LoginScreen(),
      ),
      GoRoute(
        path: '/shop',
        builder: (_, _) => const ShopHomeScreen(),
      ),
      GoRoute(
        path: '/shipper',
        builder: (_, _) => const ShipperHomeScreen(),
      ),
    ],
  );
});

class SmeDeliveryApp extends ConsumerWidget {
  const SmeDeliveryApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(appRouterProvider);

    return MaterialApp.router(
      title: 'Pinvo Delivery',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF1D4ED8)),
        useMaterial3: true,
      ),
      routerConfig: router,
    );
  }
}
