import data from "@/data/library.json";
import type { LibraryItem } from "./types";

// MVP: curated JSON validated by the backend (services/api/app/models/library.py) and CI.
export const LIBRARY = data as LibraryItem[];

export const getItem = (slug: string) => LIBRARY.find((i) => i.slug === slug);
