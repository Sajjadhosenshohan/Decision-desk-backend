import express from "express";
import { idParams } from "../../../shared/commonValidation";
import { FEATURE } from "../../constants/features";
import { tenantGuard } from "../../middlewares/guards";
import requireFeature from "../../middlewares/requireFeature";
import validateRequest from "../../middlewares/validateRequest";
import { voteControllers } from "./vote.controller";
import { VoteValidation } from "./vote.validation";

const router = express.Router();

// Mounted on /decisions next to the decision routes, so the guard is added per route, not with router.use().
const votingGuard = [...tenantGuard, requireFeature(FEATURE.VOTING)];

router.get("/:id/votes", ...votingGuard, validateRequest({ params: idParams }), voteControllers.getSummary);
router.put(
  "/:id/vote",
  ...votingGuard,
  validateRequest({ params: idParams, body: VoteValidation.castVoteSchema }),
  voteControllers.castVote
);
router.delete("/:id/vote", ...votingGuard, validateRequest({ params: idParams }), voteControllers.removeVote);

export const voteRoutes = router;
