// src/validators/auth.validators.js
const { z, nameField, emailField, passwordField } = require('./common');

const registerSchema = z.object({
  body: z.object({
    name: nameField,
    email: emailField,
    password: passwordField,
    // The API only ever creates student accounts. An admin value is rejected
    // rather than silently downgraded.
    role: z.literal('student').optional(),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: emailField,
    password: z.string().min(1, 'Password is required.').max(72, 'Password must be 72 characters or fewer.'),
  }),
});

const changePasswordSchema = z.object({
  body: z
    .object({
      currentPassword: z.string().min(1, 'Current password is required.').max(72),
      newPassword: passwordField,
    })
    .refine(body => body.currentPassword !== body.newPassword, {
      message: 'The new password must be different from the current password.',
      path: ['newPassword'],
    }),
});

module.exports = { registerSchema, loginSchema, changePasswordSchema };
