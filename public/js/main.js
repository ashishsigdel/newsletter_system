// Global variables
let quillEditor;
let defaultQuillEditor;
let customQuillEditor;
let subscribers = [];
let emailTemplates = {};

// LocalStorage keys
const STORAGE_KEYS = {
  SUBSCRIBERS: "newsletter_subscribers",
  TEMPLATES: "newsletter_templates",
  CONFIG: "newsletter_config",
};

// LocalStorage utilities
function saveToLocalStorage(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error("Error saving to localStorage:", error);
    return false;
  }
}

function getFromLocalStorage(key, defaultValue = null) {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : defaultValue;
  } catch (error) {
    console.error("Error reading from localStorage:", error);
    return defaultValue;
  }
}

function getUserConfig() {
  return getFromLocalStorage(STORAGE_KEYS.CONFIG, {
    apiKey: "",
    fromEmail: "",
    fromName: "Newsletter Team",
  });
}

// Initialize page when DOM is loaded
document.addEventListener("DOMContentLoaded", function () {
  initializePage();
  checkSystemConfiguration();
});

// Check if system is configured
async function checkSystemConfiguration() {
  try {
    const userConfig = getUserConfig();
    const isConfigured = userConfig.apiKey && userConfig.fromEmail;

    const configAlert = document.getElementById("configAlert");
    if (configAlert) {
      if (isConfigured) {
        configAlert.style.display = "none";
      } else {
        configAlert.style.display = "block";
        configAlert.innerHTML = `
          <div class="alert alert-warning">
            <i class="fas fa-exclamation-triangle me-2"></i>
            <strong>Configuration Required:</strong> 
            Please <a href="/setup" class="alert-link">setup your Brevo API configuration</a> to start sending newsletters.
            Your configuration is stored locally in your browser.
          </div>
        `;
      }
    }
  } catch (error) {
    console.log("Could not check system status");
  }
}

function initializePage() {
  const currentPage =
    document.body.getAttribute("data-page") || getCurrentPage();

  // Initialize Quill editors
  initializeQuillEditors();

  // Load data
  loadSubscribers();
  loadTemplates();

  // Page-specific initialization
  switch (currentPage) {
    case "home":
      initializeHomePage();
      break;
    case "templates":
      initializeTemplatesPage();
      break;
    case "send":
      initializeSendPage();
      break;
  }
}

function getCurrentPage() {
  const path = window.location.pathname;
  if (path === "/") return "home";
  if (path === "/templates") return "templates";
  if (path === "/send") return "send";
  return "home";
}

// Initialize Quill editors
function initializeQuillEditors() {
  // Main template editor
  if (document.getElementById("quillEditor")) {
    quillEditor = new Quill("#quillEditor", {
      theme: "snow",
      modules: {
        toolbar: [
          [{ header: [1, 2, 3, false] }],
          ["bold", "italic", "underline", "strike"],
          [{ color: [] }, { background: [] }],
          [{ list: "ordered" }, { list: "bullet" }],
          [{ align: [] }],
          ["link", "image"],
          ["clean"],
        ],
      },
      placeholder:
        "Write your newsletter content here...\n\nYou can use placeholders:\n{{fullName}} - Subscriber's name\n{{email}} - Subscriber's email",
    });
  }

  // Default template editor
  if (document.getElementById("defaultQuillEditor")) {
    defaultQuillEditor = new Quill("#defaultQuillEditor", {
      theme: "snow",
      modules: {
        toolbar: [
          [{ header: [1, 2, 3, false] }],
          ["bold", "italic", "underline", "strike"],
          [{ color: [] }, { background: [] }],
          [{ list: "ordered" }, { list: "bullet" }],
          [{ align: [] }],
          ["link", "image"],
          ["clean"],
        ],
      },
      placeholder: "Edit your default template here...",
    });
  }

  // Custom content editor for send page
  if (document.getElementById("customQuillEditor")) {
    customQuillEditor = new Quill("#customQuillEditor", {
      theme: "snow",
      modules: {
        toolbar: [
          [{ header: [1, 2, 3, false] }],
          ["bold", "italic", "underline", "strike"],
          [{ color: [] }, { background: [] }],
          [{ list: "ordered" }, { list: "bullet" }],
          [{ align: [] }],
          ["link", "image"],
          ["clean"],
        ],
      },
      placeholder: "Write your custom newsletter content here...",
    });
  }
}

