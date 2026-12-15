const mongoose = require("mongoose");
const Project = require("../models/Project");

const extractId = (ref) => (ref && ref._id ? ref._id : ref);

/**
 * Checks whether a user ID matches the project owner or any project team member.
 */
const hasProjectAccess = (project, userId) => {
  if (!project || !userId) return false;
  const targetId = userId.toString();
  const ownerId = extractId(project.owner)?.toString();
  if (ownerId === targetId) return true;

  return Array.isArray(project.teamMembers)
    ? project.teamMembers.some(
        (member) => extractId(member)?.toString() === targetId
      )
    : false;
};

/**
 * Loads a project and verifies that userId is either the owner or a team member.
 */
const getAuthorizedProject = async (projectId, userId) => {
  const project = await Project.findById(projectId);
  if (!project) {
    return {
      project: null,
      error: { status: 404, message: "Project not found" },
    };
  }

  if (!hasProjectAccess(project, userId)) {
    return {
      project: null,
      error: {
        status: 403,
        message: "Not authorized to access this project",
      },
    };
  }

  return { project, error: null };
};

/**
 * Executes multi-document writes in a MongoDB ACID transaction when supported
 * by the cluster topology, falling back only on standalone local servers.
 */
const runInTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    const isStandaloneTopology =
      error?.code === 20 ||
      /Transaction numbers are only allowed on a replica set member/i.test(
        error?.message || ""
      );

    if (isStandaloneTopology) {
      return await work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
};

module.exports = {
  hasProjectAccess,
  getAuthorizedProject,
  runInTransaction,
};
