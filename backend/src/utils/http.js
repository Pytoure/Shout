const mongoose = require("mongoose");

// Enveloppe un contrôleur async pour transmettre les erreurs au middleware global.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Pagination par curseur (createdAt) : ?limit=20&before=<ISO date>
const parsePagination = (query, { defaultLimit = 20, maxLimit = 50 } = {}) => {
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), maxLimit);
  const before = query.before ? new Date(query.before) : null;
  return { limit, before: before && !isNaN(before) ? before : null };
};

module.exports = { asyncHandler, HttpError, isValidId, parsePagination };