// Home Page Functions
function initializeHomePage() {
  // CSV upload form
  const csvForm = document.getElementById("csvUploadForm");
  if (csvForm) {
    csvForm.addEventListener("submit", handleCSVUpload);
  }
}

async function handleCSVUpload(e) {
  e.preventDefault();

  const formData = new FormData();
  const fileInput = document.getElementById("csvFile");
  const file = fileInput.files[0];

  if (!file) {
    showAlert("Please select a CSV file", "error");
    return;
  }

  formData.append("csvFile", file);

  try {
    showLoading("Uploading and processing CSV file...");

    const response = await fetch("/api/upload-csv", {
      method: "POST",
      body: formData,
    });

    const result = await response.json();

    if (response.ok) {
      // Save subscribers to localStorage
      subscribers = result.subscribers || [];
      saveToLocalStorage(STORAGE_KEYS.SUBSCRIBERS, subscribers);

      showAlert(result.message, "success");
      document.getElementById("csvResult").innerHTML = `
                <div class="alert alert-success">
                    <strong>Success!</strong> ${result.message}<br>
                    <small>Total: ${result.totalSubscribers} | Subscribed: ${result.subscribedUsers}</small>
                    <br><small class="text-muted">Data saved to your browser's local storage</small>
                </div>
            `;
      document.getElementById("csvResult").style.display = "block";

      // Reload subscribers
      await loadSubscribers();

      // Clear form
      fileInput.value = "";
    } else {
      showAlert(result.error, "error");
    }
  } catch (error) {
    showAlert("Error uploading CSV file", "error");
    console.error("CSV Upload error:", error);
  } finally {
    hideLoading();
  }
}

// Load subscribers from localStorage
async function loadSubscribers() {
  try {
    subscribers = getFromLocalStorage(STORAGE_KEYS.SUBSCRIBERS, []);

    // Update UI
    const totalCount = subscribers.length;
    const subscribedCount = subscribers.filter((s) => s.isSubscribed).length;
    updateSubscriberStats(totalCount, subscribedCount);
    displaySubscriberList(subscribers);
  } catch (error) {
    console.error("Error loading subscribers:", error);
  }
}

function updateSubscriberStats(total, subscribed) {
  const unsubscribed = total - subscribed;

  document.getElementById("subscriberNumber").textContent = subscribed;
  document.getElementById("totalCount").textContent = total;
  document.getElementById("subscribedCount").textContent = subscribed;
  document.getElementById("unsubscribedCount").textContent = unsubscribed;
}

function displaySubscriberList(subscriberData) {
  const listContainer = document.getElementById("subscriberList");

  if (!listContainer) return;

  if (subscriberData.length === 0) {
    listContainer.innerHTML =
      '<p class="text-muted text-center">No subscribers uploaded yet</p>';
    return;
  }

  const listHTML = subscriberData
    .slice(0, 10)
    .map(
      (subscriber) => `
        <div class="subscriber-item ${
          subscriber.isSubscribed ? "subscribed" : "unsubscribed"
        }">
            <div class="d-flex justify-content-between align-items-center">
                <div>
                    <strong>${subscriber.fullName}</strong><br>
                    <small class="text-muted">${subscriber.email}</small>
                </div>
                <div>
                    <span class="badge ${
                      subscriber.isSubscribed ? "bg-success" : "bg-secondary"
                    }">
                        ${
                          subscriber.isSubscribed
                            ? "Subscribed"
                            : "Unsubscribed"
                        }
                    </span>
                </div>
            </div>
        </div>
    `
    )
    .join("");

  listContainer.innerHTML =
    listHTML +
    (subscriberData.length > 10
      ? `<div class="text-center mt-2"><small class="text-muted">...and ${
          subscriberData.length - 10
        } more</small></div>`
      : "");
}

// Templates Page Functions
function initializeTemplatesPage() {
  // Template form
  const templateForm = document.getElementById("templateForm");
  if (templateForm) {
    templateForm.addEventListener("submit", handleTemplateSave);
  }

  // Default template form
  const defaultTemplateForm = document.getElementById("defaultTemplateForm");
  if (defaultTemplateForm) {
    defaultTemplateForm.addEventListener("submit", handleDefaultTemplateSave);
  }

  // HTML upload form
  const htmlForm = document.getElementById("htmlUploadForm");
  if (htmlForm) {
    htmlForm.addEventListener("submit", handleHTMLUpload);
  }

  // Load default template content
  setTimeout(() => {
    loadDefaultTemplateContent();
  }, 1000);
}

