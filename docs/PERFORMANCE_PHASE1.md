# Phase 1 – CRM Performance Optimization

**Branch:** `perf/phase1-pagination`  
**Status:** Development only – NOT deployed to production  
**Date:** 3 December 2026

## What changed (simple language)

1. **Smaller data downloads**
   - The CRM no longer tries to pull thousands of rows in large 1,000-row chunks.
   - It now loads in smaller pages of 100 records at a time.
   - A safety limit stops runaway downloads (max ~3,000–4,000 rows).

2. **Less data transferred for the Buyers / Properties page**
   - Only the columns that the screen actually needs are requested from the database.
   - This reduces the size of each download.

3. **Service Worker version**
   - Bumped from v31 → v32 so phones and browsers pick up the new code when you test.

## What stayed exactly the same

- All lead statuses and fields
- Employee roles and permissions
- Android call-log and SMS sync
- WhatsApp integration
- PWA install behaviour
- All existing buttons and workflows
- Live production website (main branch) is untouched

## Recommended database indexes (DO NOT RUN YET)

These indexes will make filters and lists even faster. They only add speed; they do not change any data.

```sql
-- Recommended indexes for Phase 1 (review before applying)
CREATE INDEX CONCURRENTLY IF NOT EXISTS leads_status_idx ON public.leads (status);
CREATE INDEX CONCURRENTLY IF NOT EXISTS leads_tc_id_idx ON public.leads (tc_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS leads_fe_id_idx ON public.leads (fe_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS leads_follow_date_idx ON public.leads (follow_date);
CREATE INDEX CONCURRENTLY IF NOT EXISTS leads_phone_idx ON public.leads (phone);
CREATE INDEX CONCURRENTLY IF NOT EXISTS leads_status_tc_idx ON public.leads (status, tc_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS buyer_leads_status_idx ON public.buyer_leads (status);
CREATE INDEX CONCURRENTLY IF NOT EXISTS buyer_leads_assigned_idx ON public.buyer_leads (assigned_to);
```

**Important:** Do not run these on the live database until you approve. `CONCURRENTLY` is used so the table stays available while the index is built.

## How to test this development version

1. Open the development branch on GitHub.
2. You can use GitHub Pages preview for the branch, or open the raw files, or (recommended) create a temporary preview deployment later.
3. Log in with a normal team account and check:
   - Main CRM lists open faster
   - Follow-up and status views still show the correct leads
   - Searching and filtering still work
   - Call and WhatsApp buttons still work
   - Android app continues to sync (it uses the same live backend)

## Next steps after your approval

- Further refine “Load more” buttons on long lists
- Apply the recommended indexes (after your OK)
- Move the branch to production only when you are happy with the test results
