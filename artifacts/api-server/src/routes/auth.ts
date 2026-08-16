import { Router, type IRouter } from "express";
import { VerifyPinBody } from "@workspace/api-zod";

const ADMIN_PIN = "1432";

const router: IRouter = Router();

router.post("/auth/verify-pin", async (req, res): Promise<void> => {
  const parsed = VerifyPinBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  if (parsed.data.pin === ADMIN_PIN) {
    res.json({ success: true });
  } else {
    res.status(401).json({ success: false, error: "Invalid PIN" });
  }
});

export default router;
