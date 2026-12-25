class FashionTemplate {
  const FashionTemplate({
    required this.name,
    required this.category,
    required this.defaultRetailPrice,
    required this.defaultCostPrice,
    required this.defaultWholesalePrice,
    required this.defaultSizes,
    required this.defaultColors,
  });

  final String name;
  final String category;
  final double defaultRetailPrice;
  final double defaultCostPrice;
  final double defaultWholesalePrice;
  final List<String> defaultSizes;
  final List<String> defaultColors;
}

const List<String> algerianWilayas = [
  '01 - أدرار',
  '02 - الشلف',
  '03 - الأغواط',
  '04 - أم البواقي',
  '05 - باتنة',
  '06 - بجاية',
  '07 - بسكرة',
  '08 - بشار',
  '09 - البليدة',
  '10 - البويرة',
  '11 - تمنراست',
  '12 - تبسة',
  '13 - تلمسان',
  '14 - تيارت',
  '15 - تيزي وزو',
  '16 - الجزائر',
  '17 - الجلفة',
  '18 - جيجل',
  '19 - سطيف',
  '20 - سعيدة',
  '21 - سكيكدة',
  '22 - سيدي بلعباس',
  '23 - عنابة',
  '24 - قالمة',
  '25 - قسنطينة',
  '26 - المدية',
  '27 - مستغانم',
  '28 - المسيلة',
  '29 - معسكر',
  '30 - ورقلة',
  '31 - وهران',
  '32 - البيض',
  '33 - إليزي',
  '34 - برج بوعريريج',
  '35 - بومرداس',
  '36 - الطارف',
  '37 - تندوف',
  '38 - تيسمسيلت',
  '39 - الوادي',
  '40 - خنشلة',
  '41 - سوق أهراس',
  '42 - تيبازة',
  '43 - ميلة',
  '44 - عين الدفلى',
  '45 - النعامة',
  '46 - عين تموشنت',
  '47 - غرداية',
  '48 - غليزان',
  '49 - تيميمون',
  '50 - برج باجي مختار',
  '51 - أولاد جلال',
  '52 - بني عباس',
  '53 - عين صالح',
  '54 - عين قزام',
  '55 - تقرت',
  '56 - جانت',
  '57 - المغير',
  '58 - المنيعة',
];

const List<String> deliveryCompanies = [
  'Yalidine',
  'ZR Express',
  'Maystro',
  'توصيل مباشر',
];

const List<String> productCategories = [
  'الكل',
  'قمصان',
  'سراويل',
  'أحذية',
  'حقائب',
  'بليزر',
  'إكسسوارات',
];

const List<FashionTemplate> starterFashionTemplates = [
  FashionTemplate(
    name: 'هودي قطن فاخر',
    category: 'قمصان',
    defaultRetailPrice: 3800,
    defaultCostPrice: 2300,
    defaultWholesalePrice: 3100,
    defaultSizes: ['S', 'M', 'L', 'XL'],
    defaultColors: ['أسود', 'بيج', 'أبيض'],
  ),
  FashionTemplate(
    name: 'سروال جينز كلاسيك',
    category: 'سراويل',
    defaultRetailPrice: 4200,
    defaultCostPrice: 2600,
    defaultWholesalePrice: 3400,
    defaultSizes: ['38', '40', '42', '44'],
    defaultColors: ['أزرق', 'أسود'],
  ),
  FashionTemplate(
    name: 'سنيكرز رياضي ستوديو',
    category: 'أحذية',
    defaultRetailPrice: 5900,
    defaultCostPrice: 3800,
    defaultWholesalePrice: 4900,
    defaultSizes: ['40', '41', '42', '43', '44'],
    defaultColors: ['أبيض', 'أسود'],
  ),
  FashionTemplate(
    name: 'بليزر رسمي قصّة حديثة',
    category: 'بليزر',
    defaultRetailPrice: 8900,
    defaultCostPrice: 5800,
    defaultWholesalePrice: 7400,
    defaultSizes: ['M', 'L', 'XL'],
    defaultColors: ['كحلي', 'أسود'],
  ),
  FashionTemplate(
    name: 'حقيبة يد جلدية أنيقة',
    category: 'حقائب',
    defaultRetailPrice: 4600,
    defaultCostPrice: 2900,
    defaultWholesalePrice: 3800,
    defaultSizes: ['Standard'],
    defaultColors: ['أسود', 'جملي'],
  ),
  FashionTemplate(
    name: 'طقم إكسسوارات وساعة',
    category: 'إكسسوارات',
    defaultRetailPrice: 2900,
    defaultCostPrice: 1650,
    defaultWholesalePrice: 2300,
    defaultSizes: ['Standard'],
    defaultColors: ['ذهبي', 'فضي'],
  ),
];
