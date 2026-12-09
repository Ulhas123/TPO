import { Hono } from "hono";
import {
  MITS_ADDITIONAL_RECRUITERS,
  MITS_BRANCHES,
  MITS_INSTITUTE,
  MITS_INTERNSHIP_POLICY,
  MITS_LEADING_RECRUITERS,
  MITS_PLACEMENT_POLICY,
  MITS_PLACEMENT_STATISTICS,
} from "../data/mitsGwaliorData";
import type { HonoAppEnv } from "../types";

const collegeRoutes = new Hono<HonoAppEnv>();

collegeRoutes.get("/info", (c) => {
  return c.json({
    institute: MITS_INSTITUTE,
    branches: MITS_BRANCHES,
  });
});

collegeRoutes.get("/policy", (c) => {
  return c.json({
    placementPolicy: MITS_PLACEMENT_POLICY,
    internshipPolicy: MITS_INTERNSHIP_POLICY,
  });
});

collegeRoutes.get("/recruiters", (c) => {
  const category = (c.req.query("category") ?? "").trim().toUpperCase();
  const branch = (c.req.query("branch") ?? "").trim().toUpperCase();

  const featured = MITS_LEADING_RECRUITERS.filter((recruiter) => {
    if (category && recruiter.category !== category) {
      return false;
    }
    if (branch && !recruiter.branches.includes(branch)) {
      return false;
    }
    return true;
  });

  return c.json({
    featured,
    additionalRecruiters: MITS_ADDITIONAL_RECRUITERS,
  });
});

collegeRoutes.get("/stats", (c) => {
  return c.json(MITS_PLACEMENT_STATISTICS);
});

export default collegeRoutes;
