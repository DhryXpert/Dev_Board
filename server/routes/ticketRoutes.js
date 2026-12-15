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

const canWrite = authorizeRoles("admin", "developer");

// All ticket endpoints require authentication
router.use(protect);

router.post("/", canWrite, createTicket);
router.get("/project/:projectId", getTicketsByProject);
router.put("/:id", canWrite, updateTicket);
router.patch("/:id/assign", canWrite, assignTicket);
router.delete("/:id", canWrite, deleteTicket);

module.exports = router;

