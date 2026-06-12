export type DesignSlug = string & { readonly __brand: 'DesignSlug' };

export interface DesignMeta {
  slug: DesignSlug;
  name: string;
  description: string;
  category: string;
  tags: string[];
  sourcePath: string; // absolute path to DESIGN.md
  sha256: string; // sha256 of the raw DESIGN.md bytes
}

export interface ProjectState {
  schemaVersion: 1;
  installedDesigns: Array<{
    slug: DesignSlug;
    name: string;
    installedAt: string; // ISO-8601
    sourceSha256: string;
    path: string; // relative path inside the project (e.g. "design-md/")
  }>;
  preferences?: UserPreferences;
}

export interface UserPreferences {
  recentSlugs?: DesignSlug[]; // most-recent first, capped at 8
  defaultSlug?: DesignSlug;
}

export interface ProjectContext {
  framework?: string;
  category?: string;
  keywords?: string[];
}

export type ErrorCode =
  | 'DESIGN_NOT_FOUND'
  | 'INSTALL_CONFLICT'
  | 'OFFLINE_NO_CACHE'
  | 'UPSTREAM_FETCH_FAILED'
  | 'STATE_CORRUPT'
  | 'VALIDATION_FAILED'
  | 'LOCAL_EDITED';
