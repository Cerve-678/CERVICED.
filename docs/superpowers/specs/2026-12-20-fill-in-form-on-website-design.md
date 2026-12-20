# Filling in a provider's form on the website

Approved by the owner on 2026-12-20, with the email's wording adjusted.

## Why

A form on a booking was only an app notification. Someone who booked on the
website never heard about it and had nowhere to answer it.

## What happens

1. A form lands on a booking (sent automatically or by the provider). The
   client gets an email: "{Provider} requires this form to be filled in before
   your appointment on {date} at {time}.", "Please fill it in by {deadline}."
   only when the provider set one, and the button "Fill in your form". Several
   forms waiting share one email.
2. The button opens the form on the booking page, with no app or login.
3. Under the questions is the consent tick. "Send my answers" needs it.
4. "Sent. {Provider} has your answers." The provider is told as they are for a
   form filled in on the app.

The app's form screen has the same tick.

## Limits

- The email never shows the form's name, questions or answers.
- The link can be forwarded, so sent answers are never shown on the page.
- The database checks answers against the form's own questions, takes a form
  once, and only while the booking is going ahead.

## Approaches

- **On the booking page, behind its existing private link (chosen).** One link,
  one set of rules about who's asking and when it expires.
- **A separate link for each form.** Narrower access, but a second kind of key
  to make, check and expire.
- **Ask the client to sign in.** Safest, but people who booked on the website
  often don't remember having an account, so forms would go unanswered.

Legal questions still open: LEGAL-COMPLIANCE-NOTES.md section 32.
