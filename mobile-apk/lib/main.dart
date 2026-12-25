import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'data/local_database.dart';
import 'services/auth_service.dart';
import 'services/offline_sync_service.dart';
import 'ui/auth_screen.dart';
import 'ui/dashboard_screen.dart';
import 'ui/inventory_purchases_screen.dart';
import 'ui/orders_tracking_screen.dart';
import 'ui/pos_screen.dart';
import 'ui/subscription_devices_screen.dart';
import 'ui/theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: BrandColors.darkBg,
      statusBarIconBrightness: Brightness.light,
      systemNavigationBarColor: BrandColors.darkBg,
      systemNavigationBarIconBrightness: Brightness.light,
    ),
  );
  runApp(const ElGoleaMobileApp());
}

class ElGoleaMobileApp extends StatefulWidget {
  const ElGoleaMobileApp({super.key, this.testHome});

  final Widget? testHome;

  @override
  State<ElGoleaMobileApp> createState() => _ElGoleaMobileAppState();
}

class _ElGoleaMobileAppState extends State<ElGoleaMobileApp> {
  ThemeMode _themeMode = ThemeMode.dark;
  StoreUser? _currentUser;
  bool _booting = true;

  @override
  void initState() {
    super.initState();
    if (widget.testHome == null) {
      _bootstrap();
    } else {
      _booting = false;
    }
  }

  Future<void> _bootstrap() async {
    try {
      final mode = await LocalDatabase.instance.getMeta('theme_mode', fallback: 'dark');
      await OfflineSyncService.instance.init();
      final user = await AuthService.instance.restoreSession();
      if (!mounted) return;
      setState(() {
        _themeMode = mode == 'light' ? ThemeMode.light : ThemeMode.dark;
        _currentUser = user;
        _booting = false;
      });
    } catch (_) {
      if (mounted) setState(() => _booting = false);
    }
  }

  Future<void> _toggleTheme() async {
    final next = _themeMode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
    setState(() => _themeMode = next);
    await LocalDatabase.instance.setMeta('theme_mode', next == ThemeMode.dark ? 'dark' : 'light');
  }

  Future<void> _logout() async {
    await AuthService.instance.logout();
    if (!mounted) return;
    setState(() => _currentUser = null);
  }

  @override
  Widget build(BuildContext context) {
    final darkTheme = ThemeData(
      brightness: Brightness.dark,
      fontFamily: 'Cairo',
      scaffoldBackgroundColor: BrandColors.darkBg,
      colorScheme: const ColorScheme.dark(
        primary: BrandColors.darkGold,
        onPrimary: BrandColors.darkOnGold,
        surface: BrandColors.darkSurface,
        onSurface: BrandColors.darkText,
        error: BrandColors.error,
      ),
      useMaterial3: true,
    );

    final lightTheme = ThemeData(
      brightness: Brightness.light,
      fontFamily: 'Cairo',
      scaffoldBackgroundColor: BrandColors.lightBg,
      colorScheme: const ColorScheme.light(
        primary: BrandColors.lightBronze,
        onPrimary: Colors.white,
        surface: BrandColors.lightSurface,
        onSurface: BrandColors.lightText,
      ),
      useMaterial3: true,
    );

    Widget homeWidget;
    if (widget.testHome != null) {
      homeWidget = widget.testHome!;
    } else if (_booting) {
      homeWidget = Scaffold(
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(20),
                child: Image.asset('assets/icon.png', width: 76, height: 76),
              ),
              const SizedBox(height: 14),
              const Text(
                'EL GOLEA FASHION',
                style: TextStyle(fontWeight: FontWeight.w900, fontSize: 18),
              ),
              const SizedBox(height: 12),
              const CircularProgressIndicator(strokeWidth: 2.5),
            ],
          ),
        ),
      );
    } else if (_currentUser == null) {
      homeWidget = AuthScreen(
        isDark: _themeMode == ThemeMode.dark,
        onToggleTheme: _toggleTheme,
        onAuthenticated: (user) => setState(() => _currentUser = user),
      );
    } else {
      homeWidget = MainShell(
        currentUser: _currentUser!,
        isDark: _themeMode == ThemeMode.dark,
        onToggleTheme: _toggleTheme,
        onLogout: _logout,
      );
    }

    return MaterialApp(
      title: 'EL GOLEA FASHION',
      debugShowCheckedModeBanner: false,
      themeMode: _themeMode,
      theme: lightTheme,
      darkTheme: darkTheme,
      builder: (context, child) {
        return Directionality(
          textDirection: TextDirection.rtl,
          child: child ?? const SizedBox.shrink(),
        );
      },
      home: homeWidget,
    );
  }
}

