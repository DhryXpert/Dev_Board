const express = require("express");
const router = express.Router();
const {
  addComment,
  getCommentsByTicket,
  deleteComment,
} = require("../controllers/commentController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const canWrite = authorizeRoles("admin", "developer");

router.use(protect);

router.post("/", canWrite, addComment);
router.get("/ticket/:ticketId", getCommentsByTicket);
router.delete("/:id", canWrite, deleteComment);

module.exports = router;

