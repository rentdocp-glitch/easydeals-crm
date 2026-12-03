# Easy Deals CRM – Lead Management System Upgrade
**Branch:** `dev/lms-upgrade`  
**Status:** Active development (production is untouched)  
**Started:** 3 December 2026

## Goal
Turn the existing CRM into a fast, modern, easy-to-use Real Estate Lead Management System while preserving every working feature, Android app, WhatsApp, and PWA.

## Phase Progress

### Phase 1 – Understanding & Safety
- [x] Development branch created (`dev/lms-upgrade`)
- [x] Production branch preserved
- [x] Existing architecture mapped
- [x] Database schema reviewed
- [x] Critical business rules documented

### Phase 2 – Performance
- [ ] Server-side pagination (50-100 records)
- [ ] Reduce select *
- [ ] Recommended indexes prepared
- [ ] Concurrent user improvements

### Phase 3 – Global Search + Universal Lead Profile
- [x] Core JS module created (`js/lms-core.js`)
- [x] Panel + search CSS created (`css/lms-panel.css`)
- [ ] Wired into main pages (next step)
- [ ] Partial mobile search (including last 4 digits) – implemented in core
- [ ] Desktop right-side panel / Mobile full-screen – implemented in core

### Phase 4 – Activity Timeline
- [x] Safe migration file prepared (`supabase/migrations/20261203_lms_activity_foundation.sql`)
- [ ] Apply only after approval

### Protected Business Rules
1. Owner and Buyer workflows stay completely separate.
2. A buyer is only handled for the exact property they enquired about.
3. Existing data, statuses, users and permissions are never deleted.
4. Android, WhatsApp, PWA and current features must keep working.
