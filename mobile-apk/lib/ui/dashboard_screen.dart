import 'package:flutter/material.dart';

import '../services/offline_sales_service.dart';
import '../services/offline_sync_service.dart';
import 'theme.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({
    super.key,
    required this.onJumpTab,
    required this.onDataChanged,
  });

  final void Function(int index) onJumpTab;
  final VoidCallback onDataChanged;

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  String _range = 'today';
  DashboardSnapshot? _snap;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final snap = await OfflineSalesService.instance.getDashboardSnapshot(_range);
    if (!mounted) return;
    setState(() {
      _snap = snap;
      _loading = false;
    });
  }

  Future<void> _seedDemo() async {
    await OfflineSalesService.instance.seedStarterDemoCatalog();
    widget.onDataChanged();
    await _load();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تمت إضافة 6 موديلات ملابس وطلبية تجريبية')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading || _snap == null) {
      return const Center(child: CircularProgressIndicator());
    }
    final s = _snap!;
    final margin =
        s.salesRevenue > 0 ? ((s.netProfit / s.salesRevenue) * 100).toStringAsFixed(1) : '0';

    return RefreshIndicator(
      onRefresh: () async {
        await OfflineSyncService.instance.syncNow();
        await _load();
      },
      child: ListView(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 24),
        children: [
          SegmentedButton<String>(
            segments: const [
              ButtonSegment(value: 'today', label: Text('اليوم')),
              ButtonSegment(value: 'week', label: Text('الأسبوع')),
              ButtonSegment(value: 'month', label: Text('الشهر')),
            ],
            selected: {_range},
            onSelectionChanged: (sel) {
              setState(() => _range = sel.first);
              _load();
            },
          ),
          const SizedBox(height: 12),

          if (s.totalUnits == 0 && s.recentInvoices.isEmpty)
            Card(
              color: cs.surface,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(18),
                side: BorderSide(color: cs.primary, width: 0.9),
              ),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text(
                      'مرحباً بك في متجرك المستقل (Offline-First)',
                      style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'قاعدة البيانات المحلية فارغة حالياً. يمكنك إضافة سلعك من تبويب «المخزون والشراء» أو تعبئة كتالوج تجريبي الآن لتجربة البيع وتتبع الطرود.',
                      style: TextStyle(fontSize: 12),
                    ),
                    const SizedBox(height: 10),
                    FilledButton.icon(
                      onPressed: _seedDemo,
                      icon: const Icon(Icons.auto_awesome_rounded),
                      label: const Text('إضافة كتالوج ملابس تجريبي الآن'),
                    ),
                  ],
                ),
              ),
            ),

          if (s.conflictCount > 0)
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFF421216),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: BrandColors.error),
              ),
              child: Row(
                children: [
                  const Icon(Icons.warning_amber_rounded, color: BrandColors.error),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'تنبيه الإدارة: توجد ${s.conflictCount} فواتير بتضارب مخزون (LOW_STOCK_CONFLICT) — محفوظة ولم تُسقط.',
                      style: const TextStyle(color: BrandColors.error, fontSize: 12),
                    ),
                  ),
                ],
              ),
            ),

          Card(
            color: cs.surface,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'صافي الربح المحقق',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                      ),
                      Chip(
                        label: Text('هامش $margin%', style: const TextStyle(fontSize: 11)),
                        visualDensity: VisualDensity.compact,
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        formatDzd(s.netProfit),
                        style: TextStyle(
                          fontSize: 26,
                          fontWeight: FontWeight.w900,
                          color: s.netProfit >= 0 ? cs.primary : BrandColors.error,
                        ),
                      ),
                      Text(
                        '${s.salesCount} فاتورة بيع',
                        style: const TextStyle(fontSize: 12),
                      ),
                    ],
                  ),
                  const Divider(height: 22),
                  Row(
                    children: [
                      Expanded(
                        child: _miniStat('إجمالي المبيعات', formatDzd(s.salesRevenue)),
                      ),
                      Expanded(
                        child: _miniStat(
                          'مشتريات الفترة (${s.purchasesCount})',
                          formatDzd(s.purchaseTotal),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 10),

          Row(
            children: [
              Expanded(
                child: _kpiTile(
                  context,
                  'رأس مال المخزون',
                  formatDzd(s.stockCostValue),
                  '${s.totalUnits.round()} قطعة بالرفوف',
                  Icons.inventory_2_rounded,
                  () => widget.onJumpTab(2),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _kpiTile(
                  context,
                  'طلبيات قيد الشحن',
                  '${s.ordersNewPrep + s.ordersShipped}',
                  'مُسلّم: ${s.ordersDelivered} • راجع: ${s.ordersReturned}',
                  Icons.local_shipping_rounded,
                  () => widget.onJumpTab(4),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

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
                      const Text(
                        'نواقص قاربت على النفاد',
                        style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5),
                      ),
                      TextButton(
                        onPressed: () => widget.onJumpTab(2),
                        child: const Text('تموين المخزون'),
                      ),
                    ],
                  ),
                  if (s.lowStockProducts.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 8),
                      child: Text(
                        'جميع الموديلات بمخزون آمن حالياً.',
                        style: TextStyle(fontSize: 12),
                      ),
                    )
                  else
                    ...s.lowStockProducts.take(5).map(
                          (p) => ListTile(
                            contentPadding: EdgeInsets.zero,
                            dense: true,
                            leading: buildProductThumb(p.imagePath, size: 42),
                            title: Text(p.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            subtitle: Text('${p.color} / ${p.size} • ${p.sku}', style: const TextStyle(fontSize: 11)),
                            trailing: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: const Color(0xFF421216),
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: Text(
                                '${p.stockQty.round()} قطعة',
                                style: const TextStyle(
                                  color: BrandColors.error,
                                  fontWeight: FontWeight.w800,
                                  fontSize: 11,
                                ),
                              ),
                            ),
                          ),
                        ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),

          Card(
            color: cs.surface,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'آخر العمليات (بيع وشراء أوفلاين / متزامن)',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5),
                  ),
                  const SizedBox(height: 8),
                  if (s.recentInvoices.isEmpty)
                    const Text('لا توجد فواتير مسجلة بعد.', style: TextStyle(fontSize: 12))
                  else
                    ...s.recentInvoices.take(8).map(
                          (inv) => ListTile(
                            contentPadding: EdgeInsets.zero,
                            dense: true,
                            leading: CircleAvatar(
                              radius: 17,
                              backgroundColor: inv.invoiceType == 'PURCHASE'
                                  ? Colors.blueGrey.withValues(alpha: 0.25)
                                  : cs.primary.withValues(alpha: 0.2),
                              child: Icon(
                                inv.invoiceType == 'PURCHASE'
                                    ? Icons.add_shopping_cart_rounded
                                    : Icons.receipt_long_rounded,
                                size: 17,
                                color: cs.primary,
                              ),
                            ),
                            title: Text(
                              '${inv.invoiceNumber} — ${inv.partyName}',
                              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5),
                            ),
                            subtitle: Text(
                              '${inv.invoiceType == 'PURCHASE' ? 'فاتورة شراء' : 'فاتورة بيع'} • المزامنة: ${inv.syncStatus}',
                              style: const TextStyle(fontSize: 11),
                            ),
                            trailing: Text(
                              formatDzd(inv.totalAmount),
                              style: TextStyle(
                                fontWeight: FontWeight.w800,
                                fontSize: 12.5,
                                color: inv.status == 'CONFLICT'
                                    ? BrandColors.error
                                    : cs.primary,
                              ),
                            ),
                          ),
                        ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _miniStat(String label, String val) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: const TextStyle(fontSize: 11)),
        const SizedBox(height: 2),
        Text(val, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5)),
      ],
    );
  }

  Widget _kpiTile(
    BuildContext context,
    String label,
    String value,
    String sub,
    IconData icon,
    VoidCallback onTap,
  ) {
    final cs = Theme.of(context).colorScheme;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(18),
      child: Card(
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
                  Text(label, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                  Icon(icon, size: 17, color: cs.primary),
                ],
              ),
              const SizedBox(height: 6),
              Text(value, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
              const SizedBox(height: 3),
              Text(sub, style: const TextStyle(fontSize: 11)),
            ],
          ),
        ),
      ),
    );
  }
}
