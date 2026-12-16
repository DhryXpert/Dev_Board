const { z } = require("zod");
const mongoose = require("mongoose");

const isValidObjectId = (val) => mongoose.Types.ObjectId.isValid(val);

const objectIdSchema = (label = "ID") =>
  z.string().trim().refine(isValidObjectId, `Invalid ${label} format`);

const nullableObjectIdSchema = (label = "ID") =>
  z
    .union([
      z.literal(""),
      z.null(),
      z.string().trim().refine(isValidObjectId, `Invalid ${label} format`),
    ])
    .optional();

const emailSchema = z
  .string({ error: "Email is required" })
  .trim()
  .toLowerCase()
  .pipe(z.email("Please provide a valid email address"));

const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Name cannot be empty").max(80).optional(),
    fullName: z.string().trim().min(1, "Name cannot be empty").max(80).optional(),
    email: emailSchema,
    password: z
      .string({ error: "Password is required" })
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters"),
  })
  .refine((data) => Boolean(data.name || data.fullName), {
    message: "Name is required",
    path: ["name"],
  });

const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: "Password is required" })
    .min(1, "Password is required"),
});

const createProjectSchema = z.object({
  title: z
    .string({ error: "Project title is required" })
    .trim()
    .min(1, "Project title is required")
    .max(120, "Project title must be at most 120 characters"),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be at most 2000 characters")
    .optional(),
});

const updateProjectSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Project title cannot be empty")
      .max(120, "Project title must be at most 120 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, "Description must be at most 2000 characters")
      .optional(),
  })
  .refine((data) => data.title !== undefined || data.description !== undefined, {
    message: "At least one field (title or description) must be provided",
  });

const addMemberSchema = z.object({
  email: emailSchema,
});

const priorityEnum = z.enum(["Low", "Medium", "High", "Critical"]);
const statusEnum = z.enum(["To Do", "In Progress", "Done"]);

const createTicketSchema = z.object({
  title: z
    .string({ error: "Ticket title is required" })
    .trim()
    .min(1, "Ticket title is required")
    .max(200, "Ticket title must be at most 200 characters"),
  description: z
    .string()
    .trim()
    .max(5000, "Description must be at most 5000 characters")
    .optional(),
  priority: priorityEnum.optional(),
  status: statusEnum.optional(),
  projectId: objectIdSchema("project ID"),
  assignee: nullableObjectIdSchema("assignee ID"),
});

const updateTicketSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Ticket title cannot be empty")
    .max(200, "Ticket title must be at most 200 characters")
    .optional(),
  description: z
    .string()
    .trim()
    .max(5000, "Description must be at most 5000 characters")
    .optional(),
  priority: priorityEnum.optional(),
  status: statusEnum.optional(),
  assignee: nullableObjectIdSchema("assignee ID"),
});

const assignTicketSchema = z.object({
  assignee: nullableObjectIdSchema("assignee ID"),
});

const ticketQuerySchema = z.object({
  search: z.string().max(200, "Search query is too long").optional(),
  status: z.union([z.literal("All"), statusEnum]).optional(),
  priority: z.union([z.literal("All"), priorityEnum]).optional(),
  assignee: z
    .union([
      z.literal("All"),
      z.literal("unassigned"),
      objectIdSchema("assignee ID"),
    ])
    .optional(),
  sort: z.enum(["newest", "oldest", "priority", ""]).optional(),
});

const addCommentSchema = z.object({
  ticketId: objectIdSchema("ticket ID"),
  text: z
    .string({ error: "Comment text is required" })
    .trim()
    .min(1, "Comment text is required")
    .max(2000, "Comment must be at most 2000 characters"),
});

module.exports = {
  registerSchema,
  loginSchema,
  createProjectSchema,
  updateProjectSchema,
  addMemberSchema,
  createTicketSchema,
  updateTicketSchema,
  assignTicketSchema,
  ticketQuerySchema,
  addCommentSchema,
};
