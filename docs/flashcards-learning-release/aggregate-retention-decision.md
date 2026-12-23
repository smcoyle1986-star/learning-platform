# Superseded: historical-outcome approach selected

The owner selected the third approach in the current candidate migration. The following records the earlier tradeoff discussion.

# Long-term suggestion aggregates: retention decision

The current candidate deletes individual votes after 30 days and derives its snapshot from those votes. It therefore does not retain consensus after that period.

There is a privacy tradeoff in retaining consensus while ensuring that the same account cannot be counted again after its individual vote expires. An aggregate containing only counts has no way to tell whether a later vote comes from someone already included. Keeping a durable, keyed per-contributor/per-pair membership marker permits exact deduplication, but that marker remains pseudonymous interaction data even if it does not contain the decision. A probabilistic membership structure can avoid false negatives for duplicates but introduces collisions and capacity limits; its membership information may still be personal data while a key exists.

Two reviewable options are:

1. **Exact deduplication:** retain a keyed per-contributor/per-pair marker separately from anonymous counts. Delete the original decision and timestamp at 30 days. On withdrawal remove all still-identifiable recent votes. If the marker is also removed, a later contribution from that person can be counted twice; retaining it preserves deduplication but leaves pseudonymous interaction data after withdrawal. Already aggregated counts cannot be reversed without also retaining the decision associated with that contributor. Document the marker's retention, access controls and withdrawal implications; obtain informed consent for that retention.
2. **Only anonymous counts:** retain no durable contributor markers. Aggregate each expired vote exactly once transactionally, exclude rolled-up rows from the recent snapshot, and retain only thresholded counts. A person can contribute again after their individual row expires, so lifetime contributor uniqueness and the existing one-person-per-pair protection cannot be guaranteed. Withdrawal can remove recent rows but cannot remove a contribution already absorbed into an anonymous aggregate.

Neither option should be applied to staging or production without the existing migration approval and verification workflow. The first option keeps the deduplication guarantee but changes the retention of pseudonymous metadata; the second keeps the anonymous-only retention model but weakens the deduplication and contributor threshold guarantees. The user's requested combination needs a decision about this tradeoff before a safe migration can be implemented.
