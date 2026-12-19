// إعدادات البيئة المشتركة: إضاءة وسماء وأرضية وضباب.
export const LIGHT = {
  day: { sky: '#a8cbe8', fog: '#c6d6de', hemi: 1.05, sun: 2.4, color: '#fff4de' },
  dusk: { sky: '#4a3348', fog: '#6b4a48', hemi: .62, sun: 1.35, color: '#ffb06a' },
  night: { sky: '#05060c', fog: '#080b16', hemi: .24, sun: .38, color: '#8fb3ff' }
};

export const GROUND = {
  sand: { color: '#c9b083', dunes: true, label: 'رمل (كثبان)' },
  grass: { color: '#4a6b3d', label: 'عشب' },
  asphalt: { color: '#3a3d42', label: 'أسفلت' },
  stone: { color: '#8d8a84', label: 'حجر' },
  none: { color: null, label: 'بدون أرضية' }
};

export const LIGHT_NAMES = { day: 'نهار', dusk: 'غروب', night: 'ليل' };
