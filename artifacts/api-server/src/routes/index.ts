import { Router, type IRouter } from "express";
import healthRouter from "./health";
import productsRouter from "./products";
import categoriesRouter from "./categories";
import suppliersRouter from "./suppliers";
import alertsRouter from "./alerts";
import tasksRouter from "./tasks";
import dashboardRouter from "./dashboard";
import notificationsRouter from "./notifications";
import campaignsRouter from "./campaigns";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(requireAuth);
router.use(dashboardRouter);
router.use(productsRouter);
router.use(categoriesRouter);
router.use(suppliersRouter);
router.use(alertsRouter);
router.use(tasksRouter);
router.use(notificationsRouter);
router.use(campaignsRouter);

export default router;
