import 'package:flutter/material.dart';

import '../services/auth_service.dart';
import 'theme.dart';

class AuthScreen extends StatefulWidget {
  const AuthScreen({
    super.key,
    required this.onAuthenticated,
    this.isDark = true,
    this.onToggleTheme,
  });

  final void Function(StoreUser user) onAuthenticated;
  final bool isDark;
  final VoidCallback? onToggleTheme;

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  int _tab = 0; // 0 = Login, 1 = Register Store & Plan
  List<StoreUser> _users = const [];
  bool _loadingUsers = true;
  bool _busy = false;
  bool _obscureLogin = true;
  bool _obscureReg = true;
  String? _error;

  final _loginUserCtrl = TextEditingController();
  final _loginPassCtrl = TextEditingController();

  final _storeNameCtrl = TextEditingController(text: 'EL GOLEA FASHION');
  final _ownerNameCtrl = TextEditingController();
  final _regUserCtrl = TextEditingController(text: 'admin');
  final _regPassCtrl = TextEditingController();
  final _regPhoneCtrl = TextEditingController();
  final _licenseKeyCtrl = TextEditingController();
  String _selectedPlan = 'MOBILE_ONLY';

  @override
  void initState() {
    super.initState();
    _loadExistingUsers();
  }

  @override
  void dispose() {
    _loginUserCtrl.dispose();
    _loginPassCtrl.dispose();
    _storeNameCtrl.dispose();
    _ownerNameCtrl.dispose();
    _regUserCtrl.dispose();
    _regPassCtrl.dispose();
    _regPhoneCtrl.dispose();
    _licenseKeyCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadExistingUsers() async {
    try {
      final rows = await AuthService.instance.listUsers();
      if (!mounted) return;
      setState(() {
        _users = rows;
        _loadingUsers = false;
        if (rows.isEmpty) {
          _tab = 1; // First launch: start on Store Registration & Activation
        } else {
          _tab = 0;
          _loginUserCtrl.text = rows.first.username;
        }
      });
    } catch (_) {
      if (mounted) setState(() => _loadingUsers = false);
    }
  }

  Future<void> _submitLogin() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final user = await AuthService.instance.login(
        username: _loginUserCtrl.text,
        password: _loginPassCtrl.text,
      );
      if (!mounted) return;
      widget.onAuthenticated(user);
    } catch (err) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = err.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  Future<void> _submitRegister() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final user = await AuthService.instance.registerStoreAndOwner(
        storeName: _storeNameCtrl.text,
        ownerName: _ownerNameCtrl.text,
        username: _regUserCtrl.text,
        password: _regPassCtrl.text,
        phone: _regPhoneCtrl.text,
        planCode: _selectedPlan,
        licenseKey: _licenseKeyCtrl.text,
      );
      if (!mounted) return;
      widget.onAuthenticated(user);
    } catch (err) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = err.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loadingUsers) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(18, 14, 18, 28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(14),
                        child: Image.asset('assets/icon.png', width: 44, height: 44),
                      ),
                      const SizedBox(width: 10),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'EL GOLEA FASHION',
                            style: TextStyle(
                              fontSize: 17,
                              fontWeight: FontWeight.w900,
                              color: cs.primary,
                            ),
                          ),
                          const Text(
                            'نظام إدارة الألبسة والمخزون أوفلاين',
                            style: TextStyle(fontSize: 11.5),
                          ),
                        ],
                      ),
                    ],
                  ),
                  if (widget.onToggleTheme != null)
                    IconButton(
                      onPressed: widget.onToggleTheme,
                      icon: Icon(
                        widget.isDark
                            ? Icons.light_mode_rounded
                            : Icons.dark_mode_rounded,
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 18),

              SegmentedButton<int>(
                segments: const [
                  ButtonSegment(
                    value: 0,
                    icon: Icon(Icons.login_rounded),
                    label: Text('تسجيل الدخول'),
                  ),
                  ButtonSegment(
                    value: 1,
                    icon: Icon(Icons.storefront_rounded),
                    label: Text('متجر جديد / تفعيل'),
                  ),
                ],
                selected: {_tab},
                onSelectionChanged: (s) => setState(() {
                  _tab = s.first;
                  _error = null;
                }),
              ),
              const SizedBox(height: 14),

              if (_error != null)
                Container(
                  margin: const EdgeInsets.only(bottom: 12),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: const Color(0xFF421216),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: BrandColors.error),
                  ),
                  child: Text(
                    _error!,
                    style: const TextStyle(color: BrandColors.error, fontSize: 12.5),
                  ),
                ),

              if (_tab == 0)
                Card(
                  color: cs.surface,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text(
                          'الدخول إلى المحل',
                          style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'يعمل الدخول محلياً بالكامل حتى بدون اتصال إنترنت.',
                          style: TextStyle(fontSize: 11.5),
                        ),
                        if (_users.isNotEmpty) ...[
                          const SizedBox(height: 12),
                          Wrap(
                            spacing: 6,
                            runSpacing: 6,
                            children: _users
                                .map(
                                  (u) => ChoiceChip(
                                    label: Text('${u.fullName} (${u.role})'),
                                    selected: _loginUserCtrl.text.trim().toLowerCase() ==
                                        u.username,
                                    onSelected: (_) =>
                                        setState(() => _loginUserCtrl.text = u.username),
                                  ),
                                )
                                .toList(),
                          ),
                        ] else ...[
                          const SizedBox(height: 12),
                          Container(
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: cs.primary.withValues(alpha: 0.4)),
                            ),
                            child: const Text(
                              'لم يتم تسجيل متجر على هذا الهاتف بعد. انتقل لتبويب «متجر جديد / تفعيل» لإنشاء حساب المالك.',
                              style: TextStyle(fontSize: 12),
                            ),
                          ),
                        ],
                        const SizedBox(height: 14),
                        TextField(
                          controller: _loginUserCtrl,
                          textDirection: TextDirection.ltr,
                          decoration: const InputDecoration(
                            labelText: 'اسم المستخدم',
                            prefixIcon: Icon(Icons.person_outline_rounded),
                            border: OutlineInputBorder(),
                          ),
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: _loginPassCtrl,
                          obscureText: _obscureLogin,
                          textDirection: TextDirection.ltr,
                          onSubmitted: (_) => _submitLogin(),
                          decoration: InputDecoration(
                            labelText: 'كلمة المرور أو الرمز السري PIN',
                            prefixIcon: const Icon(Icons.lock_outline_rounded),
                            border: const OutlineInputBorder(),
                            suffixIcon: IconButton(
                              icon: Icon(
                                _obscureLogin
                                    ? Icons.visibility_outlined
                                    : Icons.visibility_off_outlined,
                              ),
                              onPressed: () =>
                                  setState(() => _obscureLogin = !_obscureLogin),
                            ),
                          ),
                        ),
                        const SizedBox(height: 16),
                        FilledButton.icon(
                          onPressed: _busy ? null : _submitLogin,
                          style: FilledButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 14),
                          ),
                          icon: const Icon(Icons.login_rounded),
                          label: Text(
                            _busy ? 'جاري التحقق...' : 'دخول للنظام',
                            style: const TextStyle(fontWeight: FontWeight.w800),
                          ),
                        ),
                      ],
                    ),
                  ),
                )
              else
                Card(
                  color: cs.surface,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text(
                          'تهيئة متجر جديد وتفعيل الباقة',
                          style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'ابدأ بتجربة مجانية 7 أيام فوراً أو أدخل مفتاح التفعيل الخاص بك.',
                          style: TextStyle(fontSize: 11.5),
                        ),
                        const SizedBox(height: 14),
                        TextField(
                          controller: _storeNameCtrl,
                          decoration: const InputDecoration(
                            labelText: 'اسم المحل / العلامة التجارية *',
                            prefixIcon: Icon(Icons.store_rounded),
                            border: OutlineInputBorder(),
                            isDense: true,
                          ),
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: _ownerNameCtrl,
                          decoration: const InputDecoration(
                            labelText: 'الاسم الكامل للمالك / المدير *',
                            prefixIcon: Icon(Icons.badge_outlined),
                            border: OutlineInputBorder(),
                            isDense: true,
                          ),
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            Expanded(
                              child: TextField(
                                controller: _regUserCtrl,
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
                                controller: _regPhoneCtrl,
                                keyboardType: TextInputType.phone,
                                decoration: const InputDecoration(
                                  labelText: 'رقم الهاتف',
                                  border: OutlineInputBorder(),
                                  isDense: true,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: _regPassCtrl,
                          obscureText: _obscureReg,
                          textDirection: TextDirection.ltr,
                          decoration: InputDecoration(
                            labelText: 'كلمة المرور (4 أحرف فأكثر) *',
                            prefixIcon: const Icon(Icons.lock_outline_rounded),
                            border: const OutlineInputBorder(),
                            isDense: true,
                            suffixIcon: IconButton(
                              icon: Icon(
                                _obscureReg
                                    ? Icons.visibility_outlined
                                    : Icons.visibility_off_outlined,
                              ),
                              onPressed: () =>
                                  setState(() => _obscureReg = !_obscureReg),
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        const Text(
                          'اختر نوع الباقة التجارية:',
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                        ),
                        const SizedBox(height: 6),
                        Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          children: [
                            ChoiceChip(
                              label: const Text('تطبيق الهاتف فقط (MOBILE_ONLY)'),
                              selected: _selectedPlan == 'MOBILE_ONLY',
                              onSelected: (_) =>
                                  setState(() => _selectedPlan = 'MOBILE_ONLY'),
                            ),
                            ChoiceChip(
                              label: const Text('البرنامج + الهاتف (HYBRID_DUO)'),
                              selected: _selectedPlan == 'HYBRID_DUO',
                              onSelected: (_) =>
                                  setState(() => _selectedPlan = 'HYBRID_DUO'),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: _licenseKeyCtrl,
                          textDirection: TextDirection.ltr,
                          decoration: const InputDecoration(
                            labelText: 'مفتاح التفعيل من DevAdminPanel (اختياري للتجربة)',
                            prefixIcon: Icon(Icons.vpn_key_outlined),
                            border: OutlineInputBorder(),
                            isDense: true,
                          ),
                        ),
                        const SizedBox(height: 16),
                        FilledButton.icon(
                          onPressed: _busy ? null : _submitRegister,
                          style: FilledButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 14),
                          ),
                          icon: const Icon(Icons.verified_rounded),
                          label: Text(
                            _busy ? 'جاري التهيئة...' : 'إنشاء الحساب وتفعيل المتجر',
                            style: const TextStyle(fontWeight: FontWeight.w800),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
