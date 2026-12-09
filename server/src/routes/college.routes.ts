import { Router } from "express";
import {
  MITS_ADDITIONAL_RECRUITERS,
  MITS_BRANCHES,
  MITS_INSTITUTE,
  MITS_INTERNSHIP_POLICY,
  MITS_LEADING_RECRUITERS,
  MITS_PLACEMENT_POLICY,
  MITS_PLACEMENT_STATISTICS,
} from "../data/mitsGwaliorData";

const router = Router();

router.get("/info", (_req, res) => {
  res.json({
    institute: MITS_INSTITUTE,
    branches: MITS_BRANCHES,
  });
});

router.get("/policy", (_req, res) => {
  res.json({
    placementPolicy: MITS_PLACEMENT_POLICY,
    internshipPolicy: MITS_INTERNSHIP_POLICY,
  });
});

router.get("/recruiters", (req, res) => {
  const category = typeof req.query.category === "string" ? req.query.category.trim().toUpperCase() : "";
  const branch = typeof req.query.branch === "string" ? req.query.branch.trim().toUpperCase() : "";

  const featured = MITS_LEADING_RECRUITERS.filter((recruiter) => {
    if (category && recruiter.category !== category) {
      return false;
    }
    if (branch && !recruiter.branches.includes(branch)) {
      return false;
    }
    return true;
  });

  res.json({
    featured,
    additionalRecruiters: MITS_ADDITIONAL_RECRUITERS,
  });
});

router.get("/stats", (_req, res) => {
  res.json(MITS_PLACEMENT_STATISTICS);
});

export default router;
