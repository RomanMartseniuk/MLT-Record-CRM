-- Emails are unique regardless of case: "Ivan@x.com" and "ivan@x.com" are the same user.
-- Prisma cannot describe expression indexes, so this one exists only here (see the User model comment).
CREATE UNIQUE INDEX "User_email_lower_key" ON "User" (lower("email"));
