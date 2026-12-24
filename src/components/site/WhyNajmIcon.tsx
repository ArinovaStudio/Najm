"use client";

import { DynamicIcon, type IconName } from "lucide-react/dynamic";
import { BadgeCheck } from "lucide-react";
import type { LucideProps } from "lucide-react";
import { WHY_NAJM_ICON_NAMES } from "@/lib/why-najm";
import { WHY_NAJM_ICONS } from "@/lib/why-najm-icons";

export function WhyNajmIcon({ name, ...props }: LucideProps & { name: string }) {
  const StaticIcon = WHY_NAJM_ICONS[name];
  if (StaticIcon) return <StaticIcon {...props} />;
  const dynamicName = WHY_NAJM_ICON_NAMES[name];
  return dynamicName ? <DynamicIcon name={dynamicName as IconName} {...props} /> : <BadgeCheck {...props} />;
}
