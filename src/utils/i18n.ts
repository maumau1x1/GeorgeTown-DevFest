import type { HazardCategory, HazardSeverity, Language } from '../types';

export interface CopySet {
  brand: string;
  tagline: string;
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  largeTextLabel: string;
  languageGroupLabel: string;
  uploadPhoto: string;
  takePhoto: string;
  dropHint: string;
  sampleHeading: string;
  sampleLivingRoom: string;
  sampleLivingSub: string;
  sampleBathroom: string;
  sampleBathroomSub: string;
  step1Num: string;
  step1Title: string;
  step1Body: string;
  step2Num: string;
  step2Title: string;
  step2Body: string;
  step3Num: string;
  step3Title: string;
  step3Body: string;
  scanningLabel: string;
  scanningSub: string;
  scanningEta: string;
  scanAnother: string;
  retry: string;
  errorTitle: string;
  notARoomTitle: string;
  notARoomBody: string;
  zeroHazardsTitle: string;
  zeroHazardsBody: string;
  currentRisk: string;
  projectedRisk: string;
  outOf100: string;
  pointsReduced: (pts: number) => string;
  riskBandLow: string;
  riskBandModerate: string;
  riskBandHigh: string;
  fixPlanHeading: string;
  fixPlanSub: string;
  selectedCostLabel: string;
  totalPlanCostLabel: string;
  diyLabel: string;
  helperLabel: string;
  freeLabel: string;
  fixedLabel: string;
  shareFamily: string;
  sharedSuccess: string;
  copiedSuccess: string;
  readAloud: string;
  stopReading: string;
  speechUnsupported: string;
  photoAltPrefix: string;
  twinLabel: string;
  twinHint: string;
  footerDisclaimer: string;
  severityLabel: Record<HazardSeverity, string>;
  categoryLabel: Record<HazardCategory, string>;
  announcementResults: (room: string, count: number, score: number) => string;
  announcementTicked: (label: string, fixed: boolean, projected: number) => string;
}