async function handleTemplateSave(e) {
  e.preventDefault();

  const name = document.getElementById("templateName").value;
  const subject = document.getElementById("templateSubject").value;
  const isDefault = document.getElementById("setAsDefault").checked;

  if (!name || !subject) {
    showAlert("Please fill in template name and subject", "error");
    return;
  }

  if (!quillEditor) {
    showAlert("Editor not initialized", "error");
    return;
  }

  const content = quillEditor.root.innerHTML;

  if (!content || content.trim() === "<p><br></p>") {
    showAlert("Please enter template content", "error");
    return;
  }

  try {
    // Save template directly to localStorage
    emailTemplates[name] = {
      subject: subject,
      content: content,
      isDefault: isDefault,
      createdAt: new Date(),
    };

    // If this is set as default, remove default from others
    if (isDefault) {
      Object.keys(emailTemplates).forEach((key) => {
        if (key !== name) {
          emailTemplates[key].isDefault = false;
        }
      });
    }

    // Save to localStorage
    saveToLocalStorage(STORAGE_KEYS.TEMPLATES, emailTemplates);

    showAlert("Template saved to your browser successfully!", "success");
    await loadTemplates();
    clearTemplateForm();
  } catch (error) {
    showAlert("Error saving template", "error");
    console.error("Template save error:", error);
  }
}

async function handleHTMLUpload(e) {
  e.preventDefault();

  const formData = new FormData();
  const fileInput = document.getElementById("htmlFile");
  const file = fileInput.files[0];

  if (!file) {
    showAlert("Please select an HTML file", "error");
    return;
  }

  formData.append("templateFile", file);

  try {
    showLoading("Uploading HTML template...");

    const response = await fetch("/api/upload-template", {
      method: "POST",
      body: formData,
    });

    const result = await response.json();

    if (response.ok) {
      showAlert(
        `HTML template "${result.templateName}" uploaded successfully!`,
        "success"
      );
      await loadTemplates();
      fileInput.value = "";
    } else {
      showAlert(result.error, "error");
    }
  } catch (error) {
    showAlert("Error uploading HTML template", "error");
    console.error("HTML upload error:", error);
  } finally {
    hideLoading();
  }
}

// Load templates from localStorage and default template
async function loadTemplates() {
  try {
    // Load templates from localStorage
    emailTemplates = getFromLocalStorage(STORAGE_KEYS.TEMPLATES, {});

    // Load default template if it doesn't exist
    if (!emailTemplates["Default Newsletter"]) {
      try {
        const response = await fetch("/api/get-default-template");
        if (response.ok) {
          const data = await response.json();
          emailTemplates["Default Newsletter"] = data.template;
          saveToLocalStorage(STORAGE_KEYS.TEMPLATES, emailTemplates);
        }
      } catch (error) {
        console.log("Could not load default template from server");
      }
    }

    displayTemplatesList();
    updateTemplateSelects();
  } catch (error) {
    console.error("Error loading templates:", error);
  }
}

function displayTemplatesList() {
  const listContainer = document.getElementById("templatesList");

  if (!listContainer) return;

  const templateKeys = Object.keys(emailTemplates);

  if (templateKeys.length === 0) {
    listContainer.innerHTML =
      '<p class="text-muted text-center">No templates created yet</p>';
    return;
  }

  const listHTML = templateKeys
    .map((key) => {
      const template = emailTemplates[key];
      return `
            <div class="template-item ${template.isDefault ? "default" : ""}">
                <div class="d-flex justify-content-between align-items-start">
                    <div class="flex-grow-1">
                        <h6 class="mb-1">
                            ${key}
                            ${
                              template.isDefault
                                ? '<span class="badge bg-primary ms-2">Default</span>'
                                : ""
                            }
                        </h6>
                        <p class="mb-1"><strong>Subject:</strong> ${
                          template.subject
                        }</p>
                        <small class="text-muted">Created: ${new Date(
                          template.createdAt
                        ).toLocaleDateString()}</small>
                    </div>
                    <div>
                        <button class="btn btn-sm btn-outline-primary me-1" onclick="editTemplate('${key}')">
                            <i class="fas fa-edit"></i> Edit
                        </button>
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteTemplate('${key}')">
                            <i class="fas fa-trash"></i> Delete
                        </button>
                    </div>
                </div>
                <div class="mt-2">
                    <button class="btn btn-sm btn-outline-info" onclick="previewTemplate('${key}')">
                        <i class="fas fa-eye"></i> Preview
                    </button>
                </div>
            </div>
        `;
    })
    .join("");

  listContainer.innerHTML = listHTML;
}

