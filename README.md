# WinGram

A dark, classic two-column web messenger.

## Stack

- React + TypeScript + Vite
- Supabase Auth
- Supabase Postgres with Row Level Security
- Supabase Realtime for live messages

## Alpha 0.2 setup

1. Create a project at [Supabase](https://supabase.com/dashboard).
2. Open **SQL Editor** in the Supabase dashboard.
3. Run the complete contents of [supabase/schema.sql](supabase/schema.sql).
4. In Supabase, open **Project Settings → API** and copy the Project URL and the public anon/publishable key.
5. For local development, copy `.env.example` to `.env.local` and fill in:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
6. Install and start:

```bash
npm install
npm run dev
```

For a deployed Vite site, add the same two variables to the hosting provider's environment settings and redeploy.

**Important:** only use the public anon/publishable key in browser environment variables. Never put the Supabase `service_role` key in this frontend repository.

## Included in Alpha 0.2

- Email and password sign-up / sign-in
- Unique username profile
- Find another user by username
- Create or reopen a direct conversation
- Persist messages in Postgres
- Receive new messages through Supabase Realtime
- Row Level Security policies for profiles, conversations, memberships and messages

Email confirmation may be enabled in Supabase Auth. If enabled, a new user must confirm their email before signing in.

## Current limitations

- Supabase project credentials still need to be configured by the project owner.
- No group chats, file uploads, calls, push notifications or WinAI yet.
- The current app loads the latest 300 messages in an open conversation.