export const COPY: Record<Language, CopySet> = {
  en: {
    brand: 'Langkah',
    tagline: 'Home Fall-Risk Scanner',
    heroKicker: 'Home safety assessment',
    heroTitle: 'Spot hidden fall risks in ten seconds.',
    heroSubtitle:
      'Most serious falls at home happen over hazards costing under RM 50 to fix. Snap any room in a parent’s home to mark trip and slip risks and build a practical fix plan.',
    largeTextLabel: 'Large text',
    languageGroupLabel: 'Language',
    uploadPhoto: 'Upload photo',
    takePhoto: 'Take photo',
    dropHint: 'or drag and drop a room photo here',
    sampleHeading: 'Try an instant sample room',
    sampleLivingRoom: 'Living room',
    sampleLivingSub: 'Loose area rug, coffee table & walkway',
    sampleBathroom: 'Bathroom',
    sampleBathroomSub: 'Tiled floor, vanity zone & wall support',
    step1Num: '01.',
    step1Title: 'Snap or upload a room',
    step1Body: 'Any living space, hallway, bedroom, or bathroom photo works.',
    step2Num: '02.',
    step2Title: 'See marked hazards',
    step2Body: 'Boxes highlight each visible risk and score overall room safety.',
    step3Num: '03.',
    step3Title: 'Simulate RM fixes',
    step3Body: 'Tick off fixes to watch risk drop live on the photo and 3D room.',
    scanningLabel: 'Scanning for hazards…',
    scanningSub: 'Checking floors, lighting, pathways, and support points',
    scanningEta: 'Usually finishes in 3–6 seconds',
    scanAnother: 'Scan another room',
    retry: 'Try again',
    errorTitle: 'Could not complete the room scan',
    notARoomTitle: 'This does not look like an indoor room',
    notARoomBody:
      'Please snap or upload a clear photo of an indoor living space, hallway, bedroom, kitchen, or bathroom so we can check for fall hazards.',
    zeroHazardsTitle: 'No obvious hazards found — nice!',
    zeroHazardsBody:
      'The visible floor, lighting, and walkway look clear. Keep walkways dry and well-lit at night.',
    currentRisk: 'Current risk',
    projectedRisk: 'Projected risk',
    outOf100: '/ 100',
    pointsReduced: (pts) => `-${pts} risk pts`,
    riskBandLow: 'Low risk',
    riskBandModerate: 'Moderate risk',
    riskBandHigh: 'High risk',
    fixPlanHeading: 'Prioritized fix plan',
    fixPlanSub: 'Sorted highest risk first, then lowest RM cost.',
    selectedCostLabel: 'Ticked fixes budget',
    totalPlanCostLabel: 'Full plan estimate',
    diyLabel: 'DIY',
    helperLabel: 'Needs helper',
    freeLabel: 'Free',
    fixedLabel: 'Fixed',
    shareFamily: 'Share with family',
    sharedSuccess: 'Summary shared',
    copiedSuccess: 'Copied summary to clipboard',
    readAloud: 'Read aloud',
    stopReading: 'Stop reading',
    speechUnsupported: 'Read aloud is not supported in this browser.',
    photoAltPrefix: 'Analyzed photo of',
    twinLabel: 'Interactive 3D room twin',
    twinHint: 'Syncs with detected hazard categories and turns green as fixes are ticked.',
    footerDisclaimer:
      'Guidance only — not a substitute for a professional home safety assessment.',
    severityLabel: {
      high: 'High risk',
      medium: 'Medium risk',
      low: 'Low risk',
    },
    categoryLabel: {
      floor: 'Rug / floor',
      lighting: 'Lighting',
      support: 'Grab bar',
      clutter: 'Clutter / cords',
      wet: 'Wet surface',
      furniture: 'Furniture',
      other: 'Other',
    },
    announcementResults: (room, count, score) =>
      `Scan complete for ${room}. Found ${count} hazards. Current risk score is ${score} out of 100.`,
    announcementTicked: (label, fixed, projected) =>
      `${label} marked as ${fixed ? 'fixed' : 'needs fixing'}. Projected risk score is now ${projected} out of 100.`,
  },
  ms: {
    brand: 'Langkah',
    tagline: 'Pengimbas Risiko Jatuh di Rumah',
    heroKicker: 'Penilaian keselamatan rumah',
    heroTitle: 'Kesan risiko jatuh tersembunyi dalam sepuluh saat.',
    heroSubtitle:
      'Kebanyakan kes jatuh di rumah berpunca daripada bahaya yang boleh dibaiki bawah RM 50. Ambil gambar mana-mana bilik untuk mengesan risiko dan menyusun pelan tindakan.',
    largeTextLabel: 'Teks besar',
    languageGroupLabel: 'Bahasa',
    uploadPhoto: 'Muat naik foto',
    takePhoto: 'Ambil foto',
    dropHint: 'atau seret dan lepaskan foto bilik di sini',
    sampleHeading: 'Cuba bilik contoh serta-merta',
    sampleLivingRoom: 'Ruang tamu',
    sampleLivingSub: 'Permaidani longgar, meja rendah & laluan',
    sampleBathroom: 'Bilik air',
    sampleBathroomSub: 'Lantai jubin, zon mandi & sokongan dinding',
    step1Num: '01.',
    step1Title: 'Ambil atau muat naik foto',
    step1Body: 'Sesuai untuk ruang tamu, koridor, bilik tidur, atau bilik air.',
    step2Num: '02.',
    step2Title: 'Lihat tanda bahaya',
    step2Body: 'Kotak menanda setiap risiko yang kelihatan beserta skor keselamatan.',
    step3Num: '03.',
    step3Title: 'Simulasi pembaikan RM',
    step3Body: 'Tandakan pembaikan untuk lihat penurunan risiko secara langsung.',
    scanningLabel: 'Mengimbas bahaya…',
    scanningSub: 'Memeriksa lantai, cahaya, laluan, dan sokongan tangan',
    scanningEta: 'Biasanya mengambil masa 3–6 saat',
    scanAnother: 'Imbas bilik lain',
    retry: 'Cuba lagi',
    errorTitle: 'Imbasan bilik tidak dapat diselesaikan',
    notARoomTitle: 'Ini tidak kelihatan seperti ruang dalam rumah',
    notARoomBody:
      'Sila ambil atau muat naik gambar ruang tamu, koridor, bilik tidur, dapur, atau bilik air yang jelas untuk semakan risiko jatuh.',
    zeroHazardsTitle: 'Tiada bahaya ketara ditemui — bagus!',
    zeroHazardsBody:
      'Laluan lantai dan pencahayaan kelihatan teratur. Pastikan laluan sentiasa kering dan terang pada waktu malam.',
    currentRisk: 'Risiko semasa',
    projectedRisk: 'Risiko unjuran',
    outOf100: '/ 100',
    pointsReduced: (pts) => `-${pts} mata risiko`,
    riskBandLow: 'Risiko rendah',
    riskBandModerate: 'Risiko sederhana',
    riskBandHigh: 'Risiko tinggi',
    fixPlanHeading: 'Pelan pembaikan berkeutamaan',
    fixPlanSub: 'Disusun mengikut risiko tertinggi dahulu, kemudian kos RM terendah.',
    selectedCostLabel: 'Kos tindakan dipilih',
    totalPlanCostLabel: 'Anggaran keseluruhan',
    diyLabel: 'Buat sendiri',
    helperLabel: 'Perlukan pembantu',
    freeLabel: 'Percuma',
    fixedLabel: 'Selesai',
    shareFamily: 'Kongsi dengan keluarga',
    sharedSuccess: 'Ringkasan dikongsi',
    copiedSuccess: 'Ringkasan disalin ke papan klip',
    readAloud: 'Baca kuat',
    stopReading: 'Henti bacaan',
    speechUnsupported: 'Bacaan suara tidak disokong pada pelayar ini.',
    photoAltPrefix: 'Foto yang dianalisis bagi',
    twinLabel: 'Model bilik 3D interaktif',
    twinHint: 'Dipadankan dengan kategori bahaya dan bertukar hijau apabila ditanda selesai.',
    footerDisclaimer:
      'Panduan sahaja — bukan pengganti penilaian keselamatan rumah profesional.',
    severityLabel: {
      high: 'Risiko tinggi',
      medium: 'Risiko sederhana',
      low: 'Risiko rendah',
    },
    categoryLabel: {
      floor: 'Permaidani / lantai',
      lighting: 'Pencahayaan',
      support: 'Palang pemegang',
      clutter: 'Barang / wayar',
      wet: 'Permukaan basah',
      furniture: 'Perabot',
      other: 'Lain-lain',
    },
    announcementResults: (room, count, score) =>
      `Imbasan selesai untuk ${room}. ${count} bahaya ditemui. Skor risiko semasa ialah ${score} daripada 100.`,
    announcementTicked: (label, fixed, projected) =>
      `${label} ditanda ${fixed ? 'selesai' : 'belum selesai'}. Skor risiko unjuran kini ${projected} daripada 100.`,
  },
  zh: {
    brand: 'Langkah',
    tagline: '居家防跌安全扫描',
    heroKicker: '居家安全评估',
    heroTitle: '十秒识别家中隐藏的跌倒风险。',
    heroSubtitle:
      '大多数居家跌倒隐患只需不到 RM 50 即可改善。拍下长辈房间的照片，Langkah 会在照片上标出绊倒与湿滑风险并生成整改计划。',
    largeTextLabel: '大号字体',
    languageGroupLabel: '语言',
    uploadPhoto: '上传照片',
    takePhoto: '拍照检查',
    dropHint: '或将房间照片拖放到此处',
    sampleHeading: '立即试用示例房间',
    sampleLivingRoom: '客厅示例',
    sampleLivingSub: '松动地毯、矮茶几与通道',
    sampleBathroom: '浴室示例',
    sampleBathroomSub: '瓷砖地面、洗漱区与墙面扶手',
    step1Num: '01.',
    step1Title: '拍摄或上传房间',
    step1Body: '客厅、走廊、卧室或浴室照片均可分析。',
    step2Num: '02.',
    step2Title: '查看隐患标注',
    step2Body: '直接在照片框出风险位置并计算综合风险分。',
    step3Num: '03.',
    step3Title: '模拟整改效果',
    step3Body: '勾选整改项，在照片和 3D 房间中实时预览风险降低。',
    scanningLabel: '正在扫描隐患…',
    scanningSub: '正在检查地面、照明、通道与扶手支撑',
    scanningEta: '通常在 3–6 秒内完成',
    scanAnother: '扫描其他房间',
    retry: '重试',
    errorTitle: '未能完成房间扫描',
    notARoomTitle: '这看起来不是室内房间照片',
    notARoomBody:
      '请拍摄或上传清晰的客厅、走廊、卧室、厨房或浴室照片，以便检查防跌隐患。',
    zeroHazardsTitle: '未发现明显隐患 — 很棒！',
    zeroHazardsBody:
      '可见地面、照明和通道整体较安全，夜间请继续保持地面干燥与照明充足。',
    currentRisk: '当前风险',
    projectedRisk: '整改后预计',
    outOf100: '/ 100',
    pointsReduced: (pts) => `降低 ${pts} 分`,
    riskBandLow: '低风险',
    riskBandModerate: '中等风险',
    riskBandHigh: '高风险',
    fixPlanHeading: '优先整改清单',
    fixPlanSub: '按高风险优先、预计花费从低到高排序。',
    selectedCostLabel: '已选整改预算',
    totalPlanCostLabel: '全部预计费用',
    diyLabel: '可自行处理',
    helperLabel: '需家人协助',
    freeLabel: '免费',
    fixedLabel: '已整改',
    shareFamily: '分享给家人',
    sharedSuccess: '已分享摘要',
    copiedSuccess: '已复制摘要到剪贴板',
    readAloud: '语音朗读',
    stopReading: '停止朗读',
    speechUnsupported: '当前浏览器不支持语音朗读功能。',
    photoAltPrefix: '已分析的房间照片：',
    twinLabel: '交互式 3D 房间孪生模型',
    twinHint: '与识别到的隐患类别联动，勾选整改后对应区域将变为绿色。',
    footerDisclaimer: '仅供参考 — 不能替代专业居家安全评估。',
    severityLabel: {
      high: '高风险',
      medium: '中风险',
      low: '低风险',
    },
    categoryLabel: {
      floor: '地毯 / 地面',
      lighting: '照明',
      support: '扶手支撑',
      clutter: '杂物 / 电线',
      wet: '湿滑积水',
      furniture: '家具',
      other: '其他',
    },
    announcementResults: (room, count, score) =>
      `${room}扫描完成，发现 ${count} 项隐患，当前风险分为 ${score} 分（满分100）。`,
    announcementTicked: (label, fixed, projected) =>
      `${label} 已标记为${fixed ? '已整改' : '待处理'}，预计风险分更新为 ${projected} 分。`,
  },
};

export const SPEECH_LANG_CODE: Record<Language, string> = {
  en: 'en-MY',
  ms: 'ms-MY',
  zh: 'zh-CN',
};

export const GEMINI_LANGUAGE_NAME: Record<Language, string> = {
  en: 'English',
  ms: 'Bahasa Melayu',
  zh: 'Simplified Chinese (中文)',
};
