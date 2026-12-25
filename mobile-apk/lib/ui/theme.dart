import 'dart:io';

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:permission_handler/permission_handler.dart';

class BrandColors {
  static const darkBg = Color(0xFF10131B);
  static const darkSurface = Color(0xFF1C1F28);
  static const darkSurfaceLow = Color(0xFF181B24);
  static const darkGold = Color(0xFFEAC170);
  static const darkOnGold = Color(0xFF402D00);
  static const darkText = Color(0xFFE0E2EE);
  static const darkMuted = Color(0xFFD1C5B3);
  static const darkBorder = Color(0xFF4E4638);

  static const lightBg = Color(0xFFFAF8FF);
  static const lightSurface = Color(0xFFECEDF9);
  static const lightSurfaceLow = Color(0xFFF2F3FF);
  static const lightBronze = Color(0xFF785911);
  static const lightText = Color(0xFF181B24);
  static const lightMuted = Color(0xFF4E4638);
  static const lightBorder = Color(0xFFD1C5B3);

  static const success = Color(0xFF4EDEA3);
  static const warning = Color(0xFFFFB95F);
  static const error = Color(0xFFFFB4AB);
}

final NumberFormat _dzdFmt = NumberFormat('#,##0', 'fr_DZ');

String formatDzd(num value) => '${_dzdFmt.format(value.round())} دج';

String orderStatusLabel(String status) {
  switch (status) {
    case 'new':
      return 'جديدة';
    case 'preparing':
      return 'قيد التحضير';
    case 'shipped':
      return 'مشحونة';
    case 'delivered':
      return 'مُسلّمة';
    case 'returned':
      return 'مرتجعة';
    case 'canceled':
      return 'ملغاة';
    default:
      return status;
  }
}

Color orderStatusColor(String status) {
  switch (status) {
    case 'delivered':
      return BrandColors.success;
    case 'shipped':
      return const Color(0xFF93C5FD);
    case 'returned':
    case 'canceled':
      return BrandColors.error;
    default:
      return BrandColors.warning;
  }
}

Widget buildProductThumb(String? imagePath, {double size = 54}) {
  final hasFile = imagePath != null && imagePath.isNotEmpty && File(imagePath).existsSync();
  return Container(
    width: size,
    height: size,
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(14),
      border: Border.all(color: Colors.black12),
    ),
    clipBehavior: Clip.antiAlias,
    child: hasFile
        ? Image.file(File(imagePath), fit: BoxFit.contain)
        : const Center(
            child: Icon(Icons.checkroom_rounded, color: Color(0xFF94A3B8), size: 26),
          ),
  );
}

class BarcodeScannerSheet extends StatefulWidget {
  const BarcodeScannerSheet({
    super.key,
    required this.title,
    required this.subtitle,
  });

  final String title;
  final String subtitle;

  static Future<String?> scan(
    BuildContext context, {
    required String title,
    String subtitle = 'وجّه الكاميرا نحو الباركود أو رمز QR',
  }) async {
    final perm = await Permission.camera.request();
    if (!perm.isGranted) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('يرجى السماح بصلاحية الكاميرا للمسح')),
        );
      }
      return null;
    }
    if (!context.mounted) return null;
    return Navigator.of(context).push<String>(
      MaterialPageRoute(
        builder: (_) => BarcodeScannerSheet(title: title, subtitle: subtitle),
      ),
    );
  }

  @override
  State<BarcodeScannerSheet> createState() => _BarcodeScannerSheetState();
}

class _BarcodeScannerSheetState extends State<BarcodeScannerSheet> {
  final MobileScannerController _ctrl = MobileScannerController(
    detectionSpeed: DetectionSpeed.noDuplicates,
  );
  bool _handled = false;

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: BrandColors.darkBg,
        foregroundColor: BrandColors.darkText,
        title: Text(widget.title, style: const TextStyle(fontSize: 15)),
        actions: [
          IconButton(
            onPressed: () => _ctrl.toggleTorch(),
            icon: const Icon(Icons.flash_on_rounded, color: BrandColors.darkGold),
          ),
        ],
      ),
      body: Stack(
        children: [
          MobileScanner(
            controller: _ctrl,
            onDetect: (capture) {
              if (_handled) return;
              for (final b in capture.barcodes) {
                final val = b.rawValue?.trim();
                if (val != null && val.isNotEmpty) {
                  _handled = true;
                  Navigator.of(context).pop(val);
                  return;
                }
              }
            },
          ),
          Center(
            child: Container(
              width: 240,
              height: 170,
              decoration: BoxDecoration(
                border: Border.all(color: BrandColors.darkGold, width: 3),
                borderRadius: BorderRadius.circular(18),
              ),
            ),
          ),
          Positioned(
            bottom: 32,
            left: 20,
            right: 20,
            child: Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: BrandColors.darkBg.withValues(alpha: 0.9),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: BrandColors.darkBorder),
              ),
              child: Text(
                widget.subtitle,
                textAlign: TextAlign.center,
                style: const TextStyle(color: BrandColors.darkText, fontSize: 13),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
