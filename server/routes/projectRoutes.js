const express = require("express");
const router = express.Router();
const {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
  addTeamMember,
  removeTeamMember,
} = require("../controllers/projectController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const canWrite = authorizeRoles("admin", "developer");

// All routes are protected by auth middleware
router.use(protect);

router.post("/", canWrite, createProject);
router.get("/", getProjects);
router.get("/:id", getProjectById);
router.put("/:id", canWrite, updateProject);
router.delete("/:id", canWrite, deleteProject);

// Team member routes
router.post("/:id/members", canWrite, addTeamMember);
router.delete("/:id/members/:memberId", canWrite, removeTeamMember);

module.exports = router;
