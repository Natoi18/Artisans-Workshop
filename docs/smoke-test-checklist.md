# Artisans Workshop Smoke Test Checklist

Date: __________
Tester: __________
Environment: local / staging / production

## 1. Authentication

- [ ] Open Profile tab and send magic link from the auth panel.
- [ ] Complete sign-in and return to the app.
- [ ] Confirm Profile tab shows signed-in identity.

## 2. Role and Onboarding

- [ ] In learner mode, click "Become an Artisan".
- [ ] Confirm app routes to Workshops and opens listing composer automatically.
- [ ] Switch back to learner and return to artisan mode without errors.

## 3. Publish First Lesson

- [ ] Complete composer with title, craft, date, time, duration, and price.
- [ ] Click "Publish listing".
- [ ] Confirm listing appears in Workshops > Upcoming.
- [ ] Confirm newly published listing displays as LIVE (not DRAFT) when backend publish succeeds.

## 4. Booking Request Flow

- [ ] Open an artisan profile and submit a booking request with date/time.
- [ ] Open Messages tab and confirm request appears under "Lesson requests".
- [ ] Refresh page and confirm request persists.
- [ ] If signed in, verify request remains visible after reloading and navigating tabs.

## 5. Regression Pass

- [ ] Home, Discover, Workshops, Messages, and Profile tabs all render.
- [ ] No obvious console/runtime errors during navigation.
- [ ] Build succeeds using the repo validation command.

## Notes

- Use this command for build validation in this environment:
  `node node_modules/next/dist/bin/next build`
