import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import cornRouter from "./corn";
import soybeanRouter from "./soybean";
import geoRouter from "./geo";
import cottonRouter from "./cotton";
import storageRouter from "./storage";
import normalizedDataRouter from "./normalizedData";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(cornRouter);
router.use(soybeanRouter);
router.use(geoRouter);
router.use(cottonRouter);
router.use(storageRouter);
router.use(normalizedDataRouter);

export default router;
