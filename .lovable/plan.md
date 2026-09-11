# Instagram DM Link Button

## Goal
Send Instagram comment-triggered DMs as a button template when a campaign has a saved link.

## Changes
- Use the campaign’s saved name as the button title and its automation rule’s `button_url` as the destination.
- Generate the Instagram payload with `recipient.comment_id`, a button template, the configured DM text, and one `web_url` button.
- Apply the same payload behavior to both live webhook automation and the manual “Send Auto DM” action.
- Keep plain-text DMs as the fallback when no campaign URL is configured.
- Allow the link URL to be entered and edited for Post and Reel campaigns, not only Story campaigns.
- Preserve API response and request payload logging for debugging.

## Technical details
- Instagram button titles will be trimmed to Meta’s supported length; an empty campaign name falls back to “Link”.
- Existing `automation_rules.button_url` stores the URL; no database change is required.
- Existing campaigns without a URL continue sending plain text.

## Verification
- Run the project’s automated checks.
- Confirm both sending functions build the expected structured payload.
