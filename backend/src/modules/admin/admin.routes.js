import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import { requireAdmin } from "../../middleware/admin.middleware.js";
import { validateBody } from "../../middleware/validate.middleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as controller from "./admin.controller.js";
import {
  accountCreateSchema,
  accountUpdateSchema,
  customerCreateSchema,
  customerUpdateSchema,
  roleCreateSchema,
  roleUpdateSchema,
  regionCreateSchema,
  regionUpdateSchema,
  eventCreateSchema,
  eventUpdateSchema,
  ticketTypeCreateSchema,
  ticketTypeUpdateSchema,
} from "./admin.validation.js";

const router = Router();

// Mọi API quản trị đều yêu cầu đăng nhập và vai trò ADMIN.
router.use(authenticate, requireAdmin);

router.get("/accounts", asyncHandler(controller.listAccounts));
router.post("/accounts", validateBody(accountCreateSchema), asyncHandler(controller.createAccount));
router.put("/accounts/:id", validateBody(accountUpdateSchema), asyncHandler(controller.updateAccount));
router.delete("/accounts/:id", asyncHandler(controller.deleteAccount));

router.get("/customers", asyncHandler(controller.listCustomers));
router.post("/customers", validateBody(customerCreateSchema), asyncHandler(controller.createCustomer));
router.put("/customers/:id", validateBody(customerUpdateSchema), asyncHandler(controller.updateCustomer));
router.delete("/customers/:id", asyncHandler(controller.deleteCustomer));

router.get("/roles", asyncHandler(controller.listRoles));
router.post("/roles", validateBody(roleCreateSchema), asyncHandler(controller.createRole));
router.put("/roles/:key", validateBody(roleUpdateSchema), asyncHandler(controller.updateRole));
router.delete("/roles/:key", asyncHandler(controller.deleteRole));

router.get("/orders", asyncHandler(controller.listOrders));


router.get("/regions", asyncHandler(controller.listRegions));
router.post("/regions", validateBody(regionCreateSchema), asyncHandler(controller.createRegion));
router.put("/regions/:id", validateBody(regionUpdateSchema), asyncHandler(controller.updateRegion));
router.delete("/regions/:id", asyncHandler(controller.deleteRegion));

router.get("/categories", asyncHandler(controller.listCategories));

router.get("/events", asyncHandler(controller.listEvents));
router.post("/events", validateBody(eventCreateSchema), asyncHandler(controller.createEvent));
router.put("/events/:id", validateBody(eventUpdateSchema), asyncHandler(controller.updateEvent));
router.delete("/events/:id", asyncHandler(controller.deleteEvent));

router.get("/ticket-types", asyncHandler(controller.listTicketTypes));
router.post("/ticket-types", validateBody(ticketTypeCreateSchema), asyncHandler(controller.createTicketType));
router.put("/ticket-types/:id", validateBody(ticketTypeUpdateSchema), asyncHandler(controller.updateTicketType));
router.delete("/ticket-types/:id", asyncHandler(controller.deleteTicketType));

export default router;
