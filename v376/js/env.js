// إعدادات البيئة المشتركة: إضاءة وسماء وأرضية وضباب.
export const LIGHT = {
  day: { sky: '#5f9fd6', horizon: '#e6eef2', fog: '#dfe7ea', hemi: .8, sun: 2.3, color: '#fff4de' },
  dusk: { sky: '#2c1f3a', horizon: '#c9784f', fog: '#8a5a4a', hemi: .62, sun: 1.4, color: '#ffb06a' },
  night: { sky: '#04050b', horizon: '#141a2c', fog: '#0a0e1a', hemi: .24, sun: .4, color: '#8fb3ff' }
};

export const GROUND = {
  sand: { color: '#c9b083', dunes: true, label: 'رمل (كثبان)' },
  grass: { color: '#4a6b3d', label: 'عشب' },
  asphalt: { color: '#3a3d42', label: 'أسفلت' },
  stone: { color: '#8d8a84', label: 'حجر' },
  none: { color: null, label: 'بدون أرضية' }
};

export const LIGHT_NAMES = { day: 'نهار', dusk: 'غروب', night: 'ليل' };
