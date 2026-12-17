import {
  pgTable,
  uuid,
  text,
  varchar,
  timestamp,
  boolean,
  date,
  integer,
  jsonb,
  pgEnum,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["super_admin", "incharge", "student"]);
export const userStatusEnum = pgEnum("user_status", ["active", "inactive"]);
export const studentStatusEnum = pgEnum("student_status", ["active", "inactive", "archived"]);
export const taskPriorityEnum = pgEnum("task_priority", ["low", "medium", "high", "urgent"]);
export const assigneeStatusEnum = pgEnum("assignee_status", [
  "assigned",
  "submitted",
  "approved",
  "rejected",
  "cancelled",
]);
export const noticePriorityEnum = pgEnum("notice_priority", ["low", "normal", "high", "urgent"]);
export const noticeAudienceEnum = pgEnum("notice_audience", ["floor", "selected", "all"]);
export const attendanceStatusEnum = pgEnum("attendance_status", ["present", "absent", "late"]);
export const sessionStatusEnum = pgEnum("session_status", ["scheduled", "completed", "cancelled"]);
export const notificationTypeEnum = pgEnum("notification_type", [
  "task",
  "notice",
  "attendance",
  "system",
]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: roleEnum("role").notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    status: userStatusEnum("status").notNull().default("active"),
    linkedStudentId: varchar("linked_student_id", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("users_role_idx").on(t.role), index("users_student_idx").on(t.linkedStudentId)]
);

export const hostels = pgTable("hostels", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  address: text("address"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const floors = pgTable(
  "floors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostelId: uuid("hostel_id")
      .notNull()
      .references(() => hostels.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    capacity: integer("capacity").default(120),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("floors_hostel_idx").on(t.hostelId)]
);

export const floorIncharges = pgTable(
  "floor_incharges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    floorId: uuid("floor_id")
      .notNull()
      .references(() => floors.id, { onDelete: "cascade" }),
    active: boolean("active").default(true).notNull(),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("fi_user_idx").on(t.userId), index("fi_floor_idx").on(t.floorId)]
);

export const students = pgTable(
  "students",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: varchar("student_id", { length: 64 }).notNull().unique(),
    fullName: varchar("full_name", { length: 255 }).notNull(),
    photoUrl: text("photo_url"),
    department: varchar("department", { length: 255 }),
    batchSession: varchar("batch_session", { length: 64 }),
    classSection: varchar("class_section", { length: 64 }),
    roomNumber: varchar("room_number", { length: 32 }),
    hostelId: uuid("hostel_id").references(() => hostels.id, { onDelete: "set null" }),
    floorId: uuid("floor_id").references(() => floors.id, { onDelete: "set null" }),
    phone: varchar("phone", { length: 64 }),
    email: varchar("email", { length: 255 }),
    status: studentStatusEnum("status").notNull().default("active"),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("students_sid_uidx").on(t.studentId),
    index("students_floor_idx").on(t.floorId),
    index("students_name_idx").on(t.fullName),
    index("students_dept_idx").on(t.department),
    index("students_room_idx").on(t.roomNumber),
  ]
);

export const notices = pgTable(
  "notices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: varchar("title", { length: 255 }).notNull(),
    body: text("body").notNull(),
    floorId: uuid("floor_id").references(() => floors.id, { onDelete: "set null" }),
    audience: noticeAudienceEnum("audience").notNull().default("floor"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    priority: noticePriorityEnum("priority").notNull().default("normal"),
    pinned: boolean("pinned").default(false).notNull(),
    publishAt: timestamp("publish_at", { withTimezone: true }).defaultNow().notNull(),
    expiryAt: timestamp("expiry_at", { withTimezone: true }),
    archived: boolean("archived").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("notices_floor_idx").on(t.floorId), index("notices_pinned_idx").on(t.pinned)]
);

export const noticeTargets = pgTable(
  "notice_targets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    noticeId: uuid("notice_id")
      .notNull()
      .references(() => notices.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
  },
  (t) => [index("nt_notice_idx").on(t.noticeId)]
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    floorId: uuid("floor_id").references(() => floors.id, { onDelete: "set null" }),
    priority: taskPriorityEnum("priority").notNull().default("medium"),
    deadline: timestamp("deadline", { withTimezone: true }),
    attachmentUrl: text("attachment_url"),
    cancelled: boolean("cancelled").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("tasks_floor_idx").on(t.floorId), index("tasks_created_idx").on(t.createdAt)]
);

export const taskAssignees = pgTable(
  "task_assignees",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    status: assigneeStatusEnum("status").notNull().default("assigned"),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("ta_task_idx").on(t.taskId), index("ta_student_idx").on(t.studentId)]
);

export const taskSubmissions = pgTable("task_submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  taskAssigneeId: uuid("task_assignee_id")
    .notNull()
    .references(() => taskAssignees.id, { onDelete: "cascade" }),
  note: text("note"),
  evidenceUrl: text("evidence_url"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
  reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
  reviewNote: text("review_note"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  decision: varchar("decision", { length: 32 }).default("pending").notNull(),
});

export const taskStatusHistory = pgTable(
  "task_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskAssigneeId: uuid("task_assignee_id")
      .notNull()
      .references(() => taskAssignees.id, { onDelete: "cascade" }),
    fromStatus: varchar("from_status", { length: 32 }),
    toStatus: varchar("to_status", { length: 32 }).notNull(),
    changedBy: uuid("changed_by").references(() => users.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("tsh_assignee_idx").on(t.taskAssigneeId)]
);

export const classSessions = pgTable(
  "class_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: varchar("title", { length: 255 }).notNull(),
    subject: varchar("subject", { length: 255 }),
    floorId: uuid("floor_id").references(() => floors.id, { onDelete: "set null" }),
    sessionDate: date("session_date").notNull(),
    notes: text("notes"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    status: sessionStatusEnum("status").notNull().default("scheduled"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("cs_floor_date_idx").on(t.floorId, t.sessionDate)]
);

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => classSessions.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    status: attendanceStatusEnum("status").notNull(),
    markedBy: uuid("marked_by").references(() => users.id, { onDelete: "set null" }),
    markedAt: timestamp("marked_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    corrected: boolean("corrected").default(false).notNull(),
  },
  (t) => [
    uniqueIndex("att_session_student_uidx").on(t.sessionId, t.studentId),
    index("att_student_idx").on(t.studentId),
  ]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    body: text("body"),
    type: notificationTypeEnum("type").notNull().default("system"),
    link: text("link"),
    isRead: boolean("is_read").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("notif_user_idx").on(t.userId)]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: varchar("action", { length: 128 }).notNull(),
    entity: varchar("entity", { length: 128 }).notNull(),
    entityId: varchar("entity_id", { length: 128 }),
    details: jsonb("details"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)]
);

export const imports = pgTable("imports", {
  id: uuid("id").primaryKey().defaultRandom(),
  filename: varchar("filename", { length: 255 }).notNull(),
  uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  totalRows: integer("total_rows").default(0).notNull(),
  successRows: integer("success_rows").default(0).notNull(),
  errorRows: integer("error_rows").default(0).notNull(),
  status: varchar("status", { length: 32 }).default("completed").notNull(),
  errorReport: jsonb("error_report"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
