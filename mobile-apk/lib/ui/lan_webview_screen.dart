import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

import 'theme.dart';

class LanWebViewBridgePage extends StatefulWidget {
  const LanWebViewBridgePage({super.key, this.initialHost = '192.168.100.46:4040'});

  final String initialHost;

  @override
  State<LanWebViewBridgePage> createState() => _LanWebViewBridgePageState();
}

class _LanWebViewBridgePageState extends State<LanWebViewBridgePage> {
  late final TextEditingController _ctrl =
      TextEditingController(text: widget.initialHost);
  WebViewController? _web;
  String? _activeUrl;

  void _open(String raw) {
    var url = raw.trim();
    if (url.isEmpty) return;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'http://$url';
    }
    final web = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..loadRequest(Uri.parse(url));
    setState(() {
      _activeUrl = url;
      _web = web;
    });
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_activeUrl ?? 'الربط المباشر بكاشير المحل Wi-Fi',
            style: const TextStyle(fontSize: 14)),
      ),
      body: _web != null
          ? WebViewWidget(controller: _web!)
          : Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'استخدم هذا الوضع فقط عند ربط الهاتف مباشرة مع شاشة برنامج الكمبيوتر داخل المحل (باقة HYBRID_DUO).',
                    style: TextStyle(fontSize: 12.5),
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    controller: _ctrl,
                    textDirection: TextDirection.ltr,
                    decoration: const InputDecoration(
                      labelText: 'عنوان جهاز الكاشير',
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 10),
                  FilledButton.icon(
                    onPressed: () async {
                      final scanned = await BarcodeScannerSheet.scan(
                        context,
                        title: 'امسح رمز QR على شاشة الكاشير',
                      );
                      if (scanned != null) {
                        _ctrl.text = scanned;
                        _open(scanned);
                      }
                    },
                    icon: const Icon(Icons.qr_code_scanner_rounded),
                    label: const Text('مسح رمز QR'),
                  ),
                  const SizedBox(height: 8),
                  OutlinedButton(
                    onPressed: () => _open(_ctrl.text),
                    child: const Text('فتح شاشة المحل عبر Wi-Fi'),
                  ),
                ],
              ),
            ),
    );
  }
}
