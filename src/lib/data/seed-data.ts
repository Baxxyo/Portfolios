import type { ExperienceTypeInput, SkillInput } from "@/lib/validation/entities";

/**
 * Seed configuration shared by the demo store. Mirrors supabase/seed.sql.
 * Only generic configuration and clearly marked unpublished sample drafts — never real claims.
 */
const L = (en: string, ar: string) => ({ en, ar });
const opt = (value: string, en: string, ar: string) => ({ value, label: L(en, ar) });
const field = (
  key: string,
  label: { en: string; ar: string },
  kind: ExperienceTypeInput["fields"][number]["kind"],
  sortOrder: number,
  options: ReturnType<typeof opt>[] = [],
): ExperienceTypeInput["fields"][number] => ({
  key,
  label,
  help: L("", ""),
  kind,
  required: false,
  localized: false,
  options,
  validation: { min: null, max: null, pattern: null },
  sortOrder,
  showPublicly: true,
});

export const SEED_TYPES: ExperienceTypeInput[] = [
  {
    slug: "project", name: L("Project", "مشروع"), description: L("Software, data or research projects", "مشاريع برمجية أو بيانات أو بحثية"),
    icon: "code-2", color: "#7657E8", visualStyle: "project", isActive: true, sortOrder: 10,
    fields: [
      field("repository_url", L("Repository URL", "رابط المستودع"), "url", 10),
      field("demo_url", L("Live demo URL", "رابط العرض المباشر"), "url", 20),
      field("project_stage", L("Project stage", "مرحلة المشروع"), "select", 30, [
        opt("idea", "Idea", "فكرة"), opt("prototype", "Prototype", "نموذج أولي"), opt("mvp", "MVP", "منتج أولي"), opt("launched", "Launched", "مُطلق"),
      ]),
      field("team_size", L("Team size", "حجم الفريق"), "number", 40),
    ],
  },
  {
    slug: "hackathon", name: L("Hackathon", "هاكاثون"), description: L("", ""), icon: "zap", color: "#29D9E8", visualStyle: "event", isActive: true, sortOrder: 20,
    fields: [field("organizer", L("Organizer", "الجهة المنظمة"), "text", 10), field("track", L("Track", "المسار"), "text", 20), field("outcome", L("Outcome", "النتيجة"), "text", 30)],
  },
  {
    slug: "training", name: L("Training", "تدريب"), description: L("", ""), icon: "graduation-cap", color: "#D9E0F1", visualStyle: "learning", isActive: true, sortOrder: 30,
    fields: [field("provider", L("Provider", "الجهة المقدمة"), "text", 10), field("hours", L("Hours", "عدد الساعات"), "number", 20), field("certificate", L("Certificate file", "ملف الشهادة"), "file", 30)],
  },
  { slug: "leadership", name: L("Leadership", "قيادة"), description: L("", ""), icon: "flag", color: "#7657E8", visualStyle: "leadership", isActive: true, sortOrder: 40, fields: [] },
  { slug: "volunteering", name: L("Volunteering", "تطوع"), description: L("", ""), icon: "heart-handshake", color: "#29D9E8", visualStyle: "volunteering", isActive: true, sortOrder: 50, fields: [] },
  { slug: "research", name: L("Research", "بحث"), description: L("", ""), icon: "flask-conical", color: "#D9E0F1", visualStyle: "research", isActive: true, sortOrder: 60, fields: [] },
  { slug: "competition", name: L("Competition", "مسابقة"), description: L("", ""), icon: "trophy", color: "#7657E8", visualStyle: "event", isActive: true, sortOrder: 70, fields: [] },
  { slug: "event", name: L("Event", "فعالية"), description: L("", ""), icon: "calendar", color: "#29D9E8", visualStyle: "event", isActive: true, sortOrder: 80, fields: [] },
  {
    slug: "conference", name: L("Conference", "مؤتمر"), description: L("", ""), icon: "mic", color: "#D9E0F1", visualStyle: "event", isActive: true, sortOrder: 90,
    fields: [field("participation", L("Participation", "نوع المشاركة"), "select", 10, [opt("attendee", "Attendee", "حضور"), opt("speaker", "Speaker", "متحدث"), opt("organizer", "Organizer", "منظم")])],
  },
];

