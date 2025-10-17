const express = require("express");
const router = express.Router();

// Home page route
router.get("/", (req, res) => {
  const isConfigured = process.env.BREVO_API_KEY && process.env.FROM_EMAIL;

  res.render("index", {
    title: "Newsletter System",
    page: "home",
    isConfigured: isConfigured,
  });
});

// Templates page
router.get("/templates", (req, res) => {
  res.render("templates", {
    title: "Email Templates",
    page: "templates",
  });
});

// Send newsletter page
router.get("/send", (req, res) => {
  res.render("send", {
    title: "Send Newsletter",
    page: "send",
  });
});

// Setup page
router.get("/setup", (req, res) => {
  // Check if system is already configured
  const isConfigured = process.env.BREVO_API_KEY && process.env.FROM_EMAIL;

  res.render("setup", {
    title: "System Setup",
    page: "setup",
    isConfigured: isConfigured,
    currentConfig: {
      apiKey: process.env.BREVO_API_KEY ? "***configured***" : "",
      fromEmail: process.env.FROM_EMAIL || "",
      fromName: process.env.FROM_NAME || "",
      port: process.env.PORT || "3000",
    },
  });
});

module.exports = router;
