const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false, // Use TLS
    auth: {
        user: 'suryasunadh89@gmail.com',
        pass: 'abcd efgh ijkl mnop' // REPLACE WITH YOUR NEW GMAIL APP PASSWORD
    },
    tls: {
        ciphers: 'SSLv3'
    }
});

// Test emails to multiple addresses
const testEmails = [
    'suryasunadh89@gmail.com',
    'cs22b1020@gmail.com' // Replace with another email you control
];

async function sendTestEmails() {
    for (const email of testEmails) {
        try {
            await transporter.sendMail({
                from: '"SRIHER Clinical Trials" <suryasunadh89@gmail.com>',
                to: email,
                subject: 'SRIHER Clinical Trials - Test Email',
                text: `This is a test email to verify nodemailer configuration for ${email}.`,
                html: `
                    <h2>SRIHER Clinical Trials</h2>
                    <p>This is a test email to verify nodemailer configuration for ${email}.</p>
                `
            });
            console.log(`[Test] Email sent successfully to: ${email}`);
        } catch (err) {
            console.error(`[Test] Email sending error to ${email}:`, err.message, 'Code:', err.code, 'Response:', err.response);
        }
    }
}

sendTestEmails();
