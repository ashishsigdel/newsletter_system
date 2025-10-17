const express = require("express");
const csv = require("csv-parser");
const fs = require("fs");
const fetch = require("node-fetch");
const path = require("path");

const router = express.Router();

// Brevo API configuration
const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

// Note: No server-side storage - all data managed in client localStorage

// Get default template content for client use
function getDefaultTemplate() {
  try {
    const defaultHtmlPath = path.join(__dirname, "../templates/default.html");
    if (fs.existsSync(defaultHtmlPath)) {
      const htmlContent = fs.readFileSync(defaultHtmlPath, "utf8");
      return {
        subject: "Welcome to Our Newsletter - {{fullName}}!",
        content: htmlContent,
        isDefault: true,
        createdAt: new Date(),
      };
    }
  } catch (error) {
    console.error("❌ Error loading default template:", error.message);
  }
  return null;
}

// System status endpoint - now client-side config based
router.get("/system-status", (req, res) => {
  // Check if user has provided their config in headers
  const clientApiKey = req.headers["x-brevo-api-key"];
  const clientFromEmail = req.headers["x-from-email"];

  res.json({
    isConfigured: !!(clientApiKey && clientFromEmail),
    hasDefaultTemplate: true, // Default template is always available from file
    serverReady: true, // Server is always ready for client configs
    subscriberCount: subscribers.length,
    templateCount: Object.keys(emailTemplates).length,
  });
});

// Upload and parse CSV file
router.post("/upload-csv", (req, res) => {
  const { upload } = require("../server");

  upload.single("csvFile")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: "Error uploading file" });
    }

    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    let tempSubscribers = []; // Temporary array for this request

    fs.createReadStream(req.file.path)
      .pipe(csv())
      .on("data", (row) => {
        // Validate required columns
        if (row.email && row.fullName && row.hasOwnProperty("isSubscribed")) {
          tempSubscribers.push({
            email: row.email.trim(),
            fullName: row.fullName.trim(),
            isSubscribed: row.isSubscribed.toLowerCase() === "true",
          });
        }
      })
      .on("end", () => {
        // Clean up uploaded file
        fs.unlinkSync(req.file.path);

        res.json({
          message: "CSV file processed successfully",
          subscribers: tempSubscribers,
          totalSubscribers: tempSubscribers.length,
          subscribedUsers: tempSubscribers.filter((s) => s.isSubscribed).length,
        });
      })
      .on("error", (error) => {
        res.status(500).json({ error: "Error processing CSV file" });
      });
  });
});

// Get subscribers - now client-side managed
router.post("/subscribers", (req, res) => {
  // Just return success - client manages subscribers in localStorage
  const { subscribers: clientSubscribers } = req.body;
  const userSubscribers = clientSubscribers || [];

  res.json({
    subscribers: userSubscribers,
    totalCount: userSubscribers.length,
    subscribedCount: userSubscribers.filter((s) => s.isSubscribed).length,
  });
});

// Save email template - now client-side managed
router.post("/save-template", (req, res) => {
  const {
    name,
    subject,
    content,
    isDefault,
    templates: clientTemplates,
  } = req.body;

  if (!name || !subject || !content) {
    return res
      .status(400)
      .json({ error: "Name, subject, and content are required" });
  }

  // Return the template data for client to store
  const newTemplate = {
    subject: subject,
    content: content,
    isDefault: isDefault || false,
    createdAt: new Date(),
  };

  res.json({
    message: "Template ready to save",
    template: newTemplate,
    templateName: name,
  });
});

// Get templates - now client-side managed
router.post("/templates", (req, res) => {
  const { templates: clientTemplates } = req.body;
  res.json({ templates: clientTemplates || {} });
});

// Get templates
router.get("/templates", (req, res) => {
  res.json({ templates: emailTemplates });
});

