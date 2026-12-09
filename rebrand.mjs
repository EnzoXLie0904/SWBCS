import fs from 'fs';

const files = [
  'index.html',
  'js/i18n.js',
  'js/router.js',
  'js/app.js',
  'css/print.css',
  'js/views/landing.js',
  'js/views/about.js',
  'js/views/auth.js',
  'js/views/dashboard.js',
  'js/views/tasks.js',
  'js/views/courses.js',
  'js/views/availability.js',
  'js/views/analysis.js',
  'js/views/calendar.js',
  'js/views/recommendations.js',
  'js/views/history.js',
  'js/views/reflection.js',
  'js/views/admin.js'
];

const replacements = [
  ['Academic Overload Early Warning System', 'Student Well-being & Behavioral Competency Support System'],
  ['Sistem Peringatan Dini Beban Akademik', 'Sistem Dukungan Kesejahteraan & Kompetensi Perilaku Mahasiswa'],
  ['AOEWS - Academic Overload Early Warning System', 'SWBCS - Student Well-being & Behavioral Competency Support System'],
  ['AOEWS - Academic Overload Early Warning', 'SWBCS - Student Well-being & Behavioral'],
  ['AOEWS', 'SWBCS'],
];

let totalChanges = 0;
const changes = [];

for (const file of files) {
  if (!fs.existsSync(file)) continue;
  let content = fs.readFileSync(file, 'utf8');
  const original = content;
  let fileChanges = 0;

  for (const [from, to] of replacements) {
    const escaped = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'g');
    const matches = content.match(regex);
    if (matches) {
      fileChanges += matches.length;
      content = content.replace(regex, to);
    }
  }

  if (content !== original) {
    fs.writeFileSync(file, content, 'utf8');
    changes.push({file, count: fileChanges});
    totalChanges += fileChanges;
  }
}

// Fix specific malformed i18n entries
const i18nPath = 'js/i18n.js';
let i18n = fs.readFileSync(i18nPath, 'utf8');
const i18nFixes = [
  [/landingHeroEyebrow: 'Sistem Dukungan Kesejahteraan landingHeroEyebrow: 'Sistem Peringatan Dini Akademik' Kompetensi Perilaku',/, "landingHeroEyebrow: 'Sistem Dukungan Kesejahteraan & Kompetensi Perilaku',"],
  [/landingHeroTitle: 'Kelola <span class="hero-highlight">kesejahteraan landingHeroTitle: 'Kelola <span class="hero-highlight">beban akademik Anda<\/span> dengan percaya diri' kompetensi Anda<\/span> dengan percaya diri',/, "landingHeroTitle: 'Kelola <span class=\"hero-highlight\">kesejahteraan & kompetensi Anda<\/span> dengan percaya diri',"],
  [/landingMicroBadge1: 'Perencanaan Akademik landingMicroBadge1: 'Perencanaan Akademik' Kesejahteraan',/, "landingMicroBadge1: 'Perencanaan Akademik & Kesejahteraan',"],
  [/landingMicroBadge2: 'Data Tersimpan Lokal landingMicroBadge2: 'Data Tersimpan Lokal' Aman',/, "landingMicroBadge2: 'Data Tersimpan Lokal & Aman',"],
  [/footerBrand: 'SWBCS - Student Well-being footerBrand: 'SWBCS - Student Well-being footerBrand: 'AOEWS - Academic Overload Early Warning System' Behavioral Competency Support System' Behavioral Competency Support System',/, "footerBrand: 'SWBCS - Student Well-being & Behavioral Competency Support System',"],
  [/appFullName: 'SWBCS - Student Well-being appFullName: 'SWBCS - Student Well-being appFullName: 'AOEWS - Academic Overload Early Warning System' Behavioral Competency Support System' Behavioral Competency Support System',/, "appFullName: 'SWBCS - Student Well-being & Behavioral Competency Support System',"],
  [/aboutTagline: 'Sistem Dukungan Kesejahteraan aboutTagline: 'Sistem Peringatan Dini Beban Akademik' Kompetensi Perilaku Mahasiswa \(SWBCS\)',/, "aboutTagline: 'Sistem Dukungan Kesejahteraan & Kompetensi Perilaku Mahasiswa (SWBCS)',"],
  [/landingPillar1Title: 'Pantau Tugas landingPillar1Title: 'Pantau Tugas' Kesejahteraan',/, "landingPillar1Title: 'Pantau Kesejahteraan',"],
  [/landingPillar2Title: 'Waktu Belajar landingPillar2Title: 'Waktu Belajar' Kapasitas',/, "landingPillar2Title: 'Waktu Belajar & Kapasitas',"],
  // English fixes
  [/appTagline: 'Student Well-being appTagline: 'Stay Ahead of Your Academic Workload' Behavioral Competency Support System',/, "appTagline: 'Student Well-being & Behavioral Competency Support System (SWBCS)',"],
  [/appDescription: 'Student Well-being appDescription: 'Academic Overload Early Warning System for students' Behavioral Competency Support System \(SWBCS\) for students',/, "appDescription: 'Student Well-being & Behavioral Competency Support System (SWBCS) for students',"],
  [/aboutTagline: 'Student Well-being aboutTagline: 'Academic Overload Early Warning System' Behavioral Competency Support System \(SWBCS\)',/, "aboutTagline: 'Student Well-being & Behavioral Competency Support System (SWBCS)',"],
  [/appFullName: 'SWBCS - Student Well-being appFullName: 'SWBCS - Student Well-being appFullName: 'AOEWS - Academic Overload Early Warning System' Behavioral Competency Support System' Behavioral Competency Support System',/, "appFullName: 'SWBCS - Student Well-being & Behavioral Competency Support System',"],
  [/footerBrand: 'SWBCS - Student Well-being footerBrand: 'SWBCS - Student Well-being footerBrand: 'AOEWS - Academic Overload Early Warning System' Behavioral Competency Support System' Behavioral Competency Support System',/, "footerBrand: 'SWBCS - Student Well-being & Behavioral Competency Support System',"],
  [/landingHeroEyebrow: 'Academic Early Warning System',/, "landingHeroEyebrow: 'Student Well-being & Behavioral Competency Support System',"],
];

let i18nChanges = 0;
for (const [regex, replacement] of i18nFixes) {
  const matches = i18n.match(regex);
  if (matches) {
    i18nChanges += matches.length;
    i18n = i18n.replace(regex, replacement);
  }
}

if (i18nChanges > 0) {
  fs.writeFileSync(i18nPath, i18n, 'utf8');
  changes.push({file: i18nPath, count: i18nChanges});
  totalChanges += i18nChanges;
}

console.log('=== CHANGES MADE ===');
changes.forEach(c => console.log(c.file + ': ' + c.count + ' replacements'));
console.log('Total: ' + totalChanges + ' replacements');