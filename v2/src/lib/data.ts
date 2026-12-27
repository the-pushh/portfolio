import snapshot from "../../data/snapshot.json";
import type { ProjectDTO, SiteConfigDTO, SocialDTO, ThoughtDTO, ToolboxCategoryDTO } from "@/types";

// v2 is archived: content is frozen in data/snapshot.json instead of read from the database.
export const getSiteConfig = async (): Promise<SiteConfigDTO> => snapshot.config;
export const getPublicProjects = async (): Promise<ProjectDTO[]> => snapshot.entries;
export const getSocials = async (): Promise<SocialDTO[]> => snapshot.socials;
export const getToolbox = async (): Promise<ToolboxCategoryDTO[]> => snapshot.toolbox;
// Nothing was published when v2 was archived.
export const getThoughts = async (): Promise<ThoughtDTO[]> => [];