function updateTemplateSelects() {
  const templateSelect = document.getElementById("selectedTemplate");

  if (!templateSelect) return;

  const options = Object.keys(emailTemplates)
    .map((key) => `<option value="${key}">${key}</option>`)
    .join("");

  templateSelect.innerHTML =
    '<option value="">Select a template...</option>' + options;

  // Set default template as selected
  const defaultTemplate = Object.keys(emailTemplates).find(
    (key) => emailTemplates[key].isDefault
  );
  if (defaultTemplate) {
    templateSelect.value = defaultTemplate;
    showTemplatePreview(defaultTemplate);
  }
}

// Send Page Functions
function initializeSendPage() {
  // Load data
  loadSubscribers();
  loadTemplates();

  // Event listeners
  document.querySelectorAll('input[name="recipientType"]').forEach((radio) => {
    radio.addEventListener("change", handleRecipientTypeChange);
  });

  document
    .querySelectorAll('input[name="compositionType"]')
    .forEach((radio) => {
      radio.addEventListener("change", handleCompositionTypeChange);
    });

  const templateSelect = document.getElementById("selectedTemplate");
  if (templateSelect) {
    templateSelect.addEventListener("change", handleTemplateSelection);
  }

  // Initialize UI state
  updateRecipientCount();
}

function handleRecipientTypeChange() {
  const recipientType = document.querySelector(
    'input[name="recipientType"]:checked'
  ).value;
  const userSelectionArea = document.getElementById("userSelectionArea");

  if (recipientType === "selected") {
    userSelectionArea.style.display = "block";
    displayUserSelectionList();
  } else {
    userSelectionArea.style.display = "none";
  }

  updateRecipientCount();
}

function handleCompositionTypeChange() {
  const compositionType = document.querySelector(
    'input[name="compositionType"]:checked'
  ).value;
  const templateSection = document.getElementById("templateSection");
  const customSection = document.getElementById("customSection");

  if (compositionType === "template") {
    templateSection.style.display = "block";
    customSection.style.display = "none";
  } else {
    templateSection.style.display = "none";
    customSection.style.display = "block";
  }
}

function displayUserSelectionList() {
  const userList = document.getElementById("userList");

  if (!userList || subscribers.length === 0) {
    userList.innerHTML = '<p class="text-muted">No subscribers available</p>';
    return;
  }

  const subscribedUsers = subscribers.filter((s) => s.isSubscribed);

  const listHTML = subscribedUsers
    .map(
      (user) => `
        <div class="form-check">
            <input class="form-check-input user-checkbox" type="checkbox" 
                   value="${user.email}" id="user_${user.email
        .replace("@", "_")
        .replace(".", "_")}"
                   onchange="updateRecipientCount()">
            <label class="form-check-label" for="user_${user.email
              .replace("@", "_")
              .replace(".", "_")}">
                <strong>${user.fullName}</strong><br>
                <small class="text-muted">${user.email}</small>
            </label>
        </div>
    `
    )
    .join("");

  userList.innerHTML = listHTML;
}

function updateRecipientCount() {
  const recipientType = document.querySelector(
    'input[name="recipientType"]:checked'
  )?.value;
  let count = 0;

  if (recipientType === "all") {
    count = subscribers.filter((s) => s.isSubscribed).length;
  } else {
    const checkedBoxes = document.querySelectorAll(".user-checkbox:checked");
    count = checkedBoxes.length;
  }

  document.getElementById("recipientCount").textContent = count;
}

function selectAllUsers() {
  document.querySelectorAll(".user-checkbox").forEach((checkbox) => {
    checkbox.checked = true;
  });
  updateRecipientCount();
}

function deselectAllUsers() {
  document.querySelectorAll(".user-checkbox").forEach((checkbox) => {
    checkbox.checked = false;
  });
  updateRecipientCount();
}

function handleTemplateSelection() {
  const selectedTemplate = document.getElementById("selectedTemplate").value;

  if (selectedTemplate && emailTemplates[selectedTemplate]) {
    showTemplatePreview(selectedTemplate);
  } else {
    hideTemplatePreview();
  }
}

