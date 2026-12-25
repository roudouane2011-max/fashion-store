import 'package:flutter/material.dart';

import '../data/local_database.dart';
import '../services/auth_service.dart';
import '../services/offline_sales_service.dart';
import '../services/offline_sync_service.dart';
import 'lan_webview_screen.dart';
import 'theme.dart';

class CustomersAndDevicesScreen extends StatefulWidget {
  const CustomersAndDevicesScreen({
    super.key,
    required this.onDataChanged,
    this.onLogout,
  });

  final VoidCallback onDataChanged;
  final Future<void> Function()? onLogout;

  @override
  State<CustomersAndDevicesScreen> createState() =>
      _CustomersAndDevicesScreenState();
}

class _CustomersAndDevicesScreenState extends State<CustomersAndDevicesScreen> {
  int _tab = 0; // 0 = Customers, 1 = SubscriptionDevicesScreen
  final TextEditingController _searchCtrl = TextEditingController();
  List<CustomerItem> _customers = const [];

  @override
  void initState() {
    super.initState();
    _loadCustomers();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadCustomers() async {
    final rows = await OfflineSalesService.instance.listCustomers(
      query: _searchCtrl.text,
    );
    if (!mounted) return;
    setState(() => _customers = rows);
  }

  Future<void> _addCustomerDialog() async {
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final addrCtrl = TextEditingController();
    var cType = 'retail';

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.fromLTRB(
            16,
            16,
            16,
            MediaQuery.of(ctx).viewInsets.bottom + 18,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'إضافة عميل جديد',
                style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(
                  labelText: 'الاسم الكامل / المحل *',
                  border: OutlineInputBorder(),
                  isDense: true,
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(
                  labelText: 'رقم الهاتف',
                  border: OutlineInputBorder(),
                  isDense: true,
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: addrCtrl,
                decoration: const InputDecoration(
                  labelText: 'العنوان / الولاية',
                  border: OutlineInputBorder(),
                  isDense: true,
                ),
              ),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                initialValue: cType,
                isDense: true,
                decoration: const InputDecoration(
                  labelText: 'نوع العميل',
                  border: OutlineInputBorder(),
                ),
                items: const [
                  DropdownMenuItem(value: 'retail', child: Text('تجزئة')),
                  DropdownMenuItem(value: 'wholesale', child: Text('جملة')),
                ],
                onChanged: (v) => setSheetState(() => cType = v ?? 'retail'),
              ),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: () async {
                  await OfflineSalesService.instance.saveOfflineCustomer(
                    name: nameCtrl.text,
                    phone: phoneCtrl.text,
                    address: addrCtrl.text,
                    customerType: cType,
                  );
                  if (ctx.mounted) Navigator.of(ctx).pop();
                  widget.onDataChanged();
                  await _loadCustomers();
                },
                child: const Text('حفظ العميل'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _collectDebtDialog(CustomerItem cust) async {
    final amtCtrl = TextEditingController(text: cust.totalCredit.round().toString());
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('تحصيل دين من ${cust.name}'),
        content: TextField(
          controller: amtCtrl,
          keyboardType: TextInputType.number,
          decoration: const InputDecoration(
            labelText: 'المبلغ المدفوع (دج)',
            border: OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('إلغاء'),
          ),
          FilledButton(
            onPressed: () async {
              final amt = double.tryParse(amtCtrl.text) ?? 0;
              if (amt > 0) {
                await OfflineSalesService.instance.collectOfflineDebt(cust.id, amt);
                if (ctx.mounted) Navigator.of(ctx).pop();
                widget.onDataChanged();
                await _loadCustomers();
              }
            },
            child: const Text('تأكيد التحصيل'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 6),
          child: SegmentedButton<int>(
            segments: const [
              ButtonSegment(
                value: 0,
                icon: Icon(Icons.people_rounded),
                label: Text('العملاء والديون'),
              ),
              ButtonSegment(
                value: 1,
                icon: Icon(Icons.verified_user_rounded),
                label: Text('الباقة والأجهزة والمزامنة'),
              ),
            ],
            selected: {_tab},
            onSelectionChanged: (s) => setState(() => _tab = s.first),
          ),
        ),
        if (_tab == 0) ...[
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _searchCtrl,
                    onChanged: (_) => _loadCustomers(),
                    decoration: InputDecoration(
                      hintText: 'ابحث عن عميل...',
                      prefixIcon: const Icon(Icons.search_rounded),
                      isDense: true,
                      filled: true,
                      fillColor: cs.surface,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(14),
                        borderSide: BorderSide.none,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                FilledButton(
                  onPressed: _addCustomerDialog,
                  child: const Text('+ عميل'),
                ),
              ],
            ),
          ),
          Expanded(
            child: _customers.isEmpty
                ? const Center(child: Text('لا يوجد عملاء مسجلون بعد'))
                : ListView.builder(
                    padding: const EdgeInsets.all(12),
                    itemCount: _customers.length,
                    itemBuilder: (_, idx) {
                      final c = _customers[idx];
                      return Card(
                        color: cs.surface,
                        margin: const EdgeInsets.only(bottom: 8),
                        child: ListTile(
                          title: Text(c.name, style: const TextStyle(fontWeight: FontWeight.w800)),
                          subtitle: Text(
                            '${c.phone.isEmpty ? 'بدون هاتف' : c.phone} • ${c.loyaltyPoints} نقطة',
                          ),
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                c.totalCredit > 0 ? formatDzd(c.totalCredit) : 'خالص',
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  color: c.totalCredit > 0
                                      ? BrandColors.error
                                      : BrandColors.success,
                                ),
                              ),
                              if (c.totalCredit > 0) ...[
                                const SizedBox(width: 6),
                                FilledButton.tonal(
                                  onPressed: () => _collectDebtDialog(c),
                                  child: const Text('تحصيل'),
                                ),
                              ],
                            ],
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ] else
          Expanded(child: SubscriptionDevicesScreen(onLogout: widget.onLogout)),
      ],
    );
  }
}

class SubscriptionDevicesScreen extends StatefulWidget {
  const SubscriptionDevicesScreen({super.key, this.onLogout});

  final Future<void> Function()? onLogout;

  @override
  State<SubscriptionDevicesScreen> createState() =>
      _SubscriptionDevicesScreenState();
}

class _SubscriptionDevicesScreenState extends State<SubscriptionDevicesScreen> {
  Map<String, String> _meta = const {};
  List<DeviceRecord> _devices = const [];
  List<StoreUser> _users = const [];
  final TextEditingController _serverCtrl = TextEditingController();
  final TextEditingController _tokenCtrl = TextEditingController();
  final TextEditingController _lanCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _serverCtrl.dispose();
    _tokenCtrl.dispose();
    _lanCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final m = await LocalDatabase.instance.getAllMeta();
    final devs = await OfflineSyncService.instance.listDevices();
    final staff = await AuthService.instance.listUsers();
    if (!mounted) return;
    setState(() {
      _meta = m;
      _devices = devs;
      _users = staff;
      _serverCtrl.text = m['server_url'] ?? '';
      _tokenCtrl.text = m['sync_token'] ?? '';
      _lanCtrl.text = m['lan_url'] ?? '192.168.100.46:4040';
    });
  }

  Future<void> _addStaffDialog() async {
    final nameCtrl = TextEditingController();
    final userCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    var role = 'CASHIER';
    var canSell = true;
    var canStock = false;
    var canReports = false;
    var canCancel = false;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.fromLTRB(
            16,
            16,
            16,
            MediaQuery.of(ctx).viewInsets.bottom + 18,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'إضافة موظف / كاشير (store_users)',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: nameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'الاسم الكامل *',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: userCtrl,
                        textDirection: TextDirection.ltr,
                        decoration: const InputDecoration(
                          labelText: 'اسم المستخدم *',
                          border: OutlineInputBorder(),
                          isDense: true,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: passCtrl,
                        obscureText: true,
                        textDirection: TextDirection.ltr,
                        decoration: const InputDecoration(
                          labelText: 'كلمة المرور *',
                          border: OutlineInputBorder(),
                          isDense: true,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: role,
                  isDense: true,
                  decoration: const InputDecoration(
                    labelText: 'الدور الوظيفي',
                    border: OutlineInputBorder(),
                  ),
                  items: const [
                    DropdownMenuItem(value: 'CASHIER', child: Text('كاشير بيع (CASHIER)')),
                    DropdownMenuItem(value: 'STOCK_CLERK', child: Text('مسؤول مخزون (STOCK_CLERK)')),
                    DropdownMenuItem(value: 'ADMIN', child: Text('مدير مساعد (ADMIN)')),
                  ],
                  onChanged: (v) => setSheetState(() {
                    role = v ?? 'CASHIER';
                    if (role == 'ADMIN') {
                      canSell = true;
                      canStock = true;
                      canReports = true;
                      canCancel = true;
                    } else if (role == 'STOCK_CLERK') {
                      canSell = false;
                      canStock = true;
                      canReports = false;
                      canCancel = false;
                    } else {
                      canSell = true;
                      canStock = false;
                      canReports = false;
                      canCancel = false;
                    }
                  }),
                ),
                CheckboxListTile(
                  dense: true,
                  title: const Text('صلاحية البيع بالباركود (can_sell)'),
                  value: canSell,
                  onChanged: (v) => setSheetState(() => canSell = v ?? true),
                ),
                CheckboxListTile(
                  dense: true,
                  title: const Text('إدارة المخزون والشراء (can_manage_stock)'),
                  value: canStock,
                  onChanged: (v) => setSheetState(() => canStock = v ?? false),
                ),
                CheckboxListTile(
                  dense: true,
                  title: const Text('عرض تقارير الأرباح (can_view_reports)'),
                  value: canReports,
                  onChanged: (v) => setSheetState(() => canReports = v ?? false),
                ),
                CheckboxListTile(
                  dense: true,
                  title: const Text('إلغاء فواتير (can_cancel_invoice)'),
                  value: canCancel,
                  onChanged: (v) => setSheetState(() => canCancel = v ?? false),
                ),
                const SizedBox(height: 8),
                FilledButton(
                  onPressed: () async {
                    try {
                      await AuthService.instance.createStaffUser(
                        fullName: nameCtrl.text,
                        username: userCtrl.text,
                        password: passCtrl.text,
                        role: role,
                        canSell: canSell,
                        canManageStock: canStock,
                        canViewReports: canReports,
                        canCancelInvoice: canCancel,
                      );
                      if (ctx.mounted) Navigator.of(ctx).pop();
                      await _load();
                    } catch (err) {
                      if (ctx.mounted) {
                        ScaffoldMessenger.of(ctx).showSnackBar(
                          SnackBar(content: Text(err.toString())),
                        );
                      }
                    }
                  },
                  child: const Text('حفظ حساب الموظف'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final sync = OfflineSyncService.instance;
    final planCode = _meta['plan_code'] ?? 'MOBILE_ONLY';
    final status = _meta['subscription_status'] ?? 'TRIAL';
    final allowDesktop = (_meta['allow_desktop'] ?? '0') == '1';
    final allowMobile = (_meta['allow_mobile'] ?? '1') == '1';
    final maxDesktop = int.tryParse(_meta['max_desktop_devices'] ?? '0') ?? 0;
    final maxMobile = int.tryParse(_meta['max_mobile_devices'] ?? '2') ?? 2;
    final activeDesktop =
        _devices.where((d) => d.isActive && d.platform == 'DESKTOP').length;
    final activeMobile =
        _devices.where((d) => d.isActive && d.platform == 'MOBILE').length;

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Card(
          color: cs.surface,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'الباقة التجارية: $planCode',
                      style: TextStyle(
                        fontWeight: FontWeight.w900,
                        fontSize: 15,
                        color: cs.primary,
                      ),
                    ),
                    Chip(
                      label: Text(status, style: const TextStyle(fontSize: 11)),
                      visualDensity: VisualDensity.compact,
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  'الحاسوب: ${allowDesktop ? 'مسموح' : 'غير مشمول'} • الهاتف: ${allowMobile ? 'مسموح' : 'غير مشمول'}',
                  style: const TextStyle(fontSize: 12),
                ),
                const SizedBox(height: 4),
                Text(
                  'تاريخ الانتهاء: ${(_meta['expires_at'] ?? '').split('T').first}',
                  style: const TextStyle(fontSize: 11.5),
                ),
                const SizedBox(height: 12),
                _quotaBar('حصة أجهزة الحاسوب', activeDesktop, maxDesktop, cs.primary),
                const SizedBox(height: 8),
                _quotaBar('حصة أجهزة الهاتف', activeMobile, maxMobile, BrandColors.success),
                const SizedBox(height: 12),
                const Text('تبديل الباقة التجارية (وضع الاختبار):', style: TextStyle(fontSize: 11.5)),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  children: [
                    for (final code in ['MOBILE_ONLY', 'DESKTOP_ONLY', 'HYBRID_DUO'])
                      ChoiceChip(
                        label: Text(code, style: const TextStyle(fontSize: 11)),
                        selected: planCode == code,
                        onSelected: (_) async {
                          await OfflineSyncService.instance.updatePlanConfig(
                            planCode: code,
                            subscriptionStatus: 'ACTIVE',
                          );
                          await _load();
                        },
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 10),

        Card(
          color: cs.surface,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'حالة المزامنة والربط السحابي',
                  style: TextStyle(fontWeight: FontWeight.w800, color: cs.primary),
                ),
                const SizedBox(height: 6),
                Text(
                  'في الطابور: ${sync.pendingCount} • مرفوضة: ${sync.failedCount} • تضارب: ${sync.conflictCount}',
                  style: const TextStyle(fontSize: 12),
                ),
                Text(sync.lastSyncMessage, style: const TextStyle(fontSize: 11.5)),
                const SizedBox(height: 10),
                TextField(
                  controller: _serverCtrl,
                  textDirection: TextDirection.ltr,
                  decoration: const InputDecoration(
                    labelText: 'رابط خادم المزامنة (Wi-Fi أو Cloudflare Tunnel HTTPS)',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: _tokenCtrl,
                  obscureText: true,
                  textDirection: TextDirection.ltr,
                  decoration: const InputDecoration(
                    labelText: 'رمز الأمان (Bearer Token)',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 8),
                FilledButton.icon(
                  onPressed: () async {
                    final messenger = ScaffoldMessenger.of(context);
                    final raw = await BarcodeScannerSheet.scan(
                      context,
                      title: 'مسح QR الربط المشفر من الكمبيوتر',
                      subtitle: 'وجّه الكاميرا نحو رمز QR في تبويب «تطبيق الهاتف» على الكمبيوتر',
                    );
                    if (raw == null || !mounted) return;
                    final ok = await OfflineSyncService.instance.applyPairingPayload(raw);
                    await _load();
                    if (mounted) {
                      messenger.showSnackBar(
                        SnackBar(
                          content: Text(
                            ok
                                ? 'تم ربط الهاتف وتحديث التوكن والمزامنة بنجاح'
                                : 'رمز QR غير صالح للربط',
                          ),
                        ),
                      );
                    }
                  },
                  icon: const Icon(Icons.qr_code_scanner_rounded),
                  label: const Text('مسح QR الربط التلقائي (Cloudflare / Wi-Fi)'),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () async {
                          await LocalDatabase.instance.setMeta('server_url', _serverCtrl.text.trim());
                          await LocalDatabase.instance.setMeta('sync_token', _tokenCtrl.text.trim());
                          await OfflineSyncService.instance.syncNow();
                          await _load();
                        },
                        child: const Text('حفظ ومزامنة الآن'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: FilledButton.icon(
                        onPressed: () {
                          Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => LanWebViewBridgePage(
                                initialHost: _lanCtrl.text.trim(),
                              ),
                            ),
                          );
                        },
                        icon: const Icon(Icons.wifi_rounded, size: 17),
                        label: const Text('ربط Wi-Fi مباشر'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 10),

        Card(
          color: cs.surface,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'الأجهزة المسجلة على نفس المتجر',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5),
                ),
                const SizedBox(height: 8),
                ..._devices.map(
                  (d) => SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    value: d.isActive,
                    onChanged: (val) async {
                      await OfflineSyncService.instance.toggleDeviceActive(d.id, val);
                      await _load();
                    },
                    title: Text('${d.deviceName} (${d.platform})', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                    subtitle: Text(
                      'ID: ${d.id.substring(0, 8)}...',
                      style: const TextStyle(fontSize: 11),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 10),

        Card(
          color: cs.surface,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'الموظفون وصلاحياتهم',
                      style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5),
                    ),
                    TextButton.icon(
                      onPressed: _addStaffDialog,
                      icon: const Icon(Icons.person_add_alt_1_rounded, size: 17),
                      label: const Text('+ موظف'),
                    ),
                  ],
                ),
                ..._users.map(
                  (u) => SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    value: u.isActive,
                    onChanged: u.isOwner
                        ? null
                        : (val) async {
                            await AuthService.instance.toggleUserActive(u.id, val);
                            await _load();
                          },
                    title: Text('${u.fullName} (@${u.username})', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                    subtitle: Text(
                      '${u.role} • بيع:${u.canSell ? '✓' : '✗'} مخزون:${u.canManageStock ? '✓' : '✗'} تقارير:${u.canViewReports ? '✓' : '✗'}',
                      style: const TextStyle(fontSize: 11),
                    ),
                  ),
                ),
                if (widget.onLogout != null) ...[
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: widget.onLogout,
                    icon: const Icon(Icons.logout_rounded),
                    label: const Text('تسجيل الخروج / تبديل الموظف'),
                  ),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _quotaBar(String label, int used, int max, Color color) {
    final ratio = max <= 0 ? (used > 0 ? 1.0 : 0.0) : (used / max).clamp(0.0, 1.0);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(label, style: const TextStyle(fontSize: 11.5)),
            Text('$used / $max', style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800)),
          ],
        ),
        const SizedBox(height: 4),
        LinearProgressIndicator(
          value: ratio,
          color: color,
          minHeight: 7,
          borderRadius: BorderRadius.circular(8),
        ),
      ],
    );
  }
}
