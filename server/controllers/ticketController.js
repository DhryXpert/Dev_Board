const Ticket = require("../models/Ticket");
const Comment = require("../models/Comment");
const {
  hasProjectAccess,
  getAuthorizedProject,
  runInTransaction,
} = require("../utils/projectAccess");

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const canModifyTicket = (project, ticket, user, { allowAssignee = false } = {}) => {
  const isOwner = project.owner.equals(user._id);
  const isCreator = ticket.createdBy.equals(user._id);
  const isAdmin = user.role === "admin";
  const isAssignee =
    allowAssignee && ticket.assignee && ticket.assignee.equals(user._id);
  return isOwner || isCreator || isAdmin || isAssignee;
};

// @desc    Create a new ticket
// @route   POST /api/tickets
exports.createTicket = async (req, res) => {
  try {
    const { title, description, priority, status, projectId, assignee } = req.body;

    if (!title || !projectId) {
      return res.status(400).json({ message: "Title and Project ID are required" });
    }

    const { project, error } = await getAuthorizedProject(projectId, req.user._id);
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    if (assignee && !hasProjectAccess(project, assignee)) {
      return res.status(400).json({
        message: "Assignee must be a member or owner of this project",
      });
    }

    const ticket = await Ticket.create({
      title,
      description,
      priority: priority || "Medium",
      status: status || "To Do",
      projectId,
      assignee: assignee || null,
      createdBy: req.user._id,
    });

    const populated = await Ticket.findById(ticket._id)
      .populate("assignee", "name email")
      .populate("createdBy", "name email");

    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all tickets for a specific project (with optional query filters: search, status, priority, assignee, sort)
// @route   GET /api/tickets/project/:projectId
exports.getTicketsByProject = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { search, status, priority, assignee, sort } =
      req.validatedQuery || req.query;

    const { project, error } = await getAuthorizedProject(projectId, req.user._id);
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }

    // Build dynamic query
    const query = { projectId };

    // Status filter
    if (status && status !== "All") {
      query.status = status;
    }

    // Priority filter
    if (priority && priority !== "All") {
      query.priority = priority;
    }

    // Assignee filter: support "unassigned" or specific user ObjectId
    if (assignee && assignee !== "All") {
      if (assignee === "unassigned") {
        query.assignee = null;
      } else {
        query.assignee = assignee;
      }
    }

    // Keyword search across title and description (escaped to prevent ReDoS)
    if (search && search.trim()) {
      const searchRegex = new RegExp(escapeRegex(search.trim()), "i");
      query.$or = [{ title: searchRegex }, { description: searchRegex }];
    }

    // Sorting: default newest first (-createdAt)
    let sortOption = { createdAt: -1 };
    if (sort === "oldest") sortOption = { createdAt: 1 };
    if (sort === "priority") sortOption = { priority: -1 };

    const tickets = await Ticket.find(query)
      .populate("assignee", "name email")
      .populate("createdBy", "name email")
      .sort(sortOption);

    res.status(200).json(tickets);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update ticket details or status (e.g., drag and drop)
// @route   PUT /api/tickets/:id
exports.updateTicket = async (req, res) => {
  try {
    const { title, description, priority, status, assignee } = req.body;
    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    const { project, error } = await getAuthorizedProject(ticket.projectId, req.user._id);
    if (error) {
      return res.status(error.status === 404 ? 403 : error.status).json({
        message: "Not authorized to update this ticket",
      });
    }

    // Authorization: Project owner, ticket creator, assignee, or workspace admin
    if (!canModifyTicket(project, ticket, req.user, { allowAssignee: true })) {
      return res.status(403).json({
        message: "Only the project owner, ticket creator, or assignee can edit this ticket",
      });
    }

    if (assignee !== undefined && assignee && !hasProjectAccess(project, assignee)) {
      return res.status(400).json({
        message: "Assignee must be a member or owner of this project",
      });
    }

    if (title !== undefined) ticket.title = title;
    if (description !== undefined) ticket.description = description;
    if (priority !== undefined) ticket.priority = priority;
    if (status !== undefined) ticket.status = status;
    if (assignee !== undefined) ticket.assignee = assignee || null;

    await ticket.save();

    const updated = await Ticket.findById(ticket._id)
      .populate("assignee", "name email")
      .populate("createdBy", "name email");

    res.status(200).json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Assign user to a ticket
// @route   PATCH /api/tickets/:id/assign
exports.assignTicket = async (req, res) => {
  try {
    const { assignee } = req.body; // userId or null
    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    const { project, error } = await getAuthorizedProject(ticket.projectId, req.user._id);
    if (error) {
      return res.status(error.status === 404 ? 403 : error.status).json({
        message: "Not authorized to modify this ticket",
      });
    }

    // Authorization: Project owner, ticket creator, or workspace admin
    if (!canModifyTicket(project, ticket, req.user)) {
      return res.status(403).json({
        message: "Only the project owner or ticket creator can assign users to this ticket",
      });
    }

    if (assignee && !hasProjectAccess(project, assignee)) {
      return res.status(400).json({
        message: "Assignee must be a member or owner of this project",
      });
    }

    ticket.assignee = assignee || null;
    await ticket.save();

    const updated = await Ticket.findById(ticket._id)
      .populate("assignee", "name email")
      .populate("createdBy", "name email");

    res.status(200).json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a ticket
// @route   DELETE /api/tickets/:id
exports.deleteTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    const { project, error } = await getAuthorizedProject(ticket.projectId, req.user._id);
    if (error) {
      return res.status(error.status === 404 ? 403 : error.status).json({
        message: "Not authorized to delete this ticket",
      });
    }

    // Authorization: Only the project owner, ticket creator, or workspace admin can delete
    if (!canModifyTicket(project, ticket, req.user)) {
      return res.status(403).json({
        message: "Only the project owner or ticket creator can delete this ticket",
      });
    }

    await runInTransaction(async (session) => {
      const sessionOpts = session ? { session } : {};
      await Comment.deleteMany({ ticketId: ticket._id }, sessionOpts);
      await Ticket.findByIdAndDelete(req.params.id, sessionOpts);
    });
    res.status(200).json({ message: "Ticket deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

