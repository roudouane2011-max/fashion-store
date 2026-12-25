import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import '../data/wilayas_and_templates.dart';
import '../services/offline_sales_service.dart';
import 'theme.dart';

class InventoryPurchasesScreen extends StatefulWidget {
  const InventoryPurchasesScreen({super.key, required this.onInventoryChanged});

  final VoidCallback onInventoryChanged;

  @override
  State<InventoryPurchasesScreen> createState() =>
      _InventoryPurchasesScreenState();
}

class _InventoryPurchasesScreenState extends State<InventoryPurchasesScreen> {
  int _mode = 0; // 0 = Stock Catalog, 1 = Purchases
  final TextEditingController _searchCtrl = TextEditingController();
  final TextEditingController _supplierCtrl = TextEditingController();
  bool _lowOnly = false;
  List<ProductItem> _products = const [];
  final List<CartLine> _purchaseCart = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    _supplierCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final rows = await OfflineSalesService.instance.listProducts(
      query: _searchCtrl.text,
    );
    if (!mounted) return;
    setState(() => _products = rows);
  }

  Future<void> _adjust(ProductItem prod, double delta) async {
    await OfflineSalesService.instance.adjustOfflineStock(prod.id, delta);
    widget.onInventoryChanged();
    await _load();
  }

  Future<void> _capturePhotoForProduct(ProductItem prod) async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: ImageSource.camera,
      maxWidth: 1200,
      maxHeight: 1200,
      imageQuality: 88,
    );
    if (picked == null) return;
    final appDir = await getApplicationDocumentsDirectory();
    final targetPath = p.join(appDir.path, 'prod_${prod.id}.jpg');
    await File(picked.path).copy(targetPath);

    await OfflineSalesService.instance.saveOfflineProduct(
      existingId: prod.id,
      name: prod.name,
      sku: prod.sku,
      barcode: prod.barcode,
      category: prod.category,
      size: prod.size,
      color: prod.color,
      unitPrice: prod.unitPrice,
      costPrice: prod.costPrice,
      wholesalePrice: prod.wholesalePrice,
      stockQty: prod.stockQty,
      minStock: prod.minStock,
      imagePath: targetPath,
    );
    widget.onInventoryChanged();
    await _load();
  }

  Future<void> _openProductDialog({FashionTemplate? template}) async {
    final nameCtrl = TextEditingController(text: template?.name ?? '');
    final skuCtrl = TextEditingController(
      text: 'ELG-${101 + _products.length}',
    );
    final barcodeCtrl = TextEditingController(
      text: '200000000${101 + _products.length}',
    );
    final sizeCtrl = TextEditingController(
      text: template?.defaultSizes.first ?? 'M',
    );
    final colorCtrl = TextEditingController(
      text: template?.defaultColors.first ?? 'أسود',
    );
    final priceCtrl = TextEditingController(
      text: (template?.defaultRetailPrice ?? 3500).round().toString(),
    );
    final costCtrl = TextEditingController(
      text: (template?.defaultCostPrice ?? 2100).round().toString(),
    );
    final qtyCtrl = TextEditingController(text: '10');
    var cat = template?.category ?? 'قمصان';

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
                  'إضافة موديل / قطعة للمخزون',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: nameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'اسم الموديل *',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: skuCtrl,
                        decoration: const InputDecoration(
                          labelText: 'الكود SKU',
                          border: OutlineInputBorder(),
                          isDense: true,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: barcodeCtrl,
                        decoration: InputDecoration(
                          labelText: 'الباركود',
                          border: const OutlineInputBorder(),
                          isDense: true,
                          suffixIcon: IconButton(
                            icon: const Icon(Icons.qr_code_scanner_rounded),
                            onPressed: () async {
                              final code = await BarcodeScannerSheet.scan(
                                ctx,
                                title: 'مسح باركود القطعة',
                              );
                              if (code != null) {
                                barcodeCtrl.text = code;
                              }
                            },
                          ),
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
                        initialValue: cat,
                        isDense: true,
                        decoration: const InputDecoration(
                          labelText: 'الصنف',
                          border: OutlineInputBorder(),
                        ),
                        items: productCategories
                            .where((c) => c != 'الكل')
                            .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                            .toList(),
                        onChanged: (v) => setSheetState(() => cat = v ?? 'قمصان'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: sizeCtrl,
                        decoration: const InputDecoration(
                          labelText: 'المقاس',
                          border: OutlineInputBorder(),
                          isDense: true,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: colorCtrl,
                        decoration: const InputDecoration(
                          labelText: 'اللون',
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
                      child: TextField(
                        controller: priceCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'سعر البيع',
                          border: OutlineInputBorder(),
                          isDense: true,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: costCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'سعر الشراء',
                          border: OutlineInputBorder(),
                          isDense: true,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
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
                  ],
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () async {
                    if (nameCtrl.text.trim().isEmpty) return;
                    await OfflineSalesService.instance.saveOfflineProduct(
                      name: nameCtrl.text,
                      sku: skuCtrl.text,
                      barcode: barcodeCtrl.text,
                      category: cat,
                      size: sizeCtrl.text,
                      color: colorCtrl.text,
                      unitPrice: double.tryParse(priceCtrl.text) ?? 0,
                      costPrice: double.tryParse(costCtrl.text) ?? 0,
                      wholesalePrice: double.tryParse(priceCtrl.text) ?? 0,
                      stockQty: double.tryParse(qtyCtrl.text) ?? 0,
                    );
                    if (ctx.mounted) Navigator.of(ctx).pop();
                    widget.onInventoryChanged();
                    await _load();
                  },
                  child: const Text('حفظ في قاعدة البيانات المحلية'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _submitPurchase() async {
    if (_purchaseCart.isEmpty) return;
    try {
      final inv = await OfflineSalesService.instance.createOfflinePurchaseInvoice(
        supplierName: _supplierCtrl.text,
        items: _purchaseCart,
      );
      if (!mounted) return;
      setState(() {
        _purchaseCart.clear();
        _supplierCtrl.clear();
      });
      widget.onInventoryChanged();
      await _load();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'تمت إضافة فاتورة الشراء ${inv.invoiceNumber} (${formatDzd(inv.totalAmount)}) وتحديث المخزون',
          ),
        ),
      );
    } catch (err) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(err.toString())),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final items = _lowOnly
        ? _products.where((p) => p.stockQty <= p.minStock).toList()
        : _products;

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 6),
          child: SegmentedButton<int>(
            segments: const [
              ButtonSegment(
                value: 0,
                icon: Icon(Icons.inventory_2_rounded),
                label: Text('المخزون والكتالوغ'),
              ),
              ButtonSegment(
                value: 1,
                icon: Icon(Icons.add_shopping_cart_rounded),
                label: Text('فواتير الشراء والتموين'),
              ),
            ],
            selected: {_mode},
            onSelectionChanged: (s) => setState(() => _mode = s.first),
          ),
        ),

        if (_mode == 0) ...[
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _searchCtrl,
                    onChanged: (_) => _load(),
                    decoration: InputDecoration(
                      hintText: 'ابحث عن سلعة أو باركود...',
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
                FilterChip(
                  label: const Text('النواقص'),
                  selected: _lowOnly,
                  onSelected: (v) => setState(() => _lowOnly = v),
                ),
                const SizedBox(width: 6),
                FilledButton(
                  onPressed: () => _openProductDialog(),
                  child: const Text('+ صنف'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 6),
          SizedBox(
            height: 36,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              itemCount: starterFashionTemplates.length,
              separatorBuilder: (_, _) => const SizedBox(width: 6),
              itemBuilder: (_, idx) {
                final tpl = starterFashionTemplates[idx];
                return ActionChip(
                  label: Text('+ ${tpl.name}', style: const TextStyle(fontSize: 11)),
                  onPressed: () => _openProductDialog(template: tpl),
                );
              },
            ),
          ),
          Expanded(
            child: items.isEmpty
                ? const Center(child: Text('لا توجد أصناف مسجلة — أضف صنفاً جديداً'))
                : ListView.builder(
                    padding: const EdgeInsets.all(12),
                    itemCount: items.length,
                    itemBuilder: (_, idx) {
                      final prod = items[idx];
                      return Card(
                        color: cs.surface,
                        margin: const EdgeInsets.only(bottom: 8),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Padding(
                          padding: const EdgeInsets.all(10),
                          child: Row(
                            children: [
                              InkWell(
                                onTap: () => _capturePhotoForProduct(prod),
                                child: buildProductThumb(prod.imagePath, size: 54),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      prod.name,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w800,
                                        fontSize: 13,
                                      ),
                                    ),
                                    Text(
                                      '${prod.color} / ${prod.size} • بيع ${formatDzd(prod.unitPrice)} • شراء ${formatDzd(prod.costPrice)}',
                                      style: const TextStyle(fontSize: 11),
                                    ),
                                  ],
                                ),
                              ),
                              Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  IconButton(
                                    visualDensity: VisualDensity.compact,
                                    icon: const Icon(Icons.remove_circle_outline),
                                    onPressed: () => _adjust(prod, -1),
                                  ),
                                  Text(
                                    '${prod.stockQty.round()}',
                                    style: TextStyle(
                                      fontWeight: FontWeight.w900,
                                      color: prod.stockQty <= prod.minStock
                                          ? BrandColors.error
                                          : BrandColors.success,
                                    ),
                                  ),
                                  IconButton(
                                    visualDensity: VisualDensity.compact,
                                    icon: const Icon(Icons.add_circle_outline),
                                    onPressed: () => _adjust(prod, 1),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ] else ...[
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: TextField(
              controller: _supplierCtrl,
              decoration: InputDecoration(
                hintText: 'اسم المورّد أو سوق الجملة...',
                prefixIcon: const Icon(Icons.store_rounded),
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
          const SizedBox(height: 6),
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              itemCount: _products.length,
              itemBuilder: (_, idx) {
                final prod = _products[idx];
                return ListTile(
                  dense: true,
                  leading: buildProductThumb(prod.imagePath, size: 42),
                  title: Text(prod.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(
                    'التكلفة: ${formatDzd(prod.costPrice)} • الحالي: ${prod.stockQty.round()}',
                  ),
                  trailing: FilledButton.tonal(
                    onPressed: () {
                      setState(() {
                        final i = _purchaseCart.indexWhere((c) => c.product.id == prod.id);
                        if (i >= 0) {
                          _purchaseCart[i].quantity += 1;
                        } else {
                          _purchaseCart.add(
                            CartLine(
                              product: prod,
                              quantity: 5,
                              customPrice: prod.costPrice > 0 ? prod.costPrice : prod.unitPrice * 0.65,
                            ),
                          );
                        }
                      });
                    },
                    child: const Text('+ تموين'),
                  ),
                );
              },
            ),
          ),
          if (_purchaseCart.isNotEmpty)
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: cs.surface,
                borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  ..._purchaseCart.map(
                    (line) => Row(
                      children: [
                        Expanded(
                          child: Text(
                            line.product.name,
                            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.remove, size: 18),
                          onPressed: () => setState(() {
                            if (line.quantity > 1) {
                              line.quantity -= 1;
                            } else {
                              _purchaseCart.remove(line);
                            }
                          }),
                        ),
                        Text('${line.quantity.round()}'),
                        IconButton(
                          icon: const Icon(Icons.add, size: 18),
                          onPressed: () => setState(() => line.quantity += 1),
                        ),
                        Text(formatDzd(line.lineTotal), style: const TextStyle(fontSize: 12)),
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      onPressed: _submitPurchase,
                      icon: const Icon(Icons.done_all_rounded),
                      label: Text(
                        'تأكيد فاتورة الشراء (${formatDzd(_purchaseCart.fold<double>(0, (s, c) => s + c.lineTotal))})',
                      ),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ],
    );
  }
}