function showTemplatePreview(templateName) {
  const template = emailTemplates[templateName];
  const previewContainer = document.getElementById("templatePreview");
  const previewContent = document.getElementById("previewContent");

  if (template && previewContainer && previewContent) {
    previewContent.innerHTML = `
            <p><strong>Subject:</strong> ${template.subject}</p>
            <div class="border rounded p-2 bg-white">
                ${template.content}
            </div>
        `;
    previewContainer.style.display = "block";
  }
}

function hideTemplatePreview() {
  const previewContainer = document.getElementById("templatePreview");
  if (previewContainer) {
    previewContainer.style.display = "none";
  }
}

// Newsletter sending
async function sendNewsletter() {
  const recipientType = document.querySelector(
    'input[name="recipientType"]:checked'
  ).value;
  const compositionType = document.querySelector(
    'input[name="compositionType"]:checked'
  ).value;

  let selectedEmails = [];
  let templateName = "";
  let customSubject = "";
  let customContent = "";

  // Get recipients
  if (recipientType === "selected") {
    const checkedBoxes = document.querySelectorAll(".user-checkbox:checked");
    selectedEmails = Array.from(checkedBoxes).map((cb) => cb.value);

    if (selectedEmails.length === 0) {
      showAlert("Please select at least one recipient", "error");
      return;
    }
  }

  // Get content
  if (compositionType === "template") {
    templateName = document.getElementById("selectedTemplate").value;

    if (!templateName) {
      showAlert("Please select a template", "error");
      return;
    }
  } else {
    customSubject = document.getElementById("customSubject").value;
    customContent = customQuillEditor ? customQuillEditor.root.innerHTML : "";

    if (
      !customSubject ||
      !customContent ||
      customContent.trim() === "<p><br></p>"
    ) {
      showAlert("Please enter both subject and content", "error");
      return;
    }
  }

  try {
    // Show sending modal
    const sendingModal = new bootstrap.Modal(
      document.getElementById("sendingModal")
    );
    sendingModal.show();

    // Get user configuration
    const userConfig = getUserConfig();

    if (!userConfig.apiKey || !userConfig.fromEmail) {
      sendingModal.hide();
      showAlert(
        "Please configure your Brevo API settings first. Go to Setup page.",
        "error"
      );
      return;
    }

    const response = await fetch("/api/send-newsletter", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Brevo-API-Key": userConfig.apiKey,
        "X-From-Email": userConfig.fromEmail,
        "X-From-Name": userConfig.fromName,
      },
      body: JSON.stringify({
        templateName,
        selectedEmails: selectedEmails.length > 0 ? selectedEmails : null,
        customSubject,
        customContent,
        subscribers: subscribers,
        templates: emailTemplates,
        config: userConfig,
      }),
    });

    const result = await response.json();

    // Hide sending modal
    sendingModal.hide();

    if (response.ok) {
      // Show success modal
      document.getElementById("successMessage").innerHTML = `
                <p><i class="fas fa-check-circle text-success me-2"></i>${
                  result.message
                }</p>
                <div class="mt-3">
                    <h6>Recipients:</h6>
                    <ul class="list-unstyled">
                        ${result.recipients
                          .map((r) => `<li>${r.fullName} (${r.email})</li>`)
                          .join("")}
                    </ul>
                </div>
            `;

      const successModal = new bootstrap.Modal(
        document.getElementById("successModal")
      );
      successModal.show();
    } else {
      showAlert(result.error, "error");
    }
  } catch (error) {
    showAlert("Error sending newsletter", "error");
    console.error("Send newsletter error:", error);

    // Hide sending modal in case of error
    const sendingModal = bootstrap.Modal.getInstance(
      document.getElementById("sendingModal")
    );
    if (sendingModal) {
      sendingModal.hide();
    }
  }
}

// Utility Functions
function clearTemplateForm() {
  document.getElementById("templateName").value = "";
  document.getElementById("templateSubject").value = "";
  document.getElementById("setAsDefault").checked = false;

  if (quillEditor) {
    quillEditor.setContents([]);
  }
}

function editTemplate(templateName) {
  const template = emailTemplates[templateName];

  if (template) {
    document.getElementById("templateName").value = templateName;
    document.getElementById("templateSubject").value = template.subject;
    document.getElementById("setAsDefault").checked = template.isDefault;

    if (quillEditor) {
      quillEditor.root.innerHTML = template.content;
    }

    // Scroll to form
    document
      .getElementById("templateForm")
      .scrollIntoView({ behavior: "smooth" });
  }
}

