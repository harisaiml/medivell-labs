import { z } from "zod";

export const websitePageTypes = ["website", "landing_page"] as const;
export const websitePageStatuses = ["draft", "published", "archived"] as const;
export type WebsitePageType = (typeof websitePageTypes)[number];
export type WebsitePageStatus = (typeof websitePageStatuses)[number];

export function isSafeWebsiteUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || null);
const pageFields = {
  name: z.string().trim().min(2).max(120),
  url: z.string().trim().max(2048).refine(isSafeWebsiteUrl, "Enter a valid HTTP or HTTPS URL."),
  pageType: z.enum(websitePageTypes),
  status: z.enum(websitePageStatuses),
  campaign: optionalText(100),
  notes: optionalText(2000),
  lastReviewedOn: z.union([z.literal(""), z.iso.date()]).transform((value) => value || null),
};

export const createWebsitePageSchema = z.object(pageFields);
export const updateWebsitePageSchema = z.object({ id: z.uuid(), ...pageFields });
export const archiveWebsitePageSchema = z.object({ id: z.uuid() });

export const websitePageTypeLabels: Record<WebsitePageType, string> = {
  website: "Website page",
  landing_page: "Landing page",
};
export const websitePageStatusLabels: Record<WebsitePageStatus, string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};
