/**
 * Shared JSDoc type definitions mirroring the Laravel API resources.
 * Used with gradual TypeScript checking (`checkJs: true` in tsconfig.json).
 */

/** @typedef {"Applied" | "Interview" | "Offer" | "Rejected" | "Withdrawn"} JobStatus */

/**
 * @typedef {Object} Role
 * @property {number} id
 * @property {string} name
 * @property {string} slug
 * @property {string | null} [description]
 * @property {number} [users_count]
 * @property {string | null} [deleted_at]
 */

/**
 * @typedef {Object} User
 * @property {number} id
 * @property {string} name
 * @property {string} email
 * @property {string | null} [avatar]
 * @property {string | null} [phone]
 * @property {string | null} [bio]
 * @property {boolean} [is_active]
 * @property {string | null} [last_login_at]
 * @property {Role | null} [role]
 * @property {string | null} [created_at]
 * @property {string | null} [updated_at]
 * @property {string | null} [deleted_at]
 */

/**
 * @typedef {Object} TrackedJob
 * @property {number} id
 * @property {string} company
 * @property {string} role
 * @property {JobStatus} status
 * @property {string} [status_label]
 * @property {string | null} [notes]
 * @property {number | null} [salary_min]
 * @property {number | null} [salary_max]
 * @property {string | null} [location]
 * @property {string | null} [source_url]
 * @property {string | null} [contact_name]
 * @property {string | null} [contact_email]
 * @property {string | null} [applied_at]
 * @property {string | null} [interview_at]
 * @property {string | null} [archived_at]
 * @property {number} [user_id]
 * @property {string} [created_at]
 * @property {string} [updated_at]
 */

/**
 * @typedef {Object} JobMetaStatus
 * @property {JobStatus} value
 * @property {string} label
 * @property {string} color
 * @property {string} bg
 */

/**
 * @typedef {Object} PaginationMeta
 * @property {number} current_page
 * @property {number} last_page
 * @property {number} total
 * @property {number} [per_page]
 */

/**
 * @template T
 * @typedef {Object} PaginatedResponse
 * @property {T[]} data
 * @property {PaginationMeta} [meta]
 * @property {number} [current_page]
 * @property {number} [last_page]
 * @property {number} [total]
 */

/**
 * @typedef {Object} UserSettings
 * @property {"light" | "dark" | "system"} theme
 * @property {boolean} email_notifications
 * @property {boolean} interview_reminders
 * @property {boolean} weekly_digest
 */

export {};