export const SEED_SKILLS: SkillInput[] = [
  { slug: "python", name: L("Python", "بايثون"), category: "Programming", icon: "code", isActive: false },
  { slug: "machine-learning", name: L("Machine Learning", "تعلم الآلة"), category: "AI & Data", icon: "brain", isActive: false },
  { slug: "data-analysis", name: L("Data Analysis", "تحليل البيانات"), category: "AI & Data", icon: "bar-chart-3", isActive: false },
  { slug: "cybersecurity", name: L("Cybersecurity", "الأمن السيبراني"), category: "Security", icon: "shield", isActive: false },
  { slug: "web-development", name: L("Web Development", "تطوير الويب"), category: "Software", icon: "globe", isActive: false },
  { slug: "leadership", name: L("Leadership", "القيادة"), category: "Leadership", icon: "users", isActive: false },
  { slug: "entrepreneurship", name: L("Entrepreneurship", "ريادة الأعمال"), category: "Innovation", icon: "rocket", isActive: false },
];

export const SEED_SAMPLE_EXPERIENCES = [
  {
    slug: "sample-mawqfiplus",
    title: L("MawqfiPlus (sample — edit me)", "موقفي بلس (نموذج — عدّلني)"),
    summary: L("Placeholder summary for a smart parking project. Replace with your own words before publishing.", ""),
    description: L("Placeholder. Describe the problem, your role and what you built.", ""),
  },
  {
    slug: "sample-himayatik",
    title: L("Himayatik (sample — edit me)", "حمايتك (نموذج — عدّلني)"),
    summary: L("Placeholder summary for an AI child-safety project. Replace with your own words before publishing.", ""),
    description: L("Placeholder. Describe the problem, your role and what you built.", ""),
  },
];

export const SEED_SETTINGS = {
  ownerName: L("BADRYAH", "BADRYAH"),
  tagline: L("Every Journey Leaves a Mark", "لكل رحلة أثر"),
};

/**
 * Optional fictional showcase for local demos only (DEMO_SHOWCASE=true). Every entry is titled "Demo" and flagged
 * as sample content. Coordinates are public city-centre coordinates used purely to exercise the map; they do not
 * describe any real experience.
 */
export const SHOWCASE_LOCATIONS = [
  { slug: "demo-riyadh", name: L("Riyadh (demo)", "الرياض (تجريبي)"), city: L("Riyadh", "الرياض"), country: L("Saudi Arabia", "السعودية"), latitude: 24.7136, longitude: 46.6753 },
  { slug: "demo-jeddah", name: L("Jeddah (demo)", "جدة (تجريبي)"), city: L("Jeddah", "جدة"), country: L("Saudi Arabia", "السعودية"), latitude: 21.4858, longitude: 39.1925 },
  { slug: "demo-dammam", name: L("Dammam (demo)", "الدمام (تجريبي)"), city: L("Dammam", "الدمام"), country: L("Saudi Arabia", "السعودية"), latitude: 26.4207, longitude: 50.0888 },
  { slug: "demo-alula", name: L("AlUla (demo)", "العلا (تجريبي)"), city: L("AlUla", "العلا"), country: L("Saudi Arabia", "السعودية"), latitude: 26.6085, longitude: 37.9232 },
];

export const SHOWCASE_EXPERIENCES = [
  { slug: "demo-project-one", type: "project", location: "demo-riyadh", title: L("Demo project one", "مشروع تجريبي ١"), summary: L("Fictional demo entry used to preview the map and cards.", "مدخل تجريبي وهمي لمعاينة الخريطة والبطاقات."), description: L("This is demo content generated for local previews. It is not a real experience.", "هذا محتوى تجريبي للمعاينة المحلية وليس تجربة حقيقية.") },
  { slug: "demo-project-two", type: "project", location: "demo-riyadh", title: L("Demo project two", "مشروع تجريبي ٢"), summary: L("A second fictional entry at the same place, to show clustering.", "مدخل وهمي ثانٍ في المكان نفسه لإظهار التجميع."), description: L("Demo content only.", "محتوى تجريبي فقط.") },
  { slug: "demo-hackathon", type: "hackathon", location: "demo-jeddah", title: L("Demo hackathon", "هاكاثون تجريبي"), summary: L("Fictional event entry.", "مدخل فعالية وهمي."), description: L("Demo content only.", "محتوى تجريبي فقط.") },
  { slug: "demo-training", type: "training", location: "demo-dammam", title: L("Demo training", "تدريب تجريبي"), summary: L("Fictional training entry.", "مدخل تدريب وهمي."), description: L("Demo content only.", "محتوى تجريبي فقط.") },
  { slug: "demo-leadership", type: "leadership", location: "demo-alula", title: L("Demo leadership role", "دور قيادي تجريبي"), summary: L("Fictional leadership entry.", "مدخل قيادي وهمي."), description: L("Demo content only.", "محتوى تجريبي فقط.") },
];
