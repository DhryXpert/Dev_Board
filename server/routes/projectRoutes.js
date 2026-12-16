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
const {
  validateObjectIds,
  validateBody,
} = require("../middleware/validateMiddleware");
const {
  createProjectSchema,
  updateProjectSchema,
  addMemberSchema,
} = require("../validators/schemas");

const canWrite = authorizeRoles("admin", "developer");

// All routes are protected by auth middleware
router.use(protect);

router.post("/", canWrite, validateBody(createProjectSchema), createProject);
router.get("/", getProjects);
router.get("/:id", validateObjectIds("id"), getProjectById);
router.put(
  "/:id",
  validateObjectIds("id"),
  canWrite,
  validateBody(updateProjectSchema),
  updateProject
);
router.delete("/:id", validateObjectIds("id"), canWrite, deleteProject);

// Team member routes
router.post(
  "/:id/members",
  validateObjectIds("id"),
  canWrite,
  validateBody(addMemberSchema),
  addTeamMember
);
router.delete(
  "/:id/members/:memberId",
  validateObjectIds("id", "memberId"),
  canWrite,
  removeTeamMember
);

module.exports = router;
