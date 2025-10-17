const express = require("express");
const path = require("path");
const bodyParser = require("body-parser");
const multer = require("multer");
const fs = require("fs-extra");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage: storage });

// Store subscribers and templates in memory (in production, use a database)
let subscribers = [];
let emailTemplates = {};

// Import routes
const apiRoutes = require("./routes/api");
const uiRoutes = require("./routes/ui");

// Use routes
app.use("/api", apiRoutes);
app.use("/", uiRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Something went wrong!" });
});

// Start server
app.listen(PORT, () => {
  console.log(`Newsletter system running on http://localhost:${PORT}`);
  console.log("Make sure to configure your .env file with Brevo API key");
  console.log("Brevo free tier: 300 emails per day!");
});

// Export app for routes to access
module.exports = { app, subscribers, emailTemplates, upload };
