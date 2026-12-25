import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/wilayas_and_templates.dart';
import '../services/offline_sales_service.dart';
import 'theme.dart';

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({
    super.key,
    required this.onOpenTracking,
    required this.onOrdersChanged,
  });

  final void Function(String orderId) onOpenTracking;
  final VoidCallback onOrdersChanged;

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  String _statusFilter = 'all';
  List<OrderRecord> _orders = const [];
  List<ProductItem> _products = const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final ords = await OfflineSalesService.instance.listOrders(
      statusFilter: _statusFilter,
    );
    final prods = await OfflineSalesService.instance.listProducts();
    if (!mounted) return;
    setState(() {
      _orders = ords;
      _products = prods;
    });
  }

  Future<void> _openCreateOrderModal() async {
    if (_products.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('أضف منتجاً واحداً في المخزون أولاً')),
      );
      return;
    }

    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final communeCtrl = TextEditingController(text: 'وسط المدينة');
    final qtyCtrl = TextEditingController(text: '1');
    final shipCtrl = TextEditingController(text: '600');
    var wilaya = algerianWilayas[15];
    var company = deliveryCompanies.first;
    var delType = 'home';
    var selectedProd = _products.first;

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
                  'إنشاء طلبية 58 ولاية (أوفلاين / متزامن)',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: nameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'اسم الزبون *',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(
                    labelText: 'رقم الهاتف 05/06/07 *',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: wilaya,
                        isDense: true,
                        decoration: const InputDecoration(
                          labelText: 'الولاية',
                          border: OutlineInputBorder(),
                        ),
                        items: algerianWilayas
                            .map((w) => DropdownMenuItem(value: w, child: Text(w)))
                            .toList(),
                        onChanged: (v) => setSheetState(() => wilaya = v ?? wilaya),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: communeCtrl,
                        decoration: const InputDecoration(
                          labelText: 'البلدية',
                          border: OutlineInputBorder(),
                          isDense: true,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: company,
                        isDense: true,
                        decoration: const InputDecoration(
                          labelText: 'شركة التوصيل',
                          border: OutlineInputBorder(),
                        ),
                        items: deliveryCompanies
                            .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                            .toList(),
                        onChanged: (v) => setSheetState(() => company = v ?? company),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: delType,
                        isDense: true,
                        decoration: const InputDecoration(
                          labelText: 'نوع التسليم',
                          border: OutlineInputBorder(),
                        ),
                        items: const [
                          DropdownMenuItem(value: 'home', child: Text('للمنزل')),
                          DropdownMenuItem(value: 'desk', child: Text('Stop Desk')),
                        ],
                        onChanged: (v) => setSheetState(() => delType = v ?? 'home'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: selectedProd.id,
                  isDense: true,
                  decoration: const InputDecoration(
                    labelText: 'القطعة / الموديل',
                    border: OutlineInputBorder(),
                  ),
                  items: _products
                      .map(
                        (p) => DropdownMenuItem(
                          value: p.id,
                          child: Text('${p.name} (${p.size}) — ${formatDzd(p.unitPrice)}'),
                        ),
                      )
                      .toList(),
                  onChanged: (v) {
                    final found = _products.firstWhere((x) => x.id == v);
                    setSheetState(() => selectedProd = found);
                  },
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: qtyCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'الكمية',
                          border: OutlineInputBorder(),
                          isDense: true,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: shipCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'سعر التوصيل',
                          border: OutlineInputBorder(),
                          isDense: true,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () async {
                    try {
                      final ord = await OfflineSalesService.instance.createOfflineOrder(
                        customerName: nameCtrl.text,
                        customerPhone: phoneCtrl.text,
                        wilaya: wilaya,
                        commune: communeCtrl.text,
                        deliveryCompany: company,
                        deliveryType: delType,
                        product: selectedProd,
                        quantity: double.tryParse(qtyCtrl.text) ?? 1,
                        shippingFee: double.tryParse(shipCtrl.text) ?? 600,
                      );
                      if (ctx.mounted) Navigator.of(ctx).pop();
                      widget.onOrdersChanged();
                      await _load();
                      widget.onOpenTracking(ord.id);
                    } catch (err) {
                      if (ctx.mounted) {
                        ScaffoldMessenger.of(ctx).showSnackBar(
                          SnackBar(content: Text(err.toString())),
                        );
                      }
                    }
                  },
                  child: const Text('حفظ الطلبية وحجز المخزون'),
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
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 6),
          child: Row(
            children: [
              const Expanded(
                child: Text(
                  'طلبيات 58 ولاية',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                ),
              ),
              FilledButton.icon(
                onPressed: _openCreateOrderModal,
                icon: const Icon(Icons.add_rounded),
                label: const Text('طلبية جديدة'),
              ),
            ],
          ),
        ),
        SizedBox(
          height: 38,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            children: [
              for (final st in ['all', 'new', 'preparing', 'shipped', 'delivered', 'returned'])
                Padding(
                  padding: const EdgeInsets.only(left: 6),
                  child: ChoiceChip(
                    label: Text(st == 'all' ? 'الكل' : orderStatusLabel(st), style: const TextStyle(fontSize: 11)),
                    selected: _statusFilter == st,
                    onSelected: (_) {
                      setState(() => _statusFilter = st);
                      _load();
                    },
                  ),
                ),
            ],
          ),
        ),
        Expanded(
          child: _orders.isEmpty
              ? const Center(child: Text('لا توجد طلبيات مسجلة حالياً'))
              : ListView.builder(
                  padding: const EdgeInsets.all(12),
                  itemCount: _orders.length,
                  itemBuilder: (_, idx) {
                    final o = _orders[idx];
                    return Card(
                      color: cs.surface,
                      margin: const EdgeInsets.only(bottom: 8),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: ListTile(
                        onTap: () => widget.onOpenTracking(o.id),
                        title: Text(
                          '${o.orderNumber} — ${o.customerName}',
                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13),
                        ),
                        subtitle: Text(
                          '${o.wilaya} (${o.commune}) • ${o.deliveryCompany}\n${o.productName} × ${o.quantity.round()}',
                          style: const TextStyle(fontSize: 11.5),
                        ),
                        isThreeLine: true,
                        trailing: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              formatDzd(o.totalAmount),
                              style: TextStyle(
                                color: cs.primary,
                                fontWeight: FontWeight.w900,
                                fontSize: 12.5,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                              decoration: BoxDecoration(
                                color: orderStatusColor(o.status).withValues(alpha: 0.18),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Text(
                                orderStatusLabel(o.status),
                                style: TextStyle(
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w800,
                                  color: orderStatusColor(o.status),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

class TrackingScreen extends StatefulWidget {
  const TrackingScreen({
    super.key,
    this.initialOrderId,
    required this.onOrdersChanged,
  });

  final String? initialOrderId;
  final VoidCallback onOrdersChanged;

  @override
  State<TrackingScreen> createState() => _TrackingScreenState();
}

class _TrackingScreenState extends State<TrackingScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  final TextEditingController _trackCodeCtrl = TextEditingController();
  List<OrderRecord> _orders = const [];
  String _companyFilter = 'all';
  String? _selectedId;
  String _editCompany = 'Yalidine';

  @override
  void initState() {
    super.initState();
    _selectedId = widget.initialOrderId;
    _load();
  }

  @override
  void didUpdateWidget(covariant TrackingScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialOrderId != null && widget.initialOrderId != oldWidget.initialOrderId) {
      _selectedId = widget.initialOrderId;
      _load();
    }
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    _trackCodeCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final rows = await OfflineSalesService.instance.listOrders();
    if (!mounted) return;
    setState(() {
      _orders = rows;
      if (rows.isNotEmpty) {
        final match = rows.where((o) => o.id == _selectedId).toList();
        final current = match.isNotEmpty ? match.first : rows.first;
        _selectedId = current.id;
        _trackCodeCtrl.text = current.trackingCode;
        _editCompany = current.deliveryCompany;
      }
    });
  }

  Future<void> _scanTracking() async {
    final code = await BarcodeScannerSheet.scan(
      context,
      title: 'مسح كود تتبع البوليصة',
      subtitle: 'وجّه الكاميرا نحو باركود شركة التوصيل',
    );
    if (code != null && mounted) {
      _trackCodeCtrl.text = code;
      _searchCtrl.text = code;
      setState(() {});
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final q = _searchCtrl.text.trim().toLowerCase();
    final filtered = _orders.where((o) {
      final compOk = _companyFilter == 'all' || o.deliveryCompany == _companyFilter;
      final qOk = q.isEmpty ||
          o.orderNumber.toLowerCase().contains(q) ||
          o.trackingCode.toLowerCase().contains(q) ||
          o.customerName.toLowerCase().contains(q) ||
          o.customerPhone.contains(q);
      return compOk && qOk;
    }).toList();

    final selected = filtered.isEmpty
        ? null
        : filtered.firstWhere(
            (o) => o.id == _selectedId,
            orElse: () => filtered.first,
          );

    const steps = ['new', 'preparing', 'shipped', 'delivered'];
    final activeStep = selected == null
        ? 0
        : (selected.status == 'returned' || selected.status == 'canceled')
            ? -1
            : steps.indexOf(selected.status);

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _searchCtrl,
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  hintText: 'تتبع برقم الطلبية أو كود الشحنة أو الهاتف...',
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
            FilledButton.icon(
              onPressed: _scanTracking,
              icon: const Icon(Icons.qr_code_scanner_rounded),
              label: const Text('مسح'),
            ),
          ],
        ),
        const SizedBox(height: 8),

        SizedBox(
          height: 36,
          child: ListView(
            scrollDirection: Axis.horizontal,
            children: [
              for (final c in ['all', ...deliveryCompanies])
                Padding(
                  padding: const EdgeInsets.only(left: 6),
                  child: ChoiceChip(
                    label: Text(c == 'all' ? 'كل الشركات' : c, style: const TextStyle(fontSize: 11)),
                    selected: _companyFilter == c,
                    onSelected: (_) => setState(() => _companyFilter = c),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 10),

        if (filtered.isNotEmpty)
          SizedBox(
            height: 44,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: filtered.length,
              separatorBuilder: (_, _) => const SizedBox(width: 6),
              itemBuilder: (_, idx) {
                final o = filtered[idx];
                final isSel = selected?.id == o.id;
                return ChoiceChip(
                  label: Text('${o.orderNumber} • ${o.customerName}', style: const TextStyle(fontSize: 11.5)),
                  selected: isSel,
                  onSelected: (_) {
                    setState(() {
                      _selectedId = o.id;
                      _trackCodeCtrl.text = o.trackingCode;
                      _editCompany = o.deliveryCompany;
                    });
                  },
                );
              },
            ),
          ),
        const SizedBox(height: 10),

        if (selected == null)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: Text('لا توجد طرود مطابقة حالياً')),
            ),
          )
        else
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
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            selected.orderNumber,
                            style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16),
                          ),
                          Text(
                            '${selected.customerName} • ${selected.wilaya}',
                            style: const TextStyle(fontSize: 12),
                          ),
                        ],
                      ),
                      Chip(
                        label: Text(
                          orderStatusLabel(selected.status),
                          style: TextStyle(
                            color: orderStatusColor(selected.status),
                            fontWeight: FontWeight.w800,
                            fontSize: 11,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),

                  Row(
                    children: List.generate(steps.length, (i) {
                      final done = activeStep >= i;
                      return Expanded(
                        child: Column(
                          children: [
                            Container(
                              height: 6,
                              margin: const EdgeInsets.symmetric(horizontal: 3),
                              decoration: BoxDecoration(
                                color: selected.status == 'returned'
                                    ? BrandColors.error
                                    : done
                                        ? BrandColors.success
                                        : Colors.white12,
                                borderRadius: BorderRadius.circular(4),
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              orderStatusLabel(steps[i]),
                              style: const TextStyle(fontSize: 10),
                            ),
                          ],
                        ),
                      );
                    }),
                  ),
                  const Divider(height: 22),

                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          initialValue: deliveryCompanies.contains(_editCompany)
                              ? _editCompany
                              : deliveryCompanies.first,
                          isDense: true,
                          decoration: const InputDecoration(
                            labelText: 'شركة التوصيل',
                            border: OutlineInputBorder(),
                          ),
                          items: deliveryCompanies
                              .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                              .toList(),
                          onChanged: (v) => setState(() => _editCompany = v ?? _editCompany),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: _trackCodeCtrl,
                          decoration: const InputDecoration(
                            labelText: 'كود التتبع Tracking',
                            border: OutlineInputBorder(),
                            isDense: true,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),

                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () async {
                            await OfflineSalesService.instance.updateOfflineOrderTracking(
                              orderId: selected.id,
                              trackingCode: _trackCodeCtrl.text,
                              deliveryCompany: _editCompany,
                            );
                            widget.onOrdersChanged();
                            await _load();
                          },
                          icon: const Icon(Icons.save_rounded),
                          label: const Text('حفظ التتبع'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () async {
                            final uri = Uri(scheme: 'tel', path: selected.customerPhone);
                            await launchUrl(uri, mode: LaunchMode.externalApplication);
                          },
                          icon: const Icon(Icons.call_rounded),
                          label: Text('اتصال (${selected.customerPhone})'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),

                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      if (selected.status == 'new')
                        FilledButton(
                          onPressed: () async {
                            await OfflineSalesService.instance.updateOfflineOrderStatus(selected.id, 'preparing');
                            widget.onOrdersChanged();
                            await _load();
                          },
                          child: const Text('بدء التحضير'),
                        ),
                      if (selected.status == 'new' || selected.status == 'preparing')
                        FilledButton(
                          onPressed: () async {
                            await OfflineSalesService.instance.updateOfflineOrderStatus(selected.id, 'shipped');
                            widget.onOrdersChanged();
                            await _load();
                          },
                          child: const Text('تأكيد الشحن'),
                        ),
                      if (selected.status == 'shipped')
                        FilledButton(
                          onPressed: () async {
                            await OfflineSalesService.instance.updateOfflineOrderStatus(selected.id, 'delivered');
                            widget.onOrdersChanged();
                            await _load();
                          },
                          child: const Text('تم التسليم للزبون'),
                        ),
                      if (selected.status != 'returned' && selected.status != 'delivered')
                        OutlinedButton(
                          onPressed: () async {
                            await OfflineSalesService.instance.updateOfflineOrderStatus(selected.id, 'returned');
                            widget.onOrdersChanged();
                            await _load();
                          },
                          child: const Text('إرجاع الطرد للمخزون'),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}
