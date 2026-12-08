export type ApplicationCategory =
  | 'الكل'
  | 'المسؤوليات والأخطاء المهنية'
  | 'الممتلكات والمخاطر الخاصة'
  | 'الأفراد والأسرة'
  | 'الشركات والوسطاء';

export interface InsuranceApplicationForm {
  id: string;
  title: string;
  category: Exclude<ApplicationCategory, 'الكل'>;
  file: string;
  sizeBytes: number;
  desc: string;
}

export const APPLICATION_CATEGORIES: ApplicationCategory[] = [
  'الكل',
  'المسؤوليات والأخطاء المهنية',
  'الممتلكات والمخاطر الخاصة',
  'الأفراد والأسرة',
  'الشركات والوسطاء',
];

export const INSURANCE_APPLICATION_FORMS: InsuranceApplicationForm[] = [
  {
    id: 'individuals-brokers',
    title: 'طلب أفراد وسطاء',
    category: 'الشركات والوسطاء',
    file: './assets/aistudio/________________e0939457.pdf',
    sizeBytes: 302088,
    desc: 'نموذج طلب التأمين والتعاقد للأفراد عبر الوسطاء المعتمدين.',
  },
  {
    id: 'companies-request',
    title: 'طلب شركات',
    category: 'الشركات والوسطاء',
    file: './assets/aistudio/__________8c167e19.pdf',
    sizeBytes: 326520,
    desc: 'نموذج طلب التأمين العام والبيانات الأساسية للشركات والمنشآت.',
  },
  {
    id: 'personal-request',
    title: 'طلب تأمين شخصية',
    category: 'الأفراد والأسرة',
    file: './assets/aistudio/________________b81b193b.pdf',
    sizeBytes: 268187,
    desc: 'طلب التأمين الشخصي للحوادث والمخاطر الفردية.',
  },
  {
    id: 'family-protection',
    title: 'طلب تأمين حماية الأسرة',
    category: 'الأفراد والأسرة',
    file: './assets/aistudio/_______________________4d6cb2c7.pdf',
    sizeBytes: 296203,
    desc: 'نموذج طلب تغطية حماية الأسرة والمسكن ومشتملاته.',
  },
  {
    id: 'general-public-liability',
    title: 'طلب التأمين من المسئولية المدنية العامة بعد التعديل',
    category: 'المسؤوليات والأخطاء المهنية',
    file: './assets/aistudio/____________________________________________________4a5d9606.pdf',
    sizeBytes: 106943,
    desc: 'طلب تغطية المسئولية المدنية العامة تجاه الغير (النسخة المعدلة).',
  },
  {
    id: 'comprehensive-civil-liability',
    title: 'طلب تأمين من المسئولية المدنية الشاملة',
    category: 'المسؤوليات والأخطاء المهنية',
    file: './assets/aistudio/_______________________________________008af8ff.pdf',
    sizeBytes: 124267,
    desc: 'طلب تغطية المسئولية المدنية الشاملة للأنشطة التجارية والصناعية.',
  },
  {
    id: 'motor-liability',
    title: 'طلب تأمين المسئولية الناتجة عن المركبات',
    category: 'المسؤوليات والأخطاء المهنية',
    file: './assets/aistudio/_________________________________________8bf9140c.pdf',
    sizeBytes: 115738,
    desc: 'نموذج طلب تغطية المسئولية المدنية الناتجة عن تشغيل المركبات.',
  },
  {
    id: 'employers-liability',
    title: 'طلب تأمين أصحاب العمل',
    category: 'المسؤوليات والأخطاء المهنية',
    file: './assets/aistudio/______________________8345a6c0.pdf',
    sizeBytes: 160741,
    desc: 'طلب تأمين مسئولية أصحاب العمل تجاه العاملين والموظفين.',
  },
  {
    id: 'd-and-o',
    title: 'طلب تأمين كبار المديرين وأعضاء مجلس الإدارة',
    category: 'المسؤوليات والأخطاء المهنية',
    file: './assets/aistudio/____________________________________________b108d904.pdf',
    sizeBytes: 283191,
    desc: 'طلب تغطية مسئولية كبار المديرين وأعضاء مجالس الإدارات (D&O).',
  },
  {
    id: 'accountants-pi',
    title: 'طلب تأمين أخطاء المهنة للمحاسبين والمراجعين والاستشاريين',
    category: 'المسؤوليات والأخطاء المهنية',
    file: './assets/aistudio/____________________________________________________________af9d5d2b.pdf',
    sizeBytes: 134768,
    desc: 'طلب تأمين المسئولية المهنية للمحاسبين والمراجعين والمستشارين الماليين.',
  },
  {
    id: 'engineers-pi',
    title: 'طلب تأمين المسئولية المهنية للمهندسين والمعماريين',
    category: 'المسؤوليات والأخطاء المهنية',
    file: './assets/aistudio/__________________________________________________5a84ccbb.pdf',
    sizeBytes: 415306,
    desc: 'طلب تأمين المسئولية المهنية وأخطاء التصميم للمهندسين والمعماريين.',
  },
  {
    id: 'consultants-pi',
    title: 'طلب تأمين لخبراء الاستشاريين',
    category: 'المسؤوليات والأخطاء المهنية',
    file: './assets/aistudio/______________________________76832a27.pdf',
    sizeBytes: 187620,
    desc: 'نموذج طلب تغطية أخطاء المهنة للخبراء والاستشاريين.',
  },
  {
    id: 'misc-pi',
    title: 'طلب تأمين المسئولية المهنية المتنوعة',
    category: 'المسؤوليات والأخطاء المهنية',
    file: './assets/aistudio/___________________________________e2493127.pdf',
    sizeBytes: 283957,
    desc: 'طلب تغطية المسئولية المهنية للأنشطة والتخصصات المتنوعة.',
  },
  {
    id: 'robbery-duress',
    title: 'طلب السرقة من الشخص بالإكراه',
    category: 'الممتلكات والمخاطر الخاصة',
    file: './assets/aistudio/_____________________________80ca32ce.pdf',
    sizeBytes: 282688,
    desc: 'طلب تأمين مخاطر السرقة بالإكراه والسطو.',
  },
  {
    id: 'fidelity-guarantee',
    title: 'طلب خيانة أمانة',
    category: 'الممتلكات والمخاطر الخاصة',
    file: './assets/aistudio/________________f757210f.pdf',
    sizeBytes: 258195,
    desc: 'نموذج طلب تأمين خيانة الأمانة للعاملين وأمناء العهد والخزائن.',
  },
  {
    id: 'plate-glass',
    title: 'طلب تأمين كسر الزجاج',
    category: 'الممتلكات والمخاطر الخاصة',
    file: './assets/aistudio/_____________________00d68d14.pdf',
    sizeBytes: 181169,
    desc: 'طلب تأمين واجهات وألواح الزجاج ضد أخطار الكسر.',
  },
  {
    id: 'elevators',
    title: 'طلب تأمين مصاعد',
    category: 'الممتلكات والمخاطر الخاصة',
    file: './assets/aistudio/________________42d30fe5.pdf',
    sizeBytes: 136545,
    desc: 'نموذج طلب تأمين المصاعد والسلالم الكهربائية ومسئوليتها.',
  },
  {
    id: 'cyber-risk',
    title: 'طلب تأمين مخاطر الأمن السيبراني',
    category: 'الممتلكات والمخاطر الخاصة',
    file: './assets/aistudio/________________________________d0481449.pdf',
    sizeBytes: 327040,
    desc: 'طلب تأمين مخاطر الأمن السيبراني والهجمات الإلكترونية وحماية البيانات.',
  },
  {
    id: 'livestock-mortality',
    title: 'طلب للنفوق',
    category: 'الممتلكات والمخاطر الخاصة',
    file: './assets/aistudio/___________21e4d8d2.pdf',
    sizeBytes: 597635,
    desc: 'نموذج طلب تأمين نفوق الماشية والثروة الحيوانية.',
  },
];

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.round(bytes / 1024)} KB`;
}
