## feat/enhance_granularity_of_the_Usage_Table

## Final design decision

The solution is to keep the natural domain split already present in the legacy model and make each token log explicitly identify the generation event that produced it.

- `Narrative` = initial story generation
- `FollowUpTurn` = follow-up generation
- `TokenUsageLog` = the concrete event row with `narrative` + optional `followup_turn`

This avoids guessing usage from timestamps or narrative totals and makes the dashboard auditable and reliable.

## Why the original dashboard was misleading

The old usage logic aggregated token logs only by `narrative_id` and summed `total_tokens`, without distinguishing between:

- the original story generation
- every follow-up event under that same narrative thread

That was a logical issue because multiple follow-ups all share the same parent narrative, so the dashboard effectively collapsed distinct events into one total.

## Legacy system alignment

The current backend already reflects the correct domain structure:

```python
class Narrative(models.Model):
    prompt = models.TextField()
    story_text = models.TextField()

class FollowUpTurn(models.Model):
    narrative = models.ForeignKey(Narrative, related_name='follow_ups')
    prompt = models.TextField()
    story_text = models.TextField()
```

Follow-ups are not a second narrative row; they are separate child records under the same narrative thread.

This means the correct approach is not to replace the structure, but to extend it so each token row knows exactly which generation event it belongs to.

## Implemented model shape

The production implementation now includes these fields on the token log:

```python
class TokenUsageGenerationType(models.TextChoices):
    INITIAL_STORY = "initial_story", "Initial story"
    FOLLOW_UP = "follow_up", "Follow-up"

class TokenUsageLog(models.Model):
    user = models.ForeignKey(User, ...)
    narrative = models.ForeignKey(Narrative, ...)
    followup_turn = models.ForeignKey(FollowUpTurn, null=True, blank=True, ...)
    generation_type = models.CharField(
        max_length=32,
        choices=TokenUsageGenerationType.choices,
        default=TokenUsageGenerationType.INITIAL_STORY,
    )
    prompt_tokens = models.PositiveIntegerField(...)
    completion_tokens = models.PositiveIntegerField(...)
    total_tokens = models.PositiveIntegerField(...)
```

Rules:

```text
Initial Story
  narrative = Narrative ID
  followup_turn = NULL
  generation_type = initial_story

Follow-up
  narrative = Narrative ID
  followup_turn = FollowUpTurn ID
  generation_type = follow_up
```

This preserves the historical narrative relation while making the event source explicit.

## How the app writes data now

The story-generation and follow-up generation paths now create token records like this:

```python
TokenUsageLog.objects.create(
    user=user,
    narrative=narrative,
    generation_type=TokenUsageGenerationType.INITIAL_STORY,
    followup_turn=None,
    prompt_tokens=...,
    completion_tokens=...,
    total_tokens=...,
)
```

```python
TokenUsageLog.objects.create(
    user=user,
    narrative=narrative,
    followup_turn=follow_up_turn,
    generation_type=TokenUsageGenerationType.FOLLOW_UP,
    prompt_tokens=...,
    completion_tokens=...,
    total_tokens=...,
)
```

This keeps the system compatible with legacy data and makes an event-level breakdown possible without breaking old analytics.

## Dashboard implications

The backend now exposes split totals in the usage summary response:

```json
{
  "summary": {
    "initial_story_tokens": 4200,
    "follow_up_tokens": 14721,
    "total_tokens": 18921
  }
}
```

This enables a report such as:

| Report     | Initial Tokens | Follow-up Tokens | Total Tokens | Follow-ups |
| ---------- | -------------- | ---------------- | ------------ | ---------- |
| Sail stock | 4,200          | 14,721           | 18,921       | 4          |

The usage response also exposes a per-narrative `follow_up_details` array so each expanded row can show every follow-up event with its prompt, answer, tokens, estimated cost, and event timestamp.

```json
{
  "metered_usage": [
    {
      "narrative_id": "...",
      "initial_story_tokens": 4200,
      "follow_up_tokens": 14721,
      "follow_up_count": 4,
      "follow_up_details": [
        {
          "id": "...",
          "prompt": "What changed this week?",
          "story_text": "The market widened ...",
          "total_tokens": 2800,
          "estimated_cost_usd": 0.0042,
          "created_at": "2025-01-15T14:30:00Z"
        }
      ]
    }
  ]
}
```

And in a drill-down view:

| Event Type    | Reference      | Tokens | Cost    |
| ------------- | -------------- | ------ | ------- |
| Initial Story | Narrative #123 | 4,200  | $0.0063 |
| Follow-up #1  | Turn #456      | 2,800  | $0.0042 |
| Follow-up #2  | Turn #457      | 3,200  | $0.0048 |
| Follow-up #3  | Turn #458      | 3,500  | $0.0053 |
| Follow-up #4  | Turn #459      | 5,221  | $0.0078 |

## Why this is the right long-term choice

This design is the best fit for the legacy app because it is:

- additive and backward-compatible
- aligned with the actual domain model
- reliable for billing and monitoring
- ready for future extensions like regenerate events, comparison runs, and multi-turn analytics

It is more resilient than inferring usage from timestamps or narrative groupings, and it gives both the user and app owner accurate operational visibility.