class MainShell extends StatefulWidget {
  const MainShell({
    super.key,
    required this.currentUser,
    required this.isDark,
    required this.onToggleTheme,
    required this.onLogout,
  });

  final StoreUser currentUser;
  final bool isDark;
  final VoidCallback onToggleTheme;
  final Future<void> Function() onLogout;

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  late int _tab = widget.currentUser.canViewReports ? 0 : 1;
  int _refreshSeed = 0;
  String? _trackingOrderId;

  @override
  void initState() {
    super.initState();
    OfflineSyncService.instance.addListener(_onSyncChange);
  }

  @override
  void dispose() {
    OfflineSyncService.instance.removeListener(_onSyncChange);
    super.dispose();
  }

  void _onSyncChange() {
    if (mounted) setState(() {});
  }

  void _bumpData() {
    setState(() => _refreshSeed++);
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final sync = OfflineSyncService.instance;
    final user = widget.currentUser;

    Widget body;
    switch (_tab) {
      case 0:
        body = user.canViewReports
            ? DashboardScreen(
                key: ValueKey('dash_$_refreshSeed'),
                onJumpTab: (i) => setState(() => _tab = i),
                onDataChanged: _bumpData,
              )
            : PosScreen(
                key: ValueKey('pos_$_refreshSeed'),
                onSaleCompleted: _bumpData,
              );
        break;
      case 1:
        body = PosScreen(
          key: ValueKey('pos_$_refreshSeed'),
          onSaleCompleted: _bumpData,
        );
        break;
      case 2:
        body = InventoryPurchasesScreen(
          key: ValueKey('inv_$_refreshSeed'),
          onInventoryChanged: _bumpData,
        );
        break;
      case 3:
        body = OrdersScreen(
          key: ValueKey('ord_$_refreshSeed'),
          onOpenTracking: (id) {
            setState(() {
              _trackingOrderId = id;
              _tab = 4;
            });
          },
          onOrdersChanged: _bumpData,
        );
        break;
      case 4:
        body = TrackingScreen(
          key: ValueKey('trk_$_refreshSeed'),
          initialOrderId: _trackingOrderId,
          onOrdersChanged: _bumpData,
        );
        break;
      default:
        body = CustomersAndDevicesScreen(
          key: ValueKey('crm_$_refreshSeed'),
          onDataChanged: _bumpData,
          onLogout: widget.onLogout,
        );
        break;
    }

    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 58,
        backgroundColor: cs.surface,
        elevation: 0,
        title: Row(
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: Image.asset('assets/icon.png', width: 32, height: 32),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'EL GOLEA FASHION',
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w900,
                      color: cs.primary,
                    ),
                  ),
                  Text(
                    '${user.fullName} • ${sync.pendingCount > 0 ? '${sync.pendingCount} بانتظار المزامنة' : 'متاح أوفلاين'}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 10.5),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'مزامنة الآن',
            onPressed: sync.isSyncing ? null : () => sync.syncNow(),
            icon: sync.isSyncing
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Icon(
                    sync.pendingCount > 0
                        ? Icons.cloud_upload_rounded
                        : Icons.cloud_done_rounded,
                    color: sync.pendingCount > 0
                        ? BrandColors.warning
                        : BrandColors.success,
                  ),
          ),
          IconButton(
            tooltip: 'تبديل المظهر',
            onPressed: widget.onToggleTheme,
            icon: Icon(
              widget.isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
            ),
          ),
          IconButton(
            tooltip: 'خروج / تبديل الحساب',
            onPressed: widget.onLogout,
            icon: const Icon(Icons.logout_rounded),
          ),
        ],
      ),
      body: body,
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.dashboard_rounded),
            label: 'القيادة',
          ),
          NavigationDestination(
            icon: Icon(Icons.point_of_sale_rounded),
            label: 'كاشير',
          ),
          NavigationDestination(
            icon: Icon(Icons.inventory_2_rounded),
            label: 'مخزون وشراء',
          ),
          NavigationDestination(
            icon: Icon(Icons.local_shipping_outlined),
            label: 'طلبيات',
          ),
          NavigationDestination(
            icon: Icon(Icons.route_rounded),
            label: 'الطرود',
          ),
          NavigationDestination(
            icon: Icon(Icons.verified_user_rounded),
            label: 'الباقة والعملاء',
          ),
        ],
      ),
    );
  }
}