// Upload HTML template file
router.post("/upload-template", (req, res) => {
  const { upload } = require("../server");

  upload.single("templateFile")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: "Error uploading template file" });
    }

    if (!req.file) {
      return res.status(400).json({ error: "No template file uploaded" });
    }

    try {
      const htmlContent = fs.readFileSync(req.file.path, "utf8");
      const templateName = path.basename(req.file.originalname, ".html");

      emailTemplates[templateName] = {
        subject: `Newsletter - ${templateName}`,
        content: htmlContent,
        isDefault: false,
        createdAt: new Date(),
      };

      // Clean up uploaded file
      fs.unlinkSync(req.file.path);

      res.json({
        message: "HTML template uploaded successfully",
        templateName,
        templates: emailTemplates,
      });
    } catch (error) {
      res.status(500).json({ error: "Error processing HTML template" });
    }
  });
});

// Send newsletter - now uses client configuration
router.post("/send-newsletter", async (req, res) => {
  const {
    templateName,
    selectedEmails,
    customSubject,
    customContent,
    subscribers: clientSubscribers,
    templates: clientTemplates,
    config,
  } = req.body;

  // Get configuration from client request
  const apiKey = config?.apiKey || req.headers["x-brevo-api-key"];
  const fromEmail = config?.fromEmail || req.headers["x-from-email"];
  const fromName =
    config?.fromName || req.headers["x-from-name"] || "Newsletter Team";

  if (!apiKey) {
    return res.status(400).json({ error: "Brevo API key not provided" });
  }

  if (!fromEmail) {
    return res.status(400).json({ error: "FROM_EMAIL not provided" });
  }

  let subject, htmlContent;

  // Use custom content or template
  if (customSubject && customContent) {
    subject = customSubject;
    htmlContent = customContent;
  } else if (templateName && clientTemplates && clientTemplates[templateName]) {
    const template = clientTemplates[templateName];
    subject = template.subject;
    htmlContent = template.content;
  } else {
    return res
      .status(400)
      .json({ error: "No valid template or custom content provided" });
  }

  // Determine recipients from client-provided subscribers
  let recipients;
  const userSubscribers = clientSubscribers || [];
  if (selectedEmails && selectedEmails.length > 0) {
    recipients = userSubscribers.filter(
      (s) => selectedEmails.includes(s.email) && s.isSubscribed
    );
  } else {
    recipients = userSubscribers.filter((s) => s.isSubscribed);
  }

  if (recipients.length === 0) {
    return res.status(400).json({ error: "No subscribed recipients found" });
  }

  try {
    // Send emails using Brevo API
    const emailPromises = recipients.map(async (recipient) => {
      // Replace placeholders in the email content
      let personalizedContent = htmlContent
        .replace(/{{fullName}}/g, recipient.fullName)
        .replace(/{{email}}/g, recipient.email);

      let personalizedSubject = subject.replace(
        /{{fullName}}/g,
        recipient.fullName
      );

      const emailData = {
        sender: {
          email: fromEmail,
          name: fromName,
        },
        to: [
          {
            email: recipient.email,
            name: recipient.fullName,
          },
        ],
        subject: personalizedSubject,
        htmlContent: personalizedContent,
      };

      const response = await fetch(BREVO_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": apiKey,
        },
        body: JSON.stringify(emailData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          `Brevo API error: ${errorData.message || response.statusText}`
        );
      }

      return response.json();
    });

    await Promise.all(emailPromises);

    res.json({
      message: `Newsletter sent successfully to ${recipients.length} subscribers`,
      sentCount: recipients.length,
      recipients: recipients.map((r) => ({
        email: r.email,
        fullName: r.fullName,
      })),
    });
  } catch (error) {
    console.error("Brevo API error:", error);
    res.status(500).json({
      error: "Failed to send newsletter",
      details: error.message,
    });
  }
});

