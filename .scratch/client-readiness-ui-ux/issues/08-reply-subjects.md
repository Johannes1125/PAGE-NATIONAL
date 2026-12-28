# 08: Bind reply subjects to the selected conversation

**Status:** ready-for-agent

**Priority:** High

**What to build:** Admins can see which conversation a reply belongs to and keep separate drafts when changing conversations.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [x] Open “Payment Verification Issue” and a second thread. A fresh reply uses the selected subject with a single reply prefix. A missing subject has a clear fallback instead of the unrelated “Re: Follow-up” default.
- [x] Edit a draft, switch threads and filters, then return. Verify the subject, body and attachment stay with the original conversation, including when history arrives late.
- [x] Send a test reply and reload. The saved subject and recipient match the intended thread and the other conversation is unchanged.
- [x] Exercise a failed send and retry in a regression test. Draft edits survive and the correct conversation receives one reply.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

21 December 2026. The subject, body and attachment follow the conversation. See [verification results](../verification-high.md) for the payment and second thread, late history, failed send, retry and reload.
