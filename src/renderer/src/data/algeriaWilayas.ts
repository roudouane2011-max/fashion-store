export interface WilayaTariff {
  code: string;
  name: string;
  homeFee: number;
  deskFee: number;
  zone: 'وسط' | 'شرق' | 'غرب' | 'هضاب' | 'جنوب';
}

export const WILAYA_TARIFFS: WilayaTariff[] = [
  { code: '01', name: '01 - أدرار', homeFee: 1300, deskFee: 850, zone: 'جنوب' },
  { code: '02', name: '02 - الشلف', homeFee: 700, deskFee: 450, zone: 'غرب' },
  { code: '03', name: '03 - الأغواط', homeFee: 900, deskFee: 550, zone: 'هضاب' },
  { code: '04', name: '04 - أم البواقي', homeFee: 750, deskFee: 500, zone: 'شرق' },
  { code: '05', name: '05 - باتنة', homeFee: 750, deskFee: 450, zone: 'شرق' },
  { code: '06', name: '06 - بجاية', homeFee: 700, deskFee: 450, zone: 'شرق' },
  { code: '07', name: '07 - بسكرة', homeFee: 850, deskFee: 550, zone: 'هضاب' },
  { code: '08', name: '08 - بشار', homeFee: 1100, deskFee: 700, zone: 'جنوب' },
  { code: '09', name: '09 - البليدة', homeFee: 600, deskFee: 400, zone: 'وسط' },
  { code: '10', name: '10 - البويرة', homeFee: 650, deskFee: 450, zone: 'وسط' },
  { code: '11', name: '11 - تمنراست', homeFee: 1600, deskFee: 1000, zone: 'جنوب' },
  { code: '12', name: '12 - تبسة', homeFee: 850, deskFee: 550, zone: 'شرق' },
  { code: '13', name: '13 - تلمسان', homeFee: 800, deskFee: 500, zone: 'غرب' },
  { code: '14', name: '14 - تيارت', homeFee: 800, deskFee: 500, zone: 'هضاب' },
  { code: '15', name: '15 - تيزي وزو', homeFee: 650, deskFee: 450, zone: 'وسط' },
  { code: '16', name: '16 - الجزائر', homeFee: 550, deskFee: 350, zone: 'وسط' },
  { code: '17', name: '17 - الجلفة', homeFee: 850, deskFee: 550, zone: 'هضاب' },
  { code: '18', name: '18 - جيجل', homeFee: 750, deskFee: 450, zone: 'شرق' },
  { code: '19', name: '19 - سطيف', homeFee: 700, deskFee: 450, zone: 'شرق' },
  { code: '20', name: '20 - سعيدة', homeFee: 850, deskFee: 550, zone: 'غرب' },
  { code: '21', name: '21 - سكيكدة', homeFee: 750, deskFee: 450, zone: 'شرق' },
  { code: '22', name: '22 - سيدي بلعباس', homeFee: 800, deskFee: 500, zone: 'غرب' },
  { code: '23', name: '23 - عنابة', homeFee: 750, deskFee: 450, zone: 'شرق' },
  { code: '24', name: '24 - قالمة', homeFee: 800, deskFee: 500, zone: 'شرق' },
  { code: '25', name: '25 - قسنطينة', homeFee: 700, deskFee: 450, zone: 'شرق' },
  { code: '26', name: '26 - المدية', homeFee: 650, deskFee: 450, zone: 'وسط' },
  { code: '27', name: '27 - مستغانم', homeFee: 750, deskFee: 500, zone: 'غرب' },
  { code: '28', name: '28 - المسيلة', homeFee: 800, deskFee: 500, zone: 'هضاب' },
  { code: '29', name: '29 - معسكر', homeFee: 800, deskFee: 500, zone: 'غرب' },
  { code: '30', name: '30 - ورقلة', homeFee: 950, deskFee: 600, zone: 'جنوب' },
  { code: '31', name: '31 - وهران', homeFee: 700, deskFee: 450, zone: 'غرب' },
  { code: '32', name: '32 - البيض', homeFee: 1000, deskFee: 650, zone: 'هضاب' },
  { code: '33', name: '33 - إليزي', homeFee: 1600, deskFee: 1050, zone: 'جنوب' },
  { code: '34', name: '34 - برج بوعريريج', homeFee: 700, deskFee: 450, zone: 'شرق' },
  { code: '35', name: '35 - بومرداس', homeFee: 600, deskFee: 400, zone: 'وسط' },
  { code: '36', name: '36 - الطارف', homeFee: 850, deskFee: 550, zone: 'شرق' },
  { code: '37', name: '37 - تندوف', homeFee: 1600, deskFee: 1050, zone: 'جنوب' },
  { code: '38', name: '38 - تيسمسيلت', homeFee: 800, deskFee: 500, zone: 'هضاب' },
  { code: '39', name: '39 - الوادي', homeFee: 950, deskFee: 600, zone: 'جنوب' },
  { code: '40', name: '40 - خنشلة', homeFee: 850, deskFee: 550, zone: 'شرق' },
  { code: '41', name: '41 - سوق أهراس', homeFee: 850, deskFee: 550, zone: 'شرق' },
  { code: '42', name: '42 - تيبازة', homeFee: 600, deskFee: 400, zone: 'وسط' },
  { code: '43', name: '43 - ميلة', homeFee: 750, deskFee: 450, zone: 'شرق' },
  { code: '44', name: '44 - عين الدفلى', homeFee: 700, deskFee: 450, zone: 'وسط' },
  { code: '45', name: '45 - النعامة', homeFee: 1050, deskFee: 650, zone: 'هضاب' },
  { code: '46', name: '46 - عين تموشنت', homeFee: 800, deskFee: 500, zone: 'غرب' },
  { code: '47', name: '47 - غرداية', homeFee: 900, deskFee: 550, zone: 'جنوب' },
  { code: '48', name: '48 - غليزان', homeFee: 800, deskFee: 500, zone: 'غرب' },
  { code: '49', name: '49 - تيميمون', homeFee: 1350, deskFee: 900, zone: 'جنوب' },
  { code: '50', name: '50 - برج باجي مختار', homeFee: 1700, deskFee: 1150, zone: 'جنوب' },
  { code: '51', name: '51 - أولاد جلال', homeFee: 950, deskFee: 600, zone: 'جنوب' },
  { code: '52', name: '52 - بني عباس', homeFee: 1300, deskFee: 850, zone: 'جنوب' },
  { code: '53', name: '53 - عين صالح', homeFee: 1450, deskFee: 950, zone: 'جنوب' },
  { code: '54', name: '54 - عين قزام', homeFee: 1700, deskFee: 1150, zone: 'جنوب' },
  { code: '55', name: '55 - تقرت', homeFee: 950, deskFee: 600, zone: 'جنوب' },
  { code: '56', name: '56 - جانت', homeFee: 1650, deskFee: 1100, zone: 'جنوب' },
  { code: '57', name: '57 - المغير', homeFee: 950, deskFee: 600, zone: 'جنوب' },
  { code: '58', name: '58 - المنيعة', homeFee: 900, deskFee: 600, zone: 'جنوب' }
];

export const ALGERIA_WILAYAS: string[] = WILAYA_TARIFFS.map((w) => w.name);

export const DELIVERY_CARRIERS = [
  'Yalidine',
  'ZR Express',
  'Maystro Delivery',
  'Anderson Express',
  'Nord & Ouest',
  'توصيل شخصي'
];

export const ORDER_SOURCES = [
  { id: 'instagram', label: 'إنستغرام' },
  { id: 'facebook', label: 'فيسبوك' },
  { id: 'tiktok', label: 'تيك توك' },
  { id: 'whatsapp', label: 'واتساب' },
  { id: 'store', label: 'هاتف المحل' }
];

export function getWilayaTariff(wilayaName: string, deliveryType: 'home' | 'desk'): number {
  const hit = WILAYA_TARIFFS.find((w) => w.name === wilayaName);
  if (!hit) return deliveryType === 'desk' ? 450 : 700;
  return deliveryType === 'desk' ? hit.deskFee : hit.homeFee;
}
