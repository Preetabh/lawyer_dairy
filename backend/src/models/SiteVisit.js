const mongoose = require('mongoose');

const siteVisitSchema = new mongoose.Schema(
  {
    // IST calendar day key: YYYY-MM-DD
    dateKey: { type: String, required: true, unique: true, index: true },
    totalViews: { type: Number, default: 0 },
    uniqueVisitors: { type: Number, default: 0 },
    // SHA-256 day-salted anonymous visitor IDs (zero raw IPs / PII)
    visitorHashes: { type: [String], default: [] },
    // Map of sanitized path key -> hit count (e.g. "home" or "|login")
    pages: { type: Map, of: Number, default: () => new Map() }
  },
  { timestamps: true }
);

module.exports = mongoose.model('SiteVisit', siteVisitSchema);
