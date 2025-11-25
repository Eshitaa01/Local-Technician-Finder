// utils/sendEmail.js
const nodemailer = require("nodemailer");
require("dotenv").config();
// createtransport configures how emails are sent and gmail smtp is used
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// function to send an email
const sendEmail = async (to, subject, htmlContent) => {
  try {
    await transporter.sendMail({
      from: `"Local Technician Finder" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html: htmlContent,
    });
    console.log("Email sent successfully to:", to);
  } catch (error) {
    console.error("Error sending email:", error.message);
  }
};

module.exports = sendEmail; // makes sendEmails available for other files