async function deleteTemplate(templateName) {
  const confirmation = await Swal.fire({
    title: "Delete Template?",
    text: `Are you sure you want to delete "${templateName}"?`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc3545",
    cancelButtonColor: "#6c757d",
    confirmButtonText: "Yes, delete it!",
  });

  if (confirmation.isConfirmed) {
    // Note: You'd need to implement delete API endpoint
    showAlert("Template delete functionality to be implemented", "info");
  }
}

function previewTemplate(templateName) {
  const template = emailTemplates[templateName];

  if (template) {
    Swal.fire({
      title: `Preview: ${templateName}`,
      html: `
                <div class="text-start">
                    <p><strong>Subject:</strong> ${template.subject}</p>
                    <div class="border rounded p-3 bg-light">
                        ${template.content}
                    </div>
                </div>
            `,
      width: "800px",
      showCloseButton: true,
      showConfirmButton: false,
    });
  }
}

function showDefaultTemplateModal() {
  const modal = new bootstrap.Modal(
    document.getElementById("defaultTemplateModal")
  );
  modal.show();
}

async function createDefaultTemplate() {
  const defaultTemplate = {
    name: "Default Newsletter",
    subject: "Newsletter - Hello {{fullName}}!",
    content: `
            <h2>Hello {{fullName}}!</h2>
            <p>Welcome to our newsletter. We're excited to share the latest updates with you.</p>
            <p>This is a default template to get you started. You can customize it according to your needs.</p>
            <h3>What's New:</h3>
            <ul>
                <li>Feature updates and improvements</li>
                <li>Upcoming events and announcements</li>
                <li>Tips and best practices</li>
            </ul>
            <p>Thank you for subscribing!</p>
            <p>Best regards,<br>The Newsletter Team</p>
            <hr>
            <small class="text-muted">You received this email because you subscribed to our newsletter at {{email}}.</small>
        `,
    isDefault: true,
  };

  try {
    const response = await fetch("/api/save-template", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(defaultTemplate),
    });

    if (response.ok) {
      showAlert("Default template created successfully!", "success");
      await loadTemplates();

      // Hide modal
      const modal = bootstrap.Modal.getInstance(
        document.getElementById("defaultTemplateModal")
      );
      modal.hide();
    }
  } catch (error) {
    showAlert("Error creating default template", "error");
  }
}

