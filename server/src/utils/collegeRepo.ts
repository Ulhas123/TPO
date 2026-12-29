import { prisma } from "../db";
import { parseBranchesJson, type CollegeBranch } from "../data/collegesData";

export async function findCollegeByIdOrSlug(idOrSlug: string) {
  const normalized = idOrSlug.trim();
  if (!normalized) return null;
  return prisma.college.findFirst({
    where: {
      OR: [{ id: normalized }, { slug: normalized.toLowerCase() }],
    },
  });
}

export async function getCollegeBranches(collegeId: string): Promise<CollegeBranch[]> {
  const college = await prisma.college.findUnique({
    where: { id: collegeId },
    select: { branchesJson: true },
  });
  if (!college) return [];
  return parseBranchesJson(college.branchesJson);
}
