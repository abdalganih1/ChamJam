// المستويات: slots = ثقوب اللوح (x,z)، threads = ألوان الخيوط، start = ثقب كل بكرة (2t و 2t+1)
const col = (x, n, gap = 1.25) => Array.from({ length: n }, (_, i) => [x, (i - (n - 1) / 2) * gap]);
export const LEVELS = [
  { // 1: الأحمر والأزرق متقاطعان → قصر. الأبيض العازل يمر فوق الكل بأمان
    title: 'لا تخلّي الأحمر يلمس الأزرق', introduce: ['red', 'blue', 'white'],
    slots: [...col(-4, 3, 1.6), ...col(4, 3, 1.6), [0, 2.5]],
    threads: ['red', 'blue', 'white'], start: [3, 2, 4, 1, 0, 5], par: 1, tapes: 0
  },
  { // 2: الذهبي موصل حر: يلمس الأحمر فيصير موجباً، ويلمس الأزرق → قصر عبر الذهبي
    title: 'الذهبي بينقل الشحنة', introduce: ['gold'],
    slots: [...col(-4, 4), ...col(4, 4), [0, -2.6], [0, 2.6]],
    threads: ['red', 'gold', 'blue', 'white'], start: [6, 1, 4, 3, 8, 9, 7, 0], par: 2, tapes: 0
  },
  { // 3: شريط العزل: تقاطع واحد معزول بدل نقلات كثيرة
    title: 'لفّ شريط عازل', introduce: ['tape'],
    slots: [...col(-4, 4), ...col(4, 4)],
    threads: ['red', 'blue', 'gold', 'white'], start: [0, 6, 1, 4, 2, 5, 3, 7], par: 0, tapes: 1
  },
  { // 4: البنفسجي مقاومته عالية: يمرر تياراً صغيراً فيسخن (لا قصر، لكن نجمة أقل). الأخضر ضوء لا كهرباء
    title: 'البنفسجي بيسخن، والأخضر ضو', introduce: ['purple', 'green'],
    slots: [...col(-4, 5), ...col(4, 5), [0, -2.9], [0, 2.9]],
    threads: ['red', 'purple', 'blue', 'green', 'gold'], start: [3, 5, 2, 7, 4, 10, 1, 8, 0, 9], par: 1, tapes: 1
  },
  { // 5: الخياط يصحى ويخربط
    title: 'الخياط صحي!', introduce: ['tailor'], tailor: 16,
    slots: [...col(-4, 5), ...col(4, 5), [0, -2.9], [0, 2.9]],
    threads: ['red', 'gold', 'blue', 'white', 'gold'], start: [9, 0, 1, 6, 8, 2, 4, 7, 11, 10], par: 1, tapes: 1
  },
  { // 6: النول الكامل
    title: 'النول الكبير', tailor: 13,
    slots: [...col(-4, 6, 1.05), ...col(4, 6, 1.05), [0, -2.9], [0, 2.9], [0, 0]],
    threads: ['red', 'gold', 'purple', 'blue', 'green', 'gold'], start: [10, 0, 1, 8, 6, 13, 7, 4, 14, 2, 12, 3], par: 1, tapes: 2
  }
];
