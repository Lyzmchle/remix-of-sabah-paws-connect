# Remix of Sabah Paws Connect

Build a mobile-first web app called "PetConnect" that connects pet owners with pet businesses (pet shops, groomers, clinics, shelters) in Sabah, Malaysia. Use the attached logo image as the app logo and favicon, and take the colour palette from it: purple as the primary colour, orange as the accent, teal/green as the secondary. Style: friendly, rounded cards, large tap targets, clean spacing.

ROLES (email + password login, with a role chosen at sign-up)

1. Pet Owner

2. Pet Business (staff sign up with the shop code PAWS2026)

PET OWNER FEATURES

- Add and edit pet profiles (name, species, breed, age, photo).

- View each pet's vaccination records, with a "Due soon" or "Overdue" badge.

- Browse pet listings (adoption) and pet businesses with their services. Add search and a filter by category and by date/time.

- Send an adoption request, enquiry or appointment request (date, time, notes) to a business. Block duplicate submissions.

- "My Requests" page showing each request's status: Requested, Confirmed, Completed, Cancelled, No-show.

PET BUSINESS FEATURES

- Dashboard with an accurate count of pending requests.

- Edit the business profile and the list of services (with clear descriptions).

- Add, edit and delete pet listings. Edits must save permanently.

- View incoming requests and update each one's status.

- Add vaccination records to a customer's pet.

- A "Verified" badge on a shop, which only an admin can set.

SECURITY

Owners can only see their own pets and requests. Business users can only see requests sent to their own shop. Use row-level security on all tables.

NAVIGATION

Bottom tab bar. Owner: Home, Pets, Requests, Profile. Business: Dashboard, Listings, Requests, Profile. Every button has a clear text label and short helper text.

DO NOT BUILD: payments, in-app chat, push notifications, AI features, a marketplace for buying pets.

Add sample data: 4 pet listings and 3 pet businesses with services. Show loading and empty states on every page.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/aa738a9b-ab54-4617-8b03-d5d96d9ea130).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
