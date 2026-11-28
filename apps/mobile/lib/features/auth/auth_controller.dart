import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/core_providers.dart';
import '../../core/models/domain_models.dart';
import '../../core/network/api_client.dart';

class AuthState {
  const AuthState({
    this.isInitializing = true,
    this.isSubmitting = false,
    this.user,
    this.errorMessage,
    this.revokedBanner,
  });

  final bool isInitializing;
  final bool isSubmitting;
  final AuthUser? user;
  final String? errorMessage;
  final String? revokedBanner;

  bool get isAuthenticated => user != null;

  AuthState copyWith({
    bool? isInitializing,
    bool? isSubmitting,
    AuthUser? user,
    bool clearUser = false,
    String? errorMessage,
    bool clearError = false,
    String? revokedBanner,
    bool clearRevokedBanner = false,
  }) {
    return AuthState(
      isInitializing: isInitializing ?? this.isInitializing,
      isSubmitting: isSubmitting ?? this.isSubmitting,
      user: clearUser ? null : (user ?? this.user),
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      revokedBanner:
          clearRevokedBanner ? null : (revokedBanner ?? this.revokedBanner),
    );
  }
}

class AuthController extends Notifier<AuthState> {
  @override
  AuthState build() => const AuthState();

  Future<void> restoreSession() async {
    final db = ref.read(appDatabaseProvider);
    final session = await db.getCurrentSession();
    if (session != null) {
      ref.read(offlineSyncServiceProvider).startListening();
      state = AuthState(
        isInitializing: false,
        user: AuthUser(
          id: session.userId,
          role: session.role,
          shopId: session.shopId,
          fullName: session.fullName,
        ),
      );
    } else {
      state = const AuthState(isInitializing: false);
    }
  }

  Future<bool> login({
    required String phone,
    required String password,
  }) async {
    state = state.copyWith(
      isSubmitting: true,
      clearError: true,
      clearRevokedBanner: true,
    );

    try {
      final api = ref.read(apiClientProvider);
      final db = ref.read(appDatabaseProvider);
      final res = await api.login(phone: phone.trim(), password: password);

      if (!res.user.isShopOwner && !res.user.isShipper) {
        state = state.copyWith(
          isSubmitting: false,
          errorMessage:
              'Ứng dụng Mobile dành cho Chủ Shop và Shipper. Super Admin vui lòng dùng Web Admin.',
        );
        return false;
      }

      await db.saveSession(
        user: res.user,
        accessToken: res.tokens.accessToken,
        refreshToken: res.tokens.refreshToken,
      );
      ref.read(offlineSyncServiceProvider).startListening();

      state = AuthState(
        isInitializing: false,
        isSubmitting: false,
        user: res.user,
      );
      return true;
    } catch (err) {
      state = state.copyWith(
        isSubmitting: false,
        errorMessage: ApiClient.extractErrorMessage(err, 'Đăng nhập thất bại'),
      );
      return false;
    }
  }

  Future<void> logout() async {
    final db = ref.read(appDatabaseProvider);
    final api = ref.read(apiClientProvider);
    final locationService = ref.read(locationServiceProvider);

    final session = await db.getCurrentSession();
    if (session != null && session.refreshToken.isNotEmpty) {
      try {
        await api.logout(session.refreshToken);
      } catch (_) {}
    }

    await locationService.stopShift();
    await db.wipeAllData();

    state = const AuthState(isInitializing: false);
  }

  /// Triggered immediately by `AuthInterceptor` on `401 TOKEN_REVOKED` or `403 SHOP_SUSPENDED`
  /// after Drift SQLite has already been wiped.
  void handleForcedRevocation(String reasonCode) {
    final message = reasonCode == 'SHOP_SUSPENDED'
        ? 'Hộ kinh doanh đã bị tạm khóa. Dữ liệu offline cục bộ đã được xóa an toàn.'
        : 'Tài khoản đã bị thu hồi quyền truy cập. Toàn bộ dữ liệu offline trên thiết bị đã được xóa trắng.';
    state = AuthState(
      isInitializing: false,
      revokedBanner: message,
    );
  }
}

final authControllerProvider = NotifierProvider<AuthController, AuthState>(
  AuthController.new,
);
