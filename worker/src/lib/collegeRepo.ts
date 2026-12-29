import { mapCollege, parseBranchesJson } from "../db/mappers";
import type { CollegeBranch, CollegeRow, CollegeSummary } from "../types";

export async function findCollegeByIdOrSlug(db: D1Database, idOrSlug: string): Promise<CollegeRow | null> {
  const normalized = idOrSlug.trim();
  if (!normalized) return null;
  return db
    .prepare("SELECT * FROM colleges WHERE id = ? OR slug = ? LIMIT 1")
    .bind(normalized, normalized.toLowerCase())
    .first<CollegeRow>();
}

export async function getCollegeSummaryById(db: D1Database, collegeId: string): Promise<CollegeSummary | null> {
  const row = await db.prepare("SELECT * FROM colleges WHERE id = ?").bind(collegeId).first<CollegeRow>();
  return row ? mapCollege(row) : null;
}

export async function getCollegeBranches(db: D1Database, collegeId: string): Promise<CollegeBranch[]> {
  const row = await db
    .prepare("SELECT branches_json FROM colleges WHERE id = ?")
    .bind(collegeId)
    .first<{ branches_json: string }>();
  if (!row) return [];
  return parseBranchesJson(row.branches_json);
}
