import { VoteValue } from "@prisma/client";
import { z } from "zod";

const castVoteSchema = z.object({
  value: z.nativeEnum(VoteValue, { errorMap: () => ({ message: "value must be UP or DOWN" }) }),
});

export const VoteValidation = { castVoteSchema };
