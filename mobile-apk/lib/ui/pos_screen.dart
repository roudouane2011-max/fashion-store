import 'package:flutter/material.dart';

import '../data/wilayas_and_templates.dart';
import '../services/offline_sales_service.dart';
import 'theme.dart';

class PosScreen extends StatefulWidget {
  const PosScreen({super.key, required this.onSaleCompleted});

  final VoidCallback onSaleCompleted;

  @override
  State<PosScreen> createState() => _PosScreenState();
}

class _PosScreenState extends State<PosScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  final TextEditingController _discountCtrl = TextEditingController(text: '0');

  List<ProductItem> _products = const [];
  List<CustomerItem> _customers = const [];
  final List<CartLine> _cart = [];
  String _selectedCat = 'الكل';
  String _payMethod = 'cash';
  String? _selectedCustomerId;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    _discountCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    final prods = await OfflineSalesService.instance.listProducts();
    final custs = await OfflineSalesService.instance.listCustomers();
    if (!mounted) return;
    setState(() {
      _products = prods;
      _customers = custs;
    });
  }

  void _addToCart(ProductItem prod) {
    setState(() {
      final idx = _cart.indexWhere((c) => c.product.id == prod.id);
      if (idx >= 0) {
        _cart[idx].quantity += 1;
      } else {
        _cart.add(CartLine(product: prod, quantity: 1));
      }
    });
  }

  Future<void> _scanBarcode() async {
    final code = await BarcodeScannerSheet.scan(
      context,
      title: 'مسح باركود القطعة',
      subtitle: 'وجّه الكاميرا نحو ملصق الباركود لإضافته مباشرة إلى السلة',
    );
    if (code == null || !mounted) return;
    final found = await OfflineSalesService.instance.findProductByBarcode(code);
    if (!mounted) return;
    if (found != null) {
      _addToCart(found);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('أُضيفت: ${found.name} (${found.size})')),
      );
    } else {
      _searchCtrl.text = code;
      setState(() {});
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('الباركود $code غير مسجل في المخزون')),
      );
    }
  }

  Future<void> _submitSale() async {
    if (_cart.isEmpty || _submitting) return;
    setState(() => _submitting = true);
    try {
      final disc = double.tryParse(_discountCtrl.text.trim()) ?? 0;
      final inv = await OfflineSalesService.instance.createOfflineSaleInvoice(
        items: _cart,
        customerId: _selectedCustomerId,
        paymentMethod: _payMethod,
        discountAmount: disc,
      );
      if (!mounted) return;
      setState(() {
        _cart.clear();
        _discountCtrl.text = '0';
        _submitting = false;
      });
      widget.onSaleCompleted();
      await _loadData();
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text('تم تسجيل الفاتورة ${inv.invoiceNumber}'),
          content: Text(
            'العميل: ${inv.partyName}\nالإجمالي: ${formatDzd(inv.totalAmount)}\nالمدفوع: ${formatDzd(inv.amountPaid)}\n\nتم خصم المخزون محلياً وجدولتها للمزامنة التلقائية.',
          ),
          actions: [
            FilledButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('حسناً'),
            ),
          ],
        ),
      );
    } catch (err) {
      if (!mounted) return;
      setState(() => _submitting = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(err.toString().replaceFirst('Exception: ', ''))),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final q = _searchCtrl.text.trim().toLowerCase();
    final filtered = _products.where((p) {
      final catOk = _selectedCat == 'الكل' || p.category == _selectedCat;
      final qOk = q.isEmpty ||
          p.name.toLowerCase().contains(q) ||
          p.sku.toLowerCase().contains(q) ||
          p.barcode.toLowerCase().contains(q);
      return catOk && qOk;
    }).toList();

    final subtotal = _cart.fold<double>(0, (s, c) => s + c.lineTotal);
    final discount = double.tryParse(_discountCtrl.text.trim()) ?? 0;
    final total = (subtotal - discount).clamp(0.0, double.infinity);

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 6),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _searchCtrl,
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(
                    hintText: 'ابحث بالاسم أو الكود أو الباركود...',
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
                onPressed: _scanBarcode,
                icon: const Icon(Icons.qr_code_scanner_rounded),
                label: const Text('باركود'),
              ),
            ],
          ),
        ),

        SizedBox(
          height: 38,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            itemCount: productCategories.length,
            separatorBuilder: (_, _) => const SizedBox(width: 6),
            itemBuilder: (_, idx) {
              final cat = productCategories[idx];
              return ChoiceChip(
                label: Text(cat, style: const TextStyle(fontSize: 11.5)),
                selected: _selectedCat == cat,
                onSelected: (_) => setState(() => _selectedCat = cat),
              );
            },
          ),
        ),
        const SizedBox(height: 6),

        Expanded(
          child: filtered.isEmpty
              ? const Center(child: Text('لا توجد منتجات مطابقة في المخزون'))
              : GridView.builder(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    childAspectRatio: 0.92,
                    crossAxisSpacing: 8,
                    mainAxisSpacing: 8,
                  ),
                  itemCount: filtered.length,
                  itemBuilder: (_, idx) {
                    final prod = filtered[idx];
                    return InkWell(
                      onTap: () => _addToCart(prod),
                      borderRadius: BorderRadius.circular(16),
                      child: Card(
                        color: cs.surface,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Padding(
                          padding: const EdgeInsets.all(10),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: Center(
                                  child: buildProductThumb(prod.imagePath, size: 78),
                                ),
                              ),
                              const SizedBox(height: 6),
                              Text(
                                prod.name,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 12.5,
                                ),
                              ),
                              Text(
                                '${prod.color} • ${prod.size} • متاح: ${prod.stockQty.round()}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontSize: 10.5),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                formatDzd(prod.unitPrice),
                                style: TextStyle(
                                  color: cs.primary,
                                  fontWeight: FontWeight.w900,
                                  fontSize: 13,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
        ),

        if (_cart.isNotEmpty)
          Container(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
            decoration: BoxDecoration(
              color: cs.surface,
              borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
              boxShadow: const [BoxShadow(blurRadius: 12, color: Colors.black26)],
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                ConstrainedBox(
                  constraints: const BoxConstraints(maxHeight: 120),
                  child: ListView.builder(
                    shrinkWrap: true,
                    itemCount: _cart.length,
                    itemBuilder: (_, i) {
                      final line = _cart[i];
                      return Row(
                        children: [
                          Expanded(
                            child: Text(
                              '${line.product.name} (${line.product.size})',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                            ),
                          ),
                          IconButton(
                            visualDensity: VisualDensity.compact,
                            icon: const Icon(Icons.remove_circle_outline, size: 18),
                            onPressed: () {
                              setState(() {
                                if (line.quantity > 1) {
                                  line.quantity -= 1;
                                } else {
                                  _cart.removeAt(i);
                                }
                              });
                            },
                          ),
                          Text('${line.quantity.round()}', style: const TextStyle(fontWeight: FontWeight.w800)),
                          IconButton(
                            visualDensity: VisualDensity.compact,
                            icon: const Icon(Icons.add_circle_outline, size: 18),
                            onPressed: () => setState(() => line.quantity += 1),
                          ),
                          Text(formatDzd(line.lineTotal), style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                        ],
                      );
                    },
                  ),
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String?>(
                        initialValue: _selectedCustomerId,
                        isDense: true,
                        decoration: const InputDecoration(
                          labelText: 'الزبون',
                          border: OutlineInputBorder(),
                        ),
                        items: [
                          const DropdownMenuItem(value: null, child: Text('زبون عابر')),
                          ..._customers.map(
                            (c) => DropdownMenuItem(value: c.id, child: Text(c.name)),
                          ),
                        ],
                        onChanged: (v) => setState(() => _selectedCustomerId = v),
                      ),
                    ),
                    const SizedBox(width: 8),
                    SizedBox(
                      width: 95,
                      child: TextField(
                        controller: _discountCtrl,
                        keyboardType: TextInputType.number,
                        onChanged: (_) => setState(() {}),
                        decoration: const InputDecoration(
                          labelText: 'الخصم',
                          isDense: true,
                          border: OutlineInputBorder(),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      for (final entry in {
                        'cash': 'نقداً',
                        'edahabia': 'الذهبية',
                        'cib': 'CIB',
                        'credit': 'آجل (دين)',
                      }.entries)
                        Padding(
                          padding: const EdgeInsets.only(left: 6),
                          child: ChoiceChip(
                            label: Text(entry.value, style: const TextStyle(fontSize: 11)),
                            selected: _payMethod == entry.key,
                            onSelected: (_) => setState(() => _payMethod = entry.key),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton.icon(
                    onPressed: _submitting ? null : _submitSale,
                    icon: const Icon(Icons.check_circle_rounded),
                    label: Text(
                      _submitting ? 'جاري التسجيل...' : 'تأكيد البيع (${formatDzd(total)})',
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}
