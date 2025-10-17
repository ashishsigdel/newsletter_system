# Newsletter System

A comprehensive Node.js newsletter system with CSV import, rich text editor, and professional email delivery via Brevo (formerly Sendinblue).

## 🌟 Features

- 📧 **CSV Import**: Upload subscriber lists with email, fullName, isSubscribed columns
- ✏️ **Rich Text Editor**: Professional Quill.js editor for newsletter composition
- 📄 **HTML Templates**: Upload and manage custom HTML email templates
- 📬 **Brevo Integration**: Professional email delivery with free 300 emails/day
- 👥 **Smart Recipient Selection**: Send to all subscribers or select specific users
- 🎨 **Responsive UI**: Beautiful Bootstrap-powered interface
- 📱 **Mobile Friendly**: Works perfectly on all devices

## 🚀 Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Create a `.env` file in the root directory:

```bash
BREVO_API_KEY=xkeysib-your_actual_brevo_api_key_here
FROM_EMAIL=your_verified_sender@yourdomain.com
FROM_NAME=Your Company Name
PORT=3000
```

### 3. Get Brevo API Key (FREE - 300 emails/day!)

1. Sign up at [Brevo](https://app.brevo.com/account/register) - **Free account includes 300 emails/day**
2. Go to [API Keys Settings](https://app.brevo.com/settings/keys/api)
3. Click "Generate a new API key"
4. Copy your API key (starts with "xkeysib-")
5. **Important**: Verify your sender email address in Brevo
6. Add your sender domain in Brevo settings for better deliverability

### 4. Start the Application

```bash
# Development mode with auto-restart
npm run dev

# Production mode
npm start
```

### 5. Access Your Newsletter System

Open your browser to: **http://localhost:3000**

## 📝 How to Use

### Step 1: Import Subscribers

1. Prepare a CSV file with columns: `email`, `fullName`, `isSubscribed`
2. Use the "Import Subscribers" section on the home page
3. Upload your CSV file and view the import results

### Step 2: Create Email Templates

1. Navigate to "Templates" page
2. Use the rich text editor to create beautiful newsletters
3. Or upload pre-designed HTML templates
4. Use placeholders: `{{fullName}}` and `{{email}}` for personalization

### Step 3: Send Newsletter

1. Go to "Send Newsletter" page
2. Choose recipients (all subscribers or select specific users)
3. Select a template or write custom content
4. Click "Send Newsletter" and watch the magic happen!

## 📁 CSV Format Example

Create a CSV file like this:

```csv
email,fullName,isSubscribed
john.doe@example.com,John Doe,true
jane.smith@example.com,Jane Smith,true
bob.johnson@example.com,Bob Johnson,false
alice.brown@example.com,Alice Brown,true
```

## 🏗️ Project Structure

```
├── 📄 server.js              # Express server & main application
├── 📁 routes/
│   ├── api.js               # API endpoints (/api/*)
│   └── ui.js                # UI routes (/*)
├── 📁 views/
│   ├── 📁 partials/         # Header & footer components
│   ├── index.ejs            # Home page
│   ├── templates.ejs        # Template management
│   └── send.ejs             # Send newsletter page
├── 📁 public/
│   ├── 📁 css/
│   │   └── styles.css       # Custom styling
│   └── 📁 js/
│       └── main.js          # Frontend JavaScript
├── 📁 uploads/              # Temporary CSV uploads
├── 📁 templates/            # Email template storage
├── 📄 .env                  # Environment variables
└── 📄 package.json          # Dependencies & scripts
```

## 🔧 API Endpoints

- `POST /api/upload-csv` - Upload and process CSV subscribers
- `GET /api/subscribers` - Get all subscribers
- `POST /api/save-template` - Save email template
- `GET /api/templates` - Get all templates
- `POST /api/upload-template` - Upload HTML template
- `POST /api/send-newsletter` - Send newsletter to subscribers via Brevo

## 🎨 Features Included

### Frontend Features

- ✅ Responsive Bootstrap UI
- ✅ Rich text editor (Quill.js)
- ✅ File upload with drag & drop
- ✅ Real-time subscriber statistics
- ✅ Template preview functionality
- ✅ Sweet alerts for notifications
- ✅ Progress indicators for sending

### Backend Features

- ✅ Express.js server
- ✅ CSV parsing and validation
- ✅ Brevo email delivery
- ✅ Template personalization
- ✅ Error handling & logging
- ✅ File upload management
- ✅ RESTful API design

## 🔒 Security Features

- Environment variables for sensitive data
- File type validation for uploads
- Input sanitization and validation
- Error handling without exposing internals

## 📧 Email Service Providers

This system is configured for **Brevo** (free 300 emails/day), but can be easily adapted for:

- **Mailgun** (free 5,000 emails/month for trial)
- **SendGrid** (limited free tier)
- **Amazon SES** (pay-as-you-go)
- **Postmark** (100 emails/month free)
- **Resend** (3,000 emails/month free)

## 🔍 Troubleshooting

### Common Issues:

1. **"Brevo API key not configured"**

   - Check your `.env` file
   - Ensure BREVO_API_KEY starts with "xkeysib-"
   - Get your API key from [Brevo Settings](https://app.brevo.com/settings/keys/api)

2. **"FROM_EMAIL not configured"**

   - Add your verified sender email in `.env`
   - Verify your email in Brevo dashboard
   - Add your sender domain for better deliverability

3. **CSV upload fails**
   - Ensure CSV has columns: `email`, `fullName`, `isSubscribed`
   - Check file format is UTF-8 encoded

## 🚀 Production Deployment

For production deployment:

1. Set environment variables on your hosting platform
2. Use a process manager like PM2
3. Set up HTTPS with SSL certificate
4. Consider using a database instead of in-memory storage
5. Implement user authentication for admin access

## 📄 License

ISC License - Feel free to use this project for personal or commercial purposes.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit issues and enhancement requests.

---

**Built with ❤️ using Node.js, Express.js, and Brevo**
