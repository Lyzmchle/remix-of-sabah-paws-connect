<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Roles: `user_roles` holds `owner`, `business` or `admin`; the sign-up trigger `handle_new_user` assigns them and checks the shop code. Why: the code must never be checked in the browser.
- Each business account owns exactly one row in `businesses` (`owner_id` unique), created at sign-up. Why: "requests sent to their own shop" is enforced through `my_business_ids()`.
- RLS policies use the security-definer helpers `my_business_ids()`, `my_customer_pet_ids()`, `my_customer_ids()` instead of cross-table subqueries. Why: avoids policy recursion between `pets` and `requests`.
- Field-level rules live in triggers: `protect_business_fields` (Verified badge, admin only), `guard_request_update` (only status changes; owners may only cancel), `validate_new_request`. Why: RLS cannot restrict columns.
- Duplicate requests are blocked by the partial unique index `requests_no_duplicates`; the UI maps error 23505 to a friendly message.
- Photos: both buckets are private (workspace blocks public buckets); `Photo`/`usePhotoUrl` in `src/components/app-ui.tsx` signs storage paths and passes URLs through. Files go in `<user id>/…`. Listing photos are readable only by their uploader or when a `pet_listings.photo_url` references the path; never add a blanket read policy on a bucket.
- Routes: owner screens under `_authenticated/_owner`, business screens under `_authenticated/_business`; session and `businessId` come from route context, queries from `src/lib/queries.ts`, pure rules (with tests) from `src/lib/domain.ts`.
- Saves that must persist end with `.select("id").single()` so a blocked write surfaces as an error.
- Backend calls that can fail on a dropped connection go through `src/lib/network.ts` (`withNetworkRetry`, `friendlyMessage`); never show a raw "Failed to fetch". Why: users on mobile data in Sabah hit this often.