function downloadSampleCSV() {
  const csvContent = `email,fullName,isSubscribed
john.doe@example.com,John Doe,true
jane.smith@example.com,Jane Smith,true
bob.johnson@example.com,Bob Johnson,false
alice.brown@example.com,Alice Brown,true
charlie.wilson@example.com,Charlie Wilson,true`;

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");

  if (link.download !== undefined) {
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", "sample_subscribers.csv");
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

// Alert functions
function showAlert(message, type = "info") {
  Swal.fire({
    icon: type,
    title:
      type === "error"
        ? "Error"
        : type === "success"
        ? "Success"
        : "Information",
    text: message,
    timer: type === "success" ? 3000 : undefined,
    showConfirmButton: type !== "success",
  });
}

function showLoading(message = "Loading...") {
  Swal.fire({
    title: message,
    allowOutsideClick: false,
    didOpen: () => {
      Swal.showLoading();
    },
  });
}

function hideLoading() {
  Swal.close();
}

// Default template handling functions
async function loadDefaultTemplateContent() {
  try {
    const response = await fetch("/api/templates");
    const data = await response.json();

    const defaultTemplate = data.templates["Default Newsletter"];
    if (defaultTemplate && defaultQuillEditor) {
      defaultQuillEditor.root.innerHTML = defaultTemplate.content;
      document.getElementById("defaultTemplateSubject").value =
        defaultTemplate.subject;
    }
  } catch (error) {
    console.error("Error loading default template:", error);
  }
}

async function handleDefaultTemplateSave(e) {
  e.preventDefault();

  const subject = document.getElementById("defaultTemplateSubject").value;

  if (!defaultQuillEditor) {
    showAlert("Editor not initialized", "error");
    return;
  }

  const content = defaultQuillEditor.root.innerHTML;

  if (!content || content.trim() === "<p><br></p>") {
    showAlert("Please enter template content", "error");
    return;
  }

  try {
    showLoading("Saving default template...");

    // Save directly to localStorage
    emailTemplates["Default Newsletter"] = {
      subject: subject || "Welcome to Our Newsletter - {{fullName}}!",
      content: content,
      isDefault: true,
      createdAt: new Date(),
    };

    saveToLocalStorage(STORAGE_KEYS.TEMPLATES, emailTemplates);

    showAlert(
      "Default template saved to your browser successfully!",
      "success"
    );
    await loadTemplates(); // Reload templates list
  } catch (error) {
    showAlert("Error saving default template", "error");
    console.error("Default template save error:", error);
  } finally {
    hideLoading();
  }
}

function loadDefaultTemplate() {
  loadDefaultTemplateContent();
  showAlert("Default template reloaded from file", "success");
}

// Raw HTML editor functions
async function openDefaultHtmlEditor() {
  try {
    showLoading("Loading HTML template...");

    const response = await fetch("/api/get-default-html");
    const data = await response.json();

    if (response.ok) {
      document.getElementById("rawHtmlContent").value = data.content;

      const modal = new bootstrap.Modal(
        document.getElementById("rawHtmlEditorModal")
      );
      modal.show();

      hideLoading();
    } else {
      hideLoading();
      showAlert(data.error || "Failed to load HTML template", "error");
    }
  } catch (error) {
    hideLoading();
    console.error("Error loading HTML template:", error);
    showAlert("Error loading HTML template", "error");
  }
}

async function saveRawHtmlContent() {
  const content = document.getElementById("rawHtmlContent").value;

  if (!content || content.trim() === "") {
    showAlert("HTML content cannot be empty", "error");
    return;
  }

  try {
    showLoading("Saving HTML template...");

    const response = await fetch("/api/save-default-html", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });

    const result = await response.json();

    if (response.ok) {
      hideLoading();
      showAlert("HTML template saved successfully!", "success");

      // Close modal
      const modal = bootstrap.Modal.getInstance(
        document.getElementById("rawHtmlEditorModal")
      );
      modal.hide();

      // Reload the rich text editor with new content
      await loadDefaultTemplate();
    } else {
      hideLoading();
      showAlert(result.error || "Failed to save HTML template", "error");
    }
  } catch (error) {
    hideLoading();
    console.error("Error saving HTML template:", error);
    showAlert("Error saving HTML template", "error");
  }
}

function formatHtmlContent() {
  const textarea = document.getElementById("rawHtmlContent");
  let content = textarea.value;

  try {
    // Basic HTML formatting
    content = content
      .replace(/></g, ">\n<")
      .replace(/^\s+|\s+$/gm, "")
      .split("\n")
      .map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return "";

        const indent = getIndentLevel(trimmed, content.split("\n"), index);
        return "  ".repeat(indent) + trimmed;
      })
      .filter((line) => line.trim())
      .join("\n");

    textarea.value = content;
    showAlert("HTML formatted successfully!", "success");
  } catch (error) {
    showAlert("Error formatting HTML", "error");
  }
}

function getIndentLevel(line, allLines, currentIndex) {
  let level = 0;
  const openTags = [];

  for (let i = 0; i < currentIndex; i++) {
    const prevLine = allLines[i].trim();
    const openMatches = prevLine.match(/<[^\/!][^>]*>/g) || [];
    const closeMatches = prevLine.match(/<\/[^>]*>/g) || [];

    openMatches.forEach((tag) => {
      const tagName = tag.match(/<([^\s>]+)/)?.[1];
      if (
        tagName &&
        !tag.includes("/>") &&
        !["br", "img", "hr", "input"].includes(tagName.toLowerCase())
      ) {
        openTags.push(tagName);
      }
    });

    closeMatches.forEach(() => {
      openTags.pop();
    });
  }

  return Math.max(0, openTags.length);
}

function validateHtmlContent() {
  const content = document.getElementById("rawHtmlContent").value;

  try {
    // Basic HTML validation
    const parser = new DOMParser();
    const doc = parser.parseFromString(content, "text/html");
    const parserError = doc.querySelector("parsererror");

    if (parserError) {
      showAlert("HTML validation failed: " + parserError.textContent, "error");
    } else {
      showAlert("HTML validation passed!", "success");
    }
  } catch (error) {
    showAlert("Error validating HTML: " + error.message, "error");
  }
}
