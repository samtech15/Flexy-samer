import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import walletRouter from "./wallet";
import flexyRouter from "./flexy";
import iptvRouter from "./iptv";
import gamesRouter from "./games";
import shopRouter from "./shop";
import commissionsRouter from "./commissions";
import notificationsRouter from "./notifications";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(walletRouter);
router.use(flexyRouter);
router.use(iptvRouter);
router.use(gamesRouter);
router.use(shopRouter);
router.use(commissionsRouter);
router.use(notificationsRouter);
router.use(adminRouter);

export default router;
