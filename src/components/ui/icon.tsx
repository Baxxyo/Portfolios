import {
  Award, BarChart3, Brain, Briefcase, Building2, Calendar, Cloud, Code, Code2, Compass, Cpu, Database, Flag, FlaskConical,
  Globe, GraduationCap, HeartHandshake, Layers, Lightbulb, MapPin, Mic, Rocket, Shield, Sparkles, Star, Terminal, Trophy, Users, Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * Curated icon set the admin can pick from by name (stored in the database).
 * A fixed map keeps the bundle small; unknown names fall back to a neutral icon.
 */
export const ICONS: Record<string, LucideIcon> = {
  award: Award, "bar-chart-3": BarChart3, brain: Brain, briefcase: Briefcase, building: Building2, calendar: Calendar, cloud: Cloud,
  code: Code, "code-2": Code2, compass: Compass, cpu: Cpu, database: Database, flag: Flag, "flask-conical": FlaskConical, globe: Globe,
  "graduation-cap": GraduationCap, "heart-handshake": HeartHandshake, layers: Layers, lightbulb: Lightbulb, "map-pin": MapPin, mic: Mic,
  rocket: Rocket, shield: Shield, sparkles: Sparkles, star: Star, terminal: Terminal, trophy: Trophy, users: Users, zap: Zap,
};
export const ICON_NAMES = Object.keys(ICONS).sort();

export function DynamicIcon({ name, className, ...rest }: { name?: string | null; className?: string; "aria-hidden"?: boolean }) {
  const Icon = (name && ICONS[name]) || Sparkles;
  return <Icon className={className} aria-hidden={rest["aria-hidden"] ?? true} />;
}