// Setup configuration validation - now client-side managed
router.post("/setup-config", (req, res) => {
  const { brevoApiKey, fromEmail, fromName } = req.body;

  if (!brevoApiKey || !fromEmail) {
    return res
      .status(400)
      .json({ error: "Brevo API key and From Email are required" });
  }

  try {
    // Just validate the configuration format - no server storage
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(fromEmail)) {
      return res.status(400).json({ error: "Invalid email format" });
    }

    if (brevoApiKey.length < 10) {
      return res.status(400).json({ error: "API key appears to be invalid" });
    }

    res.json({
      message:
        "Configuration validated successfully! Data saved to your browser.",
      success: true,
      note: "Your configuration is stored locally in your browser and not on the server.",
    });
  } catch (error) {
    console.error("Setup configuration error:", error);
    res.status(500).json({
      error: "Failed to validate configuration",
      details: error.message,
    });
  }
});

// Test Brevo API connection
router.post("/test-brevo", async (req, res) => {
  const { apiKey, fromEmail } = req.body;

  if (!apiKey || !fromEmail) {
    return res.status(400).json({ error: "API key and email are required" });
  }

  try {
    const testData = {
      sender: { email: fromEmail, name: "Test" },
      to: [{ email: fromEmail, name: "Test User" }],
      subject: "Brevo API Test - Newsletter System",
      htmlContent:
        "<h1>Success!</h1><p>Your Brevo API configuration is working correctly.</p>",
    };

    const response = await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify(testData),
    });

    if (response.ok) {
      res.json({
        success: true,
        message: "Brevo API test successful! Check your email inbox.",
      });
    } else {
      const errorData = await response.json();
      res.status(400).json({
        success: false,
        error: errorData.message || "Brevo API test failed",
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: "Failed to test Brevo API connection",
      details: error.message,
    });
  }
});

// Update default template - now returns template for client storage
router.post("/update-default-template", (req, res) => {
  const { content, subject } = req.body;

  if (!content) {
    return res.status(400).json({ error: "Template content is required" });
  }

  try {
    // Return template data for client to store in localStorage
    const defaultTemplate = {
      subject: subject || "Welcome to Our Newsletter - {{fullName}}!",
      content: content,
      isDefault: true,
      createdAt: new Date(),
    };

    res.json({
      message: "Default template ready for local storage!",
      template: defaultTemplate,
      templateName: "Default Newsletter",
    });
  } catch (error) {
    console.error("Update default template error:", error);
    res.status(500).json({
      error: "Failed to process default template",
      details: error.message,
    });
  }
});

// Get default.html file content for raw editing
router.get("/get-default-html", (req, res) => {
  try {
    const defaultHtmlPath = path.join(__dirname, "../templates/default.html");

    if (!fs.existsSync(defaultHtmlPath)) {
      return res.status(404).json({
        error: "Default template file not found",
        path: defaultHtmlPath,
      });
    }

    const htmlContent = fs.readFileSync(defaultHtmlPath, "utf8");

    res.json({
      content: htmlContent,
      filePath: defaultHtmlPath,
      message: "Default HTML template loaded successfully",
    });
  } catch (error) {
    console.error("Get default HTML error:", error);
    res.status(500).json({
      error: "Failed to read default HTML template",
      details: error.message,
    });
  }
});

// Save default.html file content from raw editing
router.post("/save-default-html", (req, res) => {
  try {
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({
        error: "Content is required",
      });
    }

    const defaultHtmlPath = path.join(__dirname, "../templates/default.html");

    // Save to file
    fs.writeFileSync(defaultHtmlPath, content, "utf8");

    res.json({
      message: "Default HTML template saved successfully!",
      filePath: defaultHtmlPath,
    });
  } catch (error) {
    console.error("Save default HTML error:", error);
    res.status(500).json({
      error: "Failed to save default HTML template",
      details: error.message,
    });
  }
});

// Get default template for initial loading
router.get("/get-default-template", (req, res) => {
  try {
    const defaultTemplate = getDefaultTemplate();
    if (defaultTemplate) {
      res.json({
        template: defaultTemplate,
        templateName: "Default Newsletter",
        message: "Default template loaded successfully",
      });
    } else {
      res.status(404).json({
        error: "Default template not found",
      });
    }
  } catch (error) {
    console.error("Get default template error:", error);
    res.status(500).json({
      error: "Failed to load default template",
      details: error.message,
    });
  }
});

module.exports = router;

module.exports = router;
