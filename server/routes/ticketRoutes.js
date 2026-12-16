const express = require("express");
const router = express.Router();
const {
  createTicket,
  getTicketsByProject,
  updateTicket,
  assignTicket,
  deleteTicket,
} = require("../controllers/ticketController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const {
  validateObjectIds,
  validateBody,
  validateQuery,
} = require("../middleware/validateMiddleware");
const {
  createTicketSchema,
  updateTicketSchema,
  assignTicketSchema,
  ticketQuerySchema,
} = require("../validators/schemas");

const canWrite = authorizeRoles("admin", "developer");

// All ticket endpoints require authentication
router.use(protect);

router.post("/", canWrite, validateBody(createTicketSchema), createTicket);
router.get(
  "/project/:projectId",
  validateObjectIds("projectId"),
  validateQuery(ticketQuerySchema),
  getTicketsByProject
);
router.put(
  "/:id",
  validateObjectIds("id"),
  canWrite,
  validateBody(updateTicketSchema),
  updateTicket
);
router.patch(
  "/:id/assign",
  validateObjectIds("id"),
  canWrite,
  validateBody(assignTicketSchema),
  assignTicket
);
router.delete("/:id", validateObjectIds("id"), canWrite, deleteTicket);

module.exports = router;

