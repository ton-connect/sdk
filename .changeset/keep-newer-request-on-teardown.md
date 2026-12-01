---
'@tonconnect/sdk': patch
---

Tearing down a rejected or closed session no longer removes the stored request of a connection
started since. A disconnect made after the session was already closed leaves the storage alone, and
a request stored while the old record is being checked is no longer removed or overwritten by it, so the newer
request is still resumed after a page reload.
