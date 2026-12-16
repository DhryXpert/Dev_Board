const express = require("express");
const router = express.Router();
const {
  addComment,
  getCommentsByTicket,
  deleteComment,
} = require("../controllers/commentController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const {
  validateObjectIds,
  validateBody,
} = require("../middleware/validateMiddleware");
const { addCommentSchema } = require("../validators/schemas");

const canWrite = authorizeRoles("admin", "developer");

router.use(protect);

router.post("/", canWrite, validateBody(addCommentSchema), addComment);
router.get(
  "/ticket/:ticketId",
  validateObjectIds("ticketId"),
  getCommentsByTicket
);
router.delete("/:id", validateObjectIds("id"), canWrite, deleteComment);

module.exports = router;